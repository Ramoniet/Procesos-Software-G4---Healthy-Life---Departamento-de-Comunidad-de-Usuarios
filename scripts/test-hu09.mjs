import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';
import { test } from 'node:test';
import ts from 'typescript';

// Ejecuta el código real con estado de hooks y localStorage simulados.
// Comprueba lógica de negocio, persistencia en base de datos local y componentes UI para HU-09.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const fixedNow = new Date(2026, 10, 2, 12).getTime();
const progressKey = 'healthy-life:training-progress:v1';
const compiled = new Map();

function harness(initialStorage = {}, { storageBlocked = false, replayUpdaters = false } = {}) {
  const modules = new Map();
  const states = new Map();
  const storage = new Map();
  for (const [key, value] of Object.entries(initialStorage)) storage.set(key, value);
  let hooks;
  let cursor;
  let effects;
  let runningUpdater = false;

  class FixedDate extends Date {
    constructor(...args) { super(...(args.length ? args : [fixedNow])); }
    static now() { return fixedNow; }
  }

  const react = {
    createContext(value) {
      const context = { value };
      context.Provider = { context };
      return context;
    },
    useContext: (context) => context.value,
    useState(initial) {
      const slots = hooks;
      const index = cursor++;
      if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial;
      return [slots[index], (next) => {
        if (!replayUpdaters) {
          slots[index] = typeof next === 'function' ? next(slots[index]) : next;
          return;
        }

        assert.ok(!runningUpdater, 'Un actualizador de estado no debe llamar a otro setter');
        if (typeof next !== 'function') {
          slots[index] = next;
          return;
        }

        runningUpdater = true;
        try {
          const previous = slots[index];
          const replayed = next(previous);
          const result = next(previous);
          assert.deepEqual(result, replayed, 'Repetir un actualizador debe producir el mismo estado');
          slots[index] = result;
        } finally {
          runningUpdater = false;
        }
      }];
    },
    useEffect: (effect) => effects.push(effect),
  };

  const jsx = (type, props) => ({ type, props });

  function load(filename) {
    if (modules.has(filename)) return modules.get(filename).exports;
    const module = { exports: {} };
    modules.set(filename, module);
    if (filename.endsWith('.json')) {
      module.exports = JSON.parse(readFileSync(filename, 'utf8'));
      return module.exports;
    }
    if (!compiled.has(filename)) {
      compiled.set(filename, ts.transpileModule(readFileSync(filename, 'utf8'), {
        fileName: filename,
        compilerOptions: {
          module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2023,
          jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
        },
      }).outputText);
    }
    const require = (specifier) => {
      if (specifier === 'react') return react;
      if (specifier === 'react/jsx-runtime') return { jsx, jsxs: jsx };
      if (specifier === 'react-router-dom') return { Link: 'a' };
      assert.ok(specifier.startsWith('.'), `Import no previsto: ${specifier}`);
      return load(resolve(dirname(filename), specifier));
    };
    new Script(`(function(require, module, exports) { ${compiled.get(filename)}\n})`, {
      filename,
    }).runInNewContext({
      Date: FixedDate,
      window: { localStorage: {
        getItem: (key) => {
          if (storageBlocked) throw new Error('localStorage bloqueado');
          return storage.get(key) ?? null;
        },
        setItem: (key, value) => {
          if (storageBlocked) throw new Error('localStorage bloqueado');
          storage.set(key, value);
        },
      } },
    })(require, module, module.exports);
    return module.exports;
  }

  function render(path, name, props = {}) {
    const key = `${path}:${name}`;
    if (!states.has(key)) states.set(key, []);
    hooks = states.get(key);
    cursor = 0;
    effects = [];
    const tree = load(resolve(root, path))[name](props);
    if (tree?.type?.context) tree.type.context.value = tree.props.value;
    effects.forEach((effect) => effect());
    return tree;
  }

  const api = () => render('src/app/AppContext.tsx', 'AppProvider').props.value;
  api();

  return {
    api, render, storage,
    load: (path) => load(resolve(root, path)),
    as(userId) { api().switchUser(userId); return api(); },
  };
}

function elements(tree, predicate) {
  if (Array.isArray(tree)) return tree.flatMap((item) => elements(item, predicate));
  if (!tree || typeof tree !== 'object') return [];
  return [...(predicate(tree) ? [tree] : []), ...elements(tree.props?.children, predicate)];
}

test('HU-09 Criterio de Aceptación: Superar una marca personal histórica otorga medalla en la base de datos', () => {
  const h = harness();

  // u2 tiene marca histórica almacenada de 40 minutos en carrera (running)
  const initialBests = h.api().getUserPersonalBests('u2');
  const runningBest = initialBests.find((r) => r.activityType === 'running');
  assert.ok(runningBest, 'u2 debe tener marca histórica de running');
  assert.equal(runningBest.bestDurationMinutes, 40);

  // u2 finaliza y guarda un entrenamiento superando su marca: 48 minutos
  const training = {
    id: 'training-hu09-new-pb',
    userId: 'u2',
    activityType: 'running',
    durationMinutes: 48,
    activityDate: new Date(fixedNow).toISOString(),
  };

  h.api().syncTraining(training);
  const state = h.api();

  // Se debe haber actualizado el registro de marca personal a 48 min
  const updatedBests = state.getUserPersonalBests('u2').filter((r) => r.activityType === 'running');
  const latestBest = updatedBests.reduce((best, curr) => curr.bestDurationMinutes > best.bestDurationMinutes ? curr : best);
  assert.equal(latestBest.bestDurationMinutes, 48);

  // Se debe haber desbloqueado y asignado la medalla en la base de datos
  const userMedals = state.getUserMedals('u2');
  assert.equal(userMedals.length, initialBests.filter(r => r.userId === 'u2').length + 1);
  const newMedal = userMedals.find((m) => m.trainingId === training.id);
  assert.ok(newMedal, 'La medalla correspondiente al entrenamiento debe existir');
  assert.equal(newMedal.medalId, 'new-best');
  assert.equal(newMedal.activityType, 'running');
  assert.equal(newMedal.durationMinutes, 48);

  // Comprobar persistencia en storage (base de datos simulada)
  const { awardedMedals: persistedMedals, personalBestRecords: persistedBests } = JSON.parse(h.storage.get(progressKey));
  assert.ok(persistedMedals.some((m) => m.trainingId === training.id && m.medalId === 'new-best'));
  assert.ok(persistedBests.some((r) => r.userId === 'u2' && r.activityType === 'running' && r.bestDurationMinutes === 48));
});

test('HU-09: No otorgar medalla si el entrenamiento no supera la marca personal histórica', () => {
  const h = harness();
  const initialMedalsCount = h.api().awardedMedals.length;
  const initialBestsCount = h.api().personalBestRecords.length;

  // u2 tiene marca histórica de 40 min en running. Registramos 35 min (menor)
  h.api().syncTraining({
    id: 'training-hu09-lower',
    userId: 'u2',
    activityType: 'running',
    durationMinutes: 35,
    activityDate: new Date(fixedNow).toISOString(),
  });

  let state = h.api();
  assert.equal(state.awardedMedals.length, initialMedalsCount, 'No debe otorgarse medalla por tiempo inferior');
  assert.equal(state.personalBestRecords.length, initialBestsCount, 'No deben añadirse récords');

  // Registramos exactamente 40 min (igual a la marca histórica, no la supera)
  h.api().syncTraining({
    id: 'training-hu09-equal',
    userId: 'u2',
    activityType: 'running',
    durationMinutes: 40,
    activityDate: new Date(fixedNow).toISOString(),
  });

  state = h.api();
  assert.equal(state.awardedMedals.length, initialMedalsCount, 'No debe otorgarse medalla por tiempo igual');
  assert.equal(state.personalBestRecords.length, initialBestsCount);
});

test('HU-09: Primer entrenamiento en una actividad otorga medalla «Primera Marca»', () => {
  const h = harness();
  // u1 no tiene marcas previas en ninguna actividad
  assert.equal(h.api().getUserPersonalBests('u1').length, 0);

  const training = {
    id: 'training-u1-first',
    userId: 'u1',
    activityType: 'cycling',
    durationMinutes: 25,
    activityDate: new Date(fixedNow).toISOString(),
  };

  h.api().syncTraining(training);
  const state = h.api();

  // Marca personal creada
  const u1Bests = state.getUserPersonalBests('u1');
  assert.equal(u1Bests.length, 1);
  assert.equal(u1Bests[0].activityType, 'cycling');
  assert.equal(u1Bests[0].bestDurationMinutes, 25);

  // Medalla «first-best» desbloqueada
  const u1Medals = state.getUserMedals('u1');
  assert.equal(u1Medals.length, 1);
  assert.equal(u1Medals[0].medalId, 'first-best');
  assert.equal(u1Medals[0].trainingId, training.id);
});

test('HU-09: Alcanzar 3 marcas personales otorga la medalla «Multi-Mejor»', () => {
  const h = harness();
  // u2 parte con 1 marca histórica en carrera (40 min).
  // Superación 1 (total 2 marcas):
  h.api().syncTraining({
    id: 'training-multi-1',
    userId: 'u2',
    activityType: 'running',
    durationMinutes: 42,
    activityDate: new Date(fixedNow + 1000).toISOString(),
  });
  assert.equal(h.api().getUserMedals('u2').at(-1).medalId, 'new-best');

  // Superación 2 (total 3 marcas -> umbral de multi-best):
  h.api().syncTraining({
    id: 'training-multi-2',
    userId: 'u2',
    activityType: 'running',
    durationMinutes: 47,
    activityDate: new Date(fixedNow + 2000).toISOString(),
  });
  const medal3 = h.api().getUserMedals('u2').at(-1);
  assert.equal(medal3.medalId, 'multi-best');

  // Superación 3 posterior (total 4 marcas): sigue otorgando new-best
  h.api().syncTraining({
    id: 'training-multi-3',
    userId: 'u2',
    activityType: 'running',
    durationMinutes: 52,
    activityDate: new Date(fixedNow + 3000).toISOString(),
  });
  const medal4 = h.api().getUserMedals('u2').at(-1);
  assert.equal(medal4.medalId, 'new-best');
});

test('HU-09: Tipos de actividad se registran y premian de forma independiente', () => {
  const h = harness();
  // u2 tiene running: 40 y walking: 30.
  // Superar walking a 35 min no debe afectar a running
  h.api().syncTraining({
    id: 'training-walking-pb',
    userId: 'u2',
    activityType: 'walking',
    durationMinutes: 35,
    activityDate: new Date(fixedNow).toISOString(),
  });

  const state = h.api();
  const walkingBests = state.getUserPersonalBests('u2').filter((r) => r.activityType === 'walking');
  const runningBests = state.getUserPersonalBests('u2').filter((r) => r.activityType === 'running');

  const latestWalking = walkingBests.reduce((b, c) => c.bestDurationMinutes > b.bestDurationMinutes ? c : b);
  const latestRunning = runningBests.reduce((b, c) => c.bestDurationMinutes > b.bestDurationMinutes ? c : b);

  assert.equal(latestWalking.bestDurationMinutes, 35);
  assert.equal(latestRunning.bestDurationMinutes, 40);

  const walkingMedal = state.getUserMedals('u2').find((m) => m.trainingId === 'training-walking-pb');
  assert.ok(walkingMedal);
  assert.equal(walkingMedal.activityType, 'walking');
});

test('HU-09: Usuarios independientes no interfieren en marcas ni medallas ajenas', () => {
  const h = harness();
  const u3InitialMedals = h.api().getUserMedals('u3').length;

  h.api().syncTraining({
    id: 'training-u1-cycle',
    userId: 'u1',
    activityType: 'cycling',
    durationMinutes: 50,
    activityDate: new Date(fixedNow).toISOString(),
  });

  // u3 tenía ciclismo 45 min
  const u3Bests = h.api().getUserPersonalBests('u3');
  assert.equal(u3Bests.find((r) => r.activityType === 'cycling').bestDurationMinutes, 45);
  assert.equal(h.api().getUserMedals('u3').length, u3InitialMedals);
});

test('HU-09: Sincronización idempotente evita medallas y marcas duplicadas', () => {
  const h = harness();
  const training = {
    id: 'training-idempotent-test',
    userId: 'u2',
    activityType: 'running',
    durationMinutes: 55,
    activityDate: new Date(fixedNow).toISOString(),
  };

  // Primera sincronización
  h.api().syncTraining(training);
  const medalsCountAfterFirst = h.api().awardedMedals.length;
  const bestsCountAfterFirst = h.api().personalBestRecords.length;

  // Segunda sincronización idéntica
  h.api().syncTraining(training);
  const state = h.api();

  assert.equal(state.awardedMedals.length, medalsCountAfterFirst, 'No debe duplicar medallas');
  assert.equal(state.personalBestRecords.length, bestsCountAfterFirst, 'No debe duplicar marcas');
});

test('HU-09: Validación descarta datos inválidos sin efectos colaterales', () => {
  const h = harness();
  const initialMedals = h.api().awardedMedals.length;
  const initialBests = h.api().personalBestRecords.length;

  for (const invalid of [
    { id: '', userId: 'u2', activityType: 'running', durationMinutes: 50, activityDate: '2026-11-03' },
    { id: 't1', userId: 'usuario-fantasma', activityType: 'running', durationMinutes: 50, activityDate: '2026-11-03' },
    { id: 't2', userId: 'u2', activityType: 'running', durationMinutes: 0, activityDate: '2026-11-03' },
    { id: 't3', userId: 'u2', activityType: 'running', durationMinutes: -10, activityDate: '2026-11-03' },
    { id: 't4', userId: 'u2', activityType: 'running', durationMinutes: 50, activityDate: 'fecha-invalida' },
  ]) {
    h.api().syncTraining(invalid);
    assert.equal(h.api().awardedMedals.length, initialMedals);
    assert.equal(h.api().personalBestRecords.length, initialBests);
  }
});

test('HU-09: assignNewMedal asigna de forma directa y evita duplicidad por entrenamiento', () => {
  const h = harness();
  const trainingId = 'manual-training-id';

  h.api().assignNewMedal('u1', 'strength', trainingId);
  const medal = h.api().getUserMedals('u1').find((m) => m.trainingId === trainingId);
  assert.ok(medal);
  assert.equal(medal.medalId, 'first-best');

  const count = h.api().awardedMedals.length;
  h.api().assignNewMedal('u1', 'strength', trainingId); // Mismo trainingId
  assert.equal(h.api().awardedMedals.length, count);
});

test('HU-09: Persistencia en base de datos restaura JSON y tolera almacenamiento bloqueado', () => {
  const bestsKey = 'healthy-life:hu09:personal-bests:v1';
  const medalsKey = 'healthy-life:hu09:awarded-medals:v1';

  const storedBests = [{ id: 'stored-pb', userId: 'u1', activityType: 'running', bestDurationMinutes: 60, achievedAt: '2026-11-01' }];
  const storedMedals = [{ id: 'stored-medal', userId: 'u1', medalId: 'first-best', trainingId: 't-stored', earnedAt: '2026-11-01' }];

  const restored = harness({
    [bestsKey]: JSON.stringify(storedBests),
    [medalsKey]: JSON.stringify(storedMedals),
  });

  assert.equal(restored.api().personalBestRecords.length, 1);
  assert.equal(restored.api().personalBestRecords[0].bestDurationMinutes, 60);
  assert.equal(restored.api().awardedMedals.length, 1);

  // Storage bloqueado
  const blocked = harness({}, { storageBlocked: true });
  assert.equal(blocked.api().personalBestRecords.length, 3); // Valores por defecto iniciales
  blocked.api().syncTraining({
    id: 'blocked-training',
    userId: 'u2',
    activityType: 'running',
    durationMinutes: 50,
    activityDate: new Date(fixedNow).toISOString(),
  });
  // Funciona en memoria
  assert.ok(blocked.api().getUserMedals('u2').some((m) => m.trainingId === 'blocked-training'));
});

test('HU-09 UI: TrainingSimulator muestra marcas históricas, medallas y mensajes', () => {
  const h = harness();
  h.as('u2'); // u2 tiene carrera: 40 min y medalla
  const render = () => h.render('src/components/TrainingSimulator.tsx', 'TrainingSimulator');

  const tree = render();
  // Comprobar que se renderiza el encabezado de marcas históricas
  const h4Elements = elements(tree, (e) => e.type === 'h4');
  assert.ok(h4Elements.some((e) => String(e.props?.children).includes('Tus marcas personales históricas')));
  assert.ok(h4Elements.some((e) => String(e.props?.children).includes('Tus medallas virtuales')));

  // Comprobar que se muestra la marca de 40 min
  const spans = elements(tree, (e) => e.type === 'span');
  assert.ok(spans.some((e) => e.props?.children === '40 min'));

  // Registrar un entrenamiento de 45 min vía el formulario del simulador
  const field = (predicate) => elements(render(), predicate)[0];
  field((e) => e.type === 'input' && e.props?.type === 'number').props.onChange({ target: { value: '45' } });
  field((e) => e.type === 'form').props.onSubmit({ preventDefault() {} });

  // El simulador conserva el resultado del entrenamiento y el aviso general anuncia la medalla.
  const result = elements(render(), (e) => typeof e.props?.children === 'string'
    && e.props.children.includes('¡Nueva marca personal!'))[0];
  assert.match(result.props.children, /45 min/);
  assert.doesNotMatch(result.props.children, /medalla/i);
  assert.equal(result.props.role, undefined);

  h.as('u3');
  assert.equal(elements(render(), (e) => e.props?.children === result.props.children).length, 0);
});

function runningTraining(id, durationMinutes, userId = 'u2') {
  return { id, userId, activityType: 'running', durationMinutes, activityDate: '2026-10-25T10:00:00Z' };
}

test('CHLS-89: una nueva medalla genera un aviso con destinatario, catálogo y fecha de generación', () => {
  const h = harness();
  const training = runningTraining('chls89-new-best', 48);
  h.as('u2').syncTraining(training);

  const state = h.api();
  const award = state.getUserMedals('u2').at(-1);
  assert.equal(award.trainingId, training.id);
  assert.equal(state.medalNotifications.length, 1);
  const [notification] = state.medalNotifications;
  assert.ok(notification.id);
  assert.equal(notification.userId, award.userId);
  assert.equal(notification.medalId, award.medalId);
  assert.equal(notification.createdAt, new Date(fixedNow).toISOString());
  assert.notEqual(notification.createdAt, award.earnedAt);
  assert.equal(state.medalConfig[notification.medalId].name, 'Nueva Marca');
  assert.equal(state.medalConfig[notification.medalId].icon, '⚡');
});

test('CHLS-89: los entrenamientos por debajo o al nivel de la marca no generan avisos', () => {
  const h = harness();
  const state = h.as('u2');
  state.syncTraining(runningTraining('chls89-lower', 35));
  state.syncTraining(runningTraining('chls89-equal', 40));

  const updated = h.api();
  assert.equal(updated.trainings.length, state.trainings.length + 2);
  assert.equal(updated.getUserMedals('u2').length, state.getUserMedals('u2').length);
  assert.equal(updated.medalNotifications.length, 0);
});

test('CHLS-89: la sincronización repetida y la asignación directa posterior dejan un solo aviso', () => {
  const h = harness({}, { replayUpdaters: true });
  const state = h.as('u2');
  const training = runningTraining('chls89-repeated', 46);
  state.syncTraining(training);
  state.syncTraining({ ...training, durationMinutes: 54 });
  state.assignNewMedal('u2', 'running', training.id);

  const updated = h.api();
  assert.equal(updated.trainings.filter((entry) => entry.id === training.id).length, 1);
  assert.equal(updated.getUserPersonalBests('u2').filter((record) => record.trainingId === training.id).length, 1);
  assert.equal(updated.getUserMedals('u2').filter((award) => award.trainingId === training.id).length, 1);
  assert.equal(updated.medalNotifications.length, 1);
});

test('CHLS-89: la asignación directa y la sincronización posterior comparten la misma concesión', () => {
  const h = harness({}, { replayUpdaters: true });
  const state = h.as('u1');
  const training = runningTraining('chls89-direct', 40, 'u1');
  state.assignNewMedal('u1', 'running', training.id);
  state.assignNewMedal('u1', 'running', training.id);
  const direct = h.api();
  assert.equal(direct.medalNotifications.length, 1);
  const [notification] = direct.medalNotifications;
  assert.equal(notification.medalId, 'first-best');

  state.syncTraining(training);

  const updated = h.api();
  assert.equal(updated.getUserMedals('u1').length, 1);
  assert.equal(updated.getUserPersonalBests('u1').length, 1);
  assert.equal(updated.medalNotifications.length, 1);
  assert.equal(updated.medalNotifications[0].id, notification.id);
});

test('CHLS-89: las medallas de inicio y las recuperadas de HU-09 no generan avisos retroactivos', () => {
  const h = harness();
  assert.ok(h.as('u2').getUserMedals('u2').length > 0);
  assert.equal(h.api().medalNotifications.length, 0);

  const training = runningTraining('chls89-legacy', 41);
  const legacyAward = { userId: 'u2', medalId: 'new-best', trainingId: training.id };
  const migrated = harness({
    'healthy-life:hu07:trainings:v1': JSON.stringify([training]),
    'healthy-life:hu09:awarded-medals:v1': JSON.stringify([legacyAward]),
  });
  const state = migrated.as('u2');
  state.syncTraining(training);
  state.assignNewMedal('u2', 'running', training.id);

  const updated = migrated.api();
  assert.equal(updated.trainings.length, 1);
  assert.equal(updated.getUserMedals('u2').length, 1);
  assert.equal(updated.medalNotifications.length, 0);
});

test('CHLS-89: el aviso pertenece al destinatario y la lista cambia con el usuario activo', () => {
  const h = harness();
  const state = h.as('u1');
  const training = runningTraining('chls89-other-user', 48);
  state.syncTraining(training);
  state.assignNewMedal('u1', 'running', training.id);
  assert.equal(h.api().medalNotifications.length, 0);

  const u2 = h.as('u2');
  assert.equal(u2.medalNotifications.length, 1);
  const [u2Notification] = u2.medalNotifications;
  assert.equal(u2Notification.userId, 'u2');

  const u3 = h.as('u3');
  assert.equal(u3.medalNotifications.length, 0);
  u3.registerTraining({ activityType: 'cycling', durationMinutes: 50, activityDate: training.activityDate });
  assert.equal(h.api().medalNotifications.length, 1);
  assert.equal(h.api().medalNotifications[0].userId, 'u3');
  assert.equal(h.as('u2').medalNotifications[0].id, u2Notification.id);
});

test('CHLS-89: se notifican Primera Marca, Nueva Marca y Multi-Mejor cuando corresponde', () => {
  const h = harness({}, { replayUpdaters: true });
  const state = h.as('u1');
  for (const duration of [30, 40, 50, 60]) {
    state.syncTraining(runningTraining(`chls89-types-${duration}`, duration, 'u1'));
  }

  const updated = h.api();
  const expected = ['first-best', 'new-best', 'multi-best', 'new-best'];
  assert.deepEqual(Array.from(updated.getUserMedals('u1'), (award) => award.medalId), expected);
  assert.deepEqual(Array.from(updated.medalNotifications, (notification) => notification.medalId), expected);
  assert.equal(new Set(updated.medalNotifications.map((notification) => notification.id)).size, expected.length);
});

test('CHLS-89: los avisos se recuperan al recargar y funcionan con el almacenamiento bloqueado', () => {
  const training = runningTraining('chls89-reload', 51);
  const h = harness();
  h.as('u2').syncTraining(training);
  const [notification] = h.api().medalNotifications;
  assert.ok(notification);

  const reloaded = harness(Object.fromEntries(h.storage));
  reloaded.as('u2').syncTraining(training);
  assert.equal(reloaded.api().medalNotifications.length, 1);
  assert.equal(reloaded.api().medalNotifications[0].id, notification.id);
  assert.equal(reloaded.api().medalNotifications[0].createdAt, notification.createdAt);

  const blocked = harness({}, { storageBlocked: true });
  blocked.as('u2').syncTraining(training);
  assert.equal(blocked.api().medalNotifications.length, 1);
});

function medalNotice(h) {
  const center = h.render('src/components/MedalNotificationCenter.tsx', 'MedalNotificationCenter');
  return elements(center, (e) => e.type?.name === 'MedalNotification')[0].props;
}

test('CHLS-90: muestra los avisos en orden y cerrar uno da paso al siguiente', () => {
  const h = harness({}, { replayUpdaters: true });
  assert.equal(medalNotice(h).medal, null);
  const user = h.as('u2');
  user.syncTraining(runningTraining('chls90-equal', 40));
  h.api();
  assert.equal(medalNotice(h).medal, null);

  for (const duration of [45, 50, 55, 60]) {
    user.syncTraining(runningTraining(`chls90-queue-${duration}`, duration));
  }
  const { medalNotifications, medalConfig } = h.api();
  assert.equal(medalNotifications.length, 4);

  for (const notification of medalNotifications) {
    const notice = medalNotice(h);
    assert.equal(notice.notificationId, notification.id);
    assert.equal(notice.medal, medalConfig[notification.medalId]);
    assert.equal(medalNotice(h).notificationId, notice.notificationId);
    notice.onDismiss();
  }

  assert.equal(medalNotice(h).medal, null);
  h.as('u1');
  h.as('u2');
  assert.equal(medalNotice(h).medal, null);
});

test('CHLS-90: descarta el historial al cargar y aísla los avisos pendientes por usuario', () => {
  const h = harness();
  h.api().syncTraining(runningTraining('chls90-old-u1', 42, 'u1'));
  h.api().syncTraining(runningTraining('chls90-old-u2', 42));
  h.api();

  const reloaded = harness(Object.fromEntries(h.storage));
  assert.equal(medalNotice(reloaded).medal, null);
  reloaded.as('u2');
  assert.equal(medalNotice(reloaded).medal, null);

  reloaded.api().syncTraining(runningTraining('chls90-new-u1', 45, 'u1'));
  reloaded.api();
  assert.equal(medalNotice(reloaded).medal, null);

  reloaded.as('u1');
  const notice = medalNotice(reloaded);
  assert.equal(notice.medal.name, 'Nueva Marca');
  assert.equal(notice.medal.icon, '⚡');
  reloaded.as('u2');
  assert.equal(medalNotice(reloaded).medal, null);
  reloaded.as('u1');
  assert.equal(medalNotice(reloaded).notificationId, notice.notificationId);
});
