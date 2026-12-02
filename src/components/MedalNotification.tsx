import type { Medal } from '../types/index.ts';

interface MedalNotificationProps {
  medal: Pick<Medal, 'name' | 'icon'> | null;
  notificationId?: string;
  onDismiss?: () => void;
}

export function MedalNotification({ medal, notificationId, onDismiss }: MedalNotificationProps) {
  return (
    <div className={medal ? 'pointer-events-auto flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 shadow-xs sm:p-4' : undefined}>
      <div role="status" aria-atomic="true" className="min-w-0 flex-1">
        {medal && (
          <div key={notificationId} className="flex items-start gap-3">
            <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-xl">
              {medal.icon ?? '🏅'}
            </span>
            <div className="min-w-0 wrap-anywhere text-secondary">
              <p className="text-sm font-medium">¡Has conseguido una nueva medalla!</p>
              <p className="mt-0.5 text-base font-bold">{medal.name}</p>
            </div>
          </div>
        )}
      </div>
      {medal && onDismiss && (
        <button
          type="button"
          aria-label="Cerrar notificación de medalla"
          onClick={onDismiss}
          className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg text-2xl leading-none text-secondary hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
        >
          <span aria-hidden="true">×</span>
        </button>
      )}
    </div>
  );
}
