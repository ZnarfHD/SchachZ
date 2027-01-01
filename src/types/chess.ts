export type BoardTheme = 'tournament' | 'walnut' | 'slate' | 'ocean' | 'marble';

export type SkillLevel = 'beginner' | 'intermediate' | 'club';

export type TacticCategory =
  | 'Grundlagen'
  | 'Mattbilder'
  | 'Gabel'
  | 'Fesselung'
  | 'Spieß'
  | 'Abzug'
  | 'Ablenkung'
  | 'Eröffnung'
  | 'Endspiel'
  | 'Strategie';

export interface BoardArrow {
  from: string;
  to: string;
  color?: 'accent' | 'danger' | 'info';
}

export interface ChessLesson {
  id: string;
  bookId: string;
  chapterNumber: number;
  title: string;
  subtitle: string;
  category: TacticCategory;
  difficulty: 1 | 2 | 3 | 4 | 5;
  rating: number;
  bookRef: string;
  fen: string;
  orientation: 'w' | 'b';
  concept: string;
  goal: string;
  /** UCI move sequence: indices 0, 2, 4... are player moves; 1, 3, 5... are forced opponent replies */
  solution: string[];
  alternativeFirstMoves?: string[];
  acceptAnyMate?: boolean;
  hintText: string;
  explanation: string;
  takeaway?: string;
  introArrows?: BoardArrow[];
  solutionArrows?: BoardArrow[];
}

export interface ChessBook {
  id: string;
  volumeNumber: number;
  title: string;
  eloRange: string;
  methodology: string;
  summary: string;
  keyRules: string[];
  targetLevel: SkillLevel;
  previewFen: string;
}

export interface PracticeScenario {
  id: string;
  title: string;
  category: string;
  difficultyLabel: string;
  botLevel: 1 | 2 | 3 | 4 | 5;
  fen: string;
  playerColor: 'w' | 'b';
  objective: string;
  tip: string;
}

export interface LessonRecord {
  solved: boolean;
  mistakes: number;
  hintsUsed: number;
  intervalDays: number;
  nextReviewAt: number;
  lastSeenAt: number;
}

export interface DailyQuestState {
  date: string;
  puzzlesSolved: number;
  cleanSolves: number;
  practiceMoves: number;
  coordBestToday: number;
}

export interface UserProgress {
  elo: number;
  /** Glicko-inspired rating deviation: starts high (fast calibration) and narrows with experience */
  eloRd: number;
  skillLevel: SkillLevel;
  placementDone: boolean;
  xp: number;
  currentCombo: number;
  bestCombo: number;
  rushBestScore: number;
  coordBestScore: number;
  practiceGamesCompleted: number;
  unlockedAchievements: string[];
  dailyQuests: DailyQuestState;
  records: Record<string, LessonRecord>;
  solvedToday: number;
  dailyGoal: number;
  lastActiveDate: string;
  streakDays: number;
  boardTheme: BoardTheme;
  soundEnabled: boolean;
  eloHistory: number[];
}

export type AppView = 'curriculum' | 'tactics' | 'practice' | 'club' | 'roadmap';
