import { Link, useParams } from 'react-router-dom';
import { useApp } from '../app/AppContext.tsx';
import { MedalsSection } from '../components/MedalsSection.tsx';
import { getMedalSummary } from '../services/medalService.ts';

/**
 * HU-10 — Perfil de usuario con sus medallas.
 * `/perfil` muestra el perfil del usuario activo y `/perfil/:userId` permite
 * a otros usuarios consultar los logros de cualquier miembro.
 */
export function ProfilePage() {
  const { userId } = useParams();
  const { users, currentUser, awardedMedals, medalConfig } = useApp();
  const profile = userId ? users.find((user) => user.id === userId) : currentUser;

  if (!profile) {
    return (
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-4">
        <Link to="/perfil" className="text-sm text-primary hover:underline">
          ← Volver a mi perfil
        </Link>
        <div className="rounded-2xl border-2 border-dashed border-gray-200 bg-white px-4 py-12 text-center">
          <span className="text-4xl" role="img" aria-label="Perfil no encontrado">🔍</span>
          <p className="mt-2 font-medium text-gray-500">No se encontró el perfil solicitado.</p>
        </div>
      </main>
    );
  }

  const initials = profile.name.split(' ').map((n) => n[0]).join('');
  const isOwnProfile = profile.id === currentUser.id;
  const summary = getMedalSummary(profile.id, awardedMedals, medalConfig);

  return (
    <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-7">
      <div>
        <Link to="/" className="text-sm text-primary hover:underline">← Volver a comunidades</Link>
        <h1 className="mt-2 text-3xl font-bold text-secondary">Perfil de usuario</h1>
        <p className="mt-1 text-sm text-gray-500">
          Consulta los logros y las medallas conseguidos por cada usuario de la plataforma.
        </p>
      </div>

      {/* Cabecera con los datos del perfil consultado */}
      <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="w-16 h-16 rounded-full bg-primary text-white flex items-center justify-center text-xl font-bold shrink-0">
          {initials}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-xl font-bold text-secondary truncate">{profile.name}</h2>
            {profile.role === 'admin' && (
              <span className="text-xs font-semibold bg-primary/15 text-primary rounded-full px-2 py-0.5">
                Admin
              </span>
            )}
            {isOwnProfile && (
              <span className="text-xs font-semibold bg-gray-100 text-gray-600 rounded-full px-2 py-0.5">
                Tú
              </span>
            )}
          </div>
          <p className="text-sm text-gray-500 truncate">{profile.email}</p>
        </div>
        <span
          className="shrink-0 self-start sm:self-auto rounded-full bg-amber-100 border border-amber-300 px-3 py-1.5 text-sm font-bold text-amber-800"
          title={`${summary.earned} medallas · ${summary.unlockedTypes} de ${summary.catalogSize} tipos desbloqueados`}
        >
          🏅 {`${summary.earned} ${summary.earned === 1 ? 'medalla' : 'medallas'}`}
        </span>
      </section>

      {/* Perfiles disponibles para que otros usuarios consulten sus logros */}
      <nav aria-label="Consultar otros perfiles" className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Ver perfil de:</span>
        {users.map((user) => {
          const isActive = user.id === profile.id;
          return (
            <Link
              key={user.id}
              to={`/perfil/${user.id}`}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                isActive
                  ? 'bg-primary text-white'
                  : 'bg-gray-100 text-secondary hover:bg-primary/10 hover:text-primary'
              }`}
            >
              {user.name}
            </Link>
          );
        })}
      </nav>

      <MedalsSection userId={profile.id} />
    </main>
  );
}
