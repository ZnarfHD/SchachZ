import React, { useMemo, useState } from 'react';
import { CHESS_BOOKS, CHESS_LESSONS } from '../content/curriculum';
import { localizeBook } from '../content/translationsEn';
import { useLanguage } from '../hooks/useLanguage';
import { BoardTheme, ChessLesson, TacticCategory, UserProgress } from '../types/chess';
import { categoryLabel } from '../utils/notation';
import { getDueReviewCount } from '../utils/storage';
import { CoordinateSprint } from './CoordinateSprint';
import { LessonPlayer } from './LessonPlayer';
import { TacticsRush } from './TacticsRush';

interface TacticsViewProps {
  progress: UserProgress;
  initialCategory?: TacticCategory | 'all' | 'due';
  initialMode?: 'adaptive' | 'rush' | 'coords';
  onChangeTheme: (theme: BoardTheme) => void;
  onToggleSound: () => void;
  onSolved: (lesson: ChessLesson, mistakes: number, hintsUsed: number) => { xpEarned: number; eloDelta: number };
  onFinishRush: (score: number, xpEarned: number) => void;
  onFinishCoords: (score: number) => void;
}

const CATEGORY_IDS: Array<TacticCategory | 'all' | 'due'> = [
  'all',
  'due',
  'Grundlagen',
  'Mattbilder',
  'Gabel',
  'Fesselung',
  'Spieß',
  'Abzug',
  'Ablenkung',
  'Eröffnung',
  'Endspiel',
  'Strategie',
];

export const TacticsView: React.FC<TacticsViewProps> = ({
  progress,
  initialCategory = 'all',
  initialMode = 'adaptive',
  onChangeTheme,
  onToggleSound,
  onSolved,
  onFinishRush,
  onFinishCoords,
}) => {
  const { lang, tr } = useLanguage();
  const [mode, setMode] = useState<'adaptive' | 'rush' | 'coords'>(initialMode);
  const [categoryFilter, setCategoryFilter] = useState<TacticCategory | 'all' | 'due'>(initialCategory);
  const [tierFilter, setTierFilter] = useState<'all' | 'easy' | 'medium' | 'hard'>('all');
  const [queueIndex, setQueueIndex] = useState(0);

  const dueCount = getDueReviewCount(progress);

  const filteredPuzzles = useMemo(() => {
    const now = Date.now();
    const list = CHESS_LESSONS.filter((lesson) => {
      if (categoryFilter === 'due') {
        const rec = progress.records[lesson.id];
        if (!rec || !rec.solved || rec.nextReviewAt > now) return false;
      } else if (categoryFilter !== 'all' && lesson.category !== categoryFilter) {
        return false;
      }

      if (tierFilter === 'easy' && lesson.rating > 1050) return false;
      if (tierFilter === 'medium' && (lesson.rating <= 1050 || lesson.rating > 1550)) return false;
      if (tierFilter === 'hard' && lesson.rating <= 1550) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      const aSolved = progress.records[a.id]?.solved ? 1 : 0;
      const bSolved = progress.records[b.id]?.solved ? 1 : 0;
      if (aSolved !== bSolved) return aSolved - bSolved;
      return Math.abs(a.rating - progress.elo) - Math.abs(b.rating - progress.elo);
    });
  }, [categoryFilter, tierFilter, progress.elo, progress.records]);

  const safeIndex = filteredPuzzles.length > 0 ? queueIndex % filteredPuzzles.length : 0;
  const currentLesson = filteredPuzzles[safeIndex] || null;
  const rawCurrentBook = currentLesson
    ? CHESS_BOOKS.find((b) => b.id === currentLesson.bookId)
    : null;
  const currentBook = rawCurrentBook ? localizeBook(rawCurrentBook, lang) : null;

  const getCategoryTabLabel = (id: TacticCategory | 'all' | 'due') => {
    if (id === 'all') return tr('Alle Motive', 'All motifs');
    if (id === 'due') return tr('Wiederholung fällig', 'Due for review');
    return categoryLabel(id, lang);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">
              {tr('Taktik-Trainer & Spiel-Challenges', 'Tactics Trainer & Challenges')}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              {tr(
                `Trainiere passend zu deiner Spielstärke (${progress.elo} Elo) oder teste deine Reflexe im Taktik-Sprint und Koordinaten-Training.`,
                `Train at your current strength (${progress.elo} Elo) or test your speed in Tactics Rush and Coordinate Sprint.`
              )}
            </p>
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(
              [
                { id: 'adaptive', label: tr('Adaptiver Trainer', 'Adaptive Trainer') },
                { id: 'rush', label: tr('Taktik-Sprint (3 Min)', 'Tactics Rush (3 min)') },
                { id: 'coords', label: tr('Koordinaten (30s)', 'Coordinates (30s)') },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`min-h-[40px] px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {mode === 'adaptive' && (
          <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {CATEGORY_IDS.map((catId) => {
                  const active = categoryFilter === catId;
                  return (
                    <button
                      key={catId}
                      type="button"
                      onClick={() => {
                        setCategoryFilter(catId);
                        setQueueIndex(0);
                      }}
                      className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#0F5132] text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {getCategoryTabLabel(catId)}
                      {catId === 'due' && dueCount > 0 ? ` (${dueCount})` : ''}
                    </button>
                  );
                })}
              </div>

              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {(
                  [
                    { id: 'all', label: tr('Alle', 'All') },
                    { id: 'easy', label: tr('Bis 1050', 'Up to 1050') },
                    { id: 'medium', label: '1050-1550' },
                    { id: 'hard', label: tr('Ab 1550', '1550+') },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTierFilter(t.id);
                      setQueueIndex(0);
                    }}
                    className={`min-h-[34px] px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      tierFilter === t.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {mode === 'rush' && (
        <TacticsRush
          boardTheme={progress.boardTheme}
          soundEnabled={progress.soundEnabled}
          bestScore={progress.rushBestScore}
          onFinishRun={onFinishRush}
        />
      )}

      {mode === 'coords' && (
        <CoordinateSprint
          boardTheme={progress.boardTheme}
          soundEnabled={progress.soundEnabled}
          bestScore={progress.coordBestScore}
          onFinish={onFinishCoords}
        />
      )}

      {mode === 'adaptive' && (
        <>
          {currentLesson ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums px-1">
                <span>
                  {tr(
                    `Aufgabe ${safeIndex + 1} von ${filteredPuzzles.length} in dieser Auswahl`,
                    `Puzzle ${safeIndex + 1} of ${filteredPuzzles.length} in this filter`
                  )}
                </span>
                <span>
                  {tr('Heute', 'Today')}: {progress.solvedToday}/{progress.dailyGoal} · Elo:{' '}
                  {progress.elo} · XP: {progress.xp}
                </span>
              </div>

              <LessonPlayer
                lesson={currentLesson}
                bookTitle={
                  currentBook
                    ? tr(
                        `Band ${currentBook.volumeNumber}: ${currentBook.title}`,
                        `Vol. ${currentBook.volumeNumber}: ${currentBook.title}`
                      )
                    : tr('Taktik-Trainer', 'Tactics Trainer')
                }
                boardTheme={progress.boardTheme}
                soundEnabled={progress.soundEnabled}
                currentCombo={progress.currentCombo}
                onChangeTheme={onChangeTheme}
                onToggleSound={onToggleSound}
                onSolved={onSolved}
                onNext={() => setQueueIndex((i) => i + 1)}
                nextLabel={tr('Nächstes Rätsel', 'Next puzzle')}
                alreadySolved={Boolean(progress.records[currentLesson.id]?.solved)}
              />
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
              <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
                {tr('Keine fälligen Aufgaben in diesem Filter', 'No puzzles match this filter')}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
                {categoryFilter === 'due'
                  ? tr(
                      'Alle gelösten Wiederholungen sind aktuell erledigt. Löse neue Kapitel oder starte einen Taktik-Sprint.',
                      'All completed reviews are up to date right now. Solve new chapters or start a Tactics Rush.'
                    )
                  : tr(
                      'Für diese Kombination aus Motiv und Schwierigkeitsstufe gibt es aktuell keine Aufgaben.',
                      'There are no puzzles for this combination of motif and rating tier.'
                    )}
              </p>
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter('all');
                  setTierFilter('all');
                  setQueueIndex(0);
                }}
                className="inline-flex items-center min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-[#0F5132] hover:bg-[#0B3E26] rounded-lg transition-colors cursor-pointer"
              >
                {tr('Alle Rätsel anzeigen', 'Show all puzzles')}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
