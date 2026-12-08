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

function elements(tree, predicate) {
  if (Array.isArray(tree)) return tree.flatMap((item) => elements(item, predicate));
  if (!tree || typeof tree !== 'object') return [];
  return [...(predicate(tree) ? [tree] : []), ...elements(tree.props?.children, predicate)];
}

function textOf(tree, type) {
  return elements(tree, (e) => e.type === type).map((e) => String(e.props?.children));
}

// Texto visible completo de un árbol JSX (equivale a textContent en el DOM).
function textContent(node) {
  if (Array.isArray(node)) return node.map(textContent).join('');
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'object') return textContent(node.props?.children);
  return String(node);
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

test('HU-10 UI: MedalsSection muestra las medallas obtenidas con su actividad y fecha', () => {
  const h = harness();
  h.as('u2');
  const tree = h.render('src/components/MedalsSection.tsx', 'MedalsSection', { userId: 'u2' });
  const visible = textContent(tree);

  // Dos concesiones iniciales de Ramón (HU-09) con la información resuelta
  const obtained = elements(tree, (e) => e.props?.['aria-label'] === 'Medallas obtenidas')[0];
  assert.equal(elements(obtained, (e) => e.type === 'li').length, 2);
  assert.ok(visible.includes('Logros conseguidos por Ramón García'));
  assert.ok(visible.includes('Primera Marca'));

  assert.ok(visible.includes('Carrera · 40 min'), 'Debe mostrarse la actividad y la duración');
  assert.ok(visible.includes(new Date('2026-10-12T08:00:00Z').toLocaleDateString('es-ES')));
  assert.ok(visible.includes('Caminata · 30 min'));

  const counter = elements(tree, (e) => e.type === 'span')
    .find((e) => String(e.props?.children) === '2 obtenidas');
  assert.ok(counter, 'La cabecera informa del número de medallas obtenidas');
});

test('HU-10 UI: MedalsSection informa cuando el perfil todavía no tiene medallas', () => {
  const h = harness();
  const tree = h.render('src/components/MedalsSection.tsx', 'MedalsSection', { userId: 'u1' });
  const visible = textContent(tree);

  assert.equal(elements(tree, (e) => e.props?.['aria-label'] === 'Medallas obtenidas').length, 0);
  assert.ok(visible.includes('Todavía no hay medallas en este perfil'));
  assert.ok(visible.includes('Logros conseguidos por Daniel Marcos'));
});

test('HU-10 UI: el resumen informa del progreso y el catálogo muestra las medallas pendientes', () => {
  const h = harness();
  const tree = h.render('src/components/MedalsSection.tsx', 'MedalsSection', { userId: 'u2' });
  const visible = textContent(tree);

  // Ramón tiene 1 de los 3 tipos del catálogo desbloqueado
  const bar = elements(tree, (e) => e.props?.role === 'progressbar')[0];
  assert.ok(bar, 'La sección muestra la barra de progreso del catálogo');
  assert.equal(bar.props['aria-valuemax'], 3);
  assert.equal(bar.props['aria-valuenow'], 1);
  assert.equal(bar.props['aria-label'], 'Progreso de medallas desbloqueadas');
  assert.ok(visible.includes('1 / 3'));
  assert.ok(visible.includes('1 de 3 desbloqueadas'));

  const catalog = elements(tree, (e) => e.props?.['aria-label'] === 'Catálogo de medallas')[0];
  assert.equal(elements(catalog, (e) => e.type === 'li').length, 3);
  assert.ok(visible.includes('✓ Desbloqueada'));
  assert.ok(visible.includes('🔒 Pendiente'));

  // La «Primera Marca» se consiguió dos veces: se indica la repetición
  assert.ok(visible.includes('×2 conseguidas'));
  assert.ok(visible.includes('×2'));
});

test('HU-10 UI: el perfil propio muestra los datos, las medallas y el acceso a otros perfiles', () => {
  const h = harness();
  const tree = h.render('src/pages/ProfilePage.tsx', 'ProfilePage');

  assert.ok(textOf(tree, 'h1').includes('Perfil de usuario'));
  assert.ok(textOf(tree, 'h2').includes('Daniel Marcos'));
  assert.ok(textOf(tree, 'span').some((text) => text.includes('Admin')));
  assert.ok(textOf(tree, 'span').some((text) => text.includes('Tú')));
  assert.ok(textOf(tree, 'span').some((text) => text.includes('0 medallas')));

  // Cada usuario es un enlace para que otros puedan consultar su perfil
  const profileLinks = elements(tree, (e) => e.type === 'a' && String(e.props?.to ?? '').startsWith('/perfil/'));
  assert.equal(profileLinks.length, h.api().users.length);
  assert.ok(profileLinks.some((link) => link.props.to === '/perfil/u2'));

  // La sección de medallas del perfil se integra en la página
  assert.equal(elements(tree, (e) => e.type?.name === 'MedalsSection').length, 1);
});

test('HU-10 UI: cualquier usuario puede consultar el perfil y las medallas de otro miembro', () => {
  const h = harness();
  h.setRoute({ userId: 'u2' });
  const tree = h.render('src/pages/ProfilePage.tsx', 'ProfilePage');

  assert.ok(textOf(tree, 'h2').includes('Ramón García'));
  assert.ok(textOf(tree, 'span').some((text) => text.includes('2 medallas')));
  assert.equal(
    textOf(tree, 'span').some((text) => text.trim() === 'Tú'),
    false,
    'No se marca como perfil propio',
  );

  // La sección recibe el usuario consultado (sus medallas se prueban aparte)
  const section = elements(tree, (e) => e.type?.name === 'MedalsSection')[0];
  assert.equal(section.props.userId, 'u2');
});

test('HU-10 UI: un identificador desconocido muestra el aviso de perfil inexistente', () => {
  const h = harness();
  h.setRoute({ userId: 'no-existe' });
  const tree = h.render('src/pages/ProfilePage.tsx', 'ProfilePage');

  assert.ok(textOf(tree, 'p').some((text) => text.includes('No se encontró el perfil solicitado')));
  assert.equal(elements(tree, (e) => e.type?.name === 'MedalsSection').length, 0);
  assert.ok(elements(tree, (e) => e.type === 'a').some((link) => link.props.to === '/perfil'));
});

test('HU-10 UI: la tarjeta del perfil en la cabecera enlaza al perfil con sus medallas', () => {
  const h = harness();
  h.as('u2');
  const tree = h.render('src/shared/components/UserProfile.tsx', 'UserProfile');

  const link = elements(tree, (e) => e.type === 'a')[0];
  assert.equal(link.props.to, '/perfil');
  assert.equal(link.props.title, 'Ver mi perfil y mis medallas');
  assert.ok(
    elements(tree, (e) => e.props?.title === '2 medallas ganadas').length === 1,
    'La insignia de la cabecera sigue informando del total de medallas',
  );
});

test('HU-10 UI: el simulador muestra la fecha de obtención y las medallas repetidas', () => {
  const h = harness();
  h.as('u2');
  const tree = h.render('src/components/TrainingSimulator.tsx', 'TrainingSimulator');
  const visible = textContent(tree);

  assert.ok(visible.includes('Tus medallas virtuales desbloqueadas (2)'));
  assert.ok(visible.includes('×2'), 'La medalla repetida indica cuántas veces se ha conseguido');
  assert.ok(visible.includes('Obtenida'));
  assert.ok(visible.includes(new Date('2026-10-14T09:30:00Z').toLocaleDateString('es-ES')));
  assert.ok(visible.includes('Carrera · 40 min'));
});
