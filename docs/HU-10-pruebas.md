# HU-10 — Medallas visibles desde el perfil

## Criterio de aceptación y reglas

**Como usuario, quiero que mis medallas sean visibles desde mi perfil para que otros usuarios puedan consultar mis logros.**

**Criterio de aceptación:**
> Dado que un usuario abre su perfil (o el de otro miembro), cuando consulta la sección de medallas, entonces ve todas las medallas obtenidas con su información y el progreso respecto al catálogo.

### Reglas de implementadas

1. **Servicio de medallas (`src/services/medalService.ts`):**
   - `getMedalsByUser(userId, awardedMedals, medalConfig)` recupera las medallas del usuario ya resueltas contra el catálogo de HU-09 (nombre, descripción, icono, fecha, actividad y duración), ordenadas de más reciente a más antigua. Las medallas sin fecha válida o con `medalId` fuera del catálogo se conservan al final.
   - `getMedalSummary(userId, awardedMedals, medalConfig)` devuelve el total de medallas, los tipos desbloqueados y el tamaño del catálogo.
   - `getMedalCatalog(userId, awardedMedals, medalConfig)` devuelve el catálogo completo con el número de concesiones y el estado `unlocked` de cada medalla.
   - El servicio es puro: no modifica los datos de entrada ni el estado de `AppContext`.
2. **Perfil de usuario (`src/pages/ProfilePage.tsx`):**
   - Ruta `/perfil` para el usuario activo y `/perfil/:userId` para consultar el perfil de cualquier miembro.
   - Muestra avatar, nombre, correo, distintivo de administrador, distintivo «Tú» cuando es el perfil propio y el total de medallas.
   - Incluye un selector de perfiles para que otros usuarios puedan abrir el perfil de cualquier miembro y consultar sus logros.
   - Un identificador inexistente muestra un aviso de perfil no encontrado con enlace de vuelta.
3. **Sección de medallas (`src/components/MedalsSection.tsx`):**
   - Cabecera con el total de medallas obtenidas y resumen con barra de progreso de tipos desbloqueados (`role="progressbar"` con `aria-valuenow`).
   - Lista de **medallas obtenidas**: icono, nombre, descripción, distintivo «Obtenida», actividad y duración, fecha de obtención y contador de repeticiones (×N) cuando la misma medalla se ha conseguido varias veces.
   - **Catálogo completo**: estado de cada medalla (`✓ Desbloqueada` o `🔒 Pendiente`) para que se vea qué queda por conseguir.
   - Estado vacío cuando el perfil todavía no tiene medallas.
4. **Acceso y mejoras visuales de la interfaz existente:**
   - La tarjeta de perfil de la cabecera (`UserProfile`) enlaza al perfil propio y su insignia de medallas mejora visualmente (degradado ámbar, sombra y efecto al pasar el ratón), conservando el título con el total.
   - El simulador (`TrainingSimulator`) mejora visualmente sus tarjetas de medalla (icono en círculo con degradado, distintivo «Obtenida», contador ×N y fecha de obtención) sin cambiar las reglas de HU-09.
   - Las medallas se siguen desbloqueando y notificando igual que en HU-09 y CHLS-88/89/90.

---

## Pruebas automatizadas (`scripts/test-hu10.mjs`)

Se ejecutan con el runner nativo de Node.js mediante:
```bash
npm test
```

### Casos verificados (14 pruebas para HU-10)

| Caso | Verificación | Resultado |
|---|---|---|
| 1. Servicio, catálogo | `getMedalsByUser` devuelve las medallas de `u2` ordenadas de más reciente a más antigua, con nombre, descripción, icono, fecha, actividad y duración resueltos. | Pasa |
| 2. Aislamiento por usuario | Solo se recuperan las medallas del usuario solicitado; `u1`, `u4` y un id inexistente no tienen medallas. | Pasa |
| 3. Datos incompletos | Medallas con `medalId` desconocido o fecha inválida se conservan al final con nombre e icono por defecto. | Pasa |
| 4. Resumen | `getMedalSummary` refleja medallas ganadas, tipos desbloqueados y tamaño del catálogo, y cambia al obtener una medalla nueva. | Pasa |
| 5. Catálogo con progreso | `getMedalCatalog` devuelve los tres tipos en orden, con concesiones y estado `unlocked` por usuario. | Pasa |
| 6. Pureza y reactividad | El servicio no muta los datos de entrada y refleja las medallas obtenidas después de un entrenamiento. | Pasa |
| 7. UI sección de medallas | `MedalsSection` muestra las dos medallas de `u2` con actividad, duración, fecha y contador «2 obtenidas». | Pasa |
| 8. UI estado vacío | Un perfil sin medallas muestra el aviso «Todavía no hay medallas en este perfil». | Pasa |
| 9. UI resumen y catálogo | Barra de progreso con `aria-valuenow`, «1 / 3», catálogo con medallas desbloqueadas y pendientes y repetición «×2 conseguidas». | Pasa |
| 10. UI perfil propio | `/perfil` muestra datos del usuario activo, distintivo «Tú», total de medallas y enlaces a todos los perfiles. | Pasa |
| 11. UI perfil ajeno | `/perfil/:userId` muestra los datos y las medallas del miembro consultado, sin marcarlo como propio. | Pasa |
| 12. UI perfil inexistente | Un id desconocido muestra el aviso de perfil no encontrado y el enlace de vuelta. | Pasa |
| 13. UI acceso desde la cabecera | La tarjeta del perfil enlaza a `/perfil` y conserva la insignia con el total de medallas. | Pasa |
| 14. UI simulador mejorado | Las tarjetas de medalla del simulador muestran la fecha de obtención, «Obtenida» y el contador de repeticiones. | Pasa |

---

## Cómo probar manualmente en el navegador

1. Iniciar la aplicación con `npm run dev` (o mediante Docker).
2. Pulsar la **tarjeta de perfil de la cabecera** (nombre del usuario) para abrir `http://localhost:5173/perfil`.
3. Comprobar en el perfil propio:
   - Cabecera con avatar, nombre, correo, distintivo **Tú** (y **Admin** para Daniel) y el total de medallas.
   - Sección **Medallas** con el resumen, la barra de progreso y las medallas obtenidas (fecha, actividad y duración).
   - **Catálogo de medallas** con las desbloqueadas y las pendientes.
4. Cambiar de usuario con el selector **DEV** (por ejemplo, *Lucille Pacheco*): el perfil no tiene medallas y aparece el estado vacío.
5. Pulsar otro nombre en **Ver perfil de:** para consultar el perfil y las medallas de otro usuario (por ejemplo, *Ramón García* con sus 2 medallas).
6. Ir a **Retos → Probar entrenamientos (simulador)** con *Ramón*: registrar una carrera de 45 min para desbloquear «Nueva Marca ⚡» y comprobar que:
   - La nueva medalla aparece en el simulador, en la insignia de la cabecera y en el perfil (`/perfil`).
   - El catálogo del perfil actualiza el progreso a `2 / 3`.
7. Recargar la página: las medallas se mantienen almacenadas en el navegador (`localStorage`), igual que en HU-09.
