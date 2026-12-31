import { Chess, Move } from 'chess.js';

const PIECE_VALUES: Record<string, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

// Piece-square tables from White's perspective (rank 8 at index 0 -> rank 1 at index 7)
const PAWN_PST = [
  0, 0, 0, 0, 0, 0, 0, 0,
  50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10,
  5, 5, 10, 27, 27, 10, 5, 5,
  0, 0, 0, 24, 24, 0, 0, 0,
  5, -5, -10, 0, 0, -10, -5, 5,
  5, 10, 10, -20, -20, 10, 10, 5,
  0, 0, 0, 0, 0, 0, 0, 0,
];

const KNIGHT_PST = [
  -50, -40, -30, -30, -30, -30, -40, -50,
  -40, -20, 0, 0, 0, 0, -20, -40,
  -30, 0, 12, 16, 16, 12, 0, -30,
  -30, 5, 16, 22, 22, 16, 5, -30,
  -30, 0, 16, 22, 22, 16, 0, -30,
  -30, 5, 12, 16, 16, 12, 5, -30,
  -40, -20, 0, 5, 5, 0, -20, -40,
  -50, -40, -30, -30, -30, -30, -40, -50,
];

const BISHOP_PST = [
  -20, -10, -10, -10, -10, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 8, 12, 12, 8, 0, -10,
  -10, 6, 6, 12, 12, 6, 6, -10,
  -10, 0, 12, 12, 12, 12, 0, -10,
  -10, 10, 10, 10, 10, 10, 10, -10,
  -10, 6, 0, 0, 0, 0, 6, -10,
  -20, -10, -10, -10, -10, -10, -10, -20,
];

const ROOK_PST = [
  0, 0, 0, 0, 0, 0, 0, 0,
  6, 12, 12, 12, 12, 12, 12, 6,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  0, 0, 0, 6, 6, 0, 0, 0,
];

const QUEEN_PST = [
  -20, -10, -10, -5, -5, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 5, 5, 5, 5, 0, -10,
  -5, 0, 5, 5, 5, 5, 0, -5,
  0, 0, 5, 5, 5, 5, 0, -5,
  -10, 5, 5, 5, 5, 5, 0, -10,
  -10, 0, 5, 0, 0, 0, 0, -10,
  -20, -10, -10, -5, -5, -10, -10, -20,
];

const KING_MID_PST = [
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -20, -30, -30, -40, -40, -30, -30, -20,
  -10, -20, -20, -20, -20, -20, -20, -10,
  20, 20, 0, 0, 0, 0, 20, 20,
  20, 30, 10, 0, 0, 10, 30, 20,
];

const KING_END_PST = [
  -40, -30, -20, -15, -15, -20, -30, -40,
  -25, -10, 0, 5, 5, 0, -10, -25,
  -20, 0, 15, 22, 22, 15, 0, -20,
  -15, 5, 22, 30, 30, 22, 5, -15,
  -15, 5, 22, 30, 30, 22, 5, -15,
  -20, 0, 15, 22, 22, 15, 0, -20,
  -25, -10, 0, 5, 5, 0, -10, -25,
  -40, -30, -20, -15, -15, -20, -30, -40,
];

export function evaluatePosition(chess: Chess): number {
  if (chess.isCheckmate()) {
    return chess.turn() === 'w' ? -99999 : 99999;
  }
  if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition()) {
    return 0;
  }

  const board = chess.board();
  let nonKingMaterial = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c];
      if (sq && sq.type !== 'k' && sq.type !== 'p') {
        nonKingMaterial += PIECE_VALUES[sq.type];
      }
    }
  }
  const isEndgame = nonKingMaterial <= 1400;

  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      const idx = piece.color === 'w' ? r * 8 + c : (7 - r) * 8 + c;
      let val = PIECE_VALUES[piece.type];
      switch (piece.type) {
        case 'p': val += PAWN_PST[idx]; break;
        case 'n': val += KNIGHT_PST[idx]; break;
        case 'b': val += BISHOP_PST[idx]; break;
        case 'r': val += ROOK_PST[idx]; break;
        case 'q': val += QUEEN_PST[idx]; break;
        case 'k': val += isEndgame ? KING_END_PST[idx] : KING_MID_PST[idx]; break;
      }
      score += piece.color === 'w' ? val : -val;
    }
  }
  return score;
}

function scoreMoveOrdering(move: Move): number {
  let score = 0;
  if (move.captured) {
    score += 10 * (PIECE_VALUES[move.captured] || 100) - (PIECE_VALUES[move.piece] || 100);
  }
  if (move.promotion) {
    score += 800;
  }
  if (move.san.includes('+')) {
    score += 60;
  }
  return score;
}

function alphabeta(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  deadline: number
): number {
  if (depth === 0 || chess.isGameOver() || Date.now() >= deadline) {
    const evalScore = evaluatePosition(chess);
    // Prefer faster checkmates
    if (evalScore > 90000) return evalScore + depth * 10;
    if (evalScore < -90000) return evalScore - depth * 10;
    return evalScore;
  }

  const moves = chess.moves({ verbose: true });
  moves.sort((a, b) => scoreMoveOrdering(b) - scoreMoveOrdering(a));

  if (maximizing) {
    let maxEval = -Infinity;
    for (const move of moves) {
      chess.move(move);
      const ev = alphabeta(chess, depth - 1, alpha, beta, false, deadline);
      chess.undo();
      if (ev > maxEval) maxEval = ev;
      if (ev > alpha) alpha = ev;
      if (beta <= alpha || Date.now() >= deadline) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const move of moves) {
      chess.move(move);
      const ev = alphabeta(chess, depth - 1, alpha, beta, true, deadline);
      chess.undo();
      if (ev < minEval) minEval = ev;
      if (ev < beta) beta = ev;
      if (beta <= alpha || Date.now() >= deadline) break;
    }
    return minEval;
  }
}

export function computeBestMove(fen: string, level: 1 | 2 | 3 | 4 | 5): Move | null {
  const chess = new Chess(fen);
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) return null;
  if (moves.length === 1) return moves[0];

  // Level 1: beginner-friendly, plays captures or reasonable moves with occasional randomness
  if (level === 1 && Math.random() < 0.45) {
    const captures = moves.filter((m) => m.captured);
    if (captures.length > 0 && Math.random() < 0.6) {
      return captures[Math.floor(Math.random() * captures.length)];
    }
    return moves[Math.floor(Math.random() * moves.length)];
  }

  const maxDepth = level <= 2 ? 1 : level === 3 ? 2 : 3;
  const noise = level === 1 ? 120 : level === 2 ? 65 : level === 3 ? 22 : level === 4 ? 6 : 0;
  const timeBudgetMs = level <= 2 ? 120 : level === 3 ? 220 : 320;
  const deadline = Date.now() + timeBudgetMs;
  const maximizing = chess.turn() === 'w';

  moves.sort((a, b) => scoreMoveOrdering(b) - scoreMoveOrdering(a));

  let bestMove = moves[0];

  // Iterative deepening ensures we always finish depth 1/2 quickly and only push to depth 3 within budget
  for (let currentDepth = 1; currentDepth <= maxDepth; currentDepth++) {
    let iterationBest = bestMove;
    let iterationBestScore = maximizing ? -Infinity : Infinity;
    let completed = true;

    // Put previous iteration's best move first for maximum alpha-beta cutoffs
    const ordered = [
      bestMove,
      ...moves.filter((m) => m.from !== bestMove.from || m.to !== bestMove.to || m.promotion !== bestMove.promotion),
    ];

    let alpha = -Infinity;
    let beta = Infinity;

    for (const move of ordered) {
      if (currentDepth > 1 && Date.now() >= deadline) {
        completed = false;
        break;
      }
      chess.move(move);
      const rawScore = alphabeta(chess, currentDepth - 1, alpha, beta, !maximizing, deadline);
      chess.undo();

      const jitter = noise > 0 ? (Math.random() - 0.5) * noise : 0;
      const score = rawScore + jitter;

      if (maximizing) {
        if (score > iterationBestScore) {
          iterationBestScore = score;
          iterationBest = move;
        }
        if (rawScore > alpha) alpha = rawScore;
      } else {
        if (score < iterationBestScore) {
          iterationBestScore = score;
          iterationBest = move;
        }
        if (rawScore < beta) beta = rawScore;
      }
    }

    if (completed || currentDepth === 1) {
      bestMove = iterationBest;
    }
    if (Date.now() >= deadline) break;
  }

  return bestMove;
}

export function analyzePositionBestMove(
  fen: string,
  maxDepth = 2,
  timeBudgetMs = 60
): { bestMove: Move | null; scoreCp: number } {
  const chess = new Chess(fen);
  if (chess.isGameOver()) {
    return { bestMove: null, scoreCp: evaluatePosition(chess) };
  }

  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) {
    return { bestMove: null, scoreCp: evaluatePosition(chess) };
  }

  const maximizing = chess.turn() === 'w';
  const deadline = Date.now() + timeBudgetMs;
  moves.sort((a, b) => scoreMoveOrdering(b) - scoreMoveOrdering(a));

  let bestMove = moves[0];
  let bestScore = evaluatePosition(chess);

  for (let currentDepth = 1; currentDepth <= maxDepth; currentDepth++) {
    let iterationBest = bestMove;
    let iterationBestScore = maximizing ? -Infinity : Infinity;
    let completed = true;

    const ordered = [
      bestMove,
      ...moves.filter(
        (m) => m.from !== bestMove.from || m.to !== bestMove.to || m.promotion !== bestMove.promotion
      ),
    ];

    let alpha = -Infinity;
    let beta = Infinity;

    for (const move of ordered) {
      if (currentDepth > 1 && Date.now() >= deadline) {
        completed = false;
        break;
      }
      chess.move(move);
      const rawScore = alphabeta(chess, currentDepth - 1, alpha, beta, !maximizing, deadline);
      chess.undo();

      if (maximizing) {
        if (rawScore > iterationBestScore) {
          iterationBestScore = rawScore;
          iterationBest = move;
        }
        if (rawScore > alpha) alpha = rawScore;
      } else {
        if (rawScore < iterationBestScore) {
          iterationBestScore = rawScore;
          iterationBest = move;
        }
        if (rawScore < beta) beta = rawScore;
      }
    }

    if (completed || currentDepth === 1) {
      bestMove = iterationBest;
      bestScore = iterationBestScore;
    }
    if (Date.now() >= deadline) break;
  }

  return { bestMove, scoreCp: bestScore };
}

export function getMaterialSummary(chess: Chess): { white: number; black: number; diff: number } {
  const weights: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  let white = 0;
  let black = 0;
  for (const row of chess.board()) {
    for (const piece of row) {
      if (!piece) continue;
      if (piece.color === 'w') white += weights[piece.type];
      else black += weights[piece.type];
    }
  }
  return { white, black, diff: white - black };
}
