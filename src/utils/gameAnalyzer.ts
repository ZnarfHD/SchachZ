import { Chess } from 'chess.js';
import type { Language } from '../hooks/useLanguage';
import { analyzePositionBestMove } from './chessEngine';
import { formatMoveSan } from './notation';

export type MoveQuality = 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';

export interface AnalyzedMove {
  ply: number; // 1-indexed
  moveNumber: number;
  color: 'w' | 'b';
  san: string;
  sanDisplay: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
  evalBeforeCp: number; // From White's perspective
  evalAfterCp: number; // From White's perspective
  cpLoss: number; // >= 0 from the moving player's perspective
  quality: MoveQuality;
  bestMoveFrom: string | null;
  bestMoveTo: string | null;
  bestMoveSanDisplay: string | null;
  phase: 'opening' | 'middlegame' | 'endgame';
  comment: string;
}

export interface PlayerAnalysisSummary {
  accuracy: number;
  best: number;
  good: number;
  inaccuracy: number;
  mistake: number;
  blunder: number;
  avgCpLoss: number;
}

export interface GameAnalysisResult {
  startFen: string;
  initialEvalCp: number;
  moves: AnalyzedMove[];
  white: PlayerAnalysisSummary;
  black: PlayerAnalysisSummary;
  tips: string[];
}

export function getQualityMeta(
  quality: MoveQuality,
  lang: Language = 'de'
): { label: string; shortLabel: string; colorClass: string; dotColor: string } {
  const en = lang === 'en';
  switch (quality) {
    case 'best':
      return {
        label: en ? 'Strong Move' : 'Starker Zug',
        shortLabel: en ? 'Strong' : 'Stark',
        colorClass: 'text-[#0F5132] dark:text-emerald-400',
        dotColor: '#10B981',
      };
    case 'good':
      return {
        label: en ? 'Good Move' : 'Guter Zug',
        shortLabel: en ? 'Good' : 'Gut',
        colorClass: 'text-sky-700 dark:text-sky-400',
        dotColor: '#38BDF8',
      };
    case 'inaccuracy':
      return {
        label: en ? 'Inaccuracy' : 'Ungenauigkeit',
        shortLabel: en ? 'Inaccurate' : 'Ungenau',
        colorClass: 'text-amber-700 dark:text-amber-400',
        dotColor: '#F59E0B',
      };
    case 'mistake':
      return {
        label: en ? 'Mistake' : 'Fehler',
        shortLabel: en ? 'Mistake' : 'Fehler',
        colorClass: 'text-orange-700 dark:text-orange-400',
        dotColor: '#F97316',
      };
    case 'blunder':
      return {
        label: en ? 'Blunder' : 'Patzer',
        shortLabel: en ? 'Blunder' : 'Patzer',
        colorClass: 'text-red-700 dark:text-red-400',
        dotColor: '#EF4444',
      };
  }
}

function clampEvalForLoss(cp: number): number {
  if (cp > 50000) return 1500;
  if (cp < -50000) return -1500;
  return Math.max(-1500, Math.min(1500, cp));
}

function detectPhase(chess: Chess, ply: number): 'opening' | 'middlegame' | 'endgame' {
  let nonKingMaterial = 0;
  const weights: Record<string, number> = { p: 0, n: 3, b: 3, r: 5, q: 9, k: 0 };
  for (const row of chess.board()) {
    for (const sq of row) {
      if (sq) nonKingMaterial += weights[sq.type] || 0;
    }
  }
  if (nonKingMaterial <= 16) return 'endgame';
  if (ply <= 14) return 'opening';
  return 'middlegame';
}

function classifyMove(cpLoss: number, isExactBest: boolean): MoveQuality {
  if (isExactBest || cpLoss <= 22) return 'best';
  if (cpLoss <= 65) return 'good';
  if (cpLoss <= 135) return 'inaccuracy';
  if (cpLoss <= 265) return 'mistake';
  return 'blunder';
}

function buildMoveComment(params: {
  sanDisplay: string;
  quality: MoveQuality;
  cpLoss: number;
  bestMoveSanDisplay: string | null;
  phase: 'opening' | 'middlegame' | 'endgame';
  allowedMate: boolean;
  missedMate: boolean;
  isCheckmate: boolean;
  lang: Language;
}): string {
  const {
    sanDisplay,
    quality,
    cpLoss,
    bestMoveSanDisplay,
    phase,
    allowedMate,
    missedMate,
    isCheckmate,
    lang,
  } = params;

  const en = lang === 'en';
  const pawnsLost = en
    ? (cpLoss / 100).toFixed(1)
    : (cpLoss / 100).toFixed(1).replace('.', ',');

  if (isCheckmate) {
    return en
      ? `${sanDisplay} delivers checkmate. Clean finish!`
      : `${sanDisplay} setzt Schachmatt. Sauber zu Ende gespielt!`;
  }
  if (allowedMate) {
    if (en) {
      return bestMoveSanDisplay
        ? `Careful: ${sanDisplay} allows a forced mate. ${bestMoveSanDisplay} would have kept your king safe.`
        : `Careful: ${sanDisplay} allows a direct mating attack.`;
    }
    return bestMoveSanDisplay
      ? `Vorsicht: ${sanDisplay} erlaubt dem Gegner ein erzwungenes Matt. ${bestMoveSanDisplay} hätte deinen König verteidigt.`
      : `Vorsicht: ${sanDisplay} öffnet dem Gegner einen direkten Mattangriff.`;
  }
  if (missedMate && bestMoveSanDisplay) {
    return en
      ? `Mate was available here! ${bestMoveSanDisplay} would have ended the game immediately.`
      : `Hier war bereits ein Matt möglich! Mit ${bestMoveSanDisplay} hättest du die Partie sofort entscheiden können.`;
  }

  if (quality === 'best') {
    if (phase === 'opening') {
      return en
        ? `${sanDisplay} is a strong opening move that develops your position well.`
        : `${sanDisplay} ist ein sehr starker Eröffnungszug und entwickelt deine Stellung sinnvoll weiter.`;
    }
    if (phase === 'endgame') {
      return en
        ? `${sanDisplay} keeps clean endgame technique and holds your advantage.`
        : `${sanDisplay} hält die beste Endspiel-Technik und gibt keinen Vorteil aus der Hand.`;
    }
    return en
      ? `${sanDisplay} finds the strongest continuation here.`
      : `${sanDisplay} trifft die stärkste Fortsetzung in dieser Stellung.`;
  }

  if (quality === 'good') {
    if (en) {
      return bestMoveSanDisplay && bestMoveSanDisplay !== sanDisplay
        ? `${sanDisplay} is solid. ${bestMoveSanDisplay} was slightly more active.`
        : `${sanDisplay} is a solid move that keeps your position steady.`;
    }
    return bestMoveSanDisplay && bestMoveSanDisplay !== sanDisplay
      ? `${sanDisplay} ist solide spielbar. Etwas aktiver wäre ${bestMoveSanDisplay} gewesen.`
      : `${sanDisplay} ist ein solider Zug und hält die Stellung stabil.`;
  }

  if (quality === 'inaccuracy') {
    if (en) {
      return bestMoveSanDisplay
        ? `${sanDisplay} is slightly inaccurate (-${pawnsLost} pawns). ${bestMoveSanDisplay} would give you more activity or pressure.`
        : `${sanDisplay} gives up a small edge (-${pawnsLost}).`;
    }
    return bestMoveSanDisplay
      ? `${sanDisplay} ist etwas ungenau (-${pawnsLost} Bauerneinheiten). Mit ${bestMoveSanDisplay} hättest du mehr Aktivität oder Druck aufgebaut.`
      : `${sanDisplay} gibt etwas von deiner Stellung ab (-${pawnsLost}).`;
  }

  if (quality === 'mistake') {
    if (phase === 'opening' && bestMoveSanDisplay) {
      return en
        ? `Opening mistake with ${sanDisplay} (-${pawnsLost}). ${bestMoveSanDisplay} covers your squares better and aids development.`
        : `Eröffnungsfehler mit ${sanDisplay} (-${pawnsLost}). ${bestMoveSanDisplay} schützt deine Felder besser und hilft deiner Entwicklung.`;
    }
    if (phase === 'endgame' && bestMoveSanDisplay) {
      return en
        ? `Endgame mistake with ${sanDisplay} (-${pawnsLost}). ${bestMoveSanDisplay} was better to keep your king and passed pawns active.`
        : `Endspielfehler mit ${sanDisplay} (-${pawnsLost}). Besser war ${bestMoveSanDisplay}, um König und Freibauern aktiv zu halten.`;
    }
    if (en) {
      return bestMoveSanDisplay
        ? `Mistake with ${sanDisplay} (-${pawnsLost}). Better was ${bestMoveSanDisplay}. Check checks, captures, and undefended pieces before moving.`
        : `Mistake with ${sanDisplay} (-${pawnsLost}). A clear advantage slipped away here.`;
    }
    return bestMoveSanDisplay
      ? `Fehler mit ${sanDisplay} (-${pawnsLost}). Besser war ${bestMoveSanDisplay}. Prüfe vor jedem Zug kurz Schachs, Schläge und ungedeckte Figuren.`
      : `Fehler mit ${sanDisplay} (-${pawnsLost}). Hier ging ein spürbarer Vorteil verloren.`;
  }

  if (en) {
    return bestMoveSanDisplay
      ? `Blunder with ${sanDisplay} (-${pawnsLost}): decisive material or control is lost. ${bestMoveSanDisplay} would have kept you in much better shape.`
      : `Blunder with ${sanDisplay} (-${pawnsLost}): a piece or key square was left undefended.`;
  }
  return bestMoveSanDisplay
    ? `Schwerer Patzer mit ${sanDisplay} (-${pawnsLost}): Hier geht entscheidendes Material oder die Kontrolle verloren. Mit ${bestMoveSanDisplay} wärst du deutlich besser geblieben.`
    : `Schwerer Patzer mit ${sanDisplay} (-${pawnsLost}): Eine Figur oder ein wichtiges Feld blieb ungeschützt.`;
}

function summarizeSide(moves: AnalyzedMove[], color: 'w' | 'b'): PlayerAnalysisSummary {
  const mine = moves.filter((m) => m.color === color);
  if (mine.length === 0) {
    return { accuracy: 100, best: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0, avgCpLoss: 0 };
  }
  let best = 0;
  let good = 0;
  let inaccuracy = 0;
  let mistake = 0;
  let blunder = 0;
  let totalLoss = 0;

  for (const m of mine) {
    totalLoss += Math.min(600, m.cpLoss);
    if (m.quality === 'best') best++;
    else if (m.quality === 'good') good++;
    else if (m.quality === 'inaccuracy') inaccuracy++;
    else if (m.quality === 'mistake') mistake++;
    else blunder++;
  }

  const avgCpLoss = Math.round(totalLoss / mine.length);
  const accuracy = Math.max(5, Math.min(100, Math.round(100 * Math.exp(-0.0042 * avgCpLoss))));
  return { accuracy, best, good, inaccuracy, mistake, blunder, avgCpLoss };
}

function buildCoachingTips(
  moves: AnalyzedMove[],
  lang: Language,
  focusColor?: 'w' | 'b'
): string[] {
  const relevant = focusColor ? moves.filter((m) => m.color === focusColor) : moves;
  const tips: string[] = [];
  const en = lang === 'en';

  const blunders = relevant.filter((m) => m.quality === 'blunder');
  const mistakes = relevant.filter((m) => m.quality === 'mistake');
  const openingErrors = relevant.filter(
    (m) =>
      m.phase === 'opening' &&
      (m.quality === 'mistake' || m.quality === 'blunder' || m.quality === 'inaccuracy')
  );
  const endgameErrors = relevant.filter(
    (m) => m.phase === 'endgame' && (m.quality === 'mistake' || m.quality === 'blunder')
  );

  if (blunders.length > 0) {
    const first = blunders[0];
    tips.push(
      en
        ? `Check piece safety: move ${first.moveNumber} (${first.sanDisplay}) was a costly blunder. Before moving, ask which pieces are undefended and what your opponent threatens.`
        : `Figurensicherheit schärfen: Im ${first.moveNumber}. Zug (${first.sanDisplay}) entstand ein großer Patzer. Frage dich vor jedem Zug kurz, welche Figuren ungedeckt sind und was der Gegner droht.`
    );
  }

  if (openingErrors.length >= 2) {
    tips.push(
      en
        ? `Opening stability: there were ${openingErrors.length} inaccuracies or mistakes early on. Focus on center control, fast knight and bishop development, and early castling.`
        : `Eröffnungs-Stabilität: In den ersten Zügen gab es ${openingErrors.length} Ungenauigkeiten oder Fehler. Konzentriere dich früh auf Zentrumskontrolle, schnelle Entwicklung von Springern und Läufern sowie rechtzeitige Rochade.`
    );
  }

  if (endgameErrors.length > 0) {
    tips.push(
      en
        ? `Endgame accuracy: at least one endgame move cost an edge (e.g. move ${endgameErrors[0].moveNumber}, ${endgameErrors[0].sanDisplay}). Activate your king early and protect passed pawns. Volume 5 in the curriculum covers this.`
        : `Endspiel-Präzision: Im Endspiel kostete mindestens ein Zug wichtigen Vorteil (z. B. ${endgameErrors[0].moveNumber}. ${endgameErrors[0].sanDisplay}). Aktiviere den König rechtzeitig und schütze Freibauern. Band 5 im Lehrplan übt genau das.`
    );
  }

  if (mistakes.length >= 2 && tips.length < 3) {
    tips.push(
      en
        ? `Middlegame alertness: in sharp positions, check all checks, captures, and direct attacks first. The 3-minute Tactics Sprint builds that habit fast.`
        : `Taktische Wachsamkeit im Mittelspiel: Prüfe bei kritischen Stellungen zuerst alle Schachs, Schläge und direkten Angriffe. Der 3-Minuten-Taktik-Sprint trainiert genau diesen Blick.`
    );
  }

  if (tips.length === 0) {
    tips.push(
      en
        ? 'Very clean game! You avoided major mistakes. Click through the minor inaccuracies in the graph to spot even more active piece squares.'
        : 'Sehr saubere Partie! Du hast kaum grobe Fehler gemacht. Schau dir die kleinen Ungenauigkeiten im Diagramm an, um noch aktivere Figurenfelder zu entdecken.'
    );
  }

  if (tips.length < 2) {
    tips.push(
      en
        ? 'Click any sharp swing on the evaluation graph to compare the played move (red) with the stronger alternative (green) directly on the board.'
        : 'Klicke im Bewertungsverlauf auf jeden deutlichen Ausschlag, um den gespielten Zug (rot) direkt mit dem stärkeren Zug (grün) auf dem Brett zu vergleichen.'
    );
  }

  return tips.slice(0, 3);
}

export async function analyzeGameLocally(
  startFen: string,
  movesSan: string[],
  options?: {
    focusColor?: 'w' | 'b';
    lang?: Language;
    onProgress?: (completed: number, total: number) => void;
    isCancelled?: () => boolean;
  }
): Promise<GameAnalysisResult> {
  const lang: Language = options?.lang || 'de';
  const chess = new Chess(startFen);
  const analyzed: AnalyzedMove[] = [];
  const total = movesSan.length;

  // Evaluate initial position
  const initialEval = analyzePositionBestMove(chess.fen(), 2, 45);
  let prevEvalCp = initialEval.scoreCp;
  let prevBest = initialEval.bestMove;

  for (let i = 0; i < total; i++) {
    if (options?.isCancelled?.()) {
      break;
    }

    await new Promise<void>((resolve) => window.setTimeout(resolve, 0));

    const fenBefore = chess.fen();
    const color = chess.turn();
    const moveNumber = Math.floor(i / 2) + 1;
    const phase = detectPhase(chess, i + 1);

    const bestBefore = prevBest;
    const evalBeforeCp = prevEvalCp;

    let played;
    try {
      played = chess.move(movesSan[i]);
    } catch {
      break;
    }
    if (!played) break;

    const fenAfter = chess.fen();
    const afterSearch = analyzePositionBestMove(fenAfter, 2, 55);
    const evalAfterCp = afterSearch.scoreCp;

    const isExactBest = Boolean(
      bestBefore &&
        bestBefore.from === played.from &&
        bestBefore.to === played.to &&
        (bestBefore.promotion || '') === (played.promotion || '')
    );

    const clampedBefore = clampEvalForLoss(evalBeforeCp);
    const clampedAfter = clampEvalForLoss(evalAfterCp);

    const rawLoss =
      color === 'w' ? clampedBefore - clampedAfter : clampedAfter - clampedBefore;
    const cpLoss = isExactBest ? 0 : Math.max(0, Math.round(rawLoss));

    const allowedMate =
      (color === 'w' && evalAfterCp < -50000 && evalBeforeCp > -50000) ||
      (color === 'b' && evalAfterCp > 50000 && evalBeforeCp < 50000);
    const missedMate =
      (color === 'w' && evalBeforeCp > 50000 && evalAfterCp < 50000) ||
      (color === 'b' && evalBeforeCp < -50000 && evalAfterCp > -50000);

    let quality = classifyMove(cpLoss, isExactBest);
    if (allowedMate) quality = 'blunder';
    else if (missedMate && quality === 'good') quality = 'mistake';

    const sanDisplay = formatMoveSan(played.san, lang);
    const bestMoveSanDisplay = bestBefore ? formatMoveSan(bestBefore.san, lang) : null;

    analyzed.push({
      ply: i + 1,
      moveNumber,
      color,
      san: played.san,
      sanDisplay,
      from: played.from,
      to: played.to,
      fenBefore,
      fenAfter,
      evalBeforeCp,
      evalAfterCp,
      cpLoss,
      quality,
      bestMoveFrom: bestBefore?.from || null,
      bestMoveTo: bestBefore?.to || null,
      bestMoveSanDisplay,
      phase,
      comment: buildMoveComment({
        sanDisplay,
        quality,
        cpLoss,
        bestMoveSanDisplay,
        phase,
        allowedMate,
        missedMate,
        isCheckmate: chess.isCheckmate(),
        lang,
      }),
    });

    prevEvalCp = evalAfterCp;
    prevBest = afterSearch.bestMove;

    options?.onProgress?.(i + 1, total);
  }

  return {
    startFen,
    initialEvalCp: initialEval.scoreCp,
    moves: analyzed,
    white: summarizeSide(analyzed, 'w'),
    black: summarizeSide(analyzed, 'b'),
    tips: buildCoachingTips(analyzed, lang, options?.focusColor),
  };
}

export function formatEvalCp(cp: number, lang: Language = 'de'): string {
  if (cp > 50000) return lang === 'en' ? 'Mate (W)' : 'Matt (W)';
  if (cp < -50000) return lang === 'en' ? 'Mate (B)' : 'Matt (S)';
  const val = cp / 100;
  return `${val >= 0 ? '+' : ''}${val.toFixed(1)}`;
}
