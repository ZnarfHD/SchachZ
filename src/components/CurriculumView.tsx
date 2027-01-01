import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Flame,
  Gauge,
  ListChecks,
  Trophy,
} from 'lucide-react';
import { CHESS_BOOKS, CHESS_LESSONS } from '../content/curriculum';
import { localizeBook, localizeLesson } from '../content/translationsEn';
import { useLanguage } from '../hooks/useLanguage';
import { BoardTheme, ChessBook, ChessLesson, SkillLevel, UserProgress } from '../types/chess';
import { getDailyQuests, getRankInfo } from '../utils/gamification';
import { categoryLabel } from '../utils/notation';
import { getRecommendedLesson } from '../utils/storage';
import { LessonPlayer } from './LessonPlayer';
import { MiniBoard } from './MiniBoard';
import { PWAInstallButton } from './PWAInstallBanner';

interface CurriculumViewProps {
  progress: UserProgress;
  activeLessonId: string | null;
  selectedBookId: string;
  onSelectBook: (bookId: string) => void;
  onSelectLesson: (lessonId: string | null) => void;
  onChangeLevel: (level: SkillLevel) => void;
  onChangeTheme: (theme: BoardTheme) => void;
  onToggleSound: () => void;
  onStartPlacement: () => void;
  onOpenMiniGame: (mode: 'rush' | 'coords') => void;
  onSolved: (lesson: ChessLesson, mistakes: number, hintsUsed: number) => { xpEarned: number; eloDelta: number };
}

export const CurriculumView: React.FC<CurriculumViewProps> = ({
  progress,
  activeLessonId,
  selectedBookId,
  onSelectBook,
  onSelectLesson,
  onChangeLevel,
  onChangeTheme,
  onToggleSound,
  onStartPlacement,
  onOpenMiniGame,
  onSolved,
}) => {
  const { lang, tr } = useLanguage();
  const [showQuestsMobile, setShowQuestsMobile] = useState(false);
  const [showGuide, setShowGuide] = useState(true);

  const activeLesson = activeLessonId
    ? CHESS_LESSONS.find((l) => l.id === activeLessonId) || null
    : null;

  if (activeLesson) {
    const rawBook = CHESS_BOOKS.find((b) => b.id === activeLesson.bookId);
    const book = rawBook ? localizeBook(rawBook, lang) : null;
    const currentIdx = CHESS_LESSONS.findIndex((l) => l.id === activeLesson.id);
    const rawNextLesson = CHESS_LESSONS[currentIdx + 1] || null;
    const nextLesson = rawNextLesson ? localizeLesson(rawNextLesson, lang) : null;

    return (
      <div className="space-y-6">
        <LessonPlayer
          lesson={activeLesson}
          bookTitle={
            book
              ? tr(`Band ${book.volumeNumber}: ${book.title}`, `Vol. ${book.volumeNumber}: ${book.title}`)
              : tr('Lehrplan', 'Curriculum')
          }
          boardTheme={progress.boardTheme}
          soundEnabled={progress.soundEnabled}
          currentCombo={progress.currentCombo}
          onChangeTheme={onChangeTheme}
          onToggleSound={onToggleSound}
          onSolved={onSolved}
          onBack={() => onSelectLesson(null)}
          onNext={nextLesson ? () => onSelectLesson(nextLesson.id) : () => onSelectLesson(null)}
          nextLabel={
            nextLesson
              ? tr(`Weiter: ${nextLesson.title}`, `Next: ${nextLesson.title}`)
              : tr('Zur Band-Übersicht', 'Back to books')
          }
          alreadySolved={Boolean(progress.records[activeLesson.id]?.solved)}
        />
      </div>
    );
  }

  const recommendation = getRecommendedLesson(progress, lang);
  const localizedRecLesson = localizeLesson(recommendation.lesson, lang);
  const rawRecBook = CHESS_BOOKS.find((b) => b.id === recommendation.lesson.bookId);
  const totalSolved = CHESS_LESSONS.filter((l) => progress.records[l.id]?.solved).length;
  const rawActiveBook: ChessBook =
    CHESS_BOOKS.find((b) => b.id === selectedBookId) || CHESS_BOOKS[0];
  const activeBook = localizeBook(rawActiveBook, lang);
  const activeBookLessons = CHESS_LESSONS.filter((l) => l.bookId === activeBook.id).map((l) =>
    localizeLesson(l, lang)
  );

  const rankInfo = getRankInfo(progress.xp, lang);
  const dailyQuests = getDailyQuests(progress, lang);
  const completedQuestsCount = dailyQuests.filter((q) => q.done).length;

  return (
    <div className="space-y-10">
      {/* Hero + Recommendation Anchor */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between gap-6">
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>{tr('Schritt-für-Schritt-Lehrplan', 'Step-by-step curriculum')}</span>
              <span aria-hidden="true">·</span>
              <span>{tr('7 Bände (Band 0 bis 6)', '7 volumes (Vol. 0 to 6)')}</span>
              <span aria-hidden="true">·</span>
              <span>
                {tr(`${CHESS_LESSONS.length} Kapitel`, `${CHESS_LESSONS.length} chapters`)}
              </span>
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-semibold text-slate-900 dark:text-slate-100 tracking-tight leading-[1.12] text-balance">
              {tr(
                'Schach lernen, Schritt für Schritt nach Buch.',
                'Learn chess step by step, chapter by chapter.'
              )}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-[62ch]">
              {tr(
                'Von den ersten Figurenzügen bis zu Endspielen und Mittelspielplänen: Trainiere nach Stappenmethode, Jussupow, Capablanca, Silman und Nimzowitsch. Mit Fehler-Hinweisen, XP-Rängen, Tages-Quests, Teams und Partien gegen Freunde.',
                'From basic piece movement to endgames and middlegame plans: train with classic lessons inspired by the Steps Method, Yusupov, Capablanca, Silman, and Nimzowitsch. Includes move feedback, XP ranks, daily quests, teams, and matches with friends.'
              )}
            </p>
          </div>

          {/* Skill Level Selector + Adaptive Placement Test Button */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/75 dark:bg-slate-800 rounded-lg">
              {(
                [
                  { id: 'beginner', label: tr('Einsteiger', 'Beginner') },
                  { id: 'intermediate', label: tr('Fortgeschritten', 'Intermediate') },
                  { id: 'club', label: tr('Vereinsspieler', 'Club Player') },
                ] as const
              ).map((lvl) => (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => {
                    onChangeLevel(lvl.id);
                    const targetBand =
                      lvl.id === 'beginner'
                        ? 'band-0'
                        : lvl.id === 'intermediate'
                        ? 'band-3'
                        : 'band-5';
                    onSelectBook(targetBand);
                  }}
                  className={`min-h-[40px] px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    progress.skillLevel === lvl.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {lvl.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onStartPlacement}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Gauge className="w-4 h-4 text-[#0F5132] dark:text-emerald-400" />
              {progress.placementDone
                ? tr('Elo neu testen (6 Fragen)', 'Retake Elo test (6 questions)')
                : tr('Elo-Einstufungstest starten', 'Start Elo placement test')}
            </button>
          </div>
        </div>

        {/* Right Hero Anchor: Recommended Next Step */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="w-24 sm:w-28 shrink-0">
              <MiniBoard fen={localizedRecLesson.fen} theme={progress.boardTheme} />
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="text-xs font-medium text-[#0F5132] dark:text-emerald-400">
                {recommendation.reason}
              </div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                {localizedRecLesson.title}
              </h2>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  {rawRecBook
                    ? tr(`Band ${rawRecBook.volumeNumber}`, `Vol. ${rawRecBook.volumeNumber}`)
                    : tr('Lehrplan', 'Curriculum')}
                </span>
                <span aria-hidden="true">·</span>
                <span>{categoryLabel(localizedRecLesson.category, lang)}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{localizedRecLesson.rating} Elo</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2 pt-0.5">
                {localizedRecLesson.goal}
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
              <strong className="text-slate-900 dark:text-slate-100">{progress.elo} Elo</strong> ·{' '}
              {totalSolved}/{CHESS_LESSONS.length} {tr('Kapitel', 'chapters')}
            </div>
            <button
              type="button"
              onClick={() => onSelectLesson(localizedRecLesson.id)}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-semibold text-white bg-[#0F5132] hover:bg-[#0B3E26] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {tr('Jetzt trainieren', 'Start training')}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Gamification Strip: Rank + XP + Streak + Daily Quests */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {tr('Dein aktueller Schach-Rang', 'Your current chess rank')}
              </div>
              <div className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                {tr(
                  `Stufe ${rankInfo.current.level}: ${rankInfo.current.displayTitle}`,
                  `Level ${rankInfo.current.level}: ${rankInfo.current.displayTitle}`
                )}
              </div>
            </div>
            <div className="text-right font-mono tabular-nums">
              <div className="text-sm font-semibold text-[#0F5132] dark:text-emerald-400">
                {progress.xp} XP
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 justify-end">
                <Flame className="w-3.5 h-3.5 text-amber-500" />
                {progress.streakDays}{' '}
                {tr(
                  progress.streakDays === 1 ? 'Tag Serie' : 'Tage Serie',
                  progress.streakDays === 1 ? 'day streak' : 'days streak'
                )}
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mb-1.5">
              <span>{tr('Fortschritt zum nächsten Rang', 'Progress to next rank')}</span>
              <span>
                {rankInfo.current.nextXp !== null
                  ? tr(`noch ${rankInfo.xpToNext} XP`, `${rankInfo.xpToNext} XP left`)
                  : tr('Höchster Rang erreicht', 'Top rank reached')}
              </span>
            </div>
            <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0F5132] dark:bg-emerald-500 rounded-full transition-all duration-300"
                style={{ width: `${rankInfo.progressPct}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <span className="text-slate-600 dark:text-slate-400 font-mono tabular-nums inline-flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-amber-500" />
              {progress.unlockedAchievements.length}/10 {tr('Erfolge', 'achievements')} ·{' '}
              {tr('Beste Serie', 'Best streak')}: {progress.bestCombo}x
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenMiniGame('rush')}
                className="font-medium text-[#0F5132] dark:text-emerald-400 hover:underline underline-offset-2 cursor-pointer"
              >
                {tr('3-Min Sprint', '3-Min Rush')}
              </button>
              <button
                type="button"
                onClick={() => onOpenMiniGame('coords')}
                className="font-medium text-[#0F5132] dark:text-emerald-400 hover:underline underline-offset-2 cursor-pointer"
              >
                {tr('Koordinaten', 'Coordinates')}
              </button>
            </div>
          </div>
        </div>

        {/* Daily Quests Card */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                {tr('Heutige Trainings-Quests', "Today's training quests")}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {tr(
                  `${completedQuestsCount} von ${dailyQuests.length} abgeschlossen`,
                  `${completedQuestsCount} of ${dailyQuests.length} completed`
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowQuestsMobile((s) => !s)}
              className="sm:hidden text-xs font-medium text-[#0F5132] dark:text-emerald-400 cursor-pointer"
            >
              {showQuestsMobile ? tr('Einklappen', 'Hide') : tr('Anzeigen', 'Show')}
            </button>
          </div>

          <div
            className={`grid grid-cols-1 sm:grid-cols-3 gap-3 ${
              showQuestsMobile ? 'grid' : 'hidden sm:grid'
            }`}
          >
            {dailyQuests.map((q) => (
              <div
                key={q.id}
                className={`rounded-lg border p-3.5 flex flex-col justify-between gap-2.5 ${
                  q.done
                    ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/35'
                    : 'border-slate-200 dark:border-slate-800 bg-[#F6F7F9]/70 dark:bg-slate-950/70'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                    {q.title}
                  </span>
                  {q.done && (
                    <CheckCircle2 className="w-4 h-4 text-[#0F5132] dark:text-emerald-400 shrink-0" />
                  )}
                </div>
                <div>
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mb-1">
                    <span>
                      {q.current}/{q.target}
                    </span>
                    <span className="text-[#0F5132] dark:text-emerald-400 font-medium">
                      +{q.rewardXp} XP
                    </span>
                  </div>
                  <div className="h-1.5 bg-slate-200/80 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0F5132] dark:bg-emerald-500 rounded-full transition-all duration-300"
                      style={{ width: `${Math.round((q.current / q.target) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7 Lehrbuch-Bände Grid */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">
              {tr('Die 7 Lehrbuch-Bände (Band 0 bis Band 6)', 'The 7 Study Volumes (Vol. 0 to 6)')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              {tr(
                'Starte bei Band 0, wenn du die Figurenzüge frisch lernst, oder springe direkt zu deinem Niveau.',
                'Start at Volume 0 if you are learning how pieces move, or jump straight to your Elo level.'
              )}
            </p>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {tr('Fortschritt', 'Progress')}: {Math.round((totalSolved / CHESS_LESSONS.length) * 100)}% ({totalSolved} /{' '}
            {CHESS_LESSONS.length})
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {CHESS_BOOKS.map((rawBook) => {
            const book = localizeBook(rawBook, lang);
            const lessonsInBook = CHESS_LESSONS.filter((l) => l.bookId === book.id);
            const solvedCount = lessonsInBook.filter((l) => progress.records[l.id]?.solved).length;
            const isSelected = book.id === activeBook.id;

            return (
              <button
                key={book.id}
                type="button"
                onClick={() => onSelectBook(book.id)}
                className={`text-left bg-white dark:bg-slate-900 rounded-xl p-5 border transition-colors flex flex-col justify-between gap-4 cursor-pointer ${
                  isSelected
                    ? 'border-[#0F5132] dark:border-emerald-500 ring-1 ring-[#0F5132] dark:ring-emerald-500'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className="w-20 shrink-0">
                    <MiniBoard fen={book.previewFen} theme={progress.boardTheme} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      <span>{tr(`Band ${book.volumeNumber}`, `Vol. ${book.volumeNumber}`)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{book.eloRange}</span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 mt-1 leading-snug">
                      {book.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {book.methodology}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {book.summary}
                </p>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5 font-mono tabular-nums">
                      <span>
                        {solvedCount}/{lessonsInBook.length} {tr('gelöst', 'solved')}
                      </span>
                      <span>{Math.round((solvedCount / lessonsInBook.length) * 100)}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#0F5132] dark:bg-emerald-500 rounded-full transition-all duration-300"
                        style={{ width: `${(solvedCount / lessonsInBook.length) * 100}%` }}
                      />
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected Book Chapter Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <BookOpen className="w-3.5 h-3.5 text-[#0F5132] dark:text-emerald-400" />
              <span>{tr(`Band ${activeBook.volumeNumber}`, `Vol. ${activeBook.volumeNumber}`)}</span>
              <span aria-hidden="true">·</span>
              <span>{activeBook.eloRange}</span>
              <span aria-hidden="true">·</span>
              <span>{activeBook.methodology}</span>
            </div>
            <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
              {activeBook.title}: {tr('Inhaltsverzeichnis', 'Chapters')}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              const firstUnsolved =
                activeBookLessons.find((l) => !progress.records[l.id]?.solved) ||
                activeBookLessons[0];
              if (firstUnsolved) onSelectLesson(firstUnsolved.id);
            }}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 text-xs font-semibold text-white bg-[#0F5132] hover:bg-[#0B3E26] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {tr('Band starten', 'Start volume')}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {activeBook.keyRules.length > 0 && (
          <div className="px-5 sm:px-6 py-4 bg-[#F6F7F9]/80 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <ListChecks className="w-4 h-4 text-[#0F5132] dark:text-emerald-400 shrink-0" />
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {tr(
                    `Band-Leitfaden & Kernregeln (${activeBook.keyRules.length} Regeln)`,
                    `Volume Guide & Key Rules (${activeBook.keyRules.length} rules)`
                  )}
                </span>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-slate-500 transition-transform ${
                  showGuide ? 'rotate-180' : ''
                }`}
              />
            </button>
            {showGuide && (
              <ul className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {activeBook.keyRules.map((rule, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-mono tabular-nums text-[11px] font-semibold text-[#0F5132] dark:text-emerald-400 mt-0.5 shrink-0">
                      {idx + 1}.
                    </span>
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {activeBookLessons.map((lesson) => {
            const record = progress.records[lesson.id];
            const isSolved = Boolean(record?.solved);
            return (
              <button
                key={lesson.id}
                type="button"
                onClick={() => onSelectLesson(lesson.id)}
                className="w-full text-left px-5 sm:px-6 py-4 min-h-[60px] hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex items-center justify-between gap-4 cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  {isSolved ? (
                    <CheckCircle2 className="w-5 h-5 text-[#0F5132] dark:text-emerald-400 shrink-0" />
                  ) : (
                    <Circle className="w-5 h-5 text-slate-300 dark:text-slate-600 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {String(lesson.chapterNumber).padStart(2, '0')}. {lesson.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {lesson.subtitle} · {categoryLabel(lesson.category, lang)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-5 shrink-0">
                  <span className="hidden sm:inline text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {lesson.rating} Elo
                  </span>
                  <span className="text-xs font-medium text-[#0F5132] dark:text-emerald-400 whitespace-nowrap">
                    {isSolved ? tr('Wiederholen', 'Review') : tr('Öffnen', 'Open')}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* PWA Install Card */}
      <PWAInstallButton variant="card" />
    </div>
  );
};
