import type { Language } from '../hooks/useLanguage';
import type { AccentTheme } from '../hooks/useTheme';
import type { BoardTheme, TacticCategory } from '../types/chess';

const PIECE_TO_DE: Record<string, string> = {
  K: 'K',
  Q: 'D',
  R: 'T',
  B: 'L',
  N: 'S',
};

/**
 * Translates English algebraic notation (SAN) to standard German chess notation:
 * Q -> D (Dame), R -> T (Turm), B -> L (Läufer), N -> S (Springer), K -> K (König)
 */
export function toGermanSan(san: string): string {
  if (!san) return '';
  if (san === 'O-O' || san === 'O-O-O' || san === 'O-O+' || san === 'O-O#' || san === 'O-O-O+' || san === 'O-O-O#') {
    return san;
  }
  return san
    .replace(/^([KQRBN])/, (_, p: string) => PIECE_TO_DE[p] || p)
    .replace(/=([QRBN])/g, (_, p: string) => `=${PIECE_TO_DE[p] || p}`);
}

export function formatMoveSan(san: string, lang: Language = 'de'): string {
  return lang === 'en' ? san : toGermanSan(san);
}

export function pieceName(type: string, lang: Language = 'de'): string {
  if (lang === 'en') {
    switch (type.toLowerCase()) {
      case 'k': return 'King';
      case 'q': return 'Queen';
      case 'r': return 'Rook';
      case 'b': return 'Bishop';
      case 'n': return 'Knight';
      case 'p': return 'Pawn';
      default: return 'Piece';
    }
  }
  switch (type.toLowerCase()) {
    case 'k': return 'König';
    case 'q': return 'Dame';
    case 'r': return 'Turm';
    case 'b': return 'Läufer';
    case 'n': return 'Springer';
    case 'p': return 'Bauer';
    default: return 'Figur';
  }
}

export function skillLevelLabel(level: 'beginner' | 'intermediate' | 'club', lang: Language = 'de'): string {
  if (lang === 'en') {
    switch (level) {
      case 'beginner': return 'Beginner (400-900 Elo)';
      case 'intermediate': return 'Intermediate (900-1450 Elo)';
      case 'club': return 'Club Player (1450-2000+ Elo)';
    }
  }
  switch (level) {
    case 'beginner': return 'Einsteiger (400-900 Elo)';
    case 'intermediate': return 'Fortgeschritten (900-1450 Elo)';
    case 'club': return 'Vereinsspieler (1450-2000+ Elo)';
  }
}

const CATEGORY_EN: Record<TacticCategory, string> = {
  Grundlagen: 'Basics',
  Gabel: 'Fork',
  Fesselung: 'Pin',
  Spieß: 'Skewer',
  Abzug: 'Discovery',
  Ablenkung: 'Deflection',
  Mattbilder: 'Checkmates',
  Eröffnung: 'Opening',
  Endspiel: 'Endgame',
  Strategie: 'Strategy',
};

export function categoryLabel(category: TacticCategory, lang: Language = 'de'): string {
  return lang === 'en' ? CATEGORY_EN[category] || category : category;
}

export function boardThemeLabel(theme: BoardTheme, lang: Language = 'de'): string {
  if (lang === 'en') {
    switch (theme) {
      case 'tournament': return 'Tournament';
      case 'walnut': return 'Walnut';
      case 'slate': return 'Slate';
      case 'ocean': return 'Ocean';
      case 'marble': return 'Marble';
    }
  }
  switch (theme) {
    case 'tournament': return 'Turnier';
    case 'walnut': return 'Nussbaum';
    case 'slate': return 'Schiefer';
    case 'ocean': return 'Ozean';
    case 'marble': return 'Marmor';
  }
}

export function accentThemeLabel(accent: AccentTheme, lang: Language = 'de'): string {
  if (lang === 'en') {
    switch (accent) {
      case 'emerald': return 'Tournament Green';
      case 'ocean': return 'Ocean Blue';
      case 'amber': return 'Amber';
      case 'violet': return 'Royal Violet';
    }
  }
  switch (accent) {
    case 'emerald': return 'Turnier-Grün';
    case 'ocean': return 'Ozean-Blau';
    case 'amber': return 'Bernstein';
    case 'violet': return 'Königs-Violett';
  }
}
