import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Lightbulb,
  RefreshCw,
  RotateCcw,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PRACTICE_SCENARIOS } from '../content/practiceScenarios';
import { localizeScenario } from '../content/translationsEn';
import { useLanguage } from '../hooks/useLanguage';
import { BoardArrow, BoardTheme, PracticeScenario } from '../types/chess';
import { computeBestMove, evaluatePosition, getMaterialSummary } from '../utils/chessEngine';
import { boardThemeLabel, formatMoveSan } from '../utils/notation';
import { playChessSound } from '../utils/sound';
import { ChessBoard } from './ChessBoard';
import { ChessPieceSvg } from './ChessPieceSvg';
import { MatchAnalysisModal } from './MatchAnalysisModal';

interface PracticeViewProps {
  boardTheme: BoardTheme;
  soundEnabled: boolean;
  onChangeTheme: (theme: BoardTheme) => void;
  onToggleSound: () => void;
  onPracticeWin?: () => void;
}

const BOT_ELOS: Record<1 | 2 | 3 | 4 | 5, number> = {
  1: 700,
  2: 1000,
  3: 1300,
  4: 1550,
  5: 1750,
};

const START_COUNTS: Record<'p' | 'n' | 'b' | 'r' | 'q', number> = { p: 8, n: 2, b: 2, r: 2, q: 1 };

function computeCapturedPieces(chess: Chess): {
  capturedByWhite: Array<'p' | 'n' | 'b' | 'r' | 'q'>;
  capturedByBlack: Array<'p' | 'n' | 'b' | 'r' | 'q'>;
} {
  const countsW: Record<string, number> = { p: 0, n: 0, b: 0, r: 0, q: 0 };
  const countsB: Record<string, number> = { p: 0, n: 0, b: 0, r: 0, q: 0 };
  for (const row of chess.board()) {
    for (const sq of row) {
      if (!sq || sq.type === 'k') continue;
      if (sq.color === 'w') countsW[sq.type] += 1;
      else countsB[sq.type] += 1;
    }
  }
  const order: Array<'q' | 'r' | 'b' | 'n' | 'p'> = ['q', 'r', 'b', 'n', 'p'];
  const capturedByWhite: Array<'p' | 'n' | 'b' | 'r' | 'q'> = [];
  const capturedByBlack: Array<'p' | 'n' | 'b' | 'r' | 'q'> = [];
  for (const t of order) {
    const missingB = Math.max(0, START_COUNTS[t] - countsB[t]);
    const missingW = Math.max(0, START_COUNTS[t] - countsW[t]);
    for (let i = 0; i < missingB; i++) capturedByWhite.push(t);
    for (let i = 0; i < missingW; i++) capturedByBlack.push(t);
  }
  return { capturedByWhite, capturedByBlack };
}

export const PracticeView: React.FC<PracticeViewProps> = ({
  boardTheme,
  soundEnabled,
  onChangeTheme,
  onToggleSound,
  onPracticeWin,
}) => {
  const { lang, tr } = useLanguage();
  const [scenario, setScenario] = useState<PracticeScenario>(PRACTICE_SCENARIOS[0]);
  const [botLevel, setBotLevel] = useState<1 | 2 | 3 | 4 | 5>(PRACTICE_SCENARIOS[0].botLevel);
  const [fen, setFen] = useState(PRACTICE_SCENARIOS[0].fen);
  const [historyFens, setHistoryFens] = useState<string[]>([PRACTICE_SCENARIOS[0].fen]);
  const [rawMovesSan, setRawMovesSan] = useState<string[]>([]);
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [orientation, setOrientation] = useState<'w' | 'b'>(PRACTICE_SCENARIOS[0].playerColor);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [hintArrow, setHintArrow] = useState<BoardArrow | null>(null);
  const [hintMoveInfo, setHintMoveInfo] = useState<{ san: string; from: string; to: string } | null>(
    null
  );
  const [blunderMoveSan, setBlunderMoveSan] = useState<string | null>(null);
  const [botThinking, setBotThinking] = useState(false);
  const [customFenInput, setCustomFenInput] = useState('');
  const [fenError, setFenError] = useState<string | null>(null);

  const botTimerRef = useRef<number | null>(null);
  const reportedWinRef = useRef(false);

  const localizedScenario =
    scenario.id === 'custom-fen'
      ? {
          ...scenario,
          title: tr('Eigene Stellung (FEN-Import)', 'Custom Position (FEN Import)'),
          category: tr('Freies Spiel', 'Free Play'),
          objective: tr(
            'Spiele deine importierte Stellung gegen den Trainings-Gegner weiter.',
            'Continue playing your imported position against the training opponent.'
          ),
          tip: tr(
            'Nutze "Zug-Tipp" für konkrete Vorschläge in kritischen Stellungen.',
            'Use "Move hint" for suggestions in critical positions.'
          ),
        }
      : localizeScenario(scenario, lang);

  const botLabel = (lvl: 1 | 2 | 3 | 4 | 5) =>
    tr(`Stufe ${lvl} (~${BOT_ELOS[lvl]} Elo)`, `Level ${lvl} (~${BOT_ELOS[lvl]} Elo)`);

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const material = useMemo(() => getMaterialSummary(chess), [chess]);
  const evalCp = useMemo(() => evaluatePosition(chess), [chess]);
  const captured = useMemo(() => computeCapturedPieces(chess), [chess]);
  const isFullGameStart = scenario.fen.startsWith('rnbqkbnr/pppppppp');
  const displayMoveLog = useMemo(
    () => rawMovesSan.map((m) => formatMoveSan(m, lang)),
    [rawMovesSan, lang]
  );

  const clearBotTimer = () => {
    if (botTimerRef.current !== null) {
      window.clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearBotTimer();
  }, []);

  const loadScenario = (next: PracticeScenario) => {
    clearBotTimer();
    reportedWinRef.current = false;
    setScenario(next);
    setBotLevel(next.botLevel);
    setFen(next.fen);
    setHistoryFens([next.fen]);
    setRawMovesSan([]);
    setShowAnalysis(false);
    setOrientation(next.playerColor);
    setLastMove(null);
    setHintArrow(null);
    setHintMoveInfo(null);
    setBlunderMoveSan(null);
    setBotThinking(false);
    setFenError(null);
  };

  const handleRestart = () => {
    loadScenario({ ...scenario, botLevel });
  };

  useEffect(() => {
    if (chess.isGameOver()) {
      setBotThinking(false);
      if (chess.isCheckmate() && chess.turn() !== scenario.playerColor && !reportedWinRef.current) {
        reportedWinRef.current = true;
        onPracticeWin?.();
      }
      return;
    }
    if (chess.turn() === scenario.playerColor) return;

    setBotThinking(true);
    botTimerRef.current = window.setTimeout(() => {
      const best = computeBestMove(fen, botLevel);
      if (!best) {
        setBotThinking(false);
        return;
      }
      const nextChess = new Chess(fen);
      const played = nextChess.move(best);
      if (played) {
        const nextFen = nextChess.fen();
        setFen(nextFen);
        setHistoryFens((prev) => [...prev, nextFen]);
        setRawMovesSan((prev) => [...prev, played.san]);
        setLastMove({ from: played.from, to: played.to });
        if (nextChess.isCheckmate()) {
          playChessSound('error', soundEnabled);
        } else if (nextChess.inCheck()) {
          playChessSound('check', soundEnabled);
        } else if (played.captured) {
          playChessSound('capture', soundEnabled);
        } else {
          playChessSound('move', soundEnabled);
        }
      }
      setBotThinking(false);
    }, 460);

    return () => clearBotTimer();
  }, [fen, botLevel, chess, scenario.playerColor, soundEnabled, onPracticeWin]);

  const handlePlayerMove = (from: string, to: string, promotion?: 'q' | 'r' | 'b' | 'n') => {
    if (botThinking || chess.isGameOver() || chess.turn() !== scenario.playerColor) return;
    const prevEval = evaluatePosition(chess);
    const nextChess = new Chess(fen);
    const move = nextChess.move({ from, to, promotion });
    if (!move) return;

    const afterEval = evaluatePosition(nextChess);
    const perspectiveDrop =
      scenario.playerColor === 'w' ? prevEval - afterEval : afterEval - prevEval;

    if (perspectiveDrop >= 260 && !nextChess.isCheckmate()) {
      setBlunderMoveSan(move.san);
    } else {
      setBlunderMoveSan(null);
    }

    const nextFen = nextChess.fen();
    setFen(nextFen);
    setHistoryFens((prev) => [...prev, nextFen]);
    setRawMovesSan((prev) => [...prev, move.san]);
    setLastMove({ from, to });
    setHintArrow(null);
    setHintMoveInfo(null);

    if (nextChess.isCheckmate()) {
      playChessSound('success', soundEnabled);
    } else if (nextChess.inCheck()) {
      playChessSound('check', soundEnabled);
    } else if (move.captured) {
      playChessSound('capture', soundEnabled);
    } else {
      playChessSound('move', soundEnabled);
    }
  };

  const handleUndo = () => {
    clearBotTimer();
    setBotThinking(false);
    setHintArrow(null);
    setHintMoveInfo(null);
    setBlunderMoveSan(null);
    if (historyFens.length <= 1) return;
    const stepsBack = historyFens.length >= 3 && chess.turn() === scenario.playerColor ? 2 : 1;
    const nextFens = historyFens.slice(0, historyFens.length - stepsBack);
    setHistoryFens(nextFens);
    setFen(nextFens[nextFens.length - 1]);
    setRawMovesSan((prev) => prev.slice(0, Math.max(0, prev.length - stepsBack)));
    setLastMove(null);
  };

  const handleCoachHint = () => {
    if (botThinking || chess.isGameOver() || chess.turn() !== scenario.playerColor) return;
    const best = computeBestMove(fen, 4);
    if (!best) return;
    setHintArrow({ from: best.from, to: best.to, color: 'accent' });
    setHintMoveInfo({ san: best.san, from: best.from, to: best.to });
  };

  const handleLoadCustomFen = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customFenInput.trim();
    if (!trimmed) return;
    try {
      const test = new Chess(trimmed);
      loadScenario({
        id: 'custom-fen',
        title: 'Eigene Stellung (FEN-Import)',
        category: 'Freies Spiel',
        difficultyLabel: botLabel(botLevel),
        botLevel,
        fen: test.fen(),
        playerColor: test.turn(),
        objective: 'Spiele deine importierte Stellung gegen den Trainings-Gegner weiter.',
        tip: 'Nutze "Zug-Tipp" für konkrete Vorschläge in kritischen Stellungen.',
      });
      setCustomFenInput('');
      setFenError(null);
    } catch {
      setFenError(
        tr(
          'Ungültiger FEN-Code. Bitte prüfe die Notation.',
          'Invalid FEN string. Please check the notation.'
        )
      );
    }
  };

  const clampedCp = Math.max(-800, Math.min(800, evalCp));
  const whitePct = Math.round(50 + (clampedCp / 800) * 45);
  const evalText =
    Math.abs(evalCp) > 50000
      ? evalCp > 0
        ? 'M+'
        : 'M-'
      : `${evalCp >= 0 ? '+' : ''}${(evalCp / 100).toFixed(1)}`;

  let gameStatusText = botThinking
    ? tr('Engine berechnet Antwort…', 'Engine is thinking…')
    : chess.turn() === scenario.playerColor
    ? tr('Du bist am Zug', 'Your turn')
    : tr('Gegner am Zug', "Opponent's turn");
  let isOver = false;

  if (chess.isCheckmate()) {
    isOver = true;
    const playerWon = chess.turn() !== scenario.playerColor;
    gameStatusText = playerWon
      ? tr('Schachmatt! Du hast gewonnen (+60 XP).', 'Checkmate! You won (+60 XP).')
      : tr('Schachmatt. Die Engine hat gewonnen.', 'Checkmate. The engine won.');
  } else if (chess.isStalemate()) {
    isOver = true;
    gameStatusText = tr(
      'Patt: Unentschieden (kein legaler Zug mehr).',
      'Stalemate: Draw (no legal moves left).'
    );
  } else if (chess.isDraw()) {
    isOver = true;
    gameStatusText = tr('Remis (Unentschieden).', 'Draw.');
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left Zone: Live Sparring Board + Eval Bar */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-4 space-y-3">
          <div className="flex items-center justify-between gap-4 pb-2.5 border-b border-slate-100 dark:border-slate-800 text-xs">
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200 font-medium min-w-0">
              <span className="truncate">{gameStatusText}</span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
              <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                {material.diff === 0
                  ? tr('Material: 0', 'Material: 0')
                  : material.diff > 0
                  ? `${tr('Weiß', 'White')} +${material.diff}`
                  : `${tr('Schwarz', 'Black')} +${Math.abs(material.diff)}`}
              </span>
            </div>
            <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums whitespace-nowrap shrink-0">
              {tr('Bewertung', 'Eval')}:{' '}
              <strong className="text-slate-900 dark:text-slate-100">{evalText}</strong>
            </span>
          </div>

          <div className="flex items-stretch gap-2.5 max-w-[612px] mx-auto">
            <div
              className="w-5 sm:w-6 rounded-md overflow-hidden border border-slate-300 dark:border-slate-700 bg-slate-800 flex flex-col justify-end shrink-0 relative"
              aria-label={`${tr('Stellungsbewertung', 'Position evaluation')} ${evalText}`}
              title={`${tr('Stellungsbewertung', 'Position evaluation')}: ${evalText}`}
            >
              <div
                className="w-full bg-slate-100 transition-all duration-300"
                style={{ height: `${whitePct}%` }}
              />
            </div>
            <div className="flex-1 min-w-0">
              <ChessBoard
                fen={fen}
                orientation={orientation}
                theme={boardTheme}
                interactive={!botThinking && !isOver && chess.turn() === scenario.playerColor}
                allowedColor={scenario.playerColor}
                lastMove={lastMove}
                arrows={hintArrow ? [hintArrow] : []}
                onMove={handlePlayerMove}
              />
            </div>
          </div>

          {isFullGameStart &&
            (captured.capturedByWhite.length > 0 || captured.capturedByBlack.length > 0) && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-2 py-1.5 bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-0.5 flex-wrap">
                  <span className="mr-1.5 font-medium text-slate-700 dark:text-slate-300">
                    {tr('Weiß schlug:', 'White captured:')}
                  </span>
                  {captured.capturedByWhite.map((p, i) => (
                    <span key={`w-${i}`} className="w-4 h-4 inline-block">
                      <ChessPieceSvg color="b" type={p} />
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-0.5 flex-wrap">
                  <span className="mr-1.5 font-medium text-slate-700 dark:text-slate-300">
                    {tr('Schwarz schlug:', 'Black captured:')}
                  </span>
                  {captured.capturedByBlack.map((p, i) => (
                    <span key={`b-${i}`} className="w-4 h-4 inline-block">
                      <ChessPieceSvg color="w" type={p} />
                    </span>
                  ))}
                </div>
              </div>
            )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleCoachHint}
                disabled={botThinking || isOver}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 text-xs font-semibold text-[#0F5132] dark:text-emerald-400 bg-[#0F5132]/10 dark:bg-emerald-500/15 hover:bg-[#0F5132]/15 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                {tr('Zug-Tipp', 'Move hint')}
              </button>
              <button
                type="button"
                onClick={handleUndo}
                disabled={historyFens.length <= 1}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                {tr('Zurück', 'Undo')}
              </button>
              <button
                type="button"
                onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {tr('Drehen', 'Flip')}
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {tr('Neu', 'Reset')}
              </button>
              <button
                type="button"
                onClick={() => setShowAnalysis(true)}
                disabled={rawMovesSan.length < 2}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 text-xs font-semibold text-white bg-[#0F5132] hover:bg-[#0B3E26] disabled:opacity-45 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Activity className="w-3.5 h-3.5" />
                {tr('Analysieren', 'Analyze')}
              </button>
              <button
                type="button"
                onClick={onToggleSound}
                aria-label={
                  soundEnabled ? tr('Ton ausschalten', 'Mute sound') : tr('Ton einschalten', 'Enable sound')
                }
                className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors cursor-pointer"
              >
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md">
              {(['tournament', 'walnut', 'slate', 'ocean', 'marble'] as const).map((themeId) => (
                <button
                  key={themeId}
                  type="button"
                  onClick={() => onChangeTheme(themeId)}
                  className={`min-h-[34px] px-2 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    boardTheme === themeId
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {boardThemeLabel(themeId, lang)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Zone: Scenario & Engine Panel */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>{localizedScenario.category}</span>
                <span aria-hidden="true">·</span>
                <span>{tr('Trainings-Partner', 'Training Partner')}</span>
              </div>
              <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100 mt-1">
                {localizedScenario.title}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                {localizedScenario.objective}
              </p>
            </div>

            {blunderMoveSan && !isOver && (
              <div
                role="status"
                className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/45 p-3.5 text-xs text-amber-950 dark:text-amber-200 flex items-start gap-2.5 leading-relaxed"
              >
                <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                <span>
                  {tr(
                    `Achtung Patzer (${formatMoveSan(blunderMoveSan, lang)}): Deine Stellung hat deutlich an Wert verloren. Nutze "Zurück", um einen besseren Zug zu testen.`,
                    `Watch out, blunder (${formatMoveSan(blunderMoveSan, lang)}): your position dropped sharply. Use "Undo" to try a better move.`
                  )}
                </span>
              </div>
            )}

            {hintMoveInfo && (
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/75 dark:bg-emerald-950/45 p-3.5 text-sm text-[#0F5132] dark:text-emerald-300 font-medium flex items-center gap-2">
                <Lightbulb className="w-4 h-4 shrink-0" />
                <span>
                  {tr('Empfohlener Zug', 'Suggested move')}:{' '}
                  {formatMoveSan(hintMoveInfo.san, lang)} ({hintMoveInfo.from} → {hintMoveInfo.to})
                </span>
              </div>
            )}

            {isOver && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-[#F6F7F9] dark:bg-slate-950 p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <CheckCircle2 className="w-4 h-4 text-[#0F5132] dark:text-emerald-400 shrink-0" />
                  <span>{gameStatusText}</span>
                </div>
                <button
                  type="button"
                  onClick={handleRestart}
                  className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-white bg-[#0F5132] hover:bg-[#0B3E26] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {tr('Erneut spielen', 'Play again')}
                </button>
              </div>
            )}

            <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {tr('Spielstärke der Engine', 'Engine strength')}
                </span>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {botLabel(botLevel)}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {([1, 2, 3, 4, 5] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setBotLevel(lvl)}
                    className={`min-h-[38px] py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      botLevel === lvl
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {tr(`Stufe ${lvl}`, `Lvl ${lvl}`)}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-[#F6F7F9] dark:bg-slate-950 rounded-lg p-3.5 border border-slate-200/80 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {tr('Trainings-Tipp: ', 'Training tip: ')}
              </span>
              {localizedScenario.tip}
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {tr('Partie-Notation (Deutsch)', 'Move notation')}
              </div>
              <div className="min-h-[64px] max-h-[116px] overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-3 font-mono text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {displayMoveLog.length === 0 ? (
                  <span className="text-slate-400">
                    {tr('Noch keine Züge gespielt.', 'No moves played yet.')}
                  </span>
                ) : (
                  <div className="flex flex-wrap gap-x-3 gap-y-1">
                    {Array.from({ length: Math.ceil(displayMoveLog.length / 2) }).map((_, pairIdx) => (
                      <span key={pairIdx} className="whitespace-nowrap">
                        <span className="text-slate-400">{pairIdx + 1}.</span>{' '}
                        {displayMoveLog[pairIdx * 2]}{' '}
                        {displayMoveLog[pairIdx * 2 + 1] ? displayMoveLog[pairIdx * 2 + 1] : ''}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {tr('Übungs-Szenarien & Endspiel-Drills', 'Practice scenarios & endgame drills')}
              </h3>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[280px] overflow-y-auto">
              {PRACTICE_SCENARIOS.map((rawItem) => {
                const item = localizeScenario(rawItem, lang);
                const active = scenario.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => loadScenario(rawItem)}
                    className={`w-full text-left px-5 py-3.5 min-h-[54px] transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                      active
                        ? 'bg-[#0F5132]/8 dark:bg-emerald-500/15'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="min-w-0">
                      <div
                        className={`text-xs font-semibold truncate ${
                          active
                            ? 'text-[#0F5132] dark:text-emerald-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {item.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.category} · {item.difficultyLabel}
                      </div>
                    </div>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
                      {active ? tr('Aktiv', 'Active') : tr('Laden', 'Load')}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <form
            onSubmit={handleLoadCustomFen}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2.5"
          >
            <label
              htmlFor="custom-fen"
              className="block text-xs font-semibold text-slate-900 dark:text-slate-100"
            >
              {tr('Eigene Stellung per FEN laden', 'Load custom position (FEN)')}
            </label>
            <div className="flex gap-2">
              <input
                id="custom-fen"
                type="text"
                value={customFenInput}
                onChange={(e) => setCustomFenInput(e.target.value)}
                placeholder={tr(
                  'z. B. 8/4k3/8/4K3/4P3/8/8/8 w - - 0 1',
                  'e.g. 8/4k3/8/4K3/4P3/8/8/8 w - - 0 1'
                )}
                className="flex-1 min-w-0 min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-[#0F5132]"
              />
              <button
                type="submit"
                className="min-h-[42px] px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-[#0F5132] hover:bg-slate-800 dark:hover:bg-[#0B3E26] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {tr('Laden', 'Load')}
              </button>
            </div>
            {fenError && <p className="text-xs text-red-700 dark:text-red-400">{fenError}</p>}
          </form>
        </div>
      </div>

      {showAnalysis && (
        <MatchAnalysisModal
          title={`${tr('Trainings-Analyse', 'Practice Analysis')}: ${localizedScenario.title}`}
          whiteName={
            scenario.playerColor === 'w'
              ? tr('Du', 'You')
              : `${tr('Trainer', 'Coach')} (${botLabel(botLevel)})`
          }
          blackName={
            scenario.playerColor === 'b'
              ? tr('Du', 'You')
              : `${tr('Trainer', 'Coach')} (${botLabel(botLevel)})`
          }
          startFen={scenario.fen}
          movesSan={rawMovesSan}
          defaultOrientation={scenario.playerColor}
          focusColor={scenario.playerColor}
          boardTheme={boardTheme}
          onClose={() => setShowAnalysis(false)}
        />
      )}
    </div>
  );
};
