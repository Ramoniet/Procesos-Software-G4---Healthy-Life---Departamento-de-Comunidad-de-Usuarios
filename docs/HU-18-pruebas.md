# HU-18 — Filtrar el feed por actividad de amigos

## Criterio de aceptación

Desde el feed global, al activar el filtro de amigos solo deben mostrarse
publicaciones y logros de usuarios añadidos como amigos.

## Prueba funcional

El caso de datos de prueba considera al usuario `u1` amigo de `u2`, pero no de
`u3`. Al aplicar el filtro a actividad de ambos, debe quedar únicamente la
actividad de `u2`. La prueba automatizada también comprueba que la aplicación
ofrezca una vista de feed global y el control/lógica necesarios para activar el
filtro.

Ejecutar desde la raíz:

```bash
npm test
```

## Resultado en esta rama

**No superada (funcionalidad no implementada).** La prueba de filtrado aislada
comprueba el resultado esperado, pero las comprobaciones sobre la aplicación
fallan: `src/App.tsx` no define una ruta/pantalla de feed global y no hay
control ni lógica de filtrado por amigos. `PostList` recibe los posts que le
entregan y los presenta sin filtrar. La rama dispone de `friendIds` en el
modelo de usuario, pero no los utiliza para filtrar publicaciones.

La prueba se mantiene fallida intencionadamente para señalar el incumplimiento
del criterio de aceptación; no se ha modificado la aplicación para introducir
la funcionalidad fuera del alcance de realizar las pruebas.
