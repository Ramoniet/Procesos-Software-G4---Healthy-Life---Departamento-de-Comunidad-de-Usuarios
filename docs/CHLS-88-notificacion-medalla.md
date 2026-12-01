# CHLS-88 — Diseño de la notificación de medalla

`MedalNotification` recibe `name` e `icon` del tipo `Medal` de HU-09. El nombre es obligatorio y el icono es opcional. Si falta, se muestra 🏅. El texto comunica el logro y admite nombres largos en pantallas estrechas.

```tsx
import { MedalNotification } from '../components/MedalNotification.tsx';

<MedalNotification medal={{ name: 'Nueva Marca', icon: '⚡' }} />
```

- **CHLS-89** generará la notificación a partir de una nueva asignación de HU-09 (`AwardedMedal`) y resolverá el nombre y el icono con `medalConfig[medalId]`.
- **CHLS-90** ubicará el componente en la interfaz y le pasará la medalla que corresponda al usuario activo. Conviene mantener montado `MedalNotification` con `medal={null}` mientras no haya un aviso. Así, la región `role="status"` ya existirá cuando llegue el mensaje y el lector de pantalla podrá anunciarlo sin mover el foco.
