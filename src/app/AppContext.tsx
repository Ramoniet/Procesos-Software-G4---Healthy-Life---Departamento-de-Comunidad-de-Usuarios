import { createContext, useContext, useState, type ReactNode } from 'react';
import type { User, Community, CommunityTopic, JoinRequest, Post, FriendRequest, Challenge, ChallengeParticipation, Training, NewTraining, NewChallenge, Comment, ActivityType, MedalConfig, PersonalBestRecord, AwardedMedal } from '../types/index.ts';
import initialUsers from '../data/users.json';
import initialCommunities from '../data/communities.json';
import initialPosts from '../data/posts.json';
import initialChallenges from '../data/challenges.json';
import initialParticipations from '../data/challengeParticipations.json';
import initialTrainings from '../data/trainings.json';
import { getCountedTrainings } from '../utils/challengeProgress.ts';
import { isFutureChallengeDeadline } from '../utils/challengeDeadline.ts';
import { usePersistentState } from '../hooks/usePersistentState.ts';

// ── Tipos del contexto ──────────────────────────────────────────────────────

interface AppContextValue {
  // HU-07 — Inscripción y sincronización de entrenamientos (datos simulados)
  challenges: Challenge[];
  challengeParticipations: ChallengeParticipation[];
  trainings: Training[];
  joinChallenge: (challengeId: string) => void;
  createChallenge: (communityId: string, details: NewChallenge) => boolean;
  syncTraining: (training: Training) => void;
  registerTraining: (training: NewTraining) => void;

  // HU-09 — Medallas virtuales por marca personal
  personalBestRecords: PersonalBestRecord[];
  awardedMedals: AwardedMedal[];
  medalConfig: MedalConfig;
  assignNewMedal: (userId: string, activityType: ActivityType, trainingId: string) => void;
  getUserMedals: (userId: string) => AwardedMedal[];
  getUserPersonalBests: (userId: string) => PersonalBestRecord[];

  // Usuarios
  users: User[];
  currentUser: User;
  switchUser: (userId: string) => void;

  // Comunidades
  communities: Community[];
  createCommunity: (name: string, description: string, topic: CommunityTopic) => void;
  joinCommunity: (communityId: string) => void;
  leaveCommunity: (communityId: string) => void;
  deleteCommunity: (communityId: string) => void;
  removeMember: (communityId: string, userId: string) => void;

  // HU-03 — Solicitudes de unión a comunidades
  joinRequests: JoinRequest[];
  requestJoin: (communityId: string) => void;

  //HU-04 - Acceptar o rechazar solicitudes
  acceptJoinRequest: (requestId: string, communityId: string, userId: string) => void;
  rejectJoinRequest: (requestId: string) => void;


  // HU-12 y HU-13 — Publicaciones / Logros del feed
  posts: Post[];
  createPost: (communityId: string, title: string, content: string) => void;

  // HU-14 — Comentarios
  comments: Comment[];
  createComment: (postId: string, content: string) => void;
  // HU-17 — Solicitudes de amistad entre miembros
  friendRequests: FriendRequest[];
  sendFriendRequest: (receiverId: string) => void;
  cancelFriendRequest: (requestId: string) => void;

  // HU-20 — Aceptar o rechazar solicitudes de amistad recibidas
  acceptFriendRequest: (requestId: string) => void;
  rejectFriendRequest: (requestId: string) => void;
}

// ── Creación del contexto ──────────────────────────────────────────────────

const AppContext = createContext<AppContextValue | null>(null);

// ── Provider ───────────────────────────────────────────────────────────────

// HU-09 — Medallas virtuales por marca personal (datos iniciales basados en entrenamientos históricos)
const initialPersonalBests: PersonalBestRecord[] = [
  { id: 'pb-init-1', userId: 'u2', activityType: 'running', bestDurationMinutes: 40, achievedAt: '2026-10-12T08:00:00Z', trainingId: 'a1' },
  { id: 'pb-init-2', userId: 'u2', activityType: 'walking', bestDurationMinutes: 30, achievedAt: '2026-10-14T09:30:00Z', trainingId: 'a2' },
  { id: 'pb-init-3', userId: 'u3', activityType: 'cycling', bestDurationMinutes: 45, achievedAt: '2026-10-18T10:00:00Z', trainingId: 'a3' },
];

const initialAwardedMedals: AwardedMedal[] = [
  { id: 'award-init-1', userId: 'u2', medalId: 'first-best', trainingId: 'a1', earnedAt: '2026-10-12T08:00:00Z', activityType: 'running', durationMinutes: 40 },
  { id: 'award-init-2', userId: 'u2', medalId: 'first-best', trainingId: 'a2', earnedAt: '2026-10-14T09:30:00Z', activityType: 'walking', durationMinutes: 30 },
  { id: 'award-init-3', userId: 'u3', medalId: 'first-best', trainingId: 'a3', earnedAt: '2026-10-18T10:00:00Z', activityType: 'cycling', durationMinutes: 45 },
];

const DEFAULT_MEDAL_CONFIG: MedalConfig = {
  'first-best': { name: 'Primera Marca', description: 'Tu primera marca personal desbloqueada', icon: '🥇', threshold: 1 },
  'new-best': { name: 'Nueva Marca', description: 'Superar tu propia marca personal histórica anterior', icon: '⚡', threshold: 1 },
  'multi-best': { name: 'Multi-Mejor', description: 'Lograr 3 o más marcas personales en una actividad', icon: '🏆', threshold: 3 },
};

export function AppProvider({ children }: { children: ReactNode }) {
  const [users, setUsers] = useState<User[]>(initialUsers as User[]);
  const [communities, setCommunities] = useState<Community[]>(
    initialCommunities as Community[],
  );
  // HU-03
  const [joinRequests, setJoinRequests] = useState<JoinRequest[]>([]);
  // HU-12 y HU-13
  const [posts, setPosts] = useState<Post[]>(initialPosts as Post[]);
  // Solicitudes de amistad
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);

  // HU-07: persistencia LOCAL para la demo; NO es una base de datos compartida.
  const [challenges, setChallenges] = usePersistentState<Challenge[]>(
    'healthy-life:hu07:challenges:v1', initialChallenges as Challenge[],
  );
  const [challengeParticipations, setChallengeParticipations] = usePersistentState<ChallengeParticipation[]>(
    'healthy-life:hu07:participations:v1', initialParticipations as ChallengeParticipation[],
  );
  const [trainings, setTrainings] = usePersistentState<Training[]>(
    'healthy-life:hu07:trainings:v1', initialTrainings as Training[],
  );

  // HU-09 — Medallas virtuales por marca personal (persistencia simulada en base de datos local)
  const [personalBestRecords, setPersonalBestRecords] = usePersistentState<PersonalBestRecord[]>(
    'healthy-life:hu09:personal-bests:v1', initialPersonalBests,
  );
  const [awardedMedals, setAwardedMedals] = usePersistentState<AwardedMedal[]>(
    'healthy-life:hu09:awarded-medals:v1', initialAwardedMedals,
  );
  const [medalConfig] = useState<MedalConfig>(DEFAULT_MEDAL_CONFIG);

  //HU14 
  const [comments, setComments] = useState<Comment[]>([]);

  // El usuario "logueado" — empieza siendo el primero del JSON
  const [currentUserId, setCurrentUserId] = useState<string>(initialUsers[0].id);
  const currentUser = users.find((u) => u.id === currentUserId)!;

  /** Cambia el usuario activo (solo para pruebas) */
  const switchUser = (userId: string) => {
    setCurrentUserId(userId);
  };

  /**
   * Crea una nueva comunidad con temática. Solo disponible para usuarios con rol 'admin'.
   */
  const createCommunity = (name: string, description: string, topic: CommunityTopic) => {
    if (currentUser.role !== 'admin') return;

    const newCommunity: Community = {
      id: `c${Date.now()}`,
      name,
      description,
      topic,
      members: 1,
      adminId: currentUser.id,
      memberIds: [currentUser.id],
      bannedUserIds: [],
      createdAt: new Date().toISOString(),
    };

    setCommunities((prev) => [...prev, newCommunity]);
  };

  /** Une al usuario actual a una comunidad existente. */
  const joinCommunity = (communityId: string) => {
    setCommunities((prev) =>
      prev.map((c) => {
        if (c.id !== communityId || c.memberIds.includes(currentUser.id)) return c;
        return { ...c, members: c.members + 1, memberIds: [...c.memberIds, currentUser.id] };
      }),
    );
  };

  /** El usuario actual abandona una comunidad (no es admin). */
  const leaveCommunity = (communityId: string) => {
    setCommunities((prev) =>
      prev.map((c) => {
        if (c.id !== communityId || !c.memberIds.includes(currentUser.id)) return c;
        return {
          ...c,
          members: Math.max(0, c.members - 1),
          memberIds: c.memberIds.filter((id) => id !== currentUser.id),
        };
      }),
    );
  };

  /** El admin elimina la comunidad por completo. */
  const deleteCommunity = (communityId: string) => {
    setCommunities((prev) => prev.filter((c) => c.id !== communityId));
  };

  /** HU-16 — Expulsa a un miembro de la comunidad (solo disponible para el admin). */
  const removeMember = (communityId: string, userId: string) => {
    const targetCommunity = communities.find((c) => c.id === communityId);
    if (!targetCommunity || targetCommunity.adminId !== currentUser.id) return;
    if (userId === targetCommunity.adminId || !targetCommunity.memberIds.includes(userId)) return;

    setCommunities((prev) =>
      prev.map((c) => {
        if (c.id !== communityId) return c;
        return {
           ...c,
           members: Math.max(0, c.members - 1),
           memberIds: c.memberIds.filter((id) => id !== userId),
           bannedUserIds: c.bannedUserIds.includes(userId)
            ? c.bannedUserIds
           : [...c.bannedUserIds, userId],
         };
      }),
    );
  };

  /**
   * HU-03 — Registra la solicitud de unión del usuario actual a una comunidad.
   */
  const requestJoin = (communityId: string) => {
    const community = communities.find((c) => c.id === communityId);
    if (!community) return;

    if (community.bannedUserIds.includes(currentUser.id)) return;

    if (community.memberIds.includes(currentUser.id)) return;

    const alreadyRequested = joinRequests.some(
      (r) => r.communityId === communityId && r.userId === currentUser.id,
    );
    if (alreadyRequested) return;

    const newRequest: JoinRequest = {
      id: `jr${Date.now()}`,
      communityId,
      userId: currentUser.id,
      createdAt: new Date().toISOString(),
    };

    setJoinRequests((prev) => [...prev, newRequest]);
  };

  /**
   * HU-04 - Acceptar o rechazar solicitudes en la communidad
   */
  /**Acceptar miembros y quitar la solicitud de JoinRequests */

  const acceptJoinRequest = (requestId: string, communityId: string, userId: string) => {
    const targetCommunity = communities.find((c) => c.id === communityId);
    
    // Prueba : la communidad existe y estamos el admin
    if (!targetCommunity || targetCommunity.adminId !== currentUser.id) return;

    if (targetCommunity.bannedUserIds.includes(userId)) return;

    setCommunities((prev) =>
      prev.map((c) => {
        if (c.id === communityId) {
          return {
            ...c,
            members: c.members + 1,
            memberIds: [...c.memberIds, userId],
          };
        }
        return c;
      })
    );
    setJoinRequests((prev) => prev.filter((r) => r.id !== requestId));
  };

  /** Rechazar una solicitud ; simple quita la solicitud de JoinRequest */
  const rejectJoinRequest = (requestId: string) => {
    const request = joinRequests.find((r) => r.id === requestId);
    if (!request) return;

    const targetCommunity = communities.find((c) => c.id === request.communityId);

    // Prueba : la communidad existe y estamos el admin
    if (!targetCommunity || targetCommunity.adminId !== currentUser.id) return;

    setJoinRequests((prev) => prev.filter((r) => r.id !== requestId));
  };


  /**
   * HU-13 — Publicar logros propios en el feed.
   * Verifica que el usuario forme parte del foro/comunidad y añade la nueva
   * publicación al principio del feed para que se vea inmediatamente.
   */
  const createPost = (communityId: string, title: string, content: string) => {
    const community = communities.find((c) => c.id === communityId);
    if (!community) return;

    // Criterio de aceptación: Dado que el usuario forma parte del foro
    if (!community.memberIds.includes(currentUser.id)) return;

    const newPost: Post = {
      id: `p${Date.now()}`,
      communityId,
      authorId: currentUser.id,
      title: title.trim(),
      content: content.trim(),
      createdAt: new Date().toISOString(),
    };

    // Añadimos el nuevo logro al inicio para que aparezca el primero en el feed
    setPosts((prev) => [newPost, ...prev]);
  };

  const createComment = (postId: string, content: string) => {
    const post = posts.find((p) => p.id === postId);

    if (!post) return;

    const community = communities.find((c) => c.id === post.communityId);

    if (!community) return;

    if (!community.memberIds.includes(currentUser.id)) return;

    const newComment: Comment = {
      id: `cm${Date.now()}`,
      postId,
      authorId: currentUser.id,
      content: content.trim(),
      createdAt: new Date().toISOString(),
    };

    setComments((prev) => [...prev, newComment]);
  };
  /**
   * HU-17 — Enviar solicitud de amistad a otro miembro de la comunidad
   */
  const sendFriendRequest = (receiverId: string) => {
    if (receiverId === currentUser.id) return;

    // HU-20 — No se envía solicitud si ya se tiene amistad con el destinatario
    if (currentUser.friendIds.includes(receiverId)) return;

    // Verificar si ya existe una solicitud en cualquier sentido
    const existing = friendRequests.some(
      (r) =>
        (r.senderId === currentUser.id && r.receiverId === receiverId) ||
        (r.senderId === receiverId && r.receiverId === currentUser.id),
    );
    if (existing) return;

    const newRequest: FriendRequest = {
      id: `fr${Date.now()}`,
      senderId: currentUser.id,
      receiverId,
      createdAt: new Date().toISOString(),
    };

    setFriendRequests((prev) => [...prev, newRequest]);
  };

  /**
   * Cancelar una solicitud de amistad enviada
   */
  const cancelFriendRequest = (requestId: string) => {
    setFriendRequests((prev) =>
      prev.filter((r) => !(r.id === requestId && r.senderId === currentUser.id))
    );
  };

  /** HU-06 — Solo el administrador de esta comunidad puede publicar un reto. */
  const createChallenge = (communityId: string, details: NewChallenge): boolean => {
    const community = communities.find((item) => item.id === communityId);
    if (!community || community.adminId !== currentUser.id || !community.memberIds.includes(currentUser.id)) return false;
    const title = details.title.trim();
    const description = details.description.trim();
    const activities: NewChallenge['activityTypes'] = ['running', 'cycling', 'walking', 'strength'];
    if (title.length < 3 || title.length > 80 || description.length < 10 || description.length > 300) return false;
    if (!Number.isInteger(details.target) || details.target < 1 || details.target > 500) return false;
    if (details.activityTypes.length !== 1 || !activities.includes(details.activityTypes[0])) return false;
    if (!isFutureChallengeDeadline(details.deadline)) return false;

    const id = `ch-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const newChallenge: Challenge = {
      id, communityId, title, description, status: 'active',
      activityTypes: [...details.activityTypes], target: details.target,
      deadline: details.deadline,
    };
    setChallenges((prev) => [newChallenge, ...prev]);
    // El creador participa desde el mismo momento de creación.
    setChallengeParticipations((prev) => [...prev, {
      challengeId: id, userId: currentUser.id, joinedAt: new Date().toISOString(),
    }]);
    return true;
  };

  /** CHLS-59 — Inscribir una sola vez al usuario en un reto activo. */
  const joinChallenge = (challengeId: string) => {
    const challenge = challenges.find((c) => c.id === challengeId);
    if (!challenge || challenge.status !== 'active') return;
    const community = communities.find((item) => item.id === challenge.communityId);
    if (!community?.memberIds.includes(currentUser.id)) return;
    if (getCountedTrainings(challenge, challengeParticipations, trainings).length >= challenge.target) return;
    const joinedAt = new Date().toISOString();

    setChallengeParticipations((prev) => {
      if (prev.some((p) => p.challengeId === challengeId && p.userId === currentUser.id)) return prev;
      return [...prev, { challengeId, userId: currentUser.id, joinedAt }];
    });
  };

  /** CHLS-60 — Sincroniza entrenamientos por su ID estable (idempotente). */
  const syncTraining = (training: Training) => {
    if (!training.id.trim() || !users.some((user) => user.id === training.userId)) return;
    if (!Number.isFinite(Date.parse(training.activityDate))) return;
    if (!Number.isFinite(training.durationMinutes) || training.durationMinutes <= 0) return;

    let isDuplicate = false;
    setTrainings((prev) => {
      if (prev.some((activity) => activity.id === training.id)) {
        isDuplicate = true;
        return prev;
      }
      return [...prev, training];
    });
    if (isDuplicate) return;

    // HU-09 — Verificar si este entrenamiento es una nueva marca personal
    const activityType = training.activityType;
    const duration = training.durationMinutes;
    const userId = training.userId;

    setPersonalBestRecords((prevRecords) => {
      if (prevRecords.some((r) => r.trainingId === training.id)) return prevRecords;

      // Obtener todos los récords históricos de este usuario y actividad
      const userRecordsForActivity = prevRecords.filter(
        (r) => r.userId === userId && r.activityType === activityType,
      );

      // Encontrar la marca personal histórica almacenada más alta
      const previousBestRecord = userRecordsForActivity.reduce<PersonalBestRecord | null>(
        (best, curr) => (!best || curr.bestDurationMinutes > best.bestDurationMinutes ? curr : best),
        null,
      );

      if (!previousBestRecord) {
        // Primera marca para este usuario y actividad
        const newRecord: PersonalBestRecord = {
          id: `pb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          userId,
          activityType,
          bestDurationMinutes: duration,
          achievedAt: training.activityDate,
          trainingId: training.id,
        };

        const newAwardedMedal: AwardedMedal = {
          id: `award-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          userId,
          medalId: 'first-best',
          trainingId: training.id,
          earnedAt: training.activityDate,
          activityType,
          durationMinutes: duration,
        };

        setAwardedMedals((prevMedals) => {
          if (prevMedals.some((m) => m.trainingId === training.id && m.medalId === 'first-best')) return prevMedals;
          return [...prevMedals, newAwardedMedal];
        });

        return [...prevRecords, newRecord];
      }

      // Si los registros superan la marca personal histórica almacenada
      if (duration > previousBestRecord.bestDurationMinutes) {
        const newRecord: PersonalBestRecord = {
          id: `pb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          userId,
          activityType,
          bestDurationMinutes: duration,
          achievedAt: training.activityDate,
          trainingId: training.id,
        };

        const totalRecordsCount = userRecordsForActivity.length + 1;
        const threshold = medalConfig['multi-best']?.threshold ?? 3;

        setAwardedMedals((prevMedals) => {
          const hasMultiBest = prevMedals.some(
            (m) => m.userId === userId && m.activityType === activityType && m.medalId === 'multi-best',
          );
          const medalType = totalRecordsCount >= threshold && !hasMultiBest ? 'multi-best' : 'new-best';

          if (prevMedals.some((m) => m.trainingId === training.id && m.medalId === medalType)) return prevMedals;

          const newAwardedMedal: AwardedMedal = {
            id: `award-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            userId,
            medalId: medalType,
            trainingId: training.id,
            earnedAt: training.activityDate,
            activityType,
            durationMinutes: duration,
          };
          return [...prevMedals, newAwardedMedal];
        });

        return [...prevRecords, newRecord];
      }

      // Si no supera la marca personal histórica almacenada, no se modifica
      return prevRecords;
    });
  };

  /** Simulador local; el módulo de Rutinas llamará a syncTraining con su propio ID. */
  const registerTraining = (training: NewTraining) => {
    syncTraining({
      id: `demo-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      userId: currentUser.id,
      ...training,
    });
  };

  /** HU-09 — Asigna una medalla cuando se alcanza una nueva marca personal de forma directa */
  const assignNewMedal = (userId: string, activityType: ActivityType, trainingId: string) => {
    const alreadyAwarded = awardedMedals.some(
      (a) => a.userId === userId && a.trainingId === trainingId,
    );
    if (alreadyAwarded) return;

    const userRecords = personalBestRecords.filter(
      (r) => r.userId === userId && r.activityType === activityType,
    );
    const medalType = userRecords.length === 0 ? 'first-best' : 'new-best';
    const training = trainings.find((t) => t.id === trainingId);

    const newAwardedMedal: AwardedMedal = {
      id: `award-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      userId,
      medalId: medalType,
      trainingId,
      earnedAt: training?.activityDate ?? new Date().toISOString(),
      activityType,
      durationMinutes: training?.durationMinutes,
    };
    setAwardedMedals((prev) => [...prev, newAwardedMedal]);
  };

  /** HU-09 — Métodos auxiliares para consultar medallas y marcas de un usuario */
  const getUserMedals = (userId: string) => awardedMedals.filter((m) => m.userId === userId);
  const getUserPersonalBests = (userId: string) => personalBestRecords.filter((r) => r.userId === userId);

  /**
   * HU-20 — Aceptar una solicitud de amistad recibida.
   * Actualiza ambos perfiles a "Amigos" (se añaden mutuamente a friendIds)
   * y elimina la solicitud de la lista de pendientes.
   */
  const acceptFriendRequest = (requestId: string) => {
    const request = friendRequests.find((r) => r.id === requestId);
    // Solo el destinatario de la solicitud puede aceptarla
    if (!request || request.receiverId !== currentUser.id) return;

    const { senderId, receiverId } = request;

    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === senderId && !u.friendIds.includes(receiverId)) {
          return { ...u, friendIds: [...u.friendIds, receiverId] };
        }
        if (u.id === receiverId && !u.friendIds.includes(senderId)) {
          return { ...u, friendIds: [...u.friendIds, senderId] };
        }
        return u;
      }),
    );

    setFriendRequests((prev) => prev.filter((r) => r.id !== requestId));
  };

  /**
   * HU-20 — Rechazar una solicitud de amistad recibida.
   * La solicitud se elimina de la lista sin notificar al emisor.
   */
  const rejectFriendRequest = (requestId: string) => {
    const request = friendRequests.find((r) => r.id === requestId);
    // Solo el destinatario de la solicitud puede rechazarla
    if (!request || request.receiverId !== currentUser.id) return;

    setFriendRequests((prev) => prev.filter((r) => r.id !== requestId));
  };

  return (
    <AppContext.Provider
      value={{
        users, currentUser, switchUser,
        challenges, challengeParticipations, trainings, createChallenge, joinChallenge, syncTraining, registerTraining,
        communities, createCommunity, joinCommunity, leaveCommunity, deleteCommunity, removeMember,
        personalBestRecords, awardedMedals, medalConfig, assignNewMedal, getUserMedals, getUserPersonalBests,
        communities, createCommunity, joinCommunity, leaveCommunity, deleteCommunity,
        joinRequests, requestJoin,
        posts, createPost,
        comments, createComment,
        acceptJoinRequest,rejectJoinRequest,
        friendRequests, sendFriendRequest, cancelFriendRequest,
        acceptFriendRequest, rejectFriendRequest,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}



// ── Hook de acceso ─────────────────────────────────────────────────────────

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>');
  return ctx;
}
