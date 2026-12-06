import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';
import { test } from 'node:test';
import ts from 'typescript';

// Ejecuta el código real con estado de hooks y localStorage simulados.
// Comprueba el servicio de medallas de HU-10 (lógica de negocio y componentes UI).
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const fixedNow = new Date(2026, 10, 2, 12).getTime();
const compiled = new Map();

function harness() {
  const modules = new Map();
  const states = new Map();
  const storage = new Map();
  let hooks;
  let cursor;
  let effects;
  let routeParams = {};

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
        slots[index] = typeof next === 'function' ? next(slots[index]) : next;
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
      if (specifier === 'react-router-dom') {
        return { Link: 'a', useParams: () => routeParams, useNavigate: () => () => {} };
      }
      assert.ok(specifier.startsWith('.'), `Import no previsto: ${specifier}`);
      return load(resolve(dirname(filename), specifier));
    };
    new Script(`(function(require, module, exports) { ${compiled.get(filename)}\n})`, {
      filename,
    }).runInNewContext({
      Date: FixedDate,
      window: { localStorage: {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => storage.set(key, value),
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
    /** Simula la ruta activa para los componentes que usan `useParams`. */
    setRoute(params) { routeParams = params; },
  };
}

// Los módulos se ejecutan en contextos aislados: se normaliza a objetos de este
// ámbito para poder compararlos con deepStrictEqual.
function plain(value) {
  return JSON.parse(JSON.stringify(value));
}

function service() {
  return harness().load('src/services/medalService.ts');
}

test('HU-10: el servicio recupera las medallas del usuario resueltas contra el catálogo', () => {
  const h = harness();
  const { getMedalsByUser } = service();
  const state = h.api();

  const medals = getMedalsByUser('u2', state.awardedMedals, state.medalConfig);
  assert.equal(medals.length, 2); // Concesiones iniciales de Ramón en HU-09

  // Orden de más reciente a más antigua
  assert.equal(medals[0].award.trainingId, 'a2');
  assert.equal(medals[1].award.trainingId, 'a1');

  for (const medal of medals) {
    assert.equal(medal.name, 'Primera Marca');
    assert.equal(medal.description, 'Tu primera marca personal desbloqueada');
    assert.equal(medal.icon, '🥇');
    assert.equal(medal.medalId, 'first-best');
    assert.ok(medal.earnedAt);
    assert.equal(medal.award.userId, 'u2');
  }
  assert.equal(medals[0].activityType, 'walking');
  assert.equal(medals[0].durationMinutes, 30);
  assert.equal(medals[1].activityType, 'running');
  assert.equal(medals[1].durationMinutes, 40);
});

test('HU-10: solo se recuperan las medallas del usuario solicitado', () => {
  const h = harness();
  const { getMedalsByUser } = service();
  const state = h.api();

  assert.equal(getMedalsByUser('u1', state.awardedMedals, state.medalConfig).length, 0);
  assert.equal(getMedalsByUser('u4', state.awardedMedals, state.medalConfig).length, 0);
  assert.equal(getMedalsByUser('inexistente', state.awardedMedals, state.medalConfig).length, 0);

  const u3 = getMedalsByUser('u3', state.awardedMedals, state.medalConfig);
  assert.equal(u3.length, 1);
  assert.equal(u3[0].activityType, 'cycling');
  assert.equal(u3[0].durationMinutes, 45);
});

test('HU-10: medallas desconocidas o sin fecha se conservan y quedan al final', () => {
  const { getMedalsByUser } = service();
  const config = { 'first-best': { name: 'Primera Marca', description: 'desc', icon: '🥇' } };
  const awardedMedals = [
    { userId: 'u9', medalId: 'sin-fecha', trainingId: 't1' },
    { userId: 'u9', medalId: 'medalla-rara', trainingId: 't2', earnedAt: 'no-es-fecha' },
    { userId: 'u9', medalId: 'first-best', trainingId: 't3', earnedAt: '2026-10-05T00:00:00Z' },
    { userId: 'u8', medalId: 'first-best', trainingId: 'otro' },
  ];

  const medals = getMedalsByUser('u9', awardedMedals, config);
  assert.deepEqual(plain(medals.map((medal) => medal.medalId)), ['first-best', 'sin-fecha', 'medalla-rara']);
  assert.equal(medals[0].name, 'Primera Marca');
  assert.equal(medals[1].name, 'sin-fecha');
  assert.equal(medals[1].icon, '🏅');
  assert.equal(medals[1].description, '');
});

test('HU-10: el resumen refleja medallas ganadas, tipos desbloqueados y tamaño del catálogo', () => {
  const h = harness();
  const { getMedalSummary } = service();
  const state = h.api();

  const ramon = getMedalSummary('u2', state.awardedMedals, state.medalConfig);
  assert.deepEqual(plain(ramon), { earned: 2, unlockedTypes: 1, catalogSize: 3 });

  const laura = getMedalSummary('u3', state.awardedMedals, state.medalConfig);
  assert.deepEqual(plain(laura), { earned: 1, unlockedTypes: 1, catalogSize: 3 });

  const sinMedallas = getMedalSummary('u1', state.awardedMedals, state.medalConfig);
  assert.deepEqual(plain(sinMedallas), { earned: 0, unlockedTypes: 0, catalogSize: 3 });

  // Al desbloquear una medalla de otro tipo suben las medallas y los tipos
  h.api().syncTraining({
    id: 'training-hu10-summary',
    userId: 'u1',
    activityType: 'running',
    durationMinutes: 45,
    activityDate: new Date(fixedNow).toISOString(),
  });
  const updated = getMedalSummary('u1', h.api().awardedMedals, h.api().medalConfig);
  assert.deepEqual(plain(updated), { earned: 1, unlockedTypes: 1, catalogSize: 3 });
});

test('HU-10: el catálogo informa de medallas desbloqueadas y pendientes por usuario', () => {
  const h = harness();
  const { getMedalCatalog } = service();
  const state = h.api();

  const catalog = getMedalCatalog('u2', state.awardedMedals, state.medalConfig);
  assert.deepEqual(plain(catalog.map((entry) => entry.medalId)), ['first-best', 'new-best', 'multi-best']);
  assert.equal(catalog[0].unlocked, true);
  assert.equal(catalog[0].earnedCount, 2);
  assert.equal(catalog[0].icon, '🥇');
  assert.equal(catalog[1].unlocked, false);
  assert.equal(catalog[1].earnedCount, 0);
  assert.equal(catalog[1].name, 'Nueva Marca');
  assert.equal(catalog[2].threshold, 3);
  assert.equal(catalog[2].icon, '🏆');

  const pendientes = getMedalCatalog('u4', state.awardedMedals, state.medalConfig);
  assert.equal(pendientes.every((entry) => !entry.unlocked && entry.earnedCount === 0), true);
});

test('HU-10: el servicio no muta los datos de entrada y responde a medallas nuevas', () => {
  const h = harness();
  const { getMedalsByUser } = service();
  const before = JSON.parse(JSON.stringify(h.api().awardedMedals));

  const first = getMedalsByUser('u1', h.api().awardedMedals, h.api().medalConfig);
  assert.equal(first.length, 0);
  assert.deepEqual(JSON.parse(JSON.stringify(h.api().awardedMedals)), before);

  h.api().syncTraining({
    id: 'training-hu10-first',
    userId: 'u1',
    activityType: 'cycling',
    durationMinutes: 30,
    activityDate: new Date(fixedNow).toISOString(),
  });

  const after = getMedalsByUser('u1', h.api().awardedMedals, h.api().medalConfig);
  assert.equal(after.length, 1);
  assert.equal(after[0].medalId, 'first-best');
  assert.equal(after[0].earnedAt, new Date(fixedNow).toISOString());
});
