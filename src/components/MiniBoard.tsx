import React, { useMemo } from 'react';
import { Chess } from 'chess.js';
import { BoardTheme } from '../types/chess';
import { ChessPieceSvg } from './ChessPieceSvg';

interface MiniBoardProps {
  fen: string;
  theme?: BoardTheme;
}

const MINI_COLORS: Record<BoardTheme, { light: string; dark: string }> = {
  tournament: { light: '#EBECD0', dark: '#739552' },
  walnut: { light: '#F0D9B5', dark: '#B58863' },
  slate: { light: '#E3E8EE', dark: '#7B93A8' },
  ocean: { light: '#E6F0F8', dark: '#4E7FA3' },
  marble: { light: '#F4F1EA', dark: '#908578' },
};

export const MiniBoard: React.FC<MiniBoardProps> = ({ fen, theme = 'tournament' }) => {
  const board = useMemo(() => {
    try {
      return new Chess(fen).board();
    } catch {
      return new Chess().board();
    }
  }, [fen]);

  const colors = MINI_COLORS[theme];

  return (
    <div
      className="w-full aspect-square grid grid-cols-8 grid-rows-8 rounded-md overflow-hidden border border-slate-300/70"
      aria-hidden="true"
    >
      {board.map((row, rIdx) =>
        row.map((sq, cIdx) => {
          const isLight = (rIdx + cIdx) % 2 === 0;
          return (
            <div
              key={`${rIdx}-${cIdx}`}
              className="flex items-center justify-center"
              style={{ backgroundColor: isLight ? colors.light : colors.dark }}
            >
              {sq && (
                <div className="w-[86%] h-[86%]">
                  <ChessPieceSvg color={sq.color} type={sq.type} />
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
};
