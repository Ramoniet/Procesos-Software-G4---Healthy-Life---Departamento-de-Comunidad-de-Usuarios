import { useApp } from '../app/AppContext.tsx';
import { getMedalsByUser } from '../services/medalService.ts';
import { ACTIVITY_LABELS } from './ChallengeCard.tsx';

interface MedalsSectionProps {
  userId: string;
}

/**
 * HU-10 — Sección de medallas mostrada en el perfil de un usuario.
 * Recupera las medallas del usuario con el servicio de medallas y las
 * presenta junto a la actividad y la fecha en las que se consiguieron.
 */
export function MedalsSection({ userId }: MedalsSectionProps) {
  const { users, awardedMedals, medalConfig } = useApp();
  const medals = getMedalsByUser(userId, awardedMedals, medalConfig);
  const profileName = users.find((user) => user.id === userId)?.name;

  return (
    <section
      aria-label="Medallas del usuario"
      className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm flex flex-col gap-4"
    >
      <div className="flex items-center gap-3">
        <span className="text-3xl select-none" role="img" aria-label="Medallas">🏅</span>
        <div className="flex-1 min-w-0">
          <h2 className="text-lg font-bold text-secondary">Medallas</h2>
          <p className="text-xs text-gray-500">
            {profileName ? `Logros conseguidos por ${profileName}` : 'Logros conseguidos'}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-amber-100 border border-amber-300 px-3 py-1 text-xs font-bold text-amber-800">
          {`${medals.length} obtenidas`}
        </span>
      </div>

      {medals.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 px-4 py-8 text-center">
          <span className="text-3xl" role="img" aria-label="Sin medallas">🔒</span>
          <p className="mt-2 text-sm font-medium text-gray-500">
            Todavía no hay medallas en este perfil.
          </p>
          <p className="mt-1 text-xs text-gray-400">
            Supera marcas personales en los entrenamientos para conseguir la primera.
          </p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {medals.map((medal) => {
            const activityLabel = medal.activityType ? ACTIVITY_LABELS[medal.activityType] : null;
            const details = [
              activityLabel && medal.durationMinutes
                ? `${activityLabel} · ${medal.durationMinutes} min`
                : activityLabel,
              medal.earnedAt ? new Date(medal.earnedAt).toLocaleDateString('es-ES') : null,
            ].filter(Boolean);

            return (
              <li
                key={medal.award.id ?? `${medal.award.trainingId}-${medal.medalId}`}
                className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 shadow-xs"
              >
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white border border-amber-200 text-2xl select-none"
                  role="img"
                  aria-label={medal.name}
                >
                  {medal.icon}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-amber-950 truncate">{medal.name}</p>
                  <p className="text-xs text-amber-900/75 leading-snug mt-0.5">{medal.description}</p>
                  {details.length > 0 && (
                    <p className="mt-1.5 text-[11px] font-semibold text-amber-800">
                      {details.join(' · ')}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
