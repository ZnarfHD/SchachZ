import { CHESS_LESSONS } from '../content/curriculum';
import { ChessLesson, SkillLevel, UserProgress } from '../types/chess';
import { evaluateAchievements } from './gamification';

const STORAGE_KEY = 'schachwerk_progress_v2';
const LEGACY_KEY = 'schachwerk_progress_v1';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function createEmptyDailyQuests(date: string) {
  return {
    date,
    puzzlesSolved: 0,
    cleanSolves: 0,
    practiceMoves: 0,
    coordBestToday: 0,
  };
}

export function createDefaultProgress(level: SkillLevel = 'beginner'): UserProgress {
  const startElo = level === 'beginner' ? 550 : level === 'intermediate' ? 1100 : 1500;
  const today = todayIso();
  return {
    elo: startElo,
    eloRd: 220, // High initial uncertainty -> faster early Elo calibration
    skillLevel: level,
    placementDone: false,
    xp: 0,
    currentCombo: 0,
    bestCombo: 0,
    rushBestScore: 0,
    coordBestScore: 0,
    practiceGamesCompleted: 0,
    unlockedAchievements: [],
    dailyQuests: createEmptyDailyQuests(today),
    records: {},
    solvedToday: 0,
    dailyGoal: 5,
    lastActiveDate: today,
    streakDays: 1,
    boardTheme: 'tournament',
    soundEnabled: true,
    eloHistory: [startElo],
  };
}

export function loadProgress(): UserProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY);
    if (!raw) return createDefaultProgress('beginner');
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    const today = todayIso();
    const base = createDefaultProgress(parsed.skillLevel || 'beginner');
    const merged: UserProgress = {
      ...base,
      ...parsed,
      dailyQuests:
        parsed.dailyQuests && parsed.dailyQuests.date === today
          ? parsed.dailyQuests
          : createEmptyDailyQuests(today),
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements
        : [],
    };

    if (parsed.lastActiveDate && parsed.lastActiveDate !== today) {
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      merged.streakDays = parsed.lastActiveDate === yesterday ? (parsed.streakDays || 0) + 1 : 1;
      merged.solvedToday = 0;
      merged.lastActiveDate = today;
      merged.dailyQuests = createEmptyDailyQuests(today);
    }

    merged.unlockedAchievements = evaluateAchievements(merged);
    return merged;
  } catch {
    return createDefaultProgress('beginner');
  }
}

export function saveProgress(progress: UserProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota issues
  }
}

/**
 * Glicko-inspired dynamic Elo calibration + XP & Combo reward + Spaced Repetition scheduling.
 */
export function recordLessonResult(
  prev: UserProgress,
  lesson: ChessLesson,
  mistakes: number,
  hintsUsed: number
): { next: UserProgress; xpEarned: number; eloDelta: number } {
  const now = Date.now();
  const existing = prev.records[lesson.id];
  const cleanSolve = mistakes === 0 && hintsUsed === 0;

  // Spaced-repetition interval calculation
  let nextIntervalDays = 1;
  if (cleanSolve) {
    nextIntervalDays = existing ? Math.min(30, Math.round(existing.intervalDays * 2.2) + 1) : 3;
  } else if (mistakes <= 1 && hintsUsed <= 1) {
    nextIntervalDays = 1;
  } else {
    nextIntervalDays = 0.25;
  }

  // Dynamic K-factor based on Elo RD (fast calibration early on, steady later)
  const rdFactor = Math.max(16, Math.min(54, Math.round(prev.eloRd / 4.2)));
  const kFactor = existing?.solved ? Math.round(rdFactor * 0.45) : rdFactor;
  const expected = 1 / (1 + Math.pow(10, (lesson.rating - prev.elo) / 400));
  const actualScore = cleanSolve ? 1 : mistakes <= 1 && hintsUsed <= 1 ? 0.65 : 0.3;
  const eloDelta = Math.round(kFactor * (actualScore - expected));
  const nextElo = Math.max(250, Math.min(2400, prev.elo + eloDelta));
  const nextRd = Math.max(65, prev.eloRd - 8);

  // Combo & XP gamification
  const nextCombo = cleanSolve ? prev.currentCombo + 1 : 0;
  const bestCombo = Math.max(prev.bestCombo, nextCombo);
  const comboBonus = cleanSolve ? Math.min(35, nextCombo * 5) : 0;
  const baseXp = existing?.solved ? 15 : 30 + lesson.difficulty * 6;
  const penalty = mistakes * 5 + hintsUsed * 4;
  const xpEarned = Math.max(10, baseXp + comboBonus - penalty);

  const today = todayIso();
  const dq =
    prev.dailyQuests.date === today ? { ...prev.dailyQuests } : createEmptyDailyQuests(today);
  dq.puzzlesSolved += 1;
  if (cleanSolve) dq.cleanSolves += 1;

  const nextHistory = [...(prev.eloHistory || [prev.elo]), nextElo].slice(-28);

  // Auto-align skill level recommendation when Elo crosses thresholds
  const nextSkill: SkillLevel =
    nextElo < 920 ? 'beginner' : nextElo < 1450 ? 'intermediate' : 'club';

  const draft: UserProgress = {
    ...prev,
    elo: nextElo,
    eloRd: nextRd,
    skillLevel: nextSkill,
    xp: prev.xp + xpEarned,
    currentCombo: nextCombo,
    bestCombo,
    dailyQuests: dq,
    eloHistory: nextHistory,
    solvedToday: prev.solvedToday + 1,
    lastActiveDate: today,
    records: {
      ...prev.records,
      [lesson.id]: {
        solved: true,
        mistakes: (existing?.mistakes || 0) + mistakes,
        hintsUsed: (existing?.hintsUsed || 0) + hintsUsed,
        intervalDays: nextIntervalDays,
        nextReviewAt: now + nextIntervalDays * 86400000,
        lastSeenAt: now,
      },
    },
  };

  draft.unlockedAchievements = evaluateAchievements(draft);
  return { next: draft, xpEarned, eloDelta };
}

export function applyPlacementResult(
  prev: UserProgress,
  calibratedElo: number
): UserProgress {
  const skillLevel: SkillLevel =
    calibratedElo < 900 ? 'beginner' : calibratedElo < 1420 ? 'intermediate' : 'club';
  const next: UserProgress = {
    ...prev,
    elo: calibratedElo,
    eloRd: 120,
    skillLevel,
    placementDone: true,
    xp: prev.xp + 75,
    eloHistory: [...prev.eloHistory, calibratedElo].slice(-28),
  };
  next.unlockedAchievements = evaluateAchievements(next);
  return next;
}

export function getRecommendedLesson(
  progress: UserProgress,
  lang: 'de' | 'en' = 'de'
): {
  lesson: ChessLesson;
  reason: string;
} {
  const now = Date.now();
  const en = lang === 'en';

  const dueReviews = CHESS_LESSONS.filter((l) => {
    const rec = progress.records[l.id];
    return rec && rec.solved && rec.nextReviewAt <= now;
  }).sort(
    (a, b) => (progress.records[a.id]?.nextReviewAt || 0) - (progress.records[b.id]?.nextReviewAt || 0)
  );

  if (dueReviews.length > 0) {
    return {
      lesson: dueReviews[0],
      reason: en ? 'Review due (Spaced Repetition)' : 'Wiederholung fällig (Spaced Repetition)',
    };
  }

  const unsolved = CHESS_LESSONS.filter((l) => !progress.records[l.id]?.solved);
  if (unsolved.length > 0) {
    const sorted = [...unsolved].sort((a, b) => {
      const distA = Math.abs(a.rating - progress.elo);
      const distB = Math.abs(b.rating - progress.elo);
      return distA - distB;
    });
    return {
      lesson: sorted[0],
      reason: en
        ? `Matched to your level (${progress.elo} Elo)`
        : `Passend zu deinem Niveau (${progress.elo} Elo)`,
    };
  }

  const weakest = [...CHESS_LESSONS].sort(
    (a, b) => (progress.records[b.id]?.mistakes || 0) - (progress.records[a.id]?.mistakes || 0)
  )[0];

  return {
    lesson: weakest,
    reason: en ? 'Practice for mastery' : 'Wiederholung zur Festigung',
  };
}

export function getDueReviewCount(progress: UserProgress): number {
  const now = Date.now();
  return CHESS_LESSONS.filter((l) => {
    const rec = progress.records[l.id];
    return rec && rec.solved && rec.nextReviewAt <= now;
  }).length;
}
