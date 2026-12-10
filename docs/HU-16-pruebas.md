# HU-16 — Gestionar y expulsar miembros de la comunidad (CHLS-99)

Plan y casos de prueba funcionales de la HU-16. Cubre las subtareas ya integradas en `main`:

- **CHLS-96:** interfaz de gestión de miembros (pestaña «Miembros», buscador, filtro por rol y botón «Expulsar miembro»).
- **CHLS-97:** expulsión (`removeMember` en `AppContext`): quita al usuario de `memberIds`, descuenta el contador y lo añade a `bannedUserIds`.
- **CHLS-98:** restricción de acceso a expulsados (`isBanned` en `CommunityPage`/`CommunityHeader`, y comprobaciones en `requestJoin` y `acceptJoinRequest`).

## Datos de partida (`src/data`)

| Comunidad | Administrador | Miembros |
|---|---|---|
| c1 «Vida Saludable y Nutrición» | Daniel Marcos (`u1`) | `u1`, `u2` |
| c2 «Hábitos Saludables URJC» | Daniel Marcos (`u1`) | `u1`, `u2`, `u3` |

Otros usuarios: Ramón García (`u2`), Laura Pérez (`u3`), Lucille Pacheco (`u4`, no es miembro de ninguna). El usuario activo se cambia con el selector `DEV` de la cabecera.

## Preparación

1. `docker compose up -d --build dev` y abrir `http://localhost:5173` (o `npm run dev`).
2. Partir de un estado limpio: recargar la página, porque las comunidades se guardan en memoria (ver caso P-10).

## Casos de prueba manuales

Rellena la columna **Resultado** con ✅ / ❌ al ejecutar cada caso, y anota en «Observaciones» cualquier diferencia.

| ID | Usuario activo | Pasos | Resultado esperado | Resultado | Observaciones |
|---|---|---|---|---|---|
| P-01 | Daniel (admin) | Entrar en c2 y abrir la pestaña **Miembros** | Ve a los miembros y el botón **Expulsar miembro** en Ramón y Laura, no en sí mismo | ✅ | |
| P-02 | Daniel | En Laura, pulsar **Expulsar miembro** y luego **Cancelar** en el diálogo | Laura sigue en la lista; el contador no cambia | ✅ | |
| P-03 | Daniel | Repetir y pulsar **Sí, expulsar** | Laura desaparece de la lista, el contador baja en 1 y aparece el aviso «Laura Pérez ha sido expulsado de la comunidad y ya no puede participar en ella.» | ✅ | |
| P-04 | Laura | Cambiar a Laura y entrar en c2 | En la cabecera ve «Has sido expulsado de esta comunidad. No puedes volver a solicitar el acceso.» | ✅ | |
| P-05 | Laura | Buscar el botón de solicitar unirse en c2 | No existe el botón; no puede enviar solicitud | ✅ | |
| P-06 | Ramón (no admin) | Entrar en c2 → **Miembros** | No ve «Acciones de moderación» ni el botón **Expulsar miembro** | ✅ | |
| P-07 | Daniel | En **Miembros**, comprobar su propia fila y la del administrador | No hay botón de expulsión sobre sí mismo ni sobre el administrador | ✅ | |
| P-08 | Daniel | Expulsar a Ramón de c2 y entrar en c1 | Ramón sigue siendo miembro de c1: la expulsión es solo de la comunidad donde se hace | ✅ | |
| P-09 | Daniel | En c2, buscar a un miembro por nombre y filtrar por rol «Miembro» antes de expulsar | El buscador y el filtro funcionan y la expulsión se aplica al miembro correcto | ✅ | |
| P-10 | Daniel | Tras expulsar a alguien, **recargar la página** | **A comprobar:** `communities` se guarda con `useState` (sin `localStorage`), así que la expulsión se pierde al recargar. Registrarlo como limitación del prototipo | ✅ | Al recargar vuelven los miembros expulsados: limitación del prototipo (sin persistencia), no es un fallo |

## Pruebas de lógica (revisión de código)

Casos que no se pueden provocar desde la interfaz. Están automatizados en `scripts/test-hu16.mjs`:

| ID | Función | Condición | Comportamiento esperado según el código |
|---|---|---|---|
| L-01 | `removeMember` | Quien llama no es el administrador de la comunidad | No hace nada |
| L-02 | `removeMember` | Se intenta expulsar al administrador, o a alguien que no es miembro | No hace nada |
| L-03 | `removeMember` | Expulsar dos veces a la misma persona | No duplica el id en `bannedUserIds` |
| L-04 | `requestJoin` | El usuario está en `bannedUserIds` | Rechaza la solicitud |
| L-05 | `acceptJoinRequest` | El usuario solicitante está en `bannedUserIds` | Rechaza la aceptación |
| L-06 | `joinCommunity` | El usuario está en `bannedUserIds` | No lo añade. **Corregido en CHLS-99:** antes no comprobaba el baneo (lo detectó la prueba automática). No era alcanzable desde la interfaz porque ningún componente usa `joinCommunity` |

## Pruebas automáticas

```bash
npm test
npm run build
```

`scripts/test-hu16.mjs` sigue el mismo patrón que `test-hu15.mjs` y cubre L-01 a L-06 sobre el `AppContext` real, además de la parte lógica de P-03 (expulsión, contador y baneo) y P-08 (la expulsión solo afecta a una comunidad).

Resultado: `npm test` → 66/66 ✅ · `npm run build` → ✅

## Limitación de seguridad

El prototipo es solo frontend: los permisos se comprueban en React y el selector `DEV` no es autenticación real. En producción, la expulsión y el bloqueo de acceso deben validarse en el servidor.
