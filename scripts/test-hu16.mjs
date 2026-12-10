import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';
import { test } from 'node:test';
import ts from 'typescript';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// Prueba el AppContext real, sin instalar un navegador, con React y localStorage simulados.
function harness(initialStorage = {}) {
  const storage = new Map(Object.entries(initialStorage));
  const modules = new Map();
  const states = new Map();
  let hooks = [];
  let cursor = 0;
  let effects = [];

  const react = {
    createContext(value) {
      const context = { value };
      context.Provider = { context };
      return context;
    },
    useContext(context) { return context.value; },
    useState(initial) {
      const slot = cursor++;
      if (!(slot in hooks)) hooks[slot] = typeof initial === 'function' ? initial() : initial;
      return [hooks[slot], (value) => {
        hooks[slot] = typeof value === 'function' ? value(hooks[slot]) : value;
      }];
    },
    useEffect(effect) { effects.push(effect); },
  };

  function load(filename) {
    if (modules.has(filename)) return modules.get(filename).exports;
    const mod = { exports: {} };
    modules.set(filename, mod);
    if (filename.endsWith('.json')) {
      mod.exports = JSON.parse(readFileSync(filename, 'utf8'));
      return mod.exports;
    }
    const code = ts.transpileModule(readFileSync(filename, 'utf8'), {
      fileName: filename,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2023,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    }).outputText;
    const require = (specifier) => {
      if (specifier === 'react') return react;
      if (specifier === 'react/jsx-runtime') return { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) };
      assert.ok(specifier.startsWith('.'), `Import inesperado: ${specifier}`);
      return load(resolve(dirname(filename), specifier));
    };
    new Script(`(function(require,module,exports) { ${code}\n})`, { filename })
      .runInNewContext({ window: { localStorage: {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => storage.set(key, value),
      } } })(require, mod, mod.exports);
    return mod.exports;
  }
  const provider = load(resolve(root, 'src/app/AppContext.tsx')).AppProvider;
  function api() {
    if (!states.has('AppProvider')) states.set('AppProvider', []);
    hooks = states.get('AppProvider');
    cursor = 0;
    effects = [];
    const tree = provider({ children: null });
    tree.type.context.value = tree.props.value;
    effects.forEach((effect) => effect());
    return tree.props.value;
  }
  api();
  return { api, storage, as(userId) { api().switchUser(userId); return api(); }, load: (relative) => load(resolve(root, relative)) };
}

// JSON evita fallos de deepEqual con arrays creados en otro contexto vm.
const community = (h, id) => JSON.parse(JSON.stringify(h.api().communities.find((c) => c.id === id)));

test('CHLS-97 (P-03): el admin expulsa a un miembro, baja el contador y queda baneado', () => {
  const h = harness();
  h.as('u1').removeMember('c2', 'u3');
  const c2 = community(h, 'c2');
  assert.deepEqual(c2.memberIds, ['u1', 'u2']);
  assert.equal(c2.members, 2);
  assert.deepEqual(c2.bannedUserIds, ['u3']);
});

test('CHLS-97 (L-01): quien no es admin no puede expulsar', () => {
  const h = harness();
  h.as('u2').removeMember('c2', 'u3');
  const c2 = community(h, 'c2');
  assert.deepEqual(c2.memberIds, ['u1', 'u2', 'u3']);
  assert.equal(c2.members, 3);
  assert.deepEqual(c2.bannedUserIds, []);
});

test('CHLS-97 (L-02): no se expulsa al admin ni a quien no es miembro', () => {
  const h = harness();
  h.as('u1').removeMember('c2', 'u1');
  h.as('u1').removeMember('c2', 'u4');
  h.as('u1').removeMember('no-existe', 'u2');
  const c2 = community(h, 'c2');
  assert.deepEqual(c2.memberIds, ['u1', 'u2', 'u3']);
  assert.equal(c2.members, 3);
  assert.deepEqual(c2.bannedUserIds, []);
});

test('CHLS-97 (L-03): expulsar dos veces no duplica ni descuenta de más', () => {
  const h = harness();
  h.as('u1').removeMember('c2', 'u3');
  h.as('u1').removeMember('c2', 'u3');
  const c2 = community(h, 'c2');
  assert.deepEqual(c2.bannedUserIds, ['u3']);
  assert.equal(c2.members, 2);
});

test('CHLS-97 (P-08): la expulsión solo afecta a la comunidad donde se hace', () => {
  const h = harness();
  h.as('u1').removeMember('c2', 'u2');
  const c1 = community(h, 'c1');
  assert.deepEqual(c1.memberIds, ['u1', 'u2']);
  assert.deepEqual(c1.bannedUserIds, []);
});

test('CHLS-98 (L-04): un expulsado no puede volver a solicitar unirse', () => {
  const h = harness();
  h.as('u1').removeMember('c2', 'u3');
  const before = h.api().joinRequests.length;
  h.as('u3').requestJoin('c2');
  assert.equal(h.api().joinRequests.length, before);
  // Control: un usuario no expulsado sí puede solicitarlo
  h.as('u4').requestJoin('c2');
  assert.equal(h.api().joinRequests.length, before + 1);
});

test('CHLS-98 (L-05): el admin no puede aceptar la solicitud de un expulsado', () => {
  const h = harness();
  h.as('u1').removeMember('c2', 'u3');
  h.as('u1').acceptJoinRequest('jr-falsa', 'c2', 'u3');
  const c2 = community(h, 'c2');
  assert.equal(c2.memberIds.includes('u3'), false);
  assert.equal(c2.members, 2);
});

test('CHLS-98 (L-06): un expulsado no puede entrar con joinCommunity', () => {
  const h = harness();
  h.as('u1').removeMember('c2', 'u3');
  h.as('u3').joinCommunity('c2');
  const c2 = community(h, 'c2');
  assert.equal(c2.memberIds.includes('u3'), false);
  assert.equal(c2.members, 2);
});
