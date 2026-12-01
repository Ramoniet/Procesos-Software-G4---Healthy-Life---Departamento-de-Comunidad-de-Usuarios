// Tipos base del dominio

export type UserRole = 'user' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  friendIds: string[]; // HU-20 — IDs de los usuarios con los que tiene amistad ("Amigos")
}

// Temáticas de salud y bienestar disponibles en el prototipo
export type CommunityTopic = 'nutricion' | 'ejercicio' | 'bienestar-mental';

export interface Community {
  id: string;
  name: string;
  description: string;
  topic: CommunityTopic;
  members: number;
  adminId: string;     // ID del usuario que creó/administra la comunidad
  memberIds: string[]; // IDs de todos los miembros (incluido el admin)
  bannedUserIds: string[]; // HU-16 CHLS 98
  createdAt: string;   // ISO date string
}
//HU-12
export interface Post {
  id: string;
  communityId: string;
  authorId: string;
  title: string;
  content: string;
  createdAt: string;
}

// HU-14 - Comentarios en publicaciones
export interface Comment {
  id: string;
  postId: string;
  authorId: string;
  content: string;
  createdAt: string;
}

//HU-03
export interface JoinRequest {
  id: string;
  communityId: string;
  userId: string;   // Usuario que solicita unirse a la comunidad
  createdAt: string; // ISO date string
}

// HU-17 — Solicitudes de amistad entre miembros de la comunidad
export interface FriendRequest {
  id: string;
  senderId: string;    // ID del usuario que envía la solicitud
  receiverId: string;  // ID del usuario destinatario
  createdAt: string;   // ISO date string
}

// HU-07: Retos colectivos y entrenamientos (mock de integración)
export type ActivityType = 'running' | 'cycling' | 'walking' | 'strength';

// HU-09 — Medallas virtuales por marca personal
export interface Medal {
  id: string;
  name: string;
  description: string;
  icon?: string;
  threshold?: number;
  earnedAt?: string;
}

export interface PersonalBestRecord {
  id?: string;
  userId: string;
  activityType: ActivityType;
  bestDurationMinutes: number;
  achievedAt: string;
  trainingId?: string;
}

export interface AwardedMedal {
  id?: string;
  userId: string;
  medalId: string;
  trainingId: string;
  earnedAt?: string;
  activityType?: ActivityType;
  durationMinutes?: number;
}

// HU-11 — `medalId` referencia el catálogo `medalConfig` de HU-09.
export interface MedalAwardNotification {
  id: string;
  userId: string;
  medalId: string;
  createdAt: string; // ISO 8601, momento en que se genera el aviso
}

export interface MedalRecord {
  userId: string;
  medals: Medal[];
}

export interface TrainingHistory {
  userId: string;
  activityType: ActivityType;
  durations: number[];
}

export interface MedalConfig {
  [key: string]: {
    name: string;
    description: string;
    icon?: string;
    threshold?: number;
  };
}

export interface Challenge {
  id: string;
  communityId: string;
  title: string;
  description: string;
  status: 'active' | 'completed';
  activityTypes: ActivityType[];
  target: number; // Número de entrenamientos compatibles necesarios
  deadline?: string; // YYYY-MM-DD local; los retos anteriores a HU-06 pueden no tener fecha
}

export interface ChallengeParticipation {
  challengeId: string;
  userId: string;
  joinedAt: string; // ISO 8601; solo se cuentan entrenamientos posteriores
}

export interface Training {
  id: string;
  userId: string;
  activityType: ActivityType;
  activityDate: string; // ISO 8601
  durationMinutes: number;
}

export type NewTraining = Omit<Training, 'id' | 'userId'>;

// Datos que introduce el administrador; la fecha es obligatoria en nuevos retos.
export type NewChallenge = Pick<Challenge, 'title' | 'description' | 'activityTypes' | 'target'> & {
  deadline: string;
};
