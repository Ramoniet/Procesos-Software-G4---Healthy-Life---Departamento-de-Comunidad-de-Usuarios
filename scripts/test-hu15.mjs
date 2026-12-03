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

test('CHLS-92: el moderador solo administra su comunidad y un miembro no modera contenido ajeno', () => {
  const h = harness();
  const { canModerateCommunity, canDeletePost, canDeleteComment } = h.load('src/utils/moderationPermissions.ts');
  const [c1] = h.api().communities;
  const [post1, post2] = h.api().posts;
  assert.equal(canModerateCommunity(c1, 'u1'), true);
  assert.equal(canModerateCommunity(c1, 'u2'), false);
  assert.equal(canModerateCommunity({ ...c1, adminId: 'u2' }, 'u1'), false);
  assert.equal(canDeletePost(post2, 'u1', true), true);
  assert.equal(canDeletePost(post1, 'u2', false), false);
  assert.equal(canDeletePost(post2, 'u2', false), true); // propio contenido
  assert.equal(canDeleteComment({ id: 'm', postId: 'p1', authorId: 'u2', content: 'c', createdAt: '' }, 'u1', true), true);
  assert.equal(canDeleteComment({ id: 'm', postId: 'p1', authorId: 'u2', content: 'c', createdAt: '' }, 'u3', false), false);
});

test('CHLS-93: un usuario no puede eliminar publicaciones ajenas y el admin sí', () => {
  const h = harness();
  h.as('u2').deletePost('p1');
  assert.equal(h.api().posts.some((post) => post.id === 'p1'), true);
  h.as('u4').deletePost('p2');
  assert.equal(h.api().posts.some((post) => post.id === 'p2'), true);
  h.as('u1').deletePost('p2');
  assert.equal(h.api().posts.some((post) => post.id === 'p2'), false);
  assert.equal(h.api().posts.some((post) => post.id === 'p1'), true);
});

test('CHLS-93: al borrar una publicación desaparecen sus comentarios, también tras recargar', () => {
  const h = harness();
  h.as('u2').createComment('p1', 'Uno');
  h.as('u1').createComment('p1', 'Dos');
  h.as('u2').createComment('p2', 'Otro post');
  assert.equal(h.api().comments.length, 3);
  h.as('u1').deletePost('p1');
  assert.equal(h.api().comments.filter((c) => c.postId === 'p1').length, 0);
  assert.equal(h.api().comments.filter((c) => c.postId === 'p2').length, 1);
  assert.equal(h.api().posts.some((p) => p.id === 'p1'), false);
  const reloaded = harness(Object.fromEntries(h.storage));
  assert.equal(reloaded.api().posts.some((p) => p.id === 'p1'), false);
  assert.equal(reloaded.api().comments.filter((c) => c.postId === 'p1').length, 0);
});

test('CHLS-94: mantiene eliminación de comentarios con permisos de autor o admin', () => {
  const h = harness();
  h.as('u2').createComment('p1', 'Moderable');
  const commentId = h.api().comments.at(-1).id;
  h.as('u3').deleteComment(commentId);
  assert.equal(h.api().comments.some((c) => c.id === commentId), true);
  h.as('u1').deleteComment(commentId);
  assert.equal(h.api().comments.some((c) => c.id === commentId), false);
});

test('CHLS-93: eliminar una publicación inexistente es una operación segura', () => {
  const h = harness();
  const before = h.api().posts.length;
  h.as('u1').deletePost('no-existe');
  assert.equal(h.api().posts.length, before);
});


test('CHLS-92: el botón de publicación solo aparece a moderadores y autores', () => {
  const h = harness();
  const PostCard = h.load('src/components/PostCard.tsx').PostCard;
  const post = h.api().posts.find((item) => item.id === 'p1');
  const users = h.api().users;
  function collectButtons(node) {
    if (!node || typeof node !== 'object') return [];
    if (Array.isArray(node)) return node.flatMap(collectButtons);
    return [...(node.type === 'button' ? [node] : []), ...collectButtons(node.props?.children)];
  }
  function hasDeleteButton(userId, isCommunityAdmin) {
    const tree = PostCard({
      post, users, comments: [], currentUserId: userId, isCommunityAdmin,
      canComment: true, onCreateComment() {}, onDeletePost() {}, onDeleteComment() {},
    });
    return collectButtons(tree).some((button) => button.props?.['aria-label'] === `Eliminar publicación: ${post.title}`);
  }
  assert.equal(hasDeleteButton('u1', true), true);
  assert.equal(hasDeleteButton('u2', false), false);
  assert.equal(hasDeleteButton('u1', false), true); // el propio autor
});
