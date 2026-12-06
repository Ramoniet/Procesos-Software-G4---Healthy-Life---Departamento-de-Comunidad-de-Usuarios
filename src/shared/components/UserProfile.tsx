import { Link } from 'react-router-dom';
import { useApp } from '../../app/AppContext.tsx';

interface UserProfileProps {
  className?: string;
  reverse?: boolean;
}

export function UserProfile({ className = '', reverse = false }: UserProfileProps) {
  const { currentUser, getUserMedals } = useApp();
  const initials = currentUser.name.split(' ').map((n) => n[0]).join('');
  const medals = getUserMedals(currentUser.id);

  return (
    // HU-10 — El perfil (y sus medallas) se consulta desde esta tarjeta.
    <Link
      to="/perfil"
      title="Ver mi perfil y mis medallas"
      aria-label="Ir a mi perfil"
      className={`flex items-center gap-3 transition-opacity hover:opacity-80 ${className}`}
    >
      {reverse && (
        <div className="w-9 h-9 rounded-full bg-primary text-white flex items-center justify-center text-sm font-semibold">
          {initials}
        </div>
      )}
      <div className={`flex flex-col ${reverse ? '' : 'items-end'}`}>
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-secondary">{currentUser.name}</span>
          {currentUser.role === 'admin' && (
            <span className="text-xs font-semibold bg-primary/15 text-primary rounded-full px-2 py-0.5">
              Admin
            </span>
          )}
          {medals.length > 0 && (
            <span
              className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-gradient-to-r from-amber-100 to-yellow-50 px-2 py-0.5 text-xs font-bold text-amber-800 shadow-sm transition-transform hover:scale-105"
              title={`${medals.length} medallas ganadas`}
            >
              🏅 {medals.length}
            </span>
          )}
        </div>
        <span className="text-xs text-gray-400">{currentUser.email}</span>
      </div>
      {!reverse && (
        <div className="w-9 h-9 rounded-full bg-primary text-white flex items-center justify-center text-sm font-semibold">
          {initials}
        </div>
      )}
    </Link>
  );
}
