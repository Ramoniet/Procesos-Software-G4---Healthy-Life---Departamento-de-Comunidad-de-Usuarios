import { useApp } from '../app/AppContext.tsx';
import { getMedalCatalog, getMedalsByUser, getMedalSummary } from '../services/medalService.ts';
import { ACTIVITY_LABELS } from './ChallengeCard.tsx';

interface MedalsSectionProps {
  userId: string;
}

/**
 * HU-10 — Sección de medallas mostrada en el perfil de un usuario.
 * Recupera las medallas con el servicio de medallas y presenta las obtenidas
 * (con actividad, duración, fecha y repeticiones), un resumen del progreso y
 * el catálogo completo con el estado de cada medalla.
 */
export function MedalsSection({ userId }: MedalsSectionProps) {
  const { users, awardedMedals, medalConfig } = useApp();
  const medals = getMedalsByUser(userId, awardedMedals, medalConfig);
  const summary = getMedalSummary(userId, awardedMedals, medalConfig);
  const catalog = getMedalCatalog(userId, awardedMedals, medalConfig);
  const profileName = users.find((user) => user.id === userId)?.name;
  const percentage = summary.catalogSize > 0
    ? Math.round((summary.unlockedTypes / summary.catalogSize) * 100)
    : 0;

  return (
    <section
      aria-label="Medallas del usuario"
      className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm flex flex-col gap-5"
    >
      {/* Cabecera con el resumen de medallas del perfil */}
      <div className="flex flex-col gap-3">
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

        {/* Resumen: total de medallas y progreso del catálogo */}
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-gray-100 bg-gray-50 px-4 py-3">
          <div className="text-center">
            <span className="block text-2xl font-black leading-none text-secondary">{summary.earned}</span>
            <span className="text-[11px] font-medium text-gray-500">
              {summary.earned === 1 ? 'medalla' : 'medallas'}
            </span>
          </div>
          <div className="flex-1 min-w-[180px]">
            <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-gray-500">
              <span>Tipos de medalla desbloqueados</span>
              <span>{`${summary.unlockedTypes} / ${summary.catalogSize}`}</span>
            </div>
            <div
              role="progressbar"
              aria-label="Progreso de medallas desbloqueadas"
              aria-valuemin={0}
              aria-valuemax={summary.catalogSize}
              aria-valuenow={summary.unlockedTypes}
              className="h-2.5 overflow-hidden rounded-full bg-gray-200 shadow-inner"
              title={`${percentage}% del catálogo desbloqueado`}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 transition-all duration-700"
                style={{ width: `${percentage}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Medallas obtenidas */}
      <div>
        <h3 className="mb-2 text-sm font-bold text-secondary">
          {`Medallas obtenidas (${medals.length})`}
        </h3>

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
          <ul aria-label="Medallas obtenidas" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {medals.map((medal) => {
              const activityLabel = medal.activityType ? ACTIVITY_LABELS[medal.activityType] : null;
              const earnedCount = catalog.find((entry) => entry.medalId === medal.medalId)?.earnedCount ?? 1;

              return (
                <li
                  key={medal.award.id ?? `${medal.award.trainingId}-${medal.medalId}`}
                  className="flex items-start gap-3 rounded-xl border border-amber-200 bg-gradient-to-br from-amber-50 to-yellow-50/60 p-3.5 shadow-xs transition-all hover:border-amber-300 hover:shadow-md"
                >
                  <span
                    className="relative flex h-12 w-12 shrink-0 select-none items-center justify-center rounded-full border border-amber-200 bg-white text-2xl shadow-sm"
                    role="img"
                    aria-label={medal.name}
                  >
                    {medal.icon}
                    {earnedCount > 1 && (
                      <span className="absolute -right-1.5 -top-1.5 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                        {`×${earnedCount}`}
                      </span>
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-bold text-amber-950">{medal.name}</p>
                      <span className="shrink-0 rounded bg-amber-200/70 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900">
                        Obtenida
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs leading-snug text-amber-900/75">{medal.description}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-amber-900/85">
                      {activityLabel && medal.durationMinutes && (
                        <span className="rounded bg-amber-200/60 px-1.5 py-0.5 font-semibold text-amber-900">
                          {`${activityLabel} · ${medal.durationMinutes} min`}
                        </span>
                      )}
                      {medal.earnedAt && (
                        <time dateTime={medal.earnedAt} className="font-medium">
                          {`📅 ${new Date(medal.earnedAt).toLocaleDateString('es-ES')}`}
                        </time>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Catálogo completo: medallas desbloqueadas y pendientes */}
      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-secondary">Catálogo de medallas</h3>
          <span className="text-[11px] font-semibold text-gray-400">
            {`${summary.unlockedTypes} de ${summary.catalogSize} desbloqueadas`}
          </span>
        </div>
        <ul aria-label="Catálogo de medallas" className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {catalog.map((entry) => (
            <li
              key={entry.medalId}
              className={`flex flex-col gap-1.5 rounded-xl border p-3.5 transition-colors ${
                entry.unlocked
                  ? 'border-amber-200 bg-white shadow-xs'
                  : 'border-dashed border-gray-200 bg-gray-50'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex h-10 w-10 shrink-0 select-none items-center justify-center rounded-full border text-xl ${
                    entry.unlocked
                      ? 'border-amber-200 bg-amber-100'
                      : 'border-gray-200 bg-gray-100 opacity-55 grayscale'
                  }`}
                  role="img"
                  aria-label={entry.name}
                >
                  {entry.icon}
                </span>
                <div className="min-w-0">
                  <p className={`truncate text-xs font-bold ${entry.unlocked ? 'text-secondary' : 'text-gray-500'}`}>
                    {entry.name}
                  </p>
                  {entry.unlocked && entry.earnedCount > 1 && (
                    <span className="text-[10px] font-bold text-amber-700">
                      {`×${entry.earnedCount} conseguidas`}
                    </span>
                  )}
                </div>
              </div>
              <p className="text-[11px] leading-snug text-gray-500">{entry.description}</p>
              <span className={`text-[11px] font-bold ${entry.unlocked ? 'text-green-700' : 'text-gray-400'}`}>
                {entry.unlocked ? '✓ Desbloqueada' : '🔒 Pendiente'}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
