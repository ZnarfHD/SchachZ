import React, { useEffect, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Copy,
  Flame,
  Lightbulb,
  RefreshCw,
  RotateCcw,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { localizeLesson } from '../content/translationsEn';
import { Language, useLanguage } from '../hooks/useLanguage';
import { BoardArrow, BoardTheme, ChessLesson } from '../types/chess';
import { boardThemeLabel, categoryLabel, formatMoveSan } from '../utils/notation';
import { playChessSound } from '../utils/sound';
import { ChessBoard } from './ChessBoard';

interface LessonPlayerProps {
  lesson: ChessLesson;
  bookTitle: string;
  boardTheme: BoardTheme;
  soundEnabled: boolean;
  currentCombo?: number;
  onChangeTheme: (theme: BoardTheme) => void;
  onToggleSound: () => void;
  onSolved: (lesson: ChessLesson, mistakes: number, hintsUsed: number) => { xpEarned: number; eloDelta: number };
  onBack?: () => void;
  onNext?: () => void;
  nextLabel?: string;
  alreadySolved?: boolean;
}

type FeedbackState =
  | { kind: 'idle' }
  | { kind: 'progress'; message: string }
  | { kind: 'wrong'; message: string }
  | { kind: 'solved'; message: string; xpEarned?: number; eloDelta?: number };

function diagnoseWrongMove(
  chessAfterMove: Chess,
  movedTo: string,
  sanDisplay: string,
  lang: Language
): string {
  if (chessAfterMove.isStalemate()) {
    return lang === 'en'
      ? `Watch out: ${sanDisplay} causes stalemate (a draw). Give check or leave the king a legal square before delivering mate.`
      : `Achtung: ${sanDisplay} setzt den Gegner PATT (Unentschieden). Gib Schach oder lass dem König noch ein Feld vor dem Matt.`;
  }
  const replies = chessAfterMove.moves({ verbose: true });
  for (const r of replies) {
    const test = new Chess(chessAfterMove.fen());
    test.move(r);
    if (test.isCheckmate()) {
      const replySan = formatMoveSan(r.san, lang);
      return lang === 'en'
        ? `${sanDisplay} allows immediate checkmate (${replySan}). Check forcing checks and king safety first.`
        : `${sanDisplay} erlaubt dem Gegner ein sofortiges Schachmatt (${replySan}). Prüfe zuerst Schachs und die eigene Königssicherheit.`;
    }
  }
  const captureReply = replies.find((r) => r.to === movedTo && r.captured);
  if (captureReply) {
    const capSan = formatMoveSan(captureReply.san, lang);
    return lang === 'en'
      ? `Careful: after ${sanDisplay}, your opponent can capture your piece on ${movedTo} (${capSan}). Look for a stronger move.`
      : `Vorsicht: Nach ${sanDisplay} kann der Gegner deine Figur direkt auf ${movedTo} schlagen (${capSan}). Suche einen stärkeren Zug.`;
  }
  return lang === 'en'
    ? `${sanDisplay} is not the sharpest move here. Run the checklist: check all checks, captures, and direct threats first.`
    : `${sanDisplay} ist hier nicht die genaueste Lösung. Prüfe zuerst alle Schachs, Schläge und direkten Drohungen.`;
}

export const LessonPlayer: React.FC<LessonPlayerProps> = ({
  lesson: rawLesson,
  bookTitle,
  boardTheme,
  soundEnabled,
  currentCombo = 0,
  onChangeTheme,
  onToggleSound,
  onSolved,
  onBack,
  onNext,
  nextLabel,
  alreadySolved = false,
}) => {
  const { lang, tr } = useLanguage();
  const lesson = localizeLesson(rawLesson, lang);
  const resolvedNextLabel = nextLabel || tr('Nächste Lektion', 'Next lesson');

  const [fenHistory, setFenHistory] = useState<string[]>([rawLesson.fen]);
  const [replayIdx, setReplayIdx] = useState<number>(0);
  const [orientation, setOrientation] = useState<'w' | 'b'>(rawLesson.orientation);
  const [stepIndex, setStepIndex] = useState(0);
  const [moveLogRaw, setMoveLogRaw] = useState<string[]>([]);
  const [moveCoords, setMoveCoords] = useState<Array<{ from: string; to: string } | null>>([null]);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2 | 3>(0);
  const [mistakes, setMistakes] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [feedback, setFeedback] = useState<FeedbackState>({ kind: 'idle' });
  const [isOpponentThinking, setIsOpponentThinking] = useState(false);
  const [copiedFen, setCopiedFen] = useState(false);

  const timerRef = useRef<number | null>(null);
  const reportedSolvedRef = useRef(false);

  useEffect(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setFenHistory([rawLesson.fen]);
    setReplayIdx(0);
    setOrientation(rawLesson.orientation);
    setStepIndex(0);
    setMoveLogRaw([]);
    setMoveCoords([null]);
    setHintLevel(0);
    setMistakes(0);
    setHintsUsed(0);
    setFeedback({ kind: 'idle' });
    setIsOpponentThinking(false);
    reportedSolvedRef.current = false;
  }, [rawLesson.id, rawLesson.fen, rawLesson.orientation]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const currentFen = fenHistory[fenHistory.length - 1];
  const displayFen = fenHistory[replayIdx] || currentFen;
  const displayLastMove = moveCoords[replayIdx] || null;
  const isViewingLatest = replayIdx === fenHistory.length - 1;

  const handleRestart = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setFenHistory([rawLesson.fen]);
    setReplayIdx(0);
    setStepIndex(0);
    setMoveLogRaw([]);
    setMoveCoords([null]);
    setHintLevel(0);
    setFeedback({ kind: 'idle' });
    setIsOpponentThinking(false);
  };

  const handleRequestHint = () => {
    if (feedback.kind === 'solved' || isOpponentThinking) return;
    if (hintLevel < 3) {
      const next = (hintLevel + 1) as 1 | 2 | 3;
      setHintLevel(next);
      setHintsUsed((h) => h + 1);
    }
  };

  const handleCopyFen = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(displayFen).catch(() => {});
    }
    setCopiedFen(true);
    window.setTimeout(() => setCopiedFen(false), 1800);
  };

  const handlePlayerMove = (from: string, to: string, promotion?: 'q' | 'r' | 'b' | 'n') => {
    if (feedback.kind === 'solved' || isOpponentThinking || !isViewingLatest) return;

    const uci = `${from}${to}${promotion || ''}`;
    const expectedUci = rawLesson.solution[stepIndex];
    const chess = new Chess(currentFen);
    const moveResult = chess.move({ from, to, promotion });
    if (!moveResult) return;

    const isExactMatch = uci === expectedUci;
    const isAltFirstMatch =
      stepIndex === 0 && Boolean(rawLesson.alternativeFirstMoves?.includes(uci));
    const isAnyMateMatch =
      stepIndex === 0 && Boolean(rawLesson.acceptAnyMate) && chess.isCheckmate();

    const moveSanDisplay = formatMoveSan(moveResult.san, lang);

    if (!isExactMatch && !isAltFirstMatch && !isAnyMateMatch) {
      setMistakes((m) => m + 1);
      playChessSound('error', soundEnabled);
      const diagnosis = diagnoseWrongMove(chess, to, moveSanDisplay, lang);
      setFeedback({ kind: 'wrong', message: diagnosis });
      return;
    }

    const nextFen = chess.fen();
    const updatedHistory = [...fenHistory, nextFen];
    setFenHistory(updatedHistory);
    setReplayIdx(updatedHistory.length - 1);
    setMoveCoords((prev) => [...prev, { from, to }]);
    setMoveLogRaw((prev) => [...prev, moveResult.san]);
    setHintLevel(0);

    const nextStep = stepIndex + 1;
    const isFinished = nextStep >= rawLesson.solution.length || isAnyMateMatch;

    if (isFinished) {
      playChessSound('success', soundEnabled);
      setStepIndex(nextStep);
      let reward: { xpEarned: number; eloDelta: number } | undefined;
      if (!reportedSolvedRef.current) {
        reportedSolvedRef.current = true;
        reward = onSolved(rawLesson, mistakes, hintsUsed);
      }
      setFeedback({
        kind: 'solved',
        message: chess.isCheckmate()
          ? tr(`Schachmatt mit ${moveSanDisplay}! Aufgabe gelöst.`, `Checkmate with ${moveSanDisplay}! Puzzle solved.`)
          : tr(`Richtig gelöst mit ${moveSanDisplay}!`, `Solved with ${moveSanDisplay}!`),
        xpEarned: reward?.xpEarned,
        eloDelta: reward?.eloDelta,
      });
      return;
    }

    if (chess.inCheck()) {
      playChessSound('check', soundEnabled);
    } else if (moveResult.captured) {
      playChessSound('capture', soundEnabled);
    } else {
      playChessSound('move', soundEnabled);
    }

    setFeedback({
      kind: 'progress',
      message: tr(
        `${moveSanDisplay} ist richtig. Finde jetzt die Fortsetzung.`,
        `${moveSanDisplay} is right. Now find the follow-up.`
      ),
    });
    setIsOpponentThinking(true);

    const replyUci = rawLesson.solution[nextStep];
    timerRef.current = window.setTimeout(() => {
      const replyChess = new Chess(nextFen);
      const rFrom = replyUci.slice(0, 2);
      const rTo = replyUci.slice(2, 4);
      const rPromo = replyUci.length === 5 ? (replyUci[4] as 'q' | 'r' | 'b' | 'n') : undefined;
      const replyMove = replyChess.move({ from: rFrom, to: rTo, promotion: rPromo });
      if (replyMove) {
        const afterReplyFen = replyChess.fen();
        setFenHistory((prev) => {
          const nextArr = [...prev, afterReplyFen];
          setReplayIdx(nextArr.length - 1);
          return nextArr;
        });
        setMoveCoords((prev) => [...prev, { from: rFrom, to: rTo }]);
        setMoveLogRaw((prev) => [...prev, replyMove.san]);
        playChessSound(replyMove.captured ? 'capture' : 'move', soundEnabled);
      }
      setStepIndex(nextStep + 1);
      setIsOpponentThinking(false);
    }, 440);
  };

  const expectedMove = rawLesson.solution[stepIndex];
  const hintSquare =
    feedback.kind !== 'solved' && isViewingLatest && hintLevel >= 2 && expectedMove
      ? expectedMove.slice(0, 2)
      : null;

  const activeArrows: BoardArrow[] = [];
  if (feedback.kind === 'solved' && isViewingLatest && rawLesson.solutionArrows) {
    activeArrows.push(...rawLesson.solutionArrows);
  } else if (hintLevel >= 3 && isViewingLatest && expectedMove) {
    activeArrows.push({
      from: expectedMove.slice(0, 2),
      to: expectedMove.slice(2, 4),
      color: 'accent',
    });
  } else if (stepIndex === 0 && feedback.kind === 'idle' && rawLesson.introArrows) {
    activeArrows.push(...rawLesson.introArrows);
  }

  const totalPlayerMoves = Math.ceil(rawLesson.solution.length / 2);
  const completedPlayerMoves = Math.min(totalPlayerMoves, Math.ceil(stepIndex / 2));
  const turnColorLabel =
    rawLesson.orientation === 'w'
      ? tr('Weiß am Zug', 'White to move')
      : tr('Schwarz am Zug', 'Black to move');
  const displayMoveLog = moveLogRaw.map((m) => formatMoveSan(m, lang));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
      {/* Left Zone: Interactive Chessboard */}
      <div className="lg:col-span-7 flex flex-col gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-4">
          <div className="flex items-center justify-between gap-4 pb-2.5 mb-2.5 border-b border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                {turnColorLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{lesson.bookRef}</span>
            </div>
            <div className="flex items-center gap-3 font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
              {currentCombo >= 2 && (
                <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold">
                  <Flame className="w-3.5 h-3.5 text-amber-500" />
                  {currentCombo}x {tr('Serie', 'streak')}
                </span>
              )}
              <span>{lesson.rating} Elo</span>
            </div>
          </div>

          <div className="max-w-[580px] mx-auto">
            <ChessBoard
              fen={displayFen}
              orientation={orientation}
              theme={boardTheme}
              interactive={feedback.kind !== 'solved' && !isOpponentThinking && isViewingLatest}
              allowedColor={rawLesson.orientation}
              lastMove={displayLastMove}
              hintSquare={hintSquare}
              arrows={activeArrows}
              onMove={handlePlayerMove}
            />
          </div>

          {/* Replay Stepper */}
          {fenHistory.length > 1 && (
            <div className="flex items-center justify-between gap-2 pt-3 mt-3 border-t border-slate-100 dark:border-slate-800">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {tr('Zug-Wiedergabe', 'Move replay')}: {replayIdx} / {fenHistory.length - 1}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setReplayIdx(0)}
                  disabled={replayIdx === 0}
                  aria-label={tr('Zum Anfang', 'First move')}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <ChevronsLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setReplayIdx((i) => Math.max(0, i - 1))}
                  disabled={replayIdx === 0}
                  aria-label={tr('Einen Zug zurück', 'Previous move')}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setReplayIdx((i) => Math.min(fenHistory.length - 1, i + 1))}
                  disabled={replayIdx === fenHistory.length - 1}
                  aria-label={tr('Einen Zug vor', 'Next move')}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setReplayIdx(fenHistory.length - 1)}
                  disabled={replayIdx === fenHistory.length - 1}
                  aria-label={tr('Zum Ende', 'Last move')}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <ChevronsRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Board Utility Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 mt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-1.5">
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
                {tr('Neu starten', 'Restart')}
              </button>
              <button
                type="button"
                onClick={onToggleSound}
                aria-label={
                  soundEnabled ? tr('Ton ausschalten', 'Mute sound') : tr('Ton einschalten', 'Enable sound')
                }
                className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors shrink-0 cursor-pointer"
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
                  className={`min-h-[34px] px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
      </div>

      {/* Right Zone: Concept & Coaching Deck */}
      <div className="lg:col-span-5 flex flex-col gap-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            {onBack ? (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1.5 min-h-[36px] text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                {tr('Zurück zur Übersicht', 'Back to overview')}
              </button>
            ) : (
              <span className="text-xs text-slate-500 dark:text-slate-400">{bookTitle}</span>
            )}
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums whitespace-nowrap">
              {tr('Zug', 'Move')} {completedPlayerMoves}/{totalPlayerMoves}
            </span>
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1.5">
              <span>{bookTitle}</span>
              <span aria-hidden="true">·</span>
              <span>{tr(`Kapitel ${lesson.chapterNumber}`, `Chapter ${lesson.chapterNumber}`)}</span>
              <span aria-hidden="true">·</span>
              <span>{categoryLabel(lesson.category, lang)}</span>
              {alreadySolved && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#0F5132] dark:text-emerald-400 font-medium">
                    {tr('Bereits gelöst', 'Solved')}
                  </span>
                </>
              )}
            </div>
            <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100 leading-snug text-balance">
              {lesson.title}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{lesson.subtitle}</p>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-1">
              {tr('Lehrbuch-Prinzip', 'Key idea')}
            </h3>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {lesson.concept}
            </p>
          </div>

          <div className="bg-[#F6F7F9] dark:bg-slate-950 rounded-lg p-4 border border-slate-200/80 dark:border-slate-800 space-y-2">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              {tr('Aufgabe', 'Task')}
            </div>
            <p className="text-sm text-slate-800 dark:text-slate-200 font-medium">{lesson.goal}</p>
            <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
              {tr(
                'Checkliste: 1. Alle Schachs prüfen · 2. Alle Schläge prüfen · 3. Drohungen prüfen',
                'Checklist: 1. Check all checks · 2. Check all captures · 3. Check threats'
              )}
            </div>
          </div>

          {feedback.kind === 'wrong' && (
            <div
              role="status"
              className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50/80 dark:bg-red-950/50 p-4 flex items-start gap-3"
            >
              <XCircle className="w-5 h-5 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
              <div className="text-sm text-red-900 dark:text-red-200 leading-relaxed">
                {feedback.message}
              </div>
            </div>
          )}

          {feedback.kind === 'progress' && (
            <div
              role="status"
              className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 p-4 flex items-start gap-3"
            >
              <CheckCircle2 className="w-5 h-5 text-[#0F5132] dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-sm text-emerald-950 dark:text-emerald-200 leading-relaxed">
                {feedback.message}
              </div>
            </div>
          )}

          {feedback.kind === 'solved' && (
            <div
              role="status"
              className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/45 p-4 flex flex-col gap-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold text-sm text-[#0F5132] dark:text-emerald-300">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>{feedback.message}</span>
                </div>
                {typeof feedback.xpEarned === 'number' && (
                  <span className="font-mono tabular-nums text-xs font-semibold text-[#0F5132] dark:text-emerald-300">
                    +{feedback.xpEarned} XP
                    {typeof feedback.eloDelta === 'number' && feedback.eloDelta !== 0
                      ? ` · ${feedback.eloDelta > 0 ? '+' : ''}${feedback.eloDelta} Elo`
                      : ''}
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                {lesson.explanation}
              </p>
              {lesson.takeaway && (
                <div className="mt-1 pt-2.5 border-t border-emerald-200/80 dark:border-emerald-800/80 text-xs leading-relaxed text-emerald-950 dark:text-emerald-100">
                  <span className="font-semibold text-[#0F5132] dark:text-emerald-300">
                    {tr('Merksatz für deine Partien:', 'Takeaway for real games:')}{' '}
                  </span>
                  <span>{lesson.takeaway}</span>
                </div>
              )}
            </div>
          )}

          {hintLevel > 0 && feedback.kind !== 'solved' && (
            <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/40 p-4 flex flex-col gap-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-300">
                <Lightbulb className="w-4 h-4 shrink-0" />
                <span>
                  {tr(`Hinweis (Stufe ${hintLevel} von 3`, `Hint (Step ${hintLevel} of 3`)}
                  {hintLevel === 2
                    ? tr(' · Figur markiert', ' · Piece highlighted')
                    : hintLevel === 3
                    ? tr(' · Zugpfeil angezeigt', ' · Move arrow shown')
                    : ''}
                  )
                </span>
              </div>
              <p className="text-sm text-amber-950 dark:text-amber-100 leading-relaxed">
                {lesson.hintText}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {feedback.kind !== 'solved' ? (
              <button
                type="button"
                onClick={handleRequestHint}
                disabled={hintLevel >= 3 || isOpponentThinking}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Lightbulb className="w-4 h-4" />
                {hintLevel === 0
                  ? tr('Hinweis anzeigen', 'Show hint')
                  : hintLevel === 1
                  ? tr('Figur markieren', 'Highlight piece')
                  : hintLevel === 2
                  ? tr('Zug zeigen', 'Show move')
                  : tr('Lösung markiert', 'Solution shown')}
              </button>
            ) : (
              onNext && (
                <button
                  type="button"
                  onClick={onNext}
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-[#0F5132] hover:bg-[#0B3E26] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {resolvedNextLabel}
                  <ArrowRight className="w-4 h-4" />
                </button>
              )
            )}

            {feedback.kind === 'solved' && (
              <button
                type="button"
                onClick={handleRestart}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {tr('Nochmal üben', 'Try again')}
              </button>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
            <div className="font-mono truncate">
              {displayMoveLog.length > 0 ? (
                <span className="text-slate-700 dark:text-slate-300">
                  {tr('Züge', 'Moves')}: {displayMoveLog.join(' · ')}
                </span>
              ) : (
                <span>{tr('Tippe oder ziehe eine Figur', 'Tap or drag a piece')}</span>
              )}
            </div>
            <button
              type="button"
              onClick={handleCopyFen}
              className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              {copiedFen ? tr('FEN kopiert', 'FEN copied') : tr('FEN kopieren', 'Copy FEN')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
