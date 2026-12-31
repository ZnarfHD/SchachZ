import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Play, RotateCcw, Timer, Trophy, XCircle } from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage';
import { BoardTheme } from '../types/chess';
import { playChessSound } from '../utils/sound';
import { ChessBoard } from './ChessBoard';

interface CoordinateSprintProps {
  boardTheme: BoardTheme;
  soundEnabled: boolean;
  bestScore: number;
  onFinish: (score: number) => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'];
const EMPTY_FEN = '8/8/8/8/8/8/8/8 w - - 0 1';

function randomSquare(exclude?: string): string {
  let sq = 'e4';
  do {
    sq = `${FILES[Math.floor(Math.random() * 8)]}${RANKS[Math.floor(Math.random() * 8)]}`;
  } while (sq === exclude);
  return sq;
}

export const CoordinateSprint: React.FC<CoordinateSprintProps> = ({
  boardTheme,
  soundEnabled,
  bestScore,
  onFinish,
}) => {
  const { tr } = useLanguage();
  const [phase, setPhase] = useState<'READY' | 'PLAYING' | 'DONE'>('READY');
  const [seconds, setSeconds] = useState(30);
  const [target, setTarget] = useState('e4');
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [orientation, setOrientation] = useState<'w' | 'b'>('w');
  const [blindCoords, setBlindCoords] = useState(true);
  const [lastResult, setLastResult] = useState<'idle' | 'hit' | 'miss'>('idle');

  const reportedRef = useRef(false);

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const id = window.setInterval(() => {
      setSeconds((s) => {
        if (s <= 1) {
          setPhase('DONE');
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase === 'DONE' && !reportedRef.current) {
      reportedRef.current = true;
      onFinish(hits);
    }
  }, [phase, hits, onFinish]);

  const start = () => {
    reportedRef.current = false;
    setPhase('PLAYING');
    setSeconds(30);
    setHits(0);
    setMisses(0);
    setTarget(randomSquare());
    setLastResult('idle');
  };

  const handleTap = (sq: string) => {
    if (phase !== 'PLAYING') return;
    if (sq === target) {
      playChessSound('move', soundEnabled);
      setHits((h) => h + 1);
      setLastResult('hit');
      setTarget(randomSquare(sq));
    } else {
      playChessSound('error', soundEnabled);
      setMisses((m) => m + 1);
      setLastResult('miss');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-4">
        <div className="max-w-[520px] mx-auto">
          <ChessBoard
            fen={EMPTY_FEN}
            orientation={orientation}
            theme={boardTheme}
            interactive={false}
            hideCoordinates={blindCoords && phase === 'PLAYING'}
            onSquareTap={phase === 'PLAYING' ? handleTap : undefined}
          />
        </div>
      </div>

      <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {tr('Brett-Sicht-Training · 30 Sekunden', 'Board Vision Drill · 30 Seconds')}
          </div>
          <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100 mt-1">
            {tr('Koordinaten-Sprint', 'Coordinate Sprint')}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
            {tr(
              'Wer Schachbücher und Erklärungen schnell lesen will, sollte Felder wie f7, c4 oder d5 blind treffen. Tippe so viele Zielfelder wie möglich in 30 Sekunden.',
              'To read chess books and game notes quickly, squares like f7, c4, or d5 should feel automatic. Tap as many target squares as you can in 30 seconds.'
            )}
          </p>
        </div>

        {phase === 'READY' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F6F7F9] dark:bg-slate-950 rounded-lg p-3.5 border border-slate-200 dark:border-slate-800 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {tr('Perspektive', 'Perspective')}
              </span>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setOrientation('w')}
                  className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                    orientation === 'w'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {tr('Weiß', 'White')}
                </button>
                <button
                  type="button"
                  onClick={() => setOrientation('b')}
                  className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                    orientation === 'b'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {tr('Schwarz', 'Black')}
                </button>
              </div>
            </div>

            <label className="flex items-center justify-between gap-3 bg-[#F6F7F9] dark:bg-slate-950 rounded-lg p-3.5 border border-slate-200 dark:border-slate-800 text-xs cursor-pointer">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {tr(
                  'Koordinaten am Rand während des Sprints ausblenden',
                  'Hide board coordinates during the sprint'
                )}
              </span>
              <input
                type="checkbox"
                checked={blindCoords}
                onChange={(e) => setBlindCoords(e.target.checked)}
                className="w-4 h-4 accent-[#0F5132]"
              />
            </label>

            <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" />
              {tr('Dein Rekord', 'Your best')}:{' '}
              <strong className="text-slate-900 dark:text-slate-100">
                {bestScore} {tr('Felder', 'squares')}
              </strong>
            </div>

            <button
              type="button"
              onClick={start}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#0F5132] hover:bg-[#0B3E26] rounded-lg transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4" />
              {tr('30-Sekunden-Sprint starten', 'Start 30-Second Sprint')}
            </button>
          </div>
        )}

        {phase === 'PLAYING' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between font-mono tabular-nums">
              <span className="inline-flex items-center gap-1.5 text-xl font-bold text-slate-900 dark:text-slate-100">
                <Timer className="w-5 h-5 text-[#0F5132] dark:text-emerald-400" />
                00:{String(seconds).padStart(2, '0')}
              </span>
              <span className="text-sm text-slate-600 dark:text-slate-400">
                {tr('Treffer', 'Hits')}:{' '}
                <strong className="text-slate-900 dark:text-slate-100">{hits}</strong>
              </span>
            </div>

            <div className="rounded-xl bg-[#0F5132] text-white p-6 text-center">
              <div className="text-xs text-emerald-100">
                {tr('Tippe dieses Feld an:', 'Tap this square:')}
              </div>
              <div className="font-mono text-5xl font-bold mt-1 tracking-wider">{target}</div>
            </div>

            <div className="min-h-[36px] flex items-center justify-center text-xs font-semibold">
              {lastResult === 'hit' && (
                <span className="text-[#0F5132] dark:text-emerald-400 inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> {tr('Treffer!', 'Hit!')}
                </span>
              )}
              {lastResult === 'miss' && (
                <span className="text-red-700 dark:text-red-400 inline-flex items-center gap-1.5">
                  <XCircle className="w-4 h-4" /> {tr('Daneben, probiere weiter!', 'Missed, keep going!')}
                </span>
              )}
            </div>
          </div>
        )}

        {phase === 'DONE' && (
          <div className="space-y-4 text-center py-2">
            <div className="font-mono tabular-nums text-4xl font-bold text-slate-900 dark:text-slate-100">
              {hits} {tr('Treffer', 'Hits')}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
              {tr('Genauigkeit', 'Accuracy')}:{' '}
              {hits + misses > 0 ? Math.round((hits / (hits + misses)) * 100) : 0}% ·{' '}
              {tr('Bestwert', 'Best')}: {Math.max(bestScore, hits)}
            </p>
            <button
              type="button"
              onClick={start}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#0F5132] hover:bg-[#0B3E26] rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              {tr('Nochmal trainieren', 'Train again')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
