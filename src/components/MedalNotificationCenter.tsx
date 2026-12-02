import { useState } from 'react';
import { useApp } from '../app/AppContext.tsx';
import { MedalNotification } from './MedalNotification.tsx';

export function MedalNotificationCenter() {
  const { newMedalNotifications, medalConfig } = useApp();
  const [dismissedIds, setDismissedIds] = useState<ReadonlySet<string>>(() => new Set());
  const notification = newMedalNotifications.find(({ id }) => !dismissedIds.has(id));
  const medal = notification
    ? medalConfig[notification.medalId] ?? { name: notification.medalId }
    : null;

  function dismiss() {
    if (notification) setDismissedIds((previous) => new Set(previous).add(notification.id));
  }

  return (
    <div className="pointer-events-none sticky top-2 z-40 h-0 w-full px-4 sm:px-6">
      <div className="ml-auto max-w-sm">
        <MedalNotification medal={medal} notificationId={notification?.id} onDismiss={dismiss} />
      </div>
    </div>
  );
}
