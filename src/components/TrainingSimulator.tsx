import { useState, type FormEvent } from 'react';
import { useApp } from '../app/AppContext.tsx';
import type { ActivityType, PersonalBestRecord } from '../types/index.ts';
import { ACTIVITY_LABELS } from './ChallengeCard.tsx';

export function TrainingSimulator() {
  const { registerTraining, currentUser, getUserMedals, getUserPersonalBests, medalConfig } = useApp();
  const [activityType, setActivityType] = useState<ActivityType>('running');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [result, setResult] = useState<{ userId: string; message: string; isPersonalBest: boolean } | null>(null);

  const userBests = getUserPersonalBests(currentUser.id);
  const userMedals = getUserMedals(currentUser.id);
  const currentResult = result?.userId === currentUser.id ? result : null;

  // Encontrar la mejor marca para cada tipo de actividad
  const bestByActivity = (type: ActivityType) => {
    const records = userBests.filter((r) => r.activityType === type);
    return records.reduce<PersonalBestRecord | null>(
      (best, curr) => (!best || curr.bestDurationMinutes > best.bestDurationMinutes ? curr : best),
      null,
    );
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) return;

    const activityLabel = ACTIVITY_LABELS[activityType] ?? activityType;
    const currentBest = bestByActivity(activityType);
    const isPersonalBest = !currentBest || durationMinutes > currentBest.bestDurationMinutes;

    registerTraining({ activityType, durationMinutes, activityDate: new Date().toISOString() });

    let message: string;
    if (!currentBest) {
      message = `¡Primera marca registrada en ${activityLabel} (${durationMinutes} min)!`;
    } else if (isPersonalBest) {
      message = `¡Nueva marca personal! Superaste tu récord histórico de ${currentBest.bestDurationMinutes} min con ${durationMinutes} min en ${activityLabel}.`;
    } else {
      message = `Entrenamiento registrado (${durationMinutes} min en ${activityLabel}). Tu récord histórico almacenado es de ${currentBest.bestDurationMinutes} min. Se actualizó el progreso en retos compatibles.`;
    }
    setResult({ userId: currentUser.id, message, isPersonalBest });
  };

  return (
    <section className="rounded-2xl border border-primary/20 bg-primary/5 p-5 flex flex-col gap-5">
      <div>
        <h3 className="text-lg font-bold text-secondary">Probar entrenamientos (simulador)</h3>
        <p className="mt-1 text-sm text-gray-600">
          Registra un entrenamiento de prueba para avanzar en retos colectivos y desbloquear medallas virtuales al superar marcas personales.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="flex-1 text-sm font-semibold text-secondary">
          Actividad
          <select
            value={activityType}
            onChange={(e) => { setActivityType(e.target.value as ActivityType); setResult(null); }}
            className="mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 font-normal"
          >
            {Object.entries(ACTIVITY_LABELS).map(([value, label]) => (
              <option value={value} key={value}>{label}</option>
            ))}
          </select>
        </label>
        <label className="flex-1 text-sm font-semibold text-secondary">
          Duración (minutos)
          <input
            required
            type="number"
            min={1}
            step={1}
            value={durationMinutes}
            onChange={(e) => { setDurationMinutes(Number(e.target.value)); setResult(null); }}
            className="mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 font-normal"
          />
        </label>
        <button
          type="submit"
          className="cursor-pointer rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/85"
        >
          Registrar prueba
        </button>
      </form>

      {currentResult && (
        <div role={currentResult.isPersonalBest ? undefined : 'status'} className="rounded-lg bg-white border border-primary/30 p-3 text-sm font-medium text-secondary shadow-sm">
          {currentResult.message}
        </div>
      )}

      {/* HU-09 — Marcas personales históricas del usuario actual */}
      <div className="border-t border-primary/15 pt-4">
        <h4 className="text-sm font-bold text-secondary mb-2">
          Tus marcas personales históricas ({currentUser.name})
        </h4>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(['running', 'cycling', 'walking', 'strength'] as ActivityType[]).map((type) => {
            const best = bestByActivity(type);
            const label = ACTIVITY_LABELS[type];
            return (
              <div key={type} className="rounded-lg bg-white/80 border border-gray-200 p-2.5 text-center">
                <span className="block text-xs text-gray-500 font-medium">{label}</span>
                <span className="block text-sm font-bold text-secondary mt-0.5">
                  {best ? `${best.bestDurationMinutes} min` : 'Sin marca'}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* HU-09 — Medallas virtuales conseguidas */}
      <div className="border-t border-primary/15 pt-4">
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-sm font-bold text-secondary">
            Tus medallas virtuales desbloqueadas ({userMedals.length})
          </h4>
        </div>

        {userMedals.length === 0 ? (
          <p className="text-xs text-gray-500 italic">
            Aún no has desbloqueado medallas. ¡Alcanza o supera tu marca personal histórica para conseguir tu primera medalla!
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {userMedals.map((award) => {
              const config = medalConfig[award.medalId];
              const icon = config?.icon ?? '🏅';
              const name = config?.name ?? award.medalId;
              const desc = config?.description ?? '';
              const activityLabel = award.activityType ? ACTIVITY_LABELS[award.activityType] : null;
              // HU-10 — Nº de veces que se ha conseguido esta medalla
              const repeated = userMedals.filter((item) => item.medalId === award.medalId).length;

              return (
                <div
                  key={award.id ?? `${award.trainingId}-${award.medalId}`}
                  className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-gradient-to-br from-amber-50 to-yellow-50/60 p-3 shadow-xs transition-all hover:border-amber-300 hover:shadow-md"
                >
                  <span
                    className="relative flex h-10 w-10 shrink-0 select-none items-center justify-center rounded-full border border-amber-200 bg-white text-xl shadow-sm"
                    role="img"
                    aria-label={name}
                  >
                    {icon}
                    {repeated > 1 && (
                      <span className="absolute -right-1 -top-1 rounded-full bg-primary px-1 py-0.5 text-[9px] font-bold leading-none text-white">
                        {`×${repeated}`}
                      </span>
                    )}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-bold text-amber-950">{name}</p>
                      <span className="shrink-0 rounded bg-amber-200/70 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900">
                        Obtenida
                      </span>
                    </div>
                    <p className="text-[11px] text-amber-800/80 leading-tight mt-0.5">{desc}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                      {activityLabel && award.durationMinutes && (
                        <span className="text-[10px] font-semibold bg-amber-200/60 text-amber-900 rounded px-1.5 py-0.5">
                          {activityLabel} · {award.durationMinutes} min
                        </span>
                      )}
                      {award.earnedAt && (
                        <time dateTime={award.earnedAt} className="text-[10px] font-medium text-amber-800/80">
                          {`📅 ${new Date(award.earnedAt).toLocaleDateString('es-ES')}`}
                        </time>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <p className="text-xs text-gray-500">
        Datos de demostración guardados solo en este navegador. No son entrenamientos reales ni se comparten con otros usuarios.
      </p>
    </section>
  );
}
