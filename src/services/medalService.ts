// HU-10 — Servicio para recuperar las medallas de un usuario desde su perfil
import type { ActivityType, AwardedMedal, MedalConfig } from '../types/index.ts';

/** Configuración de una medalla del catálogo definido en HU-09. */
type MedalConfigEntry = MedalConfig[string];

const DEFAULT_ICON = '🏅';

/**
 * Medalla obtenida por un usuario, resuelta contra el catálogo para que la
 * interfaz no tenga que volver a buscar nombre, descripción o icono.
 */
export interface UserMedal {
  award: AwardedMedal;
  medalId: string;
  name: string;
  description: string;
  icon: string;
  earnedAt?: string;
  activityType?: ActivityType;
  durationMinutes?: number;
}

/** Estado de una medalla del catálogo para un usuario concreto. */
export interface MedalCatalogEntry {
  medalId: string;
  name: string;
  description: string;
  icon: string;
  threshold?: number;
  earnedCount: number;
  unlocked: boolean;
}

/** Resumen de medallas usado en la cabecera del perfil. */
export interface MedalSummary {
  earned: number; // Total de medallas conseguidas (una por concesión)
  unlockedTypes: number; // Tipos distintos del catálogo desbloqueados
  catalogSize: number; // Tipos de medalla que existen en el catálogo
}

function resolveMedal(award: AwardedMedal, config: MedalConfigEntry | undefined): UserMedal {
  return {
    award,
    medalId: award.medalId,
    name: config?.name ?? award.medalId,
    description: config?.description ?? '',
    icon: config?.icon ?? DEFAULT_ICON,
    earnedAt: award.earnedAt,
    activityType: award.activityType,
    durationMinutes: award.durationMinutes,
  };
}

/** Fecha de obtención en milisegundos; las medallas sin fecha válidas van al final. */
function earnedTime(medal: UserMedal): number {
  if (!medal.earnedAt) return Number.NEGATIVE_INFINITY;
  const time = Date.parse(medal.earnedAt);
  return Number.isFinite(time) ? time : Number.NEGATIVE_INFINITY;
}

/**
 * HU-10 — Recupera las medallas obtenidas por un usuario.
 * Ordena de más reciente a más antigua y resuelve cada concesión contra el
 * catálogo de HU-09 (si un `medalId` desconocido no está en el catálogo se
 * conserva con el propio identificador como nombre).
 */
export function getMedalsByUser(
  userId: string,
  awardedMedals: readonly AwardedMedal[],
  medalConfig: MedalConfig,
): UserMedal[] {
  return awardedMedals
    .filter((award) => award.userId === userId)
    .map((award) => resolveMedal(award, medalConfig[award.medalId]))
    .sort((a, b) => earnedTime(b) - earnedTime(a));
}

/** HU-10 — Resumen de medallas del usuario para la cabecera del perfil. */
export function getMedalSummary(
  userId: string,
  awardedMedals: readonly AwardedMedal[],
  medalConfig: MedalConfig,
): MedalSummary {
  const awards = awardedMedals.filter((award) => award.userId === userId);
  const unlockedIds = new Set(awards.map((award) => award.medalId));
  const catalogIds = Object.keys(medalConfig);

  return {
    earned: awards.length,
    unlockedTypes: catalogIds.filter((medalId) => unlockedIds.has(medalId)).length,
    catalogSize: catalogIds.length,
  };
}

/**
 * HU-10 — Catálogo completo con el progreso del usuario: permite mostrar qué
 * medallas ya desbloqueó y cuáles siguen pendientes en su perfil.
 */
export function getMedalCatalog(
  userId: string,
  awardedMedals: readonly AwardedMedal[],
  medalConfig: MedalConfig,
): MedalCatalogEntry[] {
  const earnedCounts = new Map<string, number>();
  for (const award of awardedMedals) {
    if (award.userId !== userId) continue;
    earnedCounts.set(award.medalId, (earnedCounts.get(award.medalId) ?? 0) + 1);
  }

  return Object.entries(medalConfig).map(([medalId, config]) => {
    const earnedCount = earnedCounts.get(medalId) ?? 0;
    return {
      medalId,
      name: config.name,
      description: config.description,
      icon: config.icon ?? DEFAULT_ICON,
      threshold: config.threshold,
      earnedCount,
      unlocked: earnedCount > 0,
    };
  });
}
