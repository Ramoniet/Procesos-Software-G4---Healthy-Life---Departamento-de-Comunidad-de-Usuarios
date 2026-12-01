# HU-09 — Otorgar medalla virtual por marca personal

## Criterio de aceptación y reglas

**Como usuario, quiero que el sistema me otorgue una medalla virtual al alcanzar una nueva marca personal para sentir que mi esfuerzo es recompensado.**

**Criterio de aceptación:**
> Dado que un usuario finaliza y guarda el entrenamiento, cuando los registros superan una marca personal histórica almacenada, entonces el sistema desbloquea y asigna la medalla correspondiente en su base de datos.

### Reglas de negocio implementadas
1. **Marca personal histórica:**
   - Se mantiene el registro de marcas personales por usuario y tipo de actividad (`running`, `cycling`, `walking`, `strength`).
   - Los datos históricos iniciales (`src/data/trainings.json`) proveen marcas base (ej. Ramón `u2` con 40 min en carrera y 30 min en caminata; Laura `u3` con 45 min en ciclismo).
2. **Superación de marca histórica:**
   - Cuando un entrenamiento guardado tiene `durationMinutes > historicalBest.bestDurationMinutes`, se registra la nueva marca personal.
   - El sistema desbloquea y asigna la medalla correspondiente en la base de datos persistente (`localStorage`).
   - Si la duración es menor o igual (`<=`), no se considera nueva marca ni se otorga medalla.
3. **Catálogo de medallas virtuales:**
   - `first-best` (🥇 Primera Marca): Desbloqueada con la primera marca personal registrada en una actividad.
   - `new-best` (⚡ Nueva Marca): Desbloqueada al superar la marca personal histórica almacenada anterior.
   - `multi-best` (🏆 Multi-Mejor): Desbloqueada al alcanzar 3 o más marcas personales en una actividad (umbral configurable).
4. **Persistencia e Idempotencia:**
   - El entrenamiento, las marcas personales, las medallas y los avisos se guardan juntos en `healthy-life:training-progress:v1`. Al migrar desde las claves de HU-07 y HU-09 se conservan los datos históricos y la lista de avisos empieza vacía.
   - Sincronizaciones repetidas con el mismo `training.id` no duplican medallas ni registros de marcas personales.
5. **Interfaz de usuario:**
   - El simulador de entrenamientos (`TrainingSimulator`) muestra las marcas personales históricas del usuario activo, sus medallas virtuales conseguidas, y emite mensajes de felicitación al superar una marca.
   - La cabecera (`UserProfile`) muestra una insignia con el conteo de medallas virtuales conseguidas.

---

## Pruebas automatizadas (`scripts/test-hu09.mjs`)

Se ejecutan con el runner nativo de Node.js mediante:
```bash
npm test
```

### Casos verificados (11 pruebas para HU-09)
| Caso | Verificación | Resultado |
|---|---|---|
| 1. Criterio de Aceptación | `u2` supera su marca histórica de carrera (40 min) con 48 min: se actualiza el récord a 48 min y se almacena la medalla `new-best` en `localStorage`. | Pasa |
| 2. Sin superación | Entrenamientos con duración inferior (35 min) o igual (40 min) no otorgan medallas ni modifican marcas. | Pasa |
| 3. Primera marca | El primer entrenamiento en una actividad para un usuario sin marcas otorga la medalla `first-best`. | Pasa |
| 4. Multi-Mejor | Al alcanzar 3 marcas personales en la misma actividad, se desbloquea la medalla `multi-best`. | Pasa |
| 5. Actividades independientes | Superar una marca en caminata no altera los registros ni medallas de carrera o ciclismo. | Pasa |
| 6. Usuarios independientes | Los entrenamientos de un usuario no modifican marcas ni medallas de otros usuarios. | Pasa |
| 7. Idempotencia | Sincronizar dos veces el mismo entrenamiento no duplica marcas ni medallas. | Pasa |
| 8. Validación de entrada | Registros con duración <= 0, ID vacío, fecha inválida o usuario inexistente son rechazados. | Pasa |
| 9. Asignación directa (`assignNewMedal`) | Permite asignar medalla directa por ID de entrenamiento evitando duplicados. | Pasa |
| 10. Persistencia y tolerancia a fallos | Serialización y recuperación en `localStorage`; funcionamiento correcto en memoria si el almacenamiento está bloqueado. | Pasa |
| 11. Integración UI (`TrainingSimulator`) | Muestra marcas históricas, medallas virtuales desbloqueadas y mensajes de felicitación al superar un récord. | Pasa |

---

## Cómo probar manualmente en el navegador

1. Iniciar la aplicación con `npm run dev` (o mediante Docker).
2. Abrir la página en el navegador (`http://localhost:5173/retos` o la pestaña **Retos** de una comunidad).
3. Seleccionar usuario **Ramón García (`u2`)** en el selector de usuario DEV:
   - Verás en el simulador que su marca histórica en **Carrera** es de **40 min**.
   - En **Medallas virtuales desbloqueadas**, Ramón cuenta con sus medallas iniciales.
4. En **Probar entrenamientos (simulador)**:
   - Selecciona **Carrera** e introduce **45 minutos** (mayor que 40 min).
   - Pulsa **Registrar prueba**.
   - Aparecerá el mensaje de felicitación: *"🎉 ¡Nueva marca personal! Superaste tu récord histórico de 40 min con 45 min en Carrera. Has desbloqueado la medalla «Nueva Marca» ⚡."*
   - Su marca histórica se actualiza a **45 min** y la nueva medalla aparece inmediatamente en la lista y en la insignia del perfil.
5. Introduce **30 minutos** en Carrera:
   - Pulsa **Registrar prueba**.
   - El sistema indica que el entrenamiento fue registrado pero no superó la marca histórica (45 min), sin otorgar medalla.
6. Recarga la página:
   - Comprueba que las marcas personales y medallas se mantienen almacenadas en el navegador (`localStorage`).
