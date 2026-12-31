import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Lightbulb,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage';
import { BoardArrow, BoardTheme } from '../types/chess';
import {
  analyzeGameLocally,
  formatEvalCp,
  GameAnalysisResult,
  getQualityMeta,
} from '../utils/gameAnalyzer';
import { ChessBoard } from './ChessBoard';

interface MatchAnalysisModalProps {
  title: string;
  whiteName: string;
  blackName: string;
  startFen: string;
  movesSan: string[];
  defaultOrientation?: 'w' | 'b';
  focusColor?: 'w' | 'b';
  boardTheme: BoardTheme;
  onClose: () => void;
}

export const MatchAnalysisModal: React.FC<MatchAnalysisModalProps> = ({
  title,
  whiteName,
  blackName,
  startFen,
  movesSan,
  defaultOrientation = 'w',
  focusColor,
  boardTheme,
  onClose,
}) => {
  const { lang, tr } = useLanguage();
  const [analysis, setAnalysis] = useState<GameAnalysisResult | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number }>({
    done: 0,
    total: movesSan.length,
  });
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [viewMode, setViewMode] = useState<'compare' | 'after'>('compare');
  const [orientation, setOrientation] = useState<'w' | 'b'>(defaultOrientation);

  useEffect(() => {
    let cancelled = false;
    setAnalysis(null);
    setProgress({ done: 0, total: movesSan.length });

    analyzeGameLocally(startFen, movesSan, {
      focusColor,
      lang,
      onProgress: (done, total) => {
        if (!cancelled) setProgress({ done, total });
      },
      isCancelled: () => cancelled,
    }).then((result) => {
      if (cancelled) return;
      setAnalysis(result);
      const firstCritical = result.moves.findIndex(
        (m) => m.quality === 'blunder' || m.quality === 'mistake'
      );
      setSelectedIdx(firstCritical >= 0 ? firstCritical : Math.max(0, result.moves.length - 1));
    });

    return () => {
      cancelled = true;
    };
  }, [startFen, movesSan, focusColor, lang]);

  const activeMove = analysis?.moves[selectedIdx] || null;
  const activeMeta = activeMove ? getQualityMeta(activeMove.quality, lang) : null;

  const boardArrows = useMemo<BoardArrow[]>(() => {
    if (!activeMove) return [];
    const list: BoardArrow[] = [];
    if (viewMode === 'compare') {
      const isError =
        activeMove.quality === 'blunder' ||
        activeMove.quality === 'mistake' ||
        activeMove.quality === 'inaccuracy';

      if (isError) {
        list.push({ from: activeMove.from, to: activeMove.to, color: 'danger' });
        if (
          activeMove.bestMoveFrom &&
          activeMove.bestMoveTo &&
          (activeMove.bestMoveFrom !== activeMove.from || activeMove.bestMoveTo !== activeMove.to)
        ) {
          list.push({
            from: activeMove.bestMoveFrom,
            to: activeMove.bestMoveTo,
            color: 'accent',
          });
        }
      } else {
        list.push({ from: activeMove.from, to: activeMove.to, color: 'accent' });
      }
    }
    return list;
  }, [activeMove, viewMode]);

  const displayFen = activeMove
    ? viewMode === 'compare'
      ? activeMove.fenBefore
      : activeMove.fenAfter
    : startFen;

  const displayLastMove =
    activeMove && viewMode === 'after' ? { from: activeMove.from, to: activeMove.to } : null;

  const graphData = useMemo(() => {
    if (!analysis || analysis.moves.length === 0) return null;
    const width = 560;
    const height = 112;
    const padX = 12;
    const padY = 10;
    const usableW = width - padX * 2;
    const usableH = height - padY * 2;
    const midY = padY + usableH / 2;

    const clampCp = (cp: number) => {
      if (cp > 50000) return 750;
      if (cp < -50000) return -750;
      return Math.max(-750, Math.min(750, cp));
    };

    const points = analysis.moves.map((m, idx) => {
      const x =
        analysis.moves.length === 1
          ? width / 2
          : padX + (idx / (analysis.moves.length - 1)) * usableW;
      const clamped = clampCp(m.evalAfterCp);
      const y = midY - (clamped / 750) * (usableH / 2);
      return { x, y, move: m, idx };
    });

    const polyline = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const areaPath =
      `M ${points[0].x.toFixed(1)} ${midY} ` +
      points.map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') +
      ` L ${points[points.length - 1].x.toFixed(1)} ${midY} Z`;

    return { width, height, midY, points, polyline, areaPath };
  }, [analysis]);

  const progressPct =
    progress.total > 0 ? Math.min(100, Math.round((progress.done / progress.total) * 100)) : 100;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={tr('Partie-Analyse', 'Game Analysis')}
    >
      <div className="w-full max-w-5xl max-h-[94vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col">
        {/* Top Modal Header */}
        <div className="sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Activity className="w-3.5 h-3.5 text-[#0F5132] dark:text-emerald-400 shrink-0" />
              <span>
                {tr(
                  'Zug-für-Zug-Analyse · Direkt auf deinem Gerät berechnet',
                  'Move-by-move analysis · Computed directly on your device'
                )}
              </span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-semibold text-slate-900 dark:text-slate-100 truncate mt-0.5">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('Analyse schließen', 'Close analysis')}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Loading State */}
        {!analysis ? (
          <div className="p-10 sm:p-14 text-center space-y-4">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#0F5132]/10 dark:bg-emerald-500/15 text-[#0F5132] dark:text-emerald-400">
              <Sparkles className="w-6 h-6 animate-pulse" />
            </div>
            <div className="space-y-1">
              <div className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                {tr('Analysiere Partie Zug für Zug…', 'Analyzing game move by move…')}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {tr(
                  `Zug ${progress.done} von ${progress.total} (${progressPct}%)`,
                  `Move ${progress.done} of ${progress.total} (${progressPct}%)`
                )}
              </p>
            </div>
            <div className="max-w-sm mx-auto h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0F5132] dark:bg-emerald-500 rounded-full transition-all duration-150"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        ) : analysis.moves.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            {tr(
              'Für eine Analyse werden mindestens 2 gespielte Halbzüge benötigt.',
              'At least 2 plies are needed to analyze a game.'
            )}
          </div>
        ) : (
          <div className="p-4 sm:p-6 space-y-6">
            {/* Accuracy & Error Summary Strip */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(
                [
                  { label: whiteName, side: tr('Weiß', 'White'), stats: analysis.white },
                  { label: blackName, side: tr('Schwarz', 'Black'), stats: analysis.black },
                ] as const
              ).map((player) => (
                <div
                  key={player.side}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F6F7F9]/75 dark:bg-slate-950/60 p-4 flex items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="text-xs text-slate-500 dark:text-slate-400">{player.side}</div>
                    <div className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                      {player.label}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400 pt-1">
                      <span className="text-[#0F5132] dark:text-emerald-400">
                        {tr('Stark', 'Best')}: {player.stats.best}
                      </span>
                      <span className="text-amber-700 dark:text-amber-400">
                        {tr('Ungenau', 'Inacc.')}: {player.stats.inaccuracy}
                      </span>
                      <span className="text-orange-700 dark:text-orange-400">
                        {tr('Fehler', 'Mistakes')}: {player.stats.mistake}
                      </span>
                      <span className="text-red-700 dark:text-red-400">
                        {tr('Patzer', 'Blunders')}: {player.stats.blunder}
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {tr('Genauigkeit', 'Accuracy')}
                    </div>
                    <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
                      {player.stats.accuracy}%
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Interactive Evaluation Timeline Chart */}
            {graphData && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {tr(
                      'Vorteilsverlauf über die Partie (klicke auf einen Zug)',
                      'Evaluation over time (click any move)'
                    )}
                  </span>
                  <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {tr('Oben = Vorteil Weiß · Unten = Vorteil Schwarz', 'Top = White better · Bottom = Black better')}
                  </span>
                </div>

                <svg
                  viewBox={`0 0 ${graphData.width} ${graphData.height}`}
                  className="w-full h-28 select-none overflow-visible"
                  role="img"
                  aria-label={tr('Bewertungsverlauf der Partie', 'Game evaluation chart')}
                >
                  <line
                    x1={12}
                    y1={graphData.midY}
                    x2={graphData.width - 12}
                    y2={graphData.midY}
                    stroke="currentColor"
                    className="text-slate-300 dark:text-slate-700"
                    strokeDasharray="4 4"
                  />
                  <path
                    d={graphData.areaPath}
                    fill="currentColor"
                    className="text-emerald-500/12 dark:text-emerald-400/15"
                  />
                  <polyline
                    fill="none"
                    stroke="#10B981"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={graphData.polyline}
                  />
                  {graphData.points.map((pt) => {
                    const isSelected = pt.idx === selectedIdx;
                    const isNotable =
                      pt.move.quality === 'blunder' ||
                      pt.move.quality === 'mistake' ||
                      isSelected;
                    const meta = getQualityMeta(pt.move.quality, lang);
                    return (
                      <g
                        key={pt.move.ply}
                        onClick={() => setSelectedIdx(pt.idx)}
                        className="cursor-pointer"
                      >
                        <circle cx={pt.x} cy={pt.y} r={10} fill="transparent" />
                        {isNotable && (
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isSelected ? 5.5 : 3.6}
                            fill={meta.dotColor}
                            stroke="#ffffff"
                            strokeWidth={isSelected ? 2 : 1}
                          />
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}

            {/* Main Split: Board + Move Coaching & Move List */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-6 space-y-3">
                <div className="max-w-[460px] mx-auto">
                  <ChessBoard
                    fen={displayFen}
                    orientation={orientation}
                    theme={boardTheme}
                    interactive={false}
                    lastMove={displayLastMove}
                    arrows={boardArrows}
                  />
                </div>

                {/* Legend + Stepper */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setSelectedIdx(0)}
                      disabled={selectedIdx === 0}
                      aria-label={tr('Erster Zug', 'First move')}
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <ChevronsLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedIdx((i) => Math.max(0, i - 1))}
                      disabled={selectedIdx === 0}
                      aria-label={tr('Vorheriger Zug', 'Previous move')}
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedIdx((i) => Math.min(analysis.moves.length - 1, i + 1))
                      }
                      disabled={selectedIdx >= analysis.moves.length - 1}
                      aria-label={tr('Nächster Zug', 'Next move')}
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedIdx(analysis.moves.length - 1)}
                      disabled={selectedIdx >= analysis.moves.length - 1}
                      aria-label={tr('Letzter Zug', 'Last move')}
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <ChevronsRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
                      aria-label={tr('Brett drehen', 'Flip board')}
                      className="min-h-[38px] px-2.5 inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      {tr('Drehen', 'Flip')}
                    </button>
                  </div>

                  <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md">
                    <button
                      type="button"
                      onClick={() => setViewMode('compare')}
                      className={`min-h-[32px] px-2.5 text-xs font-medium rounded cursor-pointer ${
                        viewMode === 'compare'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {tr('Zug-Vergleich', 'Compare')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('after')}
                      className={`min-h-[32px] px-2.5 text-xs font-medium rounded cursor-pointer ${
                        viewMode === 'after'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {tr('Nach dem Zug', 'After move')}
                    </button>
                  </div>
                </div>

                {viewMode === 'compare' && (
                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400 px-1">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" />
                      {tr('Grüner Pfeil = Bester Zug', 'Green arrow = Best move')}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" />
                      {tr('Roter Pfeil = Gespielter Fehler', 'Red arrow = Played error')}
                    </span>
                  </div>
                )}
              </div>

              {/* Right Column: Selected Move Detail + Move List + Tips */}
              <div className="lg:col-span-6 space-y-4">
                {activeMove && activeMeta && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F6F7F9]/80 dark:bg-slate-950/60 p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100">
                          {activeMove.moveNumber}.{activeMove.color === 'b' ? '..' : ''}{' '}
                          {activeMove.sanDisplay}
                        </span>
                        <span className={`text-xs font-semibold ${activeMeta.colorClass}`}>
                          · {activeMeta.label}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                        {tr('Bewertung', 'Eval')}: {formatEvalCp(activeMove.evalAfterCp, lang)}
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      {activeMove.comment}
                    </p>

                    {activeMove.bestMoveSanDisplay &&
                      activeMove.quality !== 'best' &&
                      activeMove.bestMoveSanDisplay !== activeMove.sanDisplay && (
                        <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 text-xs flex items-center justify-between">
                          <span className="text-slate-500 dark:text-slate-400">
                            {tr('Stärkere Alternative:', 'Stronger alternative:')}
                          </span>
                          <span className="font-mono font-semibold text-[#0F5132] dark:text-emerald-400">
                            {activeMove.bestMoveSanDisplay} ({activeMove.bestMoveFrom} →{' '}
                            {activeMove.bestMoveTo})
                          </span>
                        </div>
                      )}
                  </div>
                )}

                {/* Clickable Move List */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {tr(
                      `Alle Züge im Überblick (${analysis.moves.length} Halbzüge)`,
                      `All moves (${analysis.moves.length} plies)`
                    )}
                  </div>
                  <div className="max-h-[190px] overflow-y-auto p-2.5 grid grid-cols-2 sm:grid-cols-3 gap-1.5 font-mono text-xs">
                    {analysis.moves.map((m, idx) => {
                      const active = idx === selectedIdx;
                      const meta = getQualityMeta(m.quality, lang);
                      return (
                        <button
                          key={m.ply}
                          type="button"
                          onClick={() => setSelectedIdx(idx)}
                          className={`text-left px-2.5 py-2 rounded-lg border transition-colors flex items-center justify-between gap-1.5 cursor-pointer ${
                            active
                              ? 'border-[#0F5132] dark:border-emerald-500 bg-[#0F5132]/10 dark:bg-emerald-500/15 text-slate-900 dark:text-white font-semibold'
                              : 'border-slate-200/70 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <span className="truncate">
                            <span className="text-slate-400 mr-1">
                              {m.moveNumber}.{m.color === 'b' ? '..' : ''}
                            </span>
                            {m.sanDisplay}
                          </span>
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: meta.dotColor }}
                            title={meta.label}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Improvement Tips */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <Lightbulb className="w-4 h-4 text-[#0F5132] dark:text-emerald-400 shrink-0" />
                    <span>{tr('Tipps zum Verbessern', 'Tips to improve')}</span>
                  </div>
                  <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed list-disc list-inside">
                    {analysis.tips.map((tip, idx) => (
                      <li key={idx}>{tip}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
