import React, { useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { ArrowRight, CheckCircle2, SkipForward, X, XCircle } from 'lucide-react';
import { CHESS_BOOKS, CHESS_LESSONS } from '../content/curriculum';
import { localizeBook, localizeLesson } from '../content/translationsEn';
import { useLanguage } from '../hooks/useLanguage';
import { BoardTheme } from '../types/chess';
import { PLACEMENT_LESSON_IDS } from '../utils/gamification';
import { playChessSound } from '../utils/sound';
import { ChessBoard } from './ChessBoard';

interface PlacementTestModalProps {
  boardTheme: BoardTheme;
  soundEnabled: boolean;
  onComplete: (calibratedElo: number, recommendedBookId: string) => void;
  onClose: () => void;
}

export const PlacementTestModal: React.FC<PlacementTestModalProps> = ({
  boardTheme,
  soundEnabled,
  onComplete,
  onClose,
}) => {
  const { lang, tr } = useLanguage();
  const lessons = useMemo(
    () =>
      PLACEMENT_LESSON_IDS.map((id) => CHESS_LESSONS.find((l) => l.id === id)!)
        .filter(Boolean)
        .map((l) => localizeLesson(l, lang)),
    [lang]
  );

  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<Array<{ rating: number; correct: boolean }>>([]);
  const [stepFeedback, setStepFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [finished, setFinished] = useState(false);

  const currentLesson = lessons[index];

  const computeCalibration = (items: Array<{ rating: number; correct: boolean }>) => {
    const correctCount = items.filter((r) => r.correct).length;
    if (correctCount === 0) return 380;
    const weightedSum = items.reduce(
      (acc, r) => acc + (r.correct ? r.rating + 90 : Math.max(300, r.rating - 320)),
      0
    );
    const avg = Math.round(weightedSum / items.length);
    return Math.max(350, Math.min(1950, avg));
  };

  const advance = (correct: boolean) => {
    const updated = [...results, { rating: currentLesson.rating, correct }];
    setResults(updated);
    setStepFeedback(correct ? 'correct' : 'wrong');
    playChessSound(correct ? 'success' : 'error', soundEnabled);

    window.setTimeout(() => {
      if (index + 1 >= lessons.length) {
        setFinished(true);
      } else {
        setIndex((i) => i + 1);
        setStepFeedback('idle');
      }
    }, 650);
  };

  const handleMove = (from: string, to: string, promotion?: 'q' | 'r' | 'b' | 'n') => {
    if (stepFeedback !== 'idle' || finished || !currentLesson) return;
    const uci = `${from}${to}${promotion || ''}`;
    const chess = new Chess(currentLesson.fen);
    const mv = chess.move({ from, to, promotion });
    if (!mv) return;

    const isCorrect =
      uci === currentLesson.solution[0] ||
      Boolean(currentLesson.alternativeFirstMoves?.includes(uci)) ||
      (Boolean(currentLesson.acceptAnyMate) && chess.isCheckmate());

    advance(isCorrect);
  };

  const calibratedElo = computeCalibration(results);
  const rawBook =
    calibratedElo < 520
      ? CHESS_BOOKS[0]
      : calibratedElo < 880
      ? CHESS_BOOKS[1]
      : calibratedElo < 1150
      ? CHESS_BOOKS[2]
      : calibratedElo < 1400
      ? CHESS_BOOKS[3]
      : calibratedElo < 1650
      ? CHESS_BOOKS[5]
      : CHESS_BOOKS[6];
  const recommendedBook = localizeBook(rawBook, lang);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={tr('Elo-Einstufungstest', 'Rating Placement Test')}
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl max-w-2xl w-full overflow-hidden my-auto">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              {tr('Elo-Einstufungstest (6 Aufgaben)', 'Placement Test (6 Positions)')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {tr(
                'Finde jeweils den besten ersten Zug, um deine Start-Elo und deinen Band festzulegen.',
                'Find the best first move in each position to set your starting Elo and volume.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('Schließen', 'Close')}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!finished && currentLesson ? (
          <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            <div className="md:col-span-7 max-w-[360px] mx-auto w-full">
              <ChessBoard
                fen={currentLesson.fen}
                orientation={currentLesson.orientation}
                theme={boardTheme}
                interactive={stepFeedback === 'idle'}
                allowedColor={currentLesson.orientation}
                onMove={handleMove}
              />
            </div>
            <div className="md:col-span-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  <span>
                    {tr('Aufgabe', 'Puzzle')} {index + 1} / {lessons.length}
                  </span>
                  <span>~{currentLesson.rating} Elo</span>
                </div>
                <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#0F5132] dark:bg-emerald-500 transition-all duration-300"
                    style={{ width: `${((index + 1) / lessons.length) * 100}%` }}
                  />
                </div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 pt-2">
                  {currentLesson.orientation === 'w'
                    ? tr('Weiß am Zug', 'White to move')
                    : tr('Schwarz am Zug', 'Black to move')}
                </h3>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {currentLesson.goal}
                </p>
              </div>

              {stepFeedback === 'correct' && (
                <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 p-3 flex items-center gap-2 text-xs font-semibold text-[#0F5132] dark:text-emerald-300">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  {tr('Richtig! Nächste Stufe…', 'Correct! Next position…')}
                </div>
              )}
              {stepFeedback === 'wrong' && (
                <div className="rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 p-3 flex items-center gap-2 text-xs font-semibold text-red-800 dark:text-red-300">
                  <XCircle className="w-4 h-4 shrink-0" />
                  {tr('Knapp daneben, weiter geht es…', 'Not quite, moving on…')}
                </div>
              )}

              <button
                type="button"
                disabled={stepFeedback !== 'idle'}
                onClick={() => advance(false)}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
                {tr('Überspringen (weiß ich nicht)', 'Skip (not sure)')}
              </button>
            </div>
          </div>
        ) : (
          <div className="p-6 sm:p-8 text-center space-y-5">
            <div className="text-xs font-medium text-[#0F5132] dark:text-emerald-400">
              {tr('Einstufung abgeschlossen · +75 Bonus-XP', 'Placement complete · +75 Bonus XP')}
            </div>
            <div>
              <div className="font-mono tabular-nums text-5xl font-bold text-slate-900 dark:text-slate-100">
                {calibratedElo} Elo
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
                {tr(
                  `Du hast ${results.filter((r) => r.correct).length} von ${lessons.length} Aufgaben auf Anhieb richtig gelöst.`,
                  `You solved ${results.filter((r) => r.correct).length} of ${lessons.length} puzzles on the first try.`
                )}
              </p>
            </div>
            <div className="bg-[#F6F7F9] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4 text-left max-w-md mx-auto">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {tr('Empfohlener Einstiegs-Band', 'Recommended Starting Volume')}
              </div>
              <div className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                {tr('Band', 'Volume')} {recommendedBook.volumeNumber}: {recommendedBook.title}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                {recommendedBook.summary}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onComplete(calibratedElo, recommendedBook.id)}
              className="inline-flex items-center gap-2 px-6 py-3 min-h-[48px] text-sm font-semibold text-white bg-[#0F5132] hover:bg-[#0B3E26] rounded-lg transition-colors cursor-pointer"
            >
              {tr('Start-Elo übernehmen & loslegen', 'Apply Starting Elo & Start')}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
