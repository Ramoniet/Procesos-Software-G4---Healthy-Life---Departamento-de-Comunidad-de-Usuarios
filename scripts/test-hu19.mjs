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

// Copia al realm del test: los arrays creados dentro de vm tienen otro prototipo.
const friendsOf = (h, userId) => [...h.api().users.find((u) => u.id === userId).friendIds];

// Crea una amistad con el flujo real: solicitud + aceptación.
function befriend(h, senderId, receiverId) {
  h.as(senderId).sendFriendRequest(receiverId);
  const request = h.api().friendRequests.find((r) => r.senderId === senderId && r.receiverId === receiverId);
  assert.ok(request, 'La solicitud de amistad debería existir');
  h.as(receiverId).acceptFriendRequest(request.id);
  assert.ok(friendsOf(h, senderId).includes(receiverId));
  assert.ok(friendsOf(h, receiverId).includes(senderId));
}

test('CHLS-105: eliminar a un amigo quita la amistad en ambos perfiles', () => {
  const h = harness();
  befriend(h, 'u1', 'u2');
  h.as('u1').removeFriend('u2');
  assert.deepEqual(friendsOf(h, 'u1'), []);
  assert.deepEqual(friendsOf(h, 'u2'), []);
});

test('CHLS-105: no hace nada si los usuarios no eran amigos', () => {
  const h = harness();
  befriend(h, 'u1', 'u2');
  const before = h.api().users;
  h.as('u3').removeFriend('u1');
  assert.deepEqual(h.api().users, before);
  assert.deepEqual(friendsOf(h, 'u1'), ['u2']);
  assert.deepEqual(friendsOf(h, 'u3'), []);
});

test('CHLS-105: eliminar una amistad no afecta a terceros', () => {
  const h = harness();
  befriend(h, 'u1', 'u2');
  befriend(h, 'u1', 'u3');
  befriend(h, 'u3', 'u4');
  h.as('u2').removeFriend('u1');
  assert.deepEqual(friendsOf(h, 'u1'), ['u3']);
  assert.deepEqual(friendsOf(h, 'u2'), []);
  assert.deepEqual(friendsOf(h, 'u3'), ['u1', 'u4']);
  assert.deepEqual(friendsOf(h, 'u4'), ['u3']);
});
