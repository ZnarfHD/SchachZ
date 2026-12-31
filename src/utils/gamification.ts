import { CHESS_LESSONS } from '../content/curriculum';
import type { Language } from '../hooks/useLanguage';
import { UserProgress } from '../types/chess';

export interface ChessRank {
  level: number;
  title: string;
  titleEn: string;
  minXp: number;
  nextXp: number | null;
}

export const CHESS_RANKS: ChessRank[] = [
  { level: 1, title: 'Schach-Lehrling', titleEn: 'Chess Apprentice', minXp: 0, nextXp: 120 },
  { level: 2, title: 'Bauer', titleEn: 'Pawn', minXp: 120, nextXp: 300 },
  { level: 3, title: 'Springer', titleEn: 'Knight', minXp: 300, nextXp: 600 },
  { level: 4, title: 'Läufer', titleEn: 'Bishop', minXp: 600, nextXp: 1000 },
  { level: 5, title: 'Turm', titleEn: 'Rook', minXp: 1000, nextXp: 1550 },
  { level: 6, title: 'Dame', titleEn: 'Queen', minXp: 1550, nextXp: 2300 },
  { level: 7, title: 'FIDE-Meister', titleEn: 'FIDE Master', minXp: 2300, nextXp: 3400 },
  { level: 8, title: 'Großmeister', titleEn: 'Grandmaster', minXp: 3400, nextXp: null },
];

export function getRankInfo(
  xp: number,
  lang: Language = 'de'
): {
  current: ChessRank & { displayTitle: string };
  progressPct: number;
  xpToNext: number;
} {
  let current = CHESS_RANKS[0];
  for (const r of CHESS_RANKS) {
    if (xp >= r.minXp) current = r;
  }
  const displayTitle = lang === 'en' ? current.titleEn : current.title;
  if (current.nextXp === null) {
    return { current: { ...current, displayTitle }, progressPct: 100, xpToNext: 0 };
  }
  const span = current.nextXp - current.minXp;
  const gained = xp - current.minXp;
  return {
    current: { ...current, displayTitle },
    progressPct: Math.min(100, Math.round((gained / span) * 100)),
    xpToNext: Math.max(0, current.nextXp - xp),
  };
}

export interface AchievementDef {
  id: string;
  title: string;
  titleEn: string;
  description: string;
  descriptionEn: string;
  check: (p: UserProgress) => boolean;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first-solve',
    title: 'Erster Zug ins Glück',
    titleEn: 'First Step',
    description: 'Erste Lehrbuch-Aufgabe erfolgreich gelöst.',
    descriptionEn: 'Solved your first textbook lesson.',
    check: (p) => Object.values(p.records).some((r) => r.solved),
  },
  {
    id: 'placement-complete',
    title: 'Elo eingestuft',
    titleEn: 'Rating Set',
    description: 'Den Einstufungstest abgeschlossen.',
    descriptionEn: 'Completed the placement test.',
    check: (p) => p.placementDone,
  },
  {
    id: 'combo-3',
    title: 'Treffer-Serie',
    titleEn: 'Clean Streak',
    description: '3 Aufgaben hintereinander ohne Fehler und Hinweis gelöst.',
    descriptionEn: 'Solved 3 puzzles in a row with no mistakes or hints.',
    check: (p) => p.bestCombo >= 3,
  },
  {
    id: 'combo-7',
    title: 'Taktik-Serie',
    titleEn: 'Tactics Streak',
    description: '7 Aufgaben in Folge komplett fehlerfrei gelöst.',
    descriptionEn: 'Solved 7 puzzles in a row without a mistake.',
    check: (p) => p.bestCombo >= 7,
  },
  {
    id: 'band0-master',
    title: 'Figuren-Kenner',
    titleEn: 'Piece Basics',
    description: 'Alle 6 Kapitel aus Band 0 (Erste Schritte) abgeschlossen.',
    descriptionEn: 'Finished all 6 chapters in Volume 0 (First Steps).',
    check: (p) =>
      CHESS_LESSONS.filter((l) => l.bookId === 'band-0').every((l) => p.records[l.id]?.solved),
  },
  {
    id: 'ten-lessons',
    title: 'Fleißiger Schüler',
    titleEn: 'Dedicated Learner',
    description: 'Mindestens 10 verschiedene Kapitel gelöst.',
    descriptionEn: 'Completed at least 10 different lessons.',
    check: (p) => Object.values(p.records).filter((r) => r.solved).length >= 10,
  },
  {
    id: 'twentyfive-lessons',
    title: 'Turnier-Kandidat',
    titleEn: 'Club Contender',
    description: 'Mindestens 25 verschiedene Kapitel gelöst.',
    descriptionEn: 'Completed at least 25 different lessons.',
    check: (p) => Object.values(p.records).filter((r) => r.solved).length >= 25,
  },
  {
    id: 'rush-5',
    title: 'Schneller Taktiker',
    titleEn: 'Quick Tactician',
    description: 'Mindestens 5 Treffer im 3-Minuten Taktik-Sprint erzielt.',
    descriptionEn: 'Scored at least 5 in the 3-minute Tactics Sprint.',
    check: (p) => p.rushBestScore >= 5,
  },
  {
    id: 'coord-15',
    title: 'Brett-Kompass',
    titleEn: 'Board Vision',
    description: 'Mindestens 15 Felder im 30s Koordinaten-Sprint gefunden.',
    descriptionEn: 'Found at least 15 squares in the 30s Coordinate Sprint.',
    check: (p) => p.coordBestScore >= 15,
  },
  {
    id: 'practice-win',
    title: 'Praxis-Sieger',
    titleEn: 'Practice Winner',
    description: 'Eine Übungspartie oder einen Endspiel-Drill gegen den Computer gewonnen.',
    descriptionEn: 'Won a practice game or endgame drill against the computer.',
    check: (p) => p.practiceGamesCompleted >= 1,
  },
];

export interface DailyQuestItem {
  id: string;
  title: string;
  current: number;
  target: number;
  rewardXp: number;
  done: boolean;
}

export function getDailyQuests(progress: UserProgress, lang: Language = 'de'): DailyQuestItem[] {
  const dq = progress.dailyQuests;
  return [
    {
      id: 'q-puzzles',
      title: lang === 'en' ? 'Solve 3 lessons or puzzles' : 'Löse 3 Lektionen oder Rätsel',
      current: Math.min(3, dq.puzzlesSolved),
      target: 3,
      rewardXp: 40,
      done: dq.puzzlesSolved >= 3,
    },
    {
      id: 'q-clean',
      title:
        lang === 'en'
          ? 'Solve 2 puzzles cleanly without hints'
          : '2 Aufgaben fehlerfrei ohne Hinweis',
      current: Math.min(2, dq.cleanSolves),
      target: 2,
      rewardXp: 50,
      done: dq.cleanSolves >= 2,
    },
    {
      id: 'q-coord',
      title:
        lang === 'en'
          ? 'Coordinate Sprint: hit 10 squares'
          : 'Koordinaten-Sprint: 10 Felder treffen',
      current: Math.min(10, dq.coordBestToday),
      target: 10,
      rewardXp: 35,
      done: dq.coordBestToday >= 10,
    },
  ];
}

export function evaluateAchievements(progress: UserProgress): string[] {
  const unlocked = new Set(progress.unlockedAchievements);
  for (const a of ACHIEVEMENTS) {
    if (a.check(progress)) {
      unlocked.add(a.id);
    }
  }
  return Array.from(unlocked);
}

/**
 * 6 curated lesson IDs spanning 420 Elo to 1860 Elo for the placement test.
 */
export const PLACEMENT_LESSON_IDS = [
  'b0-04', // 420 Elo: Check Defense
  'b1-05', // 720 Elo: Back-Rank Mate
  'b2-01', // 880 Elo: Knight Fork
  'b3-02', // 1080 Elo: Defend Scholar's Mate
  'b4-01', // 1380 Elo: Smothered Mate
  'b6-05', // 1860 Elo: Zwischenzug
];
