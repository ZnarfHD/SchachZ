import React, { useMemo, useState } from 'react';
import { Chess, Square } from 'chess.js';
import { BoardArrow, BoardTheme } from '../types/chess';
import { ChessPieceSvg } from './ChessPieceSvg';

interface ChessBoardProps {
  fen: string;
  orientation?: 'w' | 'b';
  theme?: BoardTheme;
  interactive?: boolean;
  allowedColor?: 'w' | 'b' | 'both';
  lastMove?: { from: string; to: string } | null;
  hintSquare?: string | null;
  arrows?: BoardArrow[];
  hideCoordinates?: boolean;
  onSquareTap?: (square: string) => void;
  onMove?: (from: string, to: string, promotion?: 'q' | 'r' | 'b' | 'n') => void;
}

const THEME_PALETTE: Record<BoardTheme, { light: string; dark: string; lightCoord: string; darkCoord: string; border: string }> = {
  tournament: {
    light: '#EBECD0',
    dark: '#739552',
    lightCoord: '#56723B',
    darkCoord: '#EBECD0',
    border: '#3F522D',
  },
  walnut: {
    light: '#F0D9B5',
    dark: '#B58863',
    lightCoord: '#8A603E',
    darkCoord: '#F0D9B5',
    border: '#6E4B2E',
  },
  slate: {
    light: '#E3E8EE',
    dark: '#7B93A8',
    lightCoord: '#556B7F',
    darkCoord: '#E3E8EE',
    border: '#475A6C',
  },
  ocean: {
    light: '#E6F0F8',
    dark: '#4E7FA3',
    lightCoord: '#345D7B',
    darkCoord: '#E6F0F8',
    border: '#2D4F69',
  },
  marble: {
    light: '#F4F1EA',
    dark: '#908578',
    lightCoord: '#695F54',
    darkCoord: '#F4F1EA',
    border: '#5E554B',
  },
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

function squareToPercent(sq: string, orientation: 'w' | 'b'): { x: number; y: number } {
  const fileIdx = FILES.indexOf(sq[0]);
  const rankIdx = RANKS.indexOf(sq[1]);
  const col = orientation === 'w' ? fileIdx : 7 - fileIdx;
  const row = orientation === 'w' ? rankIdx : 7 - rankIdx;
  return {
    x: col * 12.5 + 6.25,
    y: row * 12.5 + 6.25,
  };
}

export const ChessBoard: React.FC<ChessBoardProps> = ({
  fen,
  orientation = 'w',
  theme = 'tournament',
  interactive = true,
  allowedColor = 'both',
  lastMove = null,
  hintSquare = null,
  arrows = [],
  hideCoordinates = false,
  onSquareTap,
  onMove,
}) => {
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: string; to: string; color: 'w' | 'b' } | null>(null);

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  // Clear selection whenever FEN changes
  const [prevFen, setPrevFen] = useState(fen);
  if (prevFen !== fen) {
    setPrevFen(fen);
    if (selectedSquare !== null) setSelectedSquare(null);
    if (pendingPromotion !== null) setPendingPromotion(null);
  }

  const legalTargets = useMemo(() => {
    if (!selectedSquare || !interactive) return new Map<string, { isCapture: boolean; isPromotion: boolean }>();
    const moves = chess.moves({ square: selectedSquare as Square, verbose: true });
    const map = new Map<string, { isCapture: boolean; isPromotion: boolean }>();
    for (const m of moves) {
      map.set(m.to, {
        isCapture: Boolean(m.captured) || m.flags.includes('e'),
        isPromotion: Boolean(m.promotion),
      });
    }
    return map;
  }, [chess, selectedSquare, interactive]);

  const checkedKingSquare = useMemo(() => {
    if (!chess.inCheck()) return null;
    const turn = chess.turn();
    const board = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (piece && piece.type === 'k' && piece.color === turn) {
          return `${FILES[c]}${RANKS[r]}`;
        }
      }
    }
    return null;
  }, [chess]);

  const palette = THEME_PALETTE[theme];
  const displayRanks = orientation === 'w' ? RANKS : [...RANKS].reverse();
  const displayFiles = orientation === 'w' ? FILES : [...FILES].reverse();

  const attemptMove = (from: string, to: string) => {
    if (!interactive || !onMove) return;
    const moves = chess.moves({ square: from as Square, verbose: true }).filter((m) => m.to === to);
    if (moves.length === 0) return;

    const hasPromotion = moves.some((m) => Boolean(m.promotion));
    if (hasPromotion) {
      const piece = chess.get(from as Square);
      setPendingPromotion({ from, to, color: piece?.color || chess.turn() });
      setSelectedSquare(null);
      return;
    }

    setSelectedSquare(null);
    onMove(from, to);
  };

  const handleSquareClick = (sq: string) => {
    if (onSquareTap) {
      onSquareTap(sq);
      return;
    }
    if (!interactive || pendingPromotion) return;

    const piece = chess.get(sq as Square);
    const canPickPiece =
      piece &&
      piece.color === chess.turn() &&
      (allowedColor === 'both' || allowedColor === piece.color);

    if (selectedSquare && legalTargets.has(sq)) {
      attemptMove(selectedSquare, sq);
      return;
    }

    if (selectedSquare === sq) {
      setSelectedSquare(null);
      return;
    }

    if (canPickPiece) {
      setSelectedSquare(sq);
    } else {
      setSelectedSquare(null);
    }
  };

  const handleDragStart = (e: React.DragEvent, sq: string) => {
    if (!interactive || pendingPromotion) {
      e.preventDefault();
      return;
    }
    const piece = chess.get(sq as Square);
    if (!piece || piece.color !== chess.turn() || (allowedColor !== 'both' && allowedColor !== piece.color)) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData('text/plain', sq);
    e.dataTransfer.effectAllowed = 'move';
    setSelectedSquare(sq);
  };

  const handleDrop = (e: React.DragEvent, targetSq: string) => {
    e.preventDefault();
    const fromSq = e.dataTransfer.getData('text/plain');
    if (fromSq && fromSq !== targetSq) {
      attemptMove(fromSq, targetSq);
    }
  };

  const handlePromotionChoice = (promo: 'q' | 'r' | 'b' | 'n') => {
    if (!pendingPromotion || !onMove) return;
    const { from, to } = pendingPromotion;
    setPendingPromotion(null);
    onMove(from, to, promo);
  };

  return (
    <div className="relative w-full aspect-square select-none touch-none">
      <div
        className="relative w-full h-full grid grid-cols-8 grid-rows-8 rounded-lg overflow-hidden shadow-md touch-none"
        style={{ border: `2px solid ${palette.border}` }}
        role="grid"
        aria-label="Interaktives Schachbrett"
      >
        {displayRanks.map((rank, rowIdx) =>
          displayFiles.map((file, colIdx) => {
            const sq = `${file}${rank}` as Square;
            const fileIndex = FILES.indexOf(file);
            const rankIndex = RANKS.indexOf(rank);
            const isLight = (fileIndex + rankIndex) % 2 === 0;
            const piece = chess.get(sq);
            const isSelected = selectedSquare === sq;
            const isLastMoveSq = lastMove && (lastMove.from === sq || lastMove.to === sq);
            const isHint = hintSquare === sq;
            const isChecked = checkedKingSquare === sq;
            const legal = legalTargets.get(sq);

            let bgColor = isLight ? palette.light : palette.dark;
            if (isSelected) {
              bgColor = isLight ? '#F6F093' : '#C6BF49';
            } else if (isLastMoveSq) {
              bgColor = isLight ? '#F5EC9B' : '#BBC857';
            }

            const canInteractPiece =
              interactive &&
              piece &&
              piece.color === chess.turn() &&
              (allowedColor === 'both' || allowedColor === piece.color);

            return (
              <button
                key={sq}
                type="button"
                onClick={() => handleSquareClick(sq)}
                onDragOver={(e) => {
                  if (interactive) e.preventDefault();
                }}
                onDrop={(e) => handleDrop(e, sq)}
                aria-label={`Feld ${sq}${piece ? ` ${piece.color === 'w' ? 'Weiß' : 'Schwarz'} ${piece.type}` : ''}`}
                className="relative w-full h-full flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0F5132] transition-colors duration-100"
                style={{ backgroundColor: bgColor }}
              >
                {/* Check highlight */}
                {isChecked && (
                  <span
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background: 'radial-gradient(circle, rgba(220,38,38,0.68) 0%, rgba(220,38,38,0.22) 60%, transparent 80%)',
                    }}
                  />
                )}

                {/* Hint square highlight */}
                {isHint && (
                  <span className="pointer-events-none absolute inset-1 rounded-md ring-3 ring-amber-400 bg-amber-300/25" />
                )}

                {/* Rank coordinate on left column */}
                {!hideCoordinates && colIdx === 0 && (
                  <span
                    className="pointer-events-none absolute top-0.5 left-1 text-[10px] sm:text-[11px] font-mono font-semibold leading-none"
                    style={{ color: isLight ? palette.lightCoord : palette.darkCoord }}
                  >
                    {rank}
                  </span>
                )}

                {/* File coordinate on bottom row */}
                {!hideCoordinates && rowIdx === 7 && (
                  <span
                    className="pointer-events-none absolute bottom-0.5 right-1 text-[10px] sm:text-[11px] font-mono font-semibold leading-none"
                    style={{ color: isLight ? palette.lightCoord : palette.darkCoord }}
                  >
                    {file}
                  </span>
                )}

                {/* Legal move indicator */}
                {legal && !legal.isCapture && (
                  <span className="pointer-events-none w-[28%] h-[28%] rounded-full bg-slate-900/22" />
                )}
                {legal && legal.isCapture && (
                  <span className="pointer-events-none absolute inset-[6%] rounded-full border-[4px] sm:border-[5px] border-slate-900/25" />
                )}

                {/* Piece */}
                {piece && (
                  <div
                    draggable={Boolean(canInteractPiece)}
                    onDragStart={(e) => handleDragStart(e, sq)}
                    className={`relative z-10 w-[86%] h-[86%] transition-transform duration-150 ${
                      canInteractPiece ? 'cursor-grab active:cursor-grabbing hover:scale-[1.04]' : 'cursor-default'
                    }`}
                  >
                    <ChessPieceSvg color={piece.color} type={piece.type} />
                  </div>
                )}
              </button>
            );
          })
        )}

        {/* SVG Tactical Arrows Overlay */}
        {arrows.length > 0 && (
          <svg
            viewBox="0 0 100 100"
            className="pointer-events-none absolute inset-0 w-full h-full z-20"
            aria-hidden="true"
          >
            <defs>
              <marker id="arrow-accent" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="rgba(15, 81, 50, 0.88)" />
              </marker>
              <marker id="arrow-danger" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="rgba(220, 38, 38, 0.85)" />
              </marker>
              <marker id="arrow-info" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="rgba(217, 119, 6, 0.88)" />
              </marker>
            </defs>
            {arrows.map((arrow, idx) => {
              const p1 = squareToPercent(arrow.from, orientation);
              const p2 = squareToPercent(arrow.to, orientation);
              const dx = p2.x - p1.x;
              const dy = p2.y - p1.y;
              const len = Math.hypot(dx, dy) || 1;
              const shortenEnd = 2.1;
              const shortenStart = 1.6;
              const x1 = p1.x + (dx / len) * shortenStart;
              const y1 = p1.y + (dy / len) * shortenStart;
              const x2 = p2.x - (dx / len) * shortenEnd;
              const y2 = p2.y - (dy / len) * shortenEnd;

              const colorKey = arrow.color || 'accent';
              const strokeColor =
                colorKey === 'danger'
                  ? 'rgba(220, 38, 38, 0.82)'
                  : colorKey === 'info'
                  ? 'rgba(217, 119, 6, 0.84)'
                  : 'rgba(15, 81, 50, 0.84)';

              return (
                <line
                  key={`${arrow.from}-${arrow.to}-${idx}`}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={strokeColor}
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  markerEnd={`url(#arrow-${colorKey})`}
                />
              );
            })}
          </svg>
        )}
      </div>

      {/* Promotion Picker Overlay */}
      {pendingPromotion && (
        <div
          className="absolute inset-0 z-30 bg-slate-900/55 backdrop-blur-[2px] rounded-lg flex items-center justify-center p-4"
          role="dialog"
          aria-label="Bauernumwandlung wählen"
        >
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl p-5 max-w-xs w-full text-center">
            <h4 className="font-display text-base font-semibold text-slate-900">
              Bauernumwandlung wählen
            </h4>
            <p className="text-xs text-slate-500 mt-1">
              Wähle die neue Figur für das Feld {pendingPromotion.to}
            </p>
            <div className="grid grid-cols-4 gap-2 mt-4">
              {(
                [
                  { code: 'q', label: 'Dame' },
                  { code: 'r', label: 'Turm' },
                  { code: 'b', label: 'Läufer' },
                  { code: 'n', label: 'Springer' },
                ] as const
              ).map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => handlePromotionChoice(item.code)}
                  className="flex flex-col items-center gap-1 p-2 rounded-lg border border-slate-200 hover:border-[#0F5132] hover:bg-[#0F5132]/5 transition-colors cursor-pointer"
                >
                  <div className="w-10 h-10">
                    <ChessPieceSvg color={pendingPromotion.color} type={item.code} />
                  </div>
                  <span className="text-[11px] font-medium text-slate-700">{item.label}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setPendingPromotion(null)}
              className="mt-3 text-xs text-slate-500 hover:text-slate-800 underline underline-offset-2 cursor-pointer"
            >
              Abbrechen
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
