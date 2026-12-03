# HU-15 — Moderación y eliminación de publicaciones (CHLS-92 y CHLS-93)

## Alcance e integración

- **CHLS-92:** comprobación de permisos de moderación por *comunidad*, no por rol global. Un administrador puede eliminar publicaciones y comentarios ajenos **solo** de las comunidades que administra. Un usuario normal no puede moderar contenido ajeno, pero sí retirar el suyo (se conserva la decisión de CHLS-94 para comentarios).
- **CHLS-93:** botón «Eliminar publicación» y confirmación; al aceptar desaparece del feed y se eliminan sus comentarios asociados, evitando registros huérfanos.
- **CHLS-94:** se incluye la implementación existente en la rama `chls-94-desarrollar-eliminacion-de-comentarios` de un compañero, sin cambiar su comportamiento. Su botón permite borrar comentarios propios o moderarlos desde la cuenta administradora.

## Pruebas manuales

1. Inicia el servicio de desarrollo: `docker compose up -d --build dev` y entra en `http://localhost:5173`.
2. En la comunidad **Vida Saludable y Nutrición**, el usuario **Daniel Marcos** (`u1`) es su administrador. Abre «Publicaciones».
3. En el post de **Ramón García** ("¿Qué desayunáis antes de entrenar?"), verifica que Daniel ve el botón **Eliminar publicación**. Pulsa **Cancelar** en el diálogo: el post debe mantenerse.
4. Repite y pulsa **Sí, eliminar publicación**: el post desaparece inmediatamente y el contador de publicaciones disminuye.
5. Recarga la página: el post debe seguir oculto, al estar la demo guardada en `localStorage`.
6. En el selector de usuario `DEV`, cambia a **Ramón García** (`u2`). Ramón **no** debe ver el botón de borrado en un post de Daniel, pero sí en los suyos. Si necesitas restaurar el post de Ramón para comprobarlo, utiliza la indicación de reinicio de abajo.
7. Con Ramón, publica un logro y escribe un comentario en otra publicación. Cambia a Daniel: debe ver las opciones de borrar tanto el post de Ramón como su comentario (CHLS-94), y poder borrar el post junto con los comentarios vinculados.
8. Confirma que el diálogo de borrado de publicaciones solicita confirmación y que la opción **Cancelar** no cambia el feed.

## Pruebas automáticas

Desde la carpeta del proyecto, con dependencias instaladas:

```bash
npm test
npm run build
```

En Docker:

```bash
docker compose exec dev npm test
docker compose exec dev npm run build
```

La prueba `scripts/test-hu15.mjs` comprueba permisos, ausencia de borrados no autorizados, eliminación en cascada, persistencia tras recargar y compatibilidad con el borrado de comentarios de CHLS-94.

## Datos de prueba y limitación de seguridad

Este proyecto es un frontend sin API de moderación. Los permisos se verifican en React para la **demo**, pero en producción deben comprobarse en el servidor con el usuario autenticado; el selector `DEV` no es una autenticación real.

Los posts y comentarios se guardan por navegador mediante:

- `healthy-life:hu15:posts:v1`
- `healthy-life:hu15:comments:v1`

Para reiniciar *solo estos datos* del prototipo, abre la consola de desarrollo del navegador en el origen `http://localhost:5173` y ejecuta:

```js
localStorage.removeItem('healthy-life:hu15:posts:v1');
localStorage.removeItem('healthy-life:hu15:comments:v1');
location.reload();
```

No elimines todo el `localStorage` si quieres conservar los datos de otras historias de usuario.
