# HU-11 — Notificación de nueva medalla conseguida (`CHLS-91`)

## Criterio de aceptación y alcance funcional

Dado un usuario registrado en la plataforma, cuando cumple los requisitos establecidos para desbloquear una nueva medalla (por participación en retos, publicaciones o actividad física), el sistema genera automáticamente una notificación y se la muestra de forma clara e inmediata sin duplicados ni fugas hacia otros usuarios.

- **Subtarea documental y de QA:** `CHLS-91` — Realizar pruebas funcionales.
- **Dependencias funcionales pendientes de integración:**
  - `CHLS-88`: Diseñar la notificación de nueva medalla.
  - `CHLS-89`: Implementar generación automática de la notificación.
  - `CHLS-90`: Mostrar la notificación al usuario.
- **Estado actual:** Las subtareas `CHLS-88`, `CHLS-89` y `CHLS-90` aún no están integradas en el código fuente, por lo que los casos funcionales quedan especificados y trazados para su ejecución en cuanto se fusionen dichas ramas.

## Preparación del entorno

- Rama de trabajo: `chls-91-realizar-pruebas-funcionales` (ramificada desde `chls-17-hu-11-notificacion-de-nueva-medalla-conseguida`).
- Arranque del entorno en local:
  ```bash
  docker compose up -d --build dev
  ```
  O directamente mediante Vite:
  ```bash
  npm run dev
  ```
- Abrir en el navegador `http://localhost:5173/` y utilizar el selector **UserSwitcher (`DEV`)** de la cabecera para alternar entre **Daniel Marcos (`u1`)**, **Ramón García (`u2`)**, **Laura Pérez (`u3`)** y **Lucille Pacheco (`u4`)**.

## Casos de prueba funcionales por subtarea

### CHLS-88 — Diseño visual y contenido de la notificación

| Caso | Comprobación verificable | Resultado esperado | Estado |
|---|---|---|---|
| **CP-01. Estructura de la notificación** | Inspeccionar el componente de notificación al desbloquear una medalla. | Muestra icono/insignia de la medalla, título del logro obtenido, descripción breve y fecha/hora de obtención. | Pendiente (`CHLS-88`) |
| **CP-02. Coherencia visual y responsive** | Revisar la notificación en escritorio y con emulación móvil (`375 × 480` y `667 × 375` px) en DevTools. | Usa la paleta del proyecto (`primary`, `secondary`, `tertiary`), no desborda la pantalla ni tapa controles críticos. | Pendiente (`CHLS-88`) |

### CHLS-89 — Generación automática e idempotencia

| Caso | Comprobación verificable | Resultado esperado | Estado |
|---|---|---|---|
| **CP-03. Disparo automático al cumplir hito** | Con `Ramón García (u2)` en `c1` o `c2`, completar la acción/entrenamiento necesario para desbloquear una medalla sin reclamo manual. | El sistema detecta automáticamente el cumplimiento del criterio y crea la notificación asociada a `u2`. | Pendiente (`CHLS-89`) |
| **CP-04. Prevención de duplicados** | Repetir la acción o registrar entrenamientos adicionales tras haber obtenido ya esa medalla. | No se genera una segunda notificación para una medalla que el usuario ya posee. | Pendiente (`CHLS-89`) |
| **CP-05. Acción sin cumplimiento de criterio** | Con `Lucille Pacheco (u4)`, registrar una actividad incompatible o insuficiente para los requisitos de medalla. | No se otorga ninguna medalla ni se genera notificación alguna. | Pendiente (`CHLS-89`) |
| **CP-06. Múltiples medallas distintas** | Cumplir sucesivamente los requisitos de dos medallas diferentes con el mismo usuario. | Se generan ambas notificaciones diferenciando título, icono y descripción de cada una sin sobrescribirse. | Pendiente (`CHLS-89`) |

### CHLS-90 — Visualización e interacción del usuario

| Caso | Comprobación verificable | Resultado esperado | Estado |
|---|---|---|---|
| **CP-07. Renderizado inmediato sin recarga** | Provocar la obtención de una medalla durante la navegación activa por la aplicación. | La notificación se muestra al usuario de forma inmediata sin necesidad de recargar manualmente (`F5`). | Pendiente (`CHLS-90`) |
| **CP-08. Cierre y estado leído al navegar** | Pulsar el botón de cierre/descartar en la notificación y navegar entre `/` y `/comunidad/c1`. | La notificación se cierra correctamente y no vuelve a saltar de forma repetitiva al cambiar de ruta. | Pendiente (`CHLS-90`) |
| **CP-09. Aislamiento entre usuarios** | Tras generar una medalla con `Ramón García (u2)`, cambiar en el selector `DEV` a `Laura Pérez (u3)`. | `u3` no visualiza las notificaciones de medallas pertenecientes a `u2`. | Pendiente (`CHLS-90`) |

## Comprobaciones manuales de ejecución (E2E)

Una vez fusionadas las ramas de `CHLS-88`, `CHLS-89` y `CHLS-90`, ejecutar la siguiente secuencia en una misma sesión de navegador:

| Paso | Acción | Resultado esperado | Estado |
|---|---|---|---|
| **M1** | Iniciar sesión como `Ramón García (u2)`, entrar en **Hábitos Saludables URJC** (`c2`) y completar la acción vinculada a la primera medalla. | Aparece automáticamente la notificación con icono, título, descripción y fecha (`CP-01`, `CP-03`, `CP-07`). | Pendiente |
| **M2** | Cerrar la notificación y navegar a **Todas las comunidades** (`/`) y de vuelta a `c2`. | La notificación permanece cerrada/leída y no reaparece al cambiar de vista (`CP-08`). | Pendiente |
| **M3** | Repetir la acción que disparó la medalla de `M1` con `u2`. | No se muestra ninguna notificación duplicada (`CP-04`). | Pendiente |
| **M4** | Cambiar de usuario en `DEV` a `Laura Pérez (u3)` y revisar la interfaz. | `u3` no recibe ni visualiza la notificación generada para `u2` (`CP-09`). | Pendiente |
| **M5** | Cambiar a `Lucille Pacheco (u4)` y ejecutar una acción que no alcance el criterio de medalla. | No se dispara ninguna alerta de medalla (`CP-05`). | Pendiente |
| **M6** | Abrir herramientas de desarrollador en vista móvil (`375 × 480` px) y provocar una notificación. | El componente es legible, accesible y mantiene el diseño coherente (`CP-02`). | Pendiente |

## Compilación y lint

| Comando | Resultado esperado |
|---|---|
| `npm run build` | Código `0`; TypeScript y Vite completan la compilación sin errores. |
| `npm run lint` | Código `0`; sin errores nuevos de ESLint/Oxlint. |
| `git diff --check` | Sin errores de espacios en blanco ni formato. |

## Limitaciones conscientes del prototipo

- Al igual que el resto de estados simulados del prototipo (retos, entrenamientos, publicaciones y comentarios), los datos de usuarios y eventos residen en memoria o `localStorage` del navegador local, no en una base de datos compartida entre dispositivos.
- Si la implementación de `CHLS-89` utiliza claves propias en `localStorage` para persistir medallas o notificaciones vistas, deberán documentarse aquí para poder resetearlas desde **DevTools > Application > Local Storage** (`http://localhost:5173`) durante las pruebas.