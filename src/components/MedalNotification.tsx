import type { Medal } from '../types/index.ts';

interface MedalNotificationProps {
  medal: Pick<Medal, 'name' | 'icon'> | null;
}

export function MedalNotification({ medal }: MedalNotificationProps) {
  return (
    <div role="status" aria-atomic="true">
      {medal && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 shadow-xs sm:p-4">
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
  );
}
