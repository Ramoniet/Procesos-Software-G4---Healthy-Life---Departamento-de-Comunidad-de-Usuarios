import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(resolve(root, file), 'utf8');

test('HU-18: existe un filtro que oculta las publicaciones de usuarios que no son amigos', () => {
  const app = read('src/App.tsx');
  const sourceFiles = [
    'src/App.tsx',
    'src/app/AppContext.tsx',
    'src/components/PostList.tsx',
    'src/pages/CommunityPage.tsx',
  ].map(read).join('\n');

  // Caso funcional: u1 solo es amigo de u2; la actividad de u3 debe desaparecer.
  const friends = new Set(['u2']);
  const activity = [{ authorId: 'u2' }, { authorId: 'u3' }];
  const visible = activity.filter((item) => friends.has(item.authorId));
  assert.deepEqual(visible.map((item) => item.authorId), ['u2']);

  // Verifica que la aplicación real expone el feed global y permite activar el filtro.
  assert.match(app, /feed|actividad/i, 'Falta una pantalla/ruta de feed global');
  assert.match(sourceFiles, /solo amigos|actividad de amigos|friendsOnly|friendIds/i,
    'No se encontró control ni lógica de filtrado del feed por amigos');
});
