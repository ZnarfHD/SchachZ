import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { CheckCircle2, Flame, Heart, Play, RotateCcw, Timer, Trophy, XCircle } from 'lucide-react';
import { CHESS_LESSONS } from '../content/curriculum';
import { localizeLesson } from '../content/translationsEn';
import { useLanguage } from '../hooks/useLanguage';
import { BoardTheme } from '../types/chess';
import { categoryLabel, formatMoveSan } from '../utils/notation';
import { playChessSound } from '../utils/sound';
import { ChessBoard } from './ChessBoard';

interface TacticsRushProps {
  boardTheme: BoardTheme;
  soundEnabled: boolean;
  bestScore: number;
  onFinishRun: (score: number, xpEarned: number) => void;
}

type RushState = 'READY' | 'PLAYING' | 'FINISHED';

export const TacticsRush: React.FC<TacticsRushProps> = ({
  boardTheme,
  soundEnabled,
  bestScore,
  onFinishRun,
}) => {
  const { lang, tr } = useLanguage();
  const orderedPuzzles = useMemo(
    () => [...CHESS_LESSONS].sort((a, b) => a.rating - b.rating),
    []
  );

  const [state, setState] = useState<RushState>('READY');
  const [secondsLeft, setSecondsLeft] = useState(180);
  const [lives, setLives] = useState(3);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [fen, setFen] = useState(orderedPuzzles[0].fen);
  const [stepIdx, setStepIdx] = useState(0);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [flash, setFlash] = useState<'none' | 'ok' | 'err'>('none');
  const [waitingReply, setWaitingReply] = useState(false);

  const replyTimerRef = useRef<number | null>(null);
  const reportedRef = useRef(false);

  const currentLesson = localizeLesson(orderedPuzzles[puzzleIdx % orderedPuzzles.length], lang);

  const stopReplyTimer = () => {
    if (replyTimerRef.current !== null) {
      window.clearTimeout(replyTimerRef.current);
      replyTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopReplyTimer();
  }, []);

  useEffect(() => {
    if (state !== 'PLAYING') return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setState('FINISHED');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [state]);

  useEffect(() => {
    if (state === 'FINISHED' && !reportedRef.current) {
      reportedRef.current = true;
      stopReplyTimer();
      onFinishRun(score, score * 12);
    }
  }, [state, score, onFinishRun]);

  const startRun = () => {
    stopReplyTimer();
    reportedRef.current = false;
    setState('PLAYING');
    setSecondsLeft(180);
    setLives(3);
    setScore(0);
    setStreak(0);
    setPuzzleIdx(0);
    setFen(orderedPuzzles[0].fen);
    setStepIdx(0);
    setLastMove(null);
    setFlash('none');
    setWaitingReply(false);
  };

  const loadNextPuzzle = (nextIdx: number) => {
    const nextLesson = orderedPuzzles[nextIdx % orderedPuzzles.length];
    setPuzzleIdx(nextIdx);
    setFen(nextLesson.fen);
    setStepIdx(0);
    setLastMove(null);
    setWaitingReply(false);
  };

  const handleMove = (from: string, to: string, promotion?: 'q' | 'r' | 'b' | 'n') => {
    if (state !== 'PLAYING' || waitingReply) return;
    const uci = `${from}${to}${promotion || ''}`;
    const expected = currentLesson.solution[stepIdx];
    const chess = new Chess(fen);
    const mv = chess.move({ from, to, promotion });
    if (!mv) return;

    const isMatch =
      uci === expected ||
      (stepIdx === 0 && Boolean(currentLesson.alternativeFirstMoves?.includes(uci))) ||
      (stepIdx === 0 && Boolean(currentLesson.acceptAnyMate) && chess.isCheckmate());

    if (!isMatch) {
      playChessSound('error', soundEnabled);
      setFlash('err');
      setStreak(0);
      const remaining = lives - 1;
      setLives(remaining);
      window.setTimeout(() => setFlash('none'), 400);
      if (remaining <= 0) {
        setState('FINISHED');
      } else {
        loadNextPuzzle(puzzleIdx + 1);
      }
      return;
    }

    const nextFen = chess.fen();
    setFen(nextFen);
    setLastMove({ from, to });
    const nextStep = stepIdx + 1;

    if (
      nextStep >= currentLesson.solution.length ||
      (stepIdx === 0 && currentLesson.acceptAnyMate && chess.isCheckmate())
    ) {
      playChessSound('success', soundEnabled);
      setScore((s) => s + 1);
      setStreak((st) => st + 1);
      setFlash('ok');
      setWaitingReply(true);
      replyTimerRef.current = window.setTimeout(() => {
        setFlash('none');
        loadNextPuzzle(puzzleIdx + 1);
      }, 380);
      return;
    }

    playChessSound(mv.captured ? 'capture' : 'move', soundEnabled);
    setWaitingReply(true);
    const replyUci = currentLesson.solution[nextStep];
    replyTimerRef.current = window.setTimeout(() => {
      const rc = new Chess(nextFen);
      const rMv = rc.move({
        from: replyUci.slice(0, 2),
        to: replyUci.slice(2, 4),
        promotion: replyUci.length === 5 ? (replyUci[4] as 'q' | 'r' | 'b' | 'n') : undefined,
      });
      if (rMv) {
        setFen(rc.fen());
        setLastMove({ from: rMv.from, to: rMv.to });
        playChessSound(rMv.captured ? 'capture' : 'move', soundEnabled);
      }
      setStepIdx(nextStep + 1);
      setWaitingReply(false);
    }, 320);
  };

  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, '0');

  if (state === 'READY') {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 max-w-2xl mx-auto text-center space-y-5">
        <div className="text-xs font-medium text-[#0F5132] dark:text-emerald-400">
          {tr('Zeit-Challenge · 3 Minuten · 3 Leben', 'Timed Challenge · 3 Minutes · 3 Lives')}
        </div>
        <h2 className="font-display text-3xl font-semibold text-slate-900 dark:text-slate-100">
          {tr('Taktik-Sprint', 'Tactics Sprint')}
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-md mx-auto">
          {tr(
            'Löse so viele Aufgaben wie möglich in 3 Minuten. Die Schwierigkeit steigt mit jedem Treffer von 300 Elo bis 2000+ Elo. Nach 3 Fehlern endet der Lauf.',
            'Solve as many puzzles as you can in 3 minutes. Difficulty climbs with every solve from 300 Elo to 2000+ Elo. Three mistakes end the run.'
          )}
        </p>
        <div className="flex items-center justify-center gap-6 text-sm font-mono tabular-nums text-slate-700 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-amber-500" />
            {tr('Rekord', 'Best')}: <strong>{bestScore}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Timer className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            03:00
          </span>
        </div>
        <button
          type="button"
          onClick={startRun}
          className="inline-flex items-center gap-2 px-6 py-3 min-h-[48px] text-sm font-semibold text-white bg-[#0F5132] hover:bg-[#0B3E26] rounded-lg transition-colors cursor-pointer"
        >
          <Play className="w-4 h-4" />
          {tr('Taktik-Sprint starten', 'Start Tactics Sprint')}
        </button>
      </div>
    );
  }

  if (state === 'FINISHED') {
    const isNewRecord = score > bestScore && score > 0;
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 max-w-xl mx-auto text-center space-y-5">
        <div className="text-xs font-semibold text-[#0F5132] dark:text-emerald-400">
          {isNewRecord
            ? tr('Neuer persönlicher Rekord!', 'New personal record!')
            : tr('Taktik-Sprint beendet', 'Tactics Sprint finished')}
        </div>
        <div className="font-mono tabular-nums text-5xl font-bold text-slate-900 dark:text-slate-100">
          {score} {tr('Treffer', 'Solved')}
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          +{score * 12} XP · {tr('Bestleistung', 'Best score')}: {Math.max(bestScore, score)}
        </p>
        <button
          type="button"
          onClick={startRun}
          className="inline-flex items-center gap-2 px-6 py-3 min-h-[48px] text-sm font-semibold text-white bg-[#0F5132] hover:bg-[#0B3E26] rounded-lg transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          {tr('Nochmal spielen', 'Play again')}
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-4">
        <div className="max-w-[540px] mx-auto">
          <ChessBoard
            fen={fen}
            orientation={currentLesson.orientation}
            theme={boardTheme}
            interactive={!waitingReply}
            allowedColor={currentLesson.orientation}
            lastMove={lastMove}
            onMove={handleMove}
          />
        </div>
      </div>

      <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100">
            <Timer className="w-5 h-5 text-[#0F5132] dark:text-emerald-400" />
            <span>
              {mins}:{secs}
            </span>
          </div>
          <div className="flex items-center gap-1.5" aria-label={`${lives} ${tr('Leben übrig', 'lives left')}`}>
            {[0, 1, 2].map((h) => (
              <Heart
                key={h}
                className={`w-5 h-5 ${
                  h < lives ? 'text-red-600 fill-red-600' : 'text-slate-200 dark:text-slate-700'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg bg-[#F6F7F9] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3.5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {tr('Treffer', 'Solved')}
            </div>
            <div className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">
              {score}
            </div>
          </div>
          <div className="rounded-lg bg-[#F6F7F9] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3.5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {tr('Serie', 'Streak')}
            </div>
            <div className="font-mono tabular-nums text-2xl font-bold text-[#0F5132] dark:text-emerald-400 mt-0.5 flex items-center gap-1.5">
              <Flame className="w-5 h-5 text-amber-500" />
              {streak}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            <span>
              {currentLesson.orientation === 'w'
                ? tr('Weiß am Zug', 'White to move')
                : tr('Schwarz am Zug', 'Black to move')}
            </span>
            <span>{currentLesson.rating} Elo</span>
          </div>
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            {categoryLabel(currentLesson.category, lang)}
          </h3>
          <p className="text-sm text-slate-700 dark:text-slate-300">{currentLesson.goal}</p>
        </div>

        {flash === 'ok' && (
          <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 p-3 flex items-center gap-2 text-xs font-semibold text-[#0F5132] dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4" />
            {tr('Stark!', 'Nice!')} +12 XP ({formatMoveSan(currentLesson.solution[0], lang)})
          </div>
        )}
        {flash === 'err' && (
          <div className="rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 p-3 flex items-center gap-2 text-xs font-semibold text-red-800 dark:text-red-300">
            <XCircle className="w-4 h-4" />
            {tr('Falsch, 1 Leben verloren', 'Wrong move, 1 life lost')}
          </div>
        )}

        <button
          type="button"
          onClick={() => setState('FINISHED')}
          className="w-full min-h-[44px] px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
        >
          {tr('Sprint beenden', 'End sprint')}
        </button>
      </div>
    </div>
  );
};
