import type {
  ActivityType, AwardedMedal, MedalAwardNotification, PersonalBestRecord, Training,
} from '../types/index.ts';

export interface TrainingProgress {
  trainings: Training[];
  personalBestRecords: PersonalBestRecord[];
  awardedMedals: AwardedMedal[];
  medalNotifications: MedalAwardNotification[];
}

function awardMedal(progress: TrainingProgress, award: Omit<AwardedMedal, 'id'>, createdAt: string): TrainingProgress {
  const { userId, trainingId, medalId } = award;
  if (progress.awardedMedals.some((medal) => medal.userId === userId && medal.trainingId === trainingId)) {
    return progress;
  }

  const awardKey = JSON.stringify([userId, trainingId]);
  return {
    ...progress,
    awardedMedals: [...progress.awardedMedals, { ...award, id: `award-${awardKey}` }],
    medalNotifications: [...progress.medalNotifications, {
      id: `medal-notification-${awardKey}`, userId, medalId, createdAt,
    }],
  };
}

export function recordSyncedTraining(
  progress: TrainingProgress, training: Training, multiBestThreshold: number, createdAt: string,
): TrainingProgress {
  const { id: trainingId, userId, activityType, durationMinutes, activityDate } = training;
  if (progress.trainings.some((entry) => entry.id === trainingId)) return progress;

  const synced = { ...progress, trainings: [...progress.trainings, training] };
  if (progress.personalBestRecords.some((record) => record.trainingId === trainingId)) return synced;

  const activityRecords = progress.personalBestRecords.filter(
    (record) => record.userId === userId && record.activityType === activityType,
  );
  if (activityRecords.some((record) => record.bestDurationMinutes >= durationMinutes)) return synced;

  let medalId = 'first-best';
  if (activityRecords.length > 0) {
    const hasMultiBest = progress.awardedMedals.some(
      (medal) => medal.userId === userId && medal.activityType === activityType && medal.medalId === 'multi-best',
    );
    medalId = activityRecords.length + 1 >= multiBestThreshold && !hasMultiBest ? 'multi-best' : 'new-best';
  }

  const personalBest: PersonalBestRecord = {
    id: `pb-training-${trainingId}`,
    userId,
    activityType,
    bestDurationMinutes: durationMinutes,
    achievedAt: activityDate,
    trainingId,
  };
  return awardMedal(
    { ...synced, personalBestRecords: [...progress.personalBestRecords, personalBest] },
    { userId, medalId, trainingId, earnedAt: activityDate, activityType, durationMinutes },
    createdAt,
  );
}

export function assignTrainingMedal(
  progress: TrainingProgress, userId: string, activityType: ActivityType, trainingId: string, createdAt: string,
): TrainingProgress {
  const training = progress.trainings.find((entry) => entry.id === trainingId);
  if (training && training.userId !== userId) return progress;

  const hasPersonalBest = progress.personalBestRecords.some(
    (record) => record.userId === userId && record.activityType === activityType,
  );
  return awardMedal(progress, {
    userId,
    medalId: hasPersonalBest ? 'new-best' : 'first-best',
    trainingId,
    earnedAt: training?.activityDate ?? createdAt,
    activityType,
    durationMinutes: training?.durationMinutes,
  }, createdAt);
}
