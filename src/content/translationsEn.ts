import type { Language } from '../hooks/useLanguage';
import type { ChessBook, ChessLesson, PracticeScenario } from '../types/chess';

const BOOKS_EN: Record<
  string,
  { title: string; methodology: string; summary: string; keyRules: string[] }
> = {
  'band-0': {
    title: 'First Steps & Piece Moves',
    methodology: 'Based on the Dutch Steps Method (Stepping Stones)',
    summary:
      'For complete beginners: every piece (pawn, rook, bishop, queen, knight, king), all three ways to answer check, piece values, and avoiding stalemate.',
    keyRules: [
      'Pawns move forward only and capture diagonally one square forward; they can never step backward.',
      'Rook moves straight, bishop moves diagonally on one color, queen combines both, knight jumps in an L-shape.',
      'King moves one square in any direction and may never step next to the opposing king.',
      'When in check, always test the 3-step check: 1) Capture the attacker, 2) Block the line, 3) Move the king.',
      'Memorize piece values (Pawn 1, Knight 3, Bishop 3, Rook 5, Queen 9) and never cause stalemate when winning.',
    ],
  },
  'band-1': {
    title: 'Fundamentals & Rules',
    methodology: 'Based on the Dutch Steps Method (Step 1)',
    summary:
      'Special rules (kingside & queenside castling, en passant, promotion), counting attackers vs. defenders, preventing back-rank mate, and ladder mate.',
    keyRules: [
      'Castle early (O-O or O-O-O) to shelter your king and connect your rooks.',
      'Before every move ask: did my opponent leave a piece undefended, and is my target square safe?',
      'Count attackers and defenders before capturing: 2 attackers against 1 defender wins material.',
      'Guard your own back rank early by creating a small escape square (luft) like h3 or g3.',
      'With two rooks, drive the enemy king rank by rank to the edge using the ladder mate.',
    ],
  },
  'band-2': {
    title: 'Tactics Foundation',
    methodology: 'Based on Artur Yusupov & Yasser Seirawan',
    summary:
      'All core tactical motifs: knight and pawn forks, absolute pins and piling up on a pinned piece, skewers, discovered checks, overloading, and X-rays.',
    keyRules: [
      'Check forcing moves in order every turn: 1) Checks, 2) Captures, 3) Threats.',
      'Undefended pieces, overloaded defenders, and kings on open lines are classic tactical triggers.',
      'Never trade off a pinned piece too early: add another attacker ("put pressure on the pinned piece").',
      'A discovered check gives you a free tempo to win a queen or rook with the moving piece.',
      'Watch for pawn forks as much as knight forks: two unguarded minor pieces side by side are an instant target.',
    ],
  },
  'band-3': {
    title: 'Opening Principles & Traps',
    methodology: 'Based on José Raúl Capablanca (Chess Fundamentals)',
    summary:
      'Play sound openings without memorizing lines: seize the center, develop with tempo, connect your rooks, defend Scholar’s Mate and Fried Liver, and attack pawn chains.',
    keyRules: [
      'Claim the center with pawns (e4/d4) and develop knights before bishops toward active central squares.',
      'Do not move the same piece twice in the opening unless forced, and bring the queen out only after minor pieces.',
      'Castle early and move your queen off the back rank to connect your rooks before attacking.',
      'Never push f3/f6 early without a concrete reason: it weakens the king diagonal.',
      'Defend traps actively: against Scholar’s Mate play Nc6 then g6; against 4.Ng5 answer d5! and Na5!.',
    ],
  },
  'band-4': {
    title: 'Checkmate Patterns & Combinations',
    methodology: 'Based on Renaud & Kahn (The Art of the Checkmate) & Morphy',
    summary:
      'Classic checkmates and combinations: Arabian, Damiano, Smothered, Anastasia, Greek Gift, Boden, Morphy’s Opera Mate, and trapping pieces.',
    keyRules: [
      'Pattern recognition beats brute calculation: know key mates like Arabian, Damiano, Smothered, and Anastasia by sight.',
      'Missing king defenders (no knight on f6/f3) are a signal to check sacrifices on h7 or g7.',
      'An open h-file plus a pawn on g6 or knight on e7 often creates a forcing mating net.',
      'Always verify your opponent’s retreat squares: overextended bishops and queens can be trapped mid-board.',
      'When you lead in development against an uncastled king, look for line-opening sacrifices immediately.',
    ],
  },
  'band-5': {
    title: 'Endgame Technique',
    methodology: 'Based on Jeremy Silman (Complete Endgame Course) & Réti',
    summary:
      'Opposition, rule of the square, king & rook mate, Tarrasch rule, outside passed pawn, perpetual check rescue, Lucena bridge, Philidor defense, and Réti study.',
    keyRules: [
      'In the endgame the king is an active fighting piece: march it to the center and in front of your passed pawn.',
      'Tarrasch rule: place rooks behind passed pawns, both your own and your opponent’s.',
      'An outside passed pawn acts as a decoy to pull the enemy king away while yours sweeps the other wing.',
      'Master two essential rook endgames: Lucena (build a bridge to win) and Philidor (3rd/6th rank to draw).',
      'Never resign too early when down material: always check for perpetual check and stalemate saves.',
    ],
  },
  'band-6': {
    title: 'Positional Play & Strategy',
    methodology: 'Based on Aron Nimzowitsch (My System) & Mark Dvoretsky',
    summary:
      'Build lasting advantages: outposts, the 7th rank, good knight vs. bad bishop, blockading an isolated pawn, prophylaxis, doubling rooks, zwischenzug, and double check.',
    keyRules: [
      'Ask before every quiet move: "What is my opponent’s best plan?" Stop it first with prophylaxis.',
      'Anchor knights on permanent outposts that no enemy pawn can ever attack.',
      'Judge trades by what remains on the board: keep active pieces and leave your opponent with a bad bishop.',
      'Blockade isolated pawns directly on the square in front of them and double rooks on open files.',
      'Never recapture on autopilot: always check for a forcing in-between move (zwischenzug) first.',
    ],
  },
};

const SCENARIOS_EN: Record<
  string,
  { title: string; category: string; difficultyLabel: string; objective: string; tip: string }
> = {
  'prac-full-easy': {
    title: 'Free Practice Game (Beginner)',
    category: 'Free Play',
    difficultyLabel: 'Level 1 · ~700 Elo',
    objective: 'Apply opening basics: control the center, develop your pieces, and castle early.',
    tip: 'Before every move, check if any opponent piece is left undefended.',
  },
  'prac-full-club': {
    title: 'Training Game (Intermediate)',
    category: 'Free Play',
    difficultyLabel: 'Level 3 · ~1300 Elo',
    objective: 'Play a full game against the tactical engine and review your moves afterwards.',
    tip: 'Use Move Hint only when you are unsure about a critical plan.',
  },
  'prac-end-ladder': {
    title: 'Endgame Drill: Ladder Mate (2 Rooks)',
    category: 'Endgame',
    difficultyLabel: 'Level 1 · Basics',
    objective: 'Push the black king row by row to the edge of the board and deliver mate.',
    tip: 'Alternate your two rooks one rank higher at a time and keep them away from the enemy king.',
  },
  'prac-end-queen': {
    title: 'Endgame Drill: King & Queen vs. King',
    category: 'Endgame',
    difficultyLabel: 'Level 2 · Core Skill',
    objective: 'Checkmate the lone king cleanly without allowing stalemate.',
    tip: 'Keep your queen a knight’s jump away to drive the king to the edge, then bring your own king in.',
  },
  'prac-end-rook': {
    title: 'Endgame Drill: King & Rook vs. King',
    category: 'Endgame',
    difficultyLabel: 'Level 3 · Essential',
    objective: 'Take the opposition and checkmate the black king on the edge.',
    tip: 'Cut off the king with your rook and use waiting moves when needed.',
  },
  'prac-end-pawn': {
    title: 'Endgame Drill: Winning a Pawn Endgame',
    category: 'Endgame',
    difficultyLabel: 'Level 4 · Technique',
    objective: 'Use the opposition to promote your e4 pawn and win.',
    tip: 'Keep your king in front of your pawn to control the key squares d6, e6, and f6.',
  },
  'prac-open-italian': {
    title: 'Opening Sparring: Italian Game',
    category: 'Opening',
    difficultyLabel: 'Level 3 · ~1300 Elo',
    objective: 'Continue the classic Italian structure with c3 + d4 or castling.',
    tip: 'Prepare d4 with c3 and get your king castled early.',
  },
  'prac-mid-isolated': {
    title: 'Middlegame Sparring: Isolated Queen Pawn',
    category: 'Middlegame',
    difficultyLabel: 'Level 4 · ~1550 Elo',
    objective: 'Play against the isolated d5 pawn: blockade d4 and trade minor pieces.',
    tip: 'Each piece trade brings you closer to a winning endgame against the weak d5 pawn.',
  },
};

const LESSONS_EN: Record<
  string,
  {
    title: string;
    subtitle: string;
    bookRef: string;
    concept: string;
    goal: string;
    hintText: string;
    explanation: string;
    takeaway: string;
  }
> = {
  'b0-07': {
    title: 'The Pawn: Advance Straight, Capture Diagonally',
    subtitle: 'The only piece that moves and captures differently',
    bookRef: 'Steps Method · Intro',
    concept:
      'Pawns step one square straight forward (two squares from their starting rank) and can never move backward. To capture, a pawn strikes one square diagonally forward.',
    goal: 'Capture the black knight on d5 with your white pawn on e4.',
    hintText: 'Your e4 pawn cannot capture straight ahead on e5, only diagonally onto d5 or f5.',
    explanation:
      'exd5! Pawns are worth 1 point, yet they can capture far stronger pieces diagonally and control key central squares.',
    takeaway: 'Pawns advance straight, capture diagonally forward, and never walk backward.',
  },
  'b0-01': {
    title: 'The Rook: Straight Lines',
    subtitle: 'Move any number of squares horizontally or vertically',
    bookRef: 'Steps Method · Intro',
    concept:
      'The rook moves as far as it wants along ranks and files, capturing the first enemy piece in its path.',
    goal: 'Move the white rook up the a-file and capture the black pawn on a7.',
    hintText: 'Click or drag the rook on a1 straight up to a7.',
    explanation:
      'Well done! A rook on an open file controls the board and is worth 5 pawns.',
    takeaway: 'Put your rooks on open files where no pawns block their path.',
  },
  'b0-02': {
    title: 'The Bishop: Strong on Diagonals',
    subtitle: 'Always stays on the same square color',
    bookRef: 'Steps Method · Intro',
    concept:
      'Each bishop moves diagonally and stays on either light or dark squares for the entire game.',
    goal: 'Capture the undefended black rook on h6 with your dark-squared bishop.',
    hintText: 'Follow the long diagonal from c1 all the way up to h6.',
    explanation: 'Spot on! Bishops are dangerous from long range on open diagonals.',
    takeaway: 'Each bishop covers only one color; keep your diagonals clear of your own pawns.',
  },
  'b0-08': {
    title: 'The Queen: Rook and Bishop Combined',
    subtitle: 'Your strongest piece moves in all 8 directions',
    bookRef: 'Steps Method · Intro',
    concept:
      'The queen combines the power of rook and bishop: she moves any number of unobstructed squares straight or diagonally, worth 9 pawns.',
    goal: 'Use your queen’s diagonal reach to capture the undefended black rook on h8.',
    hintText: 'Look along the long diagonal from d4 to h8: nothing stands in the way.',
    explanation:
      'Qxh8! Because the queen sweeps ranks, files, and diagonals, she wins loose pieces across the entire board.',
    takeaway: 'The queen is worth 9 points: use her wide reach, but do not expose her to minor pieces early.',
  },
  'b0-03': {
    title: 'The Knight: The Only Jumping Piece',
    subtitle: 'Moves in an L-shape over other pieces',
    bookRef: 'Steps Method · Intro',
    concept:
      'The knight moves two squares in one direction and one to the side, always landing on the opposite color. It can jump over any piece.',
    goal: 'Jump over the pawn wall with your knight and capture the rook on e6.',
    hintText: 'From d4, go two squares up and one square right to land on e6.',
    explanation:
      'Exact! In closed positions with lots of pawns, knights often outperform bishops because nothing blocks them.',
    takeaway: 'Knights belong near the center (controlling up to 8 squares), rarely on the rim.',
  },
  'b0-09': {
    title: 'The King: One Step & The Distance Rule',
    subtitle: 'Kings may never step onto adjacent squares',
    bookRef: 'Steps Method · Intro',
    concept:
      'The king moves one square in any direction, but never onto a square attacked by an enemy piece or next to the enemy king. An undefended enemy piece within reach is fair game.',
    goal: 'Capture the undefended black rook on e5 safely with your king.',
    hintText: 'The black king stands on g7, far away from e5. Your king can take the rook legally.',
    explanation:
      'Kxe5! Always check whether an enemy piece next to your king is actually defended before retreating.',
    takeaway: 'The king may capture any undefended piece within reach, as long as it stays out of check.',
  },
  'b0-04': {
    title: 'Defending Check 1: Capture the Attacker',
    subtitle: 'Always check captures before running away',
    bookRef: 'Steps Method · Intro',
    concept:
      'When your king is in check you have three options: capture the attacker, block the check, or move the king. Always check captures first.',
    goal: 'Your king is in check from the black queen. Find the best defense.',
    hintText: 'Before running with your king, check which white piece can capture the queen on e4.',
    explanation:
      'Nxe4! Always check whether the checking piece is undefended. Instead of retreating, you win the whole queen.',
    takeaway: 'When in check, always test capturing the attacker first.',
  },
  'b0-10': {
    title: 'Defending Check 2: Block the Line',
    subtitle: 'Step a piece between king and attacker',
    bookRef: 'Steps Method · Intro',
    concept:
      'Against sliding checks (rook, bishop, queen), you can place a defended piece on the line between the attacker and your king. That saves your castling rights and develops a piece at the same time.',
    goal: 'Your king is in check from the e8 rook. Block the check with a piece instead of moving the king.',
    hintText: 'Look at the e-file between e8 and e1. Your bishop on c1 can step onto e3 to shield the king.',
    explanation:
      'Be3! Your bishop blocks the rook cleanly, is protected by the f2 pawn, and lets your king keep its castling rights.',
    takeaway: 'When you cannot capture a sliding attacker, check whether you can block with a defended piece.',
  },
  'b0-05': {
    title: 'Piece Values & Winning the Exchange (1-3-3-5-9)',
    subtitle: 'Learn when a trade works in your favor',
    bookRef: 'Steps Method · Intro',
    concept:
      'Standard piece values: pawn = 1, knight = 3, bishop = 3, rook = 5, queen = 9. Trading a knight (3) for a rook (5) gains 2 points (winning the exchange).',
    goal: 'Use your knight to make a profitable capture.',
    hintText: 'Compare the pawn on e6 (1 point) with the rook on c6 (5 points).',
    explanation:
      'Nxc6! Even after bxc6, you traded a knight (3) for a rook (5) and gained a clear edge.',
    takeaway: 'Compare piece values before every trade: trading 3 for 5 wins the exchange.',
  },
  'b0-06': {
    title: 'Checkmate Instead of Stalemate',
    subtitle: 'Avoid the most common beginner mistake',
    bookRef: 'Steps Method · Intro',
    concept:
      'If the opponent is to move, is NOT in check, and has no legal move, the game ends in a draw (stalemate). In winning positions, give check or leave the king a move.',
    goal: 'Checkmate Black in one move and avoid the stalemate move Qg6.',
    hintText: 'Qg6 is stalemate! Find a move that checks the king on h8 while covering every escape square.',
    explanation:
      'Checkmate! Your king on f7 covers g8 and g7 while the queen delivers mate without risking stalemate.',
    takeaway: 'When far ahead, double-check that your move either gives check or leaves the enemy king a legal move.',
  },
  'b1-01': {
    title: 'Kingside Castling (O-O)',
    subtitle: 'Protect your king and activate your rook',
    bookRef: 'Steps Method · Step 1',
    concept:
      'When castling, the king moves two squares toward the rook and the rook jumps over to the other side. Your king gets shelter and your rook enters the game.',
    goal: 'Castle kingside (O-O) with the white king.',
    hintText: 'Move the white king from e1 two squares to the right onto g1.',
    explanation:
      'Great! With O-O your king is safe behind the f2-h2 pawns and the f1 rook is ready for action.',
    takeaway: 'Castle within the first 8-10 moves to get your king out of the center.',
  },
  'b1-07': {
    title: 'Queenside Castling (O-O-O)',
    subtitle: 'Shelter the king on the queenside and bring the rook straight to d1',
    bookRef: 'Steps Method · Step 1',
    concept:
      'When the squares between king and a1 rook are empty and unattacked, you can castle queenside: the king moves two squares left to c1 and the rook lands directly on the central d1 file.',
    goal: 'Castle queenside (O-O-O) with the white king.',
    hintText: 'Drag or click the white king from e1 two squares left onto c1.',
    explanation:
      'O-O-O! Your king is tucked safely on c1 and your rook immediately eyes the central d-file.',
    takeaway: 'Queenside castling moves the king two squares left and activates the rook straight onto the d-file.',
  },
  'b1-02': {
    title: 'Capturing En Passant',
    subtitle: 'The special rule against a two-square pawn advance',
    bookRef: 'Steps Method · Step 1',
    concept:
      'When an enemy pawn advances two squares from its starting rank and lands right beside your pawn on the 5th rank, you may capture it on the very next turn as if it had moved one square.',
    goal: 'Capture the black d5 pawn en passant.',
    hintText: 'Move your e5 pawn diagonally onto the empty d6 square behind the black pawn.',
    explanation:
      'Well played! En passant is only legal on the immediate reply move.',
    takeaway: 'En passant only works on the immediate turn after an enemy two-square pawn push.',
  },
  'b1-03': {
    title: 'Pawn Promotion to Checkmate',
    subtitle: 'Turning a pawn into the strongest piece',
    bookRef: 'Steps Method · Step 1',
    concept:
      'When a pawn reaches the last rank, it promotes immediately to a queen, rook, bishop, or knight.',
    goal: 'Promote the e7 pawn on e8 and deliver checkmate right away.',
    hintText: 'Push the pawn from e7 to e8 and choose a queen or rook for back-rank mate.',
    explanation:
      'Checkmate! The black king is trapped behind its own pawns on f7-h7.',
    takeaway: 'Never ignore a passed pawn on the 6th or 7th rank: promotion flips games in one move.',
  },
  'b1-04': {
    title: 'Spotting Undefended Pieces',
    subtitle: 'The most useful habit at the board',
    bookRef: 'Steps Method · Step 1',
    concept:
      'Before calculating deep lines, always ask: did my opponent leave a piece undefended? Free material is the fastest road to victory.',
    goal: 'Win a completely undefended black piece.',
    hintText: 'Look at the black bishop in the center: which white piece can take it?',
    explanation:
      'Good eye! The d4 bishop was cut off from its queen by the d7 pawn, so Nxd4 wins a full piece.',
    takeaway: 'Check after every opponent move whether they just left a piece undefended.',
  },
  'b1-08': {
    title: 'Preventing Back-Rank Mate (Creating Luft)',
    subtitle: 'Give your own king an escape square in time',
    bookRef: 'Steps Method · Step 1 (Defense)',
    concept:
      'If your castled king is sealed behind three unmoved pawns and Black threatens to invade on d1, pushing one pawn one square forward creates breathing room ("luft") so back-rank mate is impossible.',
    goal: 'Black threatens Rd1#. Create a safe escape square for your king on the kingside.',
    hintText: 'Push h2-h3 (or g2-g3) so your king can step forward if the black rook lands on d1.',
    explanation:
      'h3! (g3 also works.) Now if Black plays Rd1+, your king steps safely to h2 without any mate threat.',
    takeaway: 'Once heavy pieces stay on open files, create an escape square (h3/g3) before it is too late.',
  },
  'b1-09': {
    title: 'Counting Attackers vs. Defenders (2 vs. 1)',
    subtitle: 'Two attackers beat a single defender',
    bookRef: 'Steps Method · Step 1',
    concept:
      'A defended piece is not automatically safe! Count how many pieces attack a target and how many defend it. If you have 2 attackers against 1 defender, capture with the less valuable piece first.',
    goal: 'Win the black knight on d5 using your numerical advantage on that square.',
    hintText: 'Both your c3 knight and your d1 rook attack d5, while only the e6 pawn defends it. Take with the knight first.',
    explanation:
      'Nxd5! After exd5, Rxd5 wins the pawn too, leaving you a clean pawn and active rook ahead.',
    takeaway: 'Always count attackers vs. defenders and capture with your least valuable attacker first.',
  },
  'b1-05': {
    title: 'Back-Rank Mate in One',
    subtitle: 'When your own pawns trap your king',
    bookRef: 'Steps Method · Step 1',
    concept:
      'If a castled king stands behind three unmoved pawns and the back rank is unguarded, a single rook or queen delivers checkmate.',
    goal: 'Checkmate Black on the back rank in one move.',
    hintText: 'Your rook controls the open d-file. Where can it check the king on g8?',
    explanation:
      'Rd8# is the classic back-rank mate. Remember for your own defense: making a small escape square (like h3) prevents this.',
    takeaway: 'Whenever the enemy king sits behind three unmoved pawns, check the back rank for mate.',
  },
  'b1-10': {
    title: 'The Ladder Mate with Two Rooks',
    subtitle: 'Drive the lone king to the edge rank by rank',
    bookRef: 'Steps Method · Step 1 (Endgame)',
    concept:
      'Two rooks can checkmate a lone king without even needing your own king: one rook cuts off a rank while the other rook steps one rank higher to give check until the king hits the edge.',
    goal: 'Use the ladder technique to push the black king to the 8th rank and mate in two moves.',
    hintText: 'Your b6 rook cuts off the 6th rank. Give check on the 7th rank with the a1 rook, then finish on the 8th rank.',
    explanation:
      'Ra7+ Kd8 Rb8#! Rank by rank, the ladder mate works reliably from any starting position.',
    takeaway: 'For the ladder mate, alternate your two rooks one rank higher each turn.',
  },
  'b1-06': {
    title: 'Queen Mate with Support',
    subtitle: 'Queen right in front of the enemy king with backup',
    bookRef: 'Steps Method · Step 1',
    concept:
      'When a queen moves right next to the enemy king while protected by another piece, it takes away every escape square.',
    goal: 'Combine queen and bishop for mate in one.',
    hintText: 'Your bishop on b2 aims straight at the g7 square in front of the black king.',
    explanation:
      'Qg7#! Black cannot take the queen because the b2 bishop defends g7 along the long diagonal.',
    takeaway: 'A protected queen directly adjacent to the enemy king is one of the most common checkmates.',
  },
  'b2-01': {
    title: 'Royal Knight Fork',
    subtitle: 'Attack two targets at once so one must fall',
    bookRef: 'Yusupov · Build Up Your Chess (Vol. 1)',
    concept:
      'Because of its unusual jump, the knight is the best forking piece. Attacking king and rook together forces the king to move and wins the rook.',
    goal: 'Launch a knight fork on king and rook, then capture the rook.',
    hintText: 'Which square near the black king attacks both e8 and a8 at the same time?',
    explanation:
      'Well calculated! Nc7+ forces the king to step aside, and Nxa8 picks up the corner rook.',
    takeaway: 'Whenever enemy heavy pieces stand on the same square color, scan for knight forks.',
  },
  'b2-08': {
    title: 'The Pawn Fork',
    subtitle: 'A single pawn wins a whole minor piece',
    bookRef: 'Steps Method · Step 2',
    concept:
      'Not only knights fork: a single pawn pushing forward between two enemy minor pieces attacks both at once. Because a pawn is worth only 1 point, one of the two 3-point pieces must fall.',
    goal: 'Advance a pawn to fork the black knight and bishop simultaneously.',
    hintText: 'Look at the black bishop on c6 and knight on e6. Which pawn move attacks both squares?',
    explanation:
      'd5! Both c6 and e6 are attacked by a protected pawn. Whichever piece flees, you capture the other.',
    takeaway: 'Never place two minor pieces side by side on the 3rd/6th rank where one pawn can fork them.',
  },
  'b2-02': {
    title: 'The Absolute Pin',
    subtitle: 'The queen cannot abandon its king',
    bookRef: 'Seirawan · Winning Chess Tactics',
    concept:
      'When a piece stands directly between an enemy sliding piece (bishop, rook, queen) and its own king, it is in an absolute pin and cannot legally move away.',
    goal: 'Pin the black queen to its king and win it.',
    hintText: 'Black’s king (g8) and queen (e6) share a diagonal. Which protected bishop move exploits this?',
    explanation:
      'Bc4! Protected by the b3 pawn, the bishop pins the queen along the a2-g8 diagonal.',
    takeaway: 'Keep an eye on lines connecting the enemy king and queen: pins win material cleanly.',
  },
  'b2-09': {
    title: 'Pile Up on a Pinned Piece',
    subtitle: 'Add a second attacker instead of trading too early',
    bookRef: 'Yasser Seirawan · Winning Chess Tactics',
    concept:
      'A pinned piece cannot run away! Never rush to trade it off immediately. Instead, bring a second attacker (ideally a pawn!) onto the pinned piece to win it outright.',
    goal: 'The black knight on e5 is pinned to the king. Attack it a second time with a pawn.',
    hintText: 'The knight on e5 cannot move because of your e1 rook. Which pawn can attack e5 right now?',
    explanation:
      'f4! The knight is attacked by a pawn and cannot escape because of the pin. Next turn fxe5 wins a full piece.',
    takeaway: 'Put pressure on the pinned piece: attack it again with a pawn instead of trading it off.',
  },
  'b2-03': {
    title: 'The Skewer',
    subtitle: 'Drive the king away, then win the piece behind it',
    bookRef: 'Seirawan · Winning Chess Tactics',
    concept:
      'A skewer is the reverse of a pin: the more valuable piece stands in front. Once it moves out of check, the piece behind it falls.',
    goal: 'Skewer the black king and the rook on h8 on the same diagonal.',
    hintText: 'Look at the a1-h8 diagonal. Which square lets your bishop give check and eye h8?',
    explanation:
      'Bb2+! The king on e5 must move out of check, opening the path to capture the h8 rook.',
    takeaway: 'In endgames especially, check whether the enemy king and rook line up for a skewer.',
  },
  'b2-04': {
    title: 'Discovered Attack',
    subtitle: 'One piece gives check while the piece behind strikes',
    bookRef: 'Yusupov · Build Up Your Chess (Vol. 1)',
    concept:
      'Moving a piece out of the way to uncover an attack from a piece behind it creates a discovered attack. It is strongest when the moving piece gives check.',
    goal: 'Use a discovered attack to win the black queen on d8.',
    hintText: 'Your rook on d1 already aims at the black queen. Where can the d5 bishop move with check?',
    explanation:
      'Bxf7+! Black must respond to the check and has no time to save the queen on d8.',
    takeaway: 'Aligning your rook or bishop with the enemy queen sets up deadly discovered attacks.',
  },
  'b2-10': {
    title: 'Discovered Check Wins the Queen',
    subtitle: 'The moving piece strikes while the piece behind gives check',
    bookRef: 'Yusupov · Build Up Your Chess (Vol. 1)',
    concept:
      'In a discovered check, the piece stepping out of the way reveals a check from the rook or bishop behind it. Because the opponent must answer the check, your moving piece gets a free strike.',
    goal: 'Uncover check from your e1 rook so your knight captures the black queen on c6 for free.',
    hintText: 'Your e1 rook is lined up with the e8 king. Where can the e5 knight jump to capture the queen while revealing check?',
    explanation:
      'Nxc6+! The e1 rook puts the black king in check, so Black has no time to save anything and loses the queen.',
    takeaway: 'Whenever your rook faces the enemy king through your own piece, look for a discovered check.',
  },
  'b2-05': {
    title: 'Queen Double Attack',
    subtitle: 'Combine a check with an attack on a loose rook',
    bookRef: 'Steps Method · Step 2',
    concept:
      'The queen combines rook and bishop movement, letting it check the king along a file while attacking a loose piece diagonally.',
    goal: 'Use a queen double attack against the king and rook.',
    hintText: 'Which square on the d-file checks the king and also attacks the rook on a7 diagonally?',
    explanation:
      'Qd4+! The c7 pawn blocks the rook from defending on d7, so Qxa7 wins the rook.',
    takeaway: 'Combine a queen check with an attack on an undefended piece on the opposite wing.',
  },
  'b2-06': {
    title: 'Removing the Defender',
    subtitle: 'Eliminate the guard first, then strike',
    bookRef: 'Yusupov · Build Up Your Chess (Vol. 1)',
    concept:
      'When a single enemy piece prevents mate or holds a key square, remove that defender first.',
    goal: 'Eliminate the defender of the back rank and deliver checkmate.',
    hintText: 'Re8# only fails because of the black knight on f6. How do you remove it?',
    explanation:
      'Bxf6! After gxf6, e8 is unguarded and Re8# is checkmate. If Black declines, White is a full piece up.',
    takeaway: 'If a tactic fails because of one single defender, check whether you can capture that defender first.',
  },
  'b2-11': {
    title: 'The Overloaded Defender',
    subtitle: 'One piece cannot guard two vital tasks at once',
    bookRef: 'Yusupov · Build Up Your Chess (Vol. 1)',
    concept:
      'A piece is overloaded when it alone guards two critical targets (here the black queen defends both the b6 rook and the d8 back-rank mate). Capture one target to break the defense.',
    goal: 'Exploit the overloaded black queen on d7 and win the b6 rook.',
    hintText: 'The black queen guards both b6 and d8. Capture on b6: if Black recaptures, Rd8# is checkmate!',
    explanation:
      'Qxb6! Black cannot play Qxb6 because Rd8# is immediate back-rank mate. The overloaded queen collapses.',
    takeaway: 'Spot enemy pieces doing two jobs at once: attacking one target breaks the other.',
  },
  'b2-07': {
    title: 'X-Ray & Battery on the d-File',
    subtitle: 'Press through a piece onto the back rank',
    bookRef: 'Seirawan · Winning Chess Tactics',
    concept:
      'When queen and rook line up on the same open file (a battery), the rook supports the queen through the square ahead.',
    goal: 'Break through on d8 with your battery and mate in two moves.',
    hintText: 'Go ahead and capture on d8 with your queen, since your d1 rook backs it up.',
    explanation:
      'Qxd8! Rxd8 Rxd8#! Deflecting the f8 rook leaves the back rank undefended.',
    takeaway: 'Stacking queen and rook on an open file creates huge X-ray pressure onto the back rank.',
  },
  'b3-08': {
    title: 'Seizing the Full Center',
    subtitle: 'Punish passive flank moves with the second central pawn',
    bookRef: 'Tarrasch · Three Hundred Chess Games',
    concept:
      'When your opponent plays slow edge pawn moves like a6 instead of fighting for the center, take both central squares (e4 and d4) immediately for space and open bishop diagonals.',
    goal: 'Occupy the second central square and build an ideal pawn center.',
    hintText: 'Next to your e4 pawn, d4 is completely uncontested. Place your d-pawn right beside it.',
    explanation:
      'd4! Together e4 and d4 control c5, d5, e5, and f5 while opening clear lines for both bishops.',
    takeaway: 'If your opponent ignores the center, place pawns on both e4 and d4 right away.',
  },
  'b3-01': {
    title: 'Developing with Tempo',
    subtitle: 'Punish early queen outings right away',
    bookRef: 'Capablanca · Chess Fundamentals',
    concept:
      'An early queen becomes a target for minor pieces. Developing a knight while attacking the queen gains free time (tempo).',
    goal: 'Develop a minor piece toward the center and attack the black queen.',
    hintText: 'Which knight can jump to a strong square while chasing the queen on d5?',
    explanation:
      'Nc3! You develop to an ideal square and force Black to move the queen again.',
    takeaway: 'Attack an early enemy queen with natural developing moves rather than random chases.',
  },
  'b3-09': {
    title: 'Completing Development: Connect Your Rooks',
    subtitle: 'The final milestone before the middlegame begins',
    bookRef: 'Yasser Seirawan · Winning Chess Openings',
    concept:
      'Your opening is truly finished only when all four minor pieces are developed, your king has castled, and your queen leaves the back rank so both rooks protect each other.',
    goal: 'Connect your two rooks on the back rank and complete your opening setup cleanly.',
    hintText: 'All four minor pieces are out and your king is castled. Which piece still blocks the link between Ra1 and Rf1?',
    explanation:
      'Qd2! (Qe2 works just as well.) Every piece is now active, your rooks are connected, and they are ready for open files.',
    takeaway: 'Finish development and connect your rooks before launching a middlegame attack.',
  },
  'b3-02': {
    title: 'Defending Scholar’s Mate',
    subtitle: 'Stay calm and kick the queen back',
    bookRef: 'Steps Method · Step 2',
    concept:
      'White threatens Qxf7#. Many beginners play Nf6?? and miss that Qxf7# is still mate. The right move blocks the diagonal and attacks the queen.',
    goal: 'Stop Scholar’s Mate and drive the white queen away (Black to move).',
    hintText: 'Which pawn move blocks the white queen’s line to f7 and attacks her?',
    explanation:
      'g6! Because e5 is defended by the c6 knight, there is no fork on e5. After Qf3, Nf6 gives Black a great game.',
    takeaway: 'Against Qh5, defend e5 first (Nc6), then play g6!, and only then develop Nf6.',
  },
  'b3-10': {
    title: 'Defending the Fried Liver Attack',
    subtitle: 'The main practical antidote against 4.Ng5',
    bookRef: 'Two Knights Defense · Mainline Theory',
    concept:
      'White attacks f7 with knight and bishop. Instead of defending passively, Black blocks the diagonal with d5! and after exd5 kicks the bishop with Na5! (avoiding Nxd5?, which allows Nxf7!).',
    goal: 'Block the f7 diagonal with d5 and answer exd5 with the active counterattack Na5 (Black to move).',
    hintText: 'Play d5! first to cut off the c4 bishop. After exd5, attack the bishop with Na5 instead of recapturing on d5.',
    explanation:
      'd5! exd5 Na5! Black temporarily sacrifices a pawn to seize the initiative and prevent any f7 sacrifice.',
    takeaway: 'Against 4.Ng5 always play d5!, and after exd5 play Na5! instead of Nxd5?.',
  },
  'b3-03': {
    title: 'The Fried Liver Attack (Nxf7!)',
    subtitle: 'Hit the weakest square in the opening',
    bookRef: 'Classic Italian Game',
    concept:
      'If Black carelessly plays Nxd5? after d5 exd5, White strikes the vulnerable f7 square. Sacrificing on f7 drags the king into the open.',
    goal: 'Sacrifice on f7 and follow up immediately with a queen double attack.',
    hintText: 'Capture on f7 with the knight. After Kxf7, your queen attacks both king and knight.',
    explanation:
      'Nxf7! Kxf7 Qf3+! The d5 knight is pinned and attacked twice, putting Black under heavy pressure.',
    takeaway: 'The f7 (and f2) square starts defended only by the king: always check tactical strikes there.',
  },
  'b3-05': {
    title: 'Queen’s Gambit Trap',
    subtitle: 'Why Black should not cling to the gambit pawn',
    bookRef: 'Classic Queen’s Gambit',
    concept:
      'If Black tries to hold the c4 pawn greedily with b5 and c6, White opens the a8-h1 diagonal with a4.',
    goal: 'Use the open long diagonal to win material right away.',
    hintText: 'Look at the black rook on a8: which white piece can attack it immediately along the diagonal?',
    explanation:
      'Qf3! The a8 rook is trapped, forcing Black to give up a minor piece on c6.',
    takeaway: 'In the Queen’s Gambit, never try to cling greedily to the c4 pawn with b5.',
  },
  'b3-04': {
    title: 'Légal’s Mate',
    subtitle: 'One of the most famous queen sacrifices in chess',
    bookRef: 'Kermur Sire de Légal (Paris, 1750)',
    concept:
      'A pin to the queen is only a relative pin. You can ignore it when three active minor pieces checkmate the uncastled king.',
    goal: 'Play the queen sacrifice and checkmate in three moves.',
    hintText: 'Capture the e5 pawn with the pinned knight. If Black takes your queen, Bxf7+ follows.',
    explanation:
      'Nxe5! Bxd1 Bxf7+ Ke7 Nd5#! Three active minor pieces checkmate the king in the center.',
    takeaway: 'A relative pin to your queen is not a law: always check if immediate checkmate beats it.',
  },
  'b3-06': {
    title: 'Punishing Damiano’s Defense (2...f6?)',
    subtitle: 'Exploit the weakened e8-h5 diagonal',
    bookRef: 'Pedro Damiano (1512)',
    concept:
      'Pushing f6 in the opening weakens the e8-h5 diagonal and takes away the g8 knight’s best square. White sacrifices the knight for a crushing queen attack.',
    goal: 'Punish 2...f6? with a knight sacrifice on e5.',
    hintText: 'Take on e5! If Black recaptures with the f-pawn, the diagonal to e8 swings wide open.',
    explanation:
      'Nxe5! fxe5 Qh5+! After g6, Qxe5+ forks king and h8 rook; after Ke7, the king is caught in the middle.',
    takeaway: 'Avoid pushing the f-pawn (f3/f6) in the opening unless you have a strong concrete reason.',
  },
  'b3-07': {
    title: 'Undermining Pawn Chains (French Advance)',
    subtitle: 'Nimzowitsch’s rule: always attack the base',
    bookRef: 'Nimzowitsch · My System',
    concept:
      'Against a central pawn chain (d4-e5), attack the undefended base on d4 rather than the tip.',
    goal: 'As Black, attack the base of White’s pawn chain right away.',
    hintText: 'Which wing pawn can immediately put pressure on d4?',
    explanation:
      'c5! This standard pawn break is the core idea of the French Defense and many closed openings.',
    takeaway: 'Against closed pawn chains, strike the undefended base (such as c5 against d4).',
  },
  'b4-02': {
    title: 'The Arabian Mate',
    subtitle: 'Rook and knight working together',
    bookRef: 'Renaud & Kahn · The Art of the Checkmate',
    concept:
      'With the enemy king in the corner and your knight two squares diagonally away (f6), the knight covers both escape squares and supports the mating rook.',
    goal: 'Finish the Arabian Mate in one move.',
    hintText: 'Rc8 fails to the a8 rook. Which square right next to the black king is defended by your knight?',
    explanation:
      'Rh7#! This old pattern appears in many middlegames and endgames and is worth remembering.',
    takeaway: 'Knight on f6 plus rook on the 7th rank against a cornered king delivers the Arabian Mate.',
  },
  'b4-08': {
    title: 'Damiano’s Mate',
    subtitle: 'Rook sacrifice on h8 opens the h-file for the queen',
    bookRef: 'Renaud & Kahn · The Art of the Checkmate',
    concept:
      'An advanced pawn on g6 drives a wedge into the enemy king shelter: it defends h7 and traps the king. A rook sacrifice on h8 clears the h-file for the queen.',
    goal: 'Sacrifice your rook on h8 and finish Damiano’s Mate with the queen.',
    hintText: 'Start with the rook sacrifice Rh8+! After Kxh8, your queen swings to h5+ and mates on h7.',
    explanation:
      'Rh8+!! Kxh8 Qh5+ Kg8 Qh7#! Supported by the g6 pawn, the queen delivers unstoppable checkmate.',
    takeaway: 'A pawn on g6 plus an open h-file is a prime signal for Rh8+ followed by Qh5+ and Qh7#.',
  },
  'b4-01': {
    title: 'Smothered Mate',
    subtitle: 'Queen sacrifice followed by a knight finish',
    bookRef: 'Philidor’s Legacy · Renaud & Kahn',
    concept:
      'In a smothered mate, the enemy king is completely boxed in by its own pieces so a single knight delivers checkmate.',
    goal: 'Sacrifice your queen to force the classic smothered mate.',
    hintText: 'Which queen sacrifice forces the black rook to block the king’s last escape square?',
    explanation:
      'Qg8+!! Rxg8 Nf7#! Because the knight on h6 covered g8, the king could not capture, so its own rook traps it.',
    takeaway: 'With the enemy king in the corner and your knight on h6 (or f7), always check Qg8+.',
  },
  'b4-04': {
    title: 'Deflection to Back-Rank Mate',
    subtitle: 'Pull the lone defender away',
    bookRef: 'Yusupov · Boost Your Chess',
    concept:
      'When a single rook guards the back rank, a queen sacrifice on the 8th rank deflects it and forces mate.',
    goal: 'Deflect the black rook from e8 and deliver mate.',
    hintText: 'Place your queen directly on d8, backed up by your rook.',
    explanation:
      'Qd8!! Black cannot stop mate on e8; after Rxd8, Rd8# finishes the game.',
    takeaway: 'When a single rook guards the back rank, look immediately for deflection sacrifices.',
  },
  'b4-03': {
    title: 'Anastasia’s Mate',
    subtitle: 'Rip open the h-file with a queen sacrifice',
    bookRef: 'Renaud & Kahn · Classic Checkmates',
    concept:
      'In Anastasia’s Mate, the knight on e7 cuts off g8 and g6 while the rook delivers mate down the h-file.',
    goal: 'Open the h-file with a queen sacrifice and mate in two moves.',
    hintText: 'Sacrifice your queen on h7 to pull the king onto the h-file, then swing the rook to h3.',
    explanation:
      'Qxh7+!! Kxh7 Rh3#! The knight on e7 blocks both escape squares g8 and g6.',
    takeaway: 'A knight on e7 cuts off g6 and g8: sacrificing on h7 opens the h-file for an instant rook mate.',
  },
  'b4-09': {
    title: 'Trapping a Piece (Noah’s Ark Trap)',
    subtitle: 'Lock an enemy bishop inside a pawn cage',
    bookRef: 'Ruy Lopez · Noah’s Ark Trap',
    concept:
      'Not every tactic is a fork or pin. When an enemy bishop sits deep behind pawns with few retreat squares, timely pawn advances can trap it completely.',
    goal: 'Kick the white queen with tempo and trap the bishop on b3 (Black to move).',
    hintText: 'Attack the queen first with c5!. Once she retreats, c4! shuts the door on the b3 bishop.',
    explanation:
      'c5! Qe3 c4! White’s bishop on b3 has zero safe squares left and is captured on the next move.',
    takeaway: 'Always check retreat squares for extended bishops, both to protect your own and to trap your opponent’s.',
  },
  'b4-05': {
    title: 'The Greek Gift Sacrifice (Bxh7+)',
    subtitle: 'Classic kingside attack against short castling',
    bookRef: 'Vladimir Vuković · Art of Attack in Chess',
    concept:
      'Without a defender on f6 (chased away by your e5 pawn), Bxh7+ tears open the king shelter, followed by Ng5+ and Qh5.',
    goal: 'Start the Greek Gift sacrifice and bring your knight and queen into the attack.',
    hintText: 'Start with Bxh7+! After Kxh7, follow up with Ng5+ and Qh5.',
    explanation:
      'Bxh7+! Kxh7 Ng5+ Kg8 Qh5! The threat of Qh7# is nearly unstoppable.',
    takeaway: 'When no knight defends f6 and you have Bd3, Nf3, and an open queen, always calculate Bxh7+.',
  },
  'b4-06': {
    title: 'Boden’s Mate',
    subtitle: 'Crisscrossing bishops after a queen sacrifice',
    bookRef: 'Samuel Boden (London, 1853)',
    concept:
      'Two bishops cross diagonals around a queenside-castled king. A queen sacrifice on c6 forces open the a6-c8 diagonal.',
    goal: 'Sacrifice your queen on c6 and finish Boden’s Mate with the bishop.',
    hintText: 'Capture on c6 with your queen! After bxc6, the f1-a6 diagonal opens up.',
    explanation:
      'Qxc6+!! bxc6 Ba6#! Two bishops on crossing diagonals take away every single escape square.',
    takeaway: 'Against queenside castling, two crossing bishops can mate right after a line-opening sacrifice.',
  },
  'b4-07': {
    title: 'Morphy’s Opera Mate (Paris 1858)',
    subtitle: 'Queen sacrifice on the open d-file',
    bookRef: 'Paul Morphy vs. Duke of Brunswick (1858)',
    concept:
      'The black knight on d7 is pinned to its king and only appears to guard d8. A queen sacrifice on b8 deflects it and opens the file for mate.',
    goal: 'Play Paul Morphy’s queen sacrifice and checkmate in two moves.',
    hintText: 'Sacrifice your queen on b8! The d7 knight must take, opening the d-file.',
    explanation:
      'Qb8+!! Nxb8 Rd8#! Every piece cooperates: bishop on g5 and rook on d8 mate the uncastled king.',
    takeaway: 'A big lead in development against an uncastled king almost always justifies opening lines by sacrifice.',
  },
  'b5-01': {
    title: 'Taking the Opposition',
    subtitle: 'King activity decides every pawn endgame',
    bookRef: 'Silman · Complete Endgame Course',
    concept:
      'In a pawn endgame, keep your king in front of your pawn. Facing the enemy king with one square between you forces it to step aside (opposition).',
    goal: 'Take the opposition and outflank the black king onto a key square.',
    hintText: 'Step to e5 right opposite the black king. When it moves left, you walk past on the right.',
    explanation:
      'Ke5! After Kd7, Kf6! breaks through. Your king now clears the path for the e-pawn to promote.',
    takeaway: 'Lead with your king in pawn endgames and push the enemy king back using opposition.',
  },
  'b5-02': {
    title: 'The Rule of the Square',
    subtitle: 'Quickly judge whether your king catches a passed pawn',
    bookRef: 'Silman · Complete Endgame Course',
    concept:
      'Picture a square from the enemy passed pawn to its promotion square (h5-h1-d1-d5). If your king can step inside that square, it catches the pawn on its own.',
    goal: 'Step inside the h5 pawn’s square with your king and catch it.',
    hintText: 'Move diagonally down to d5. Moving sideways to d6 is one move too slow.',
    explanation:
      'Kd5! Your king enters the 5x5 square (d5-h5-h1-d1). After h4, Ke4 stops the pawn in time.',
    takeaway: 'Skip tedious move counting in pawn races: visualize the rule of the square.',
  },
  'b5-04': {
    title: 'King & Rook Checkmate Technique',
    subtitle: 'Take opposition, then deliver back-rank mate',
    bookRef: 'Capablanca · Chess Fundamentals',
    concept:
      'To mate with king and rook, place your king directly opposite the enemy king so the rook can deliver checkmate on the edge.',
    goal: 'Force the black king into opposition and checkmate in two moves.',
    hintText: 'Bring your king closer to f6. If Black plays Kf8, Ra8# is immediate mate.',
    explanation:
      'Kf6! You threaten Ra8# (after Kf8) and push the king into the corner (after Kh8 Kg6).',
    takeaway: 'For king-and-rook mate, box the enemy king on the edge, take opposition, and deliver the rook check.',
  },
  'b5-09': {
    title: 'The Tarrasch Rule: Rook Behind the Passed Pawn',
    subtitle: 'Active rooks decide most rook endgames',
    bookRef: 'Siegbert Tarrasch · Endgame Principles',
    concept:
      'Tarrasch’s golden endgame rule states: rooks belong BEHIND passed pawns, whether they are yours or your opponent’s. Behind your a5 pawn, your rook gains scope with every step forward.',
    goal: 'Place your rook behind your passed a5 pawn following the Tarrasch rule.',
    hintText: 'Swing your rook to a1 behind the a5 pawn before Black blockades with Rb5 or Ta8.',
    explanation:
      'Ra1! Your rook supports the passed pawn all the way to a8 while tying the black rook down to passive defense.',
    takeaway: 'Put rooks behind passed pawns: behind yours to push, behind the opponent’s to restrain.',
  },
  'b5-03': {
    title: 'Classic Pawn Breakthrough',
    subtitle: 'Create an unstoppable passed pawn with two sacrifices',
    bookRef: 'Mark Dvoretsky · Endgame Manual',
    concept:
      'With three pawns on the 5th rank against three pawns on the 7th, pushing the middle pawn forces a promotion after a second sacrifice.',
    goal: 'Execute the 3-vs-3 pawn breakthrough on the queenside.',
    hintText: 'Push the middle pawn first (b6!). Whichever way Black takes, sacrifice on the opposite side next.',
    explanation:
      'b6!! axb6 c6! Black can no longer stop the a-pawn after bxc6 a6.',
    takeaway: 'In a 3-vs-3 pawn race on the 5th rank, break through with the middle pawn first.',
  },
  'b5-10': {
    title: 'The Outside Passed Pawn Decoy',
    subtitle: 'Lure the enemy king away and sweep the other wing',
    bookRef: 'Silman · Complete Endgame Course',
    concept:
      'An outside passed pawn (here on a5) wins pawn endgames almost by itself: it does not even need to promote. It drags the enemy king to the edge while your king eats the remaining pawns.',
    goal: 'Push your outside passed pawn to pull Black’s king to b6, then invade the center with your king.',
    hintText: 'Push a5-a6! Once Black’s king steps to b6, walk your king to d5 toward Black’s kingside pawns.',
    explanation:
      'a6! Kb6 Kd5! Even if Black captures on a6, your king reaches the kingside pawns first and wins easily.',
    takeaway: 'An outside passed pawn is your strongest decoy in king-and-pawn endgames.',
  },
  'b5-11': {
    title: 'Saving the Game with Perpetual Check',
    subtitle: 'Rescue half a point even when far down in material',
    bookRef: 'Steps Method · Step 4 (Drawing Motifs)',
    concept:
      'White is down a full rook and faces mate. Yet when the enemy king is exposed and your queen can deliver endless checks, perpetual check secures an immediate draw.',
    goal: 'Start the perpetual check with your queen and save the lost game.',
    hintText: 'Give check on the h-file first (Qh4+!), then shuttle between d8+ and h4+.',
    explanation:
      'Qh4+! Kg8 Qd8+ Kh7 Qh4+! Black can never escape the checks and must settle for a draw despite the extra rook.',
    takeaway: 'Never resign prematurely when down material: always check for perpetual check and stalemate.',
  },
  'b5-05': {
    title: 'The Lucena Bridge',
    subtitle: 'The key rook endgame technique above 1500 Elo',
    bookRef: 'Silman · Complete Endgame Course',
    concept:
      'In the Lucena position, White puts the rook on the 4th rank ("building a bridge") to block vertical checks and safely promote the pawn.',
    goal: 'Block the rook check with the bridge and promote your e-pawn.',
    hintText: 'Interpose your rook on the e-file (Re4!). If Black trades rooks, the black king is too far away.',
    explanation:
      'Re4! The bridge works: trading rooks lets e8=Q win easily, and moving the rook allows promotion right away.',
    takeaway: 'With your passed pawn on the 7th rank, put your rook on the 4th rank to build the Lucena bridge.',
  },
  'b5-07': {
    title: 'The Philidor Defense (Drawn Rook Endgame)',
    subtitle: 'Save half a point with one key move',
    bookRef: 'François-André Philidor (1777)',
    concept:
      'Down a pawn in a rook endgame, put your rook on the 6th rank (your 3rd rank) so the enemy king can never step in front of its pawn.',
    goal: 'Secure the draw as Black by cutting off the 6th rank with your rook.',
    hintText: 'Move your rook to the 6th rank (Ra6!) to keep the white king out.',
    explanation:
      'Ra6! Once White pushes e4-e5, Black drops the rook to the back rank (a1) and gives checks from behind.',
    takeaway: 'Down a pawn in a rook endgame, hold the 3rd/6th rank first, then check from behind.',
  },
  'b5-06': {
    title: 'Knight Underpromotion',
    subtitle: 'When a knight beats a queen',
    bookRef: 'Dvoretsky · Endgame Manual',
    concept:
      'A queen is not always the best promotion! Sometimes only promoting to a knight delivers immediate checkmate.',
    goal: 'Promote the f7 pawn smartly and checkmate in one move.',
    hintText: 'A queen on f8 does not even give check! Which piece checks h7 and guards g6 from f8?',
    explanation:
      'f8=N#! The black king is boxed in by its own pieces and the new knight covers g6.',
    takeaway: 'Before promoting automatically to a queen, check if a knight gives immediate check, fork, or mate.',
  },
  'b5-08': {
    title: 'The Réti Study (1921)',
    subtitle: 'Board geometry: chase two goals on one diagonal',
    bookRef: 'Richard Réti (1921)',
    concept:
      'On a chessboard, a diagonal takes the same number of king moves as a straight line. Walking diagonally lets White chase the h5 pawn AND support the c6 pawn.',
    goal: 'Save the seemingly lost endgame with Réti’s diagonal king march.',
    hintText: 'Walk diagonally toward the center (Kg7 and Kf6) instead of straight down to h7.',
    explanation:
      'Kg7! h4 Kf6! If Black pushes h3, White supports the c-pawn with Ke7; if Black plays Kb6, White catches the h-pawn with Ke5.',
    takeaway: 'A diagonal king walk lets you pursue two separate endgame goals at the same time.',
  },
  'b6-01': {
    title: 'The Permanent Knight Outpost',
    subtitle: 'Occupy weak squares for the long term',
    bookRef: 'Nimzowitsch · My System',
    concept:
      'After c5 and e5, Black has permanently weakened d5 because no black pawn can ever attack it again. A knight on d5 controls the center.',
    goal: 'Anchor your knight on the central outpost.',
    hintText: 'Which central square can no black pawn ever challenge?',
    explanation:
      'Nd5! This outpost cramps Black’s whole position and puts lasting pressure on e7 and b6.',
    takeaway: 'A central square that no enemy pawn can attack is the ideal home for your knight.',
  },
  'b6-02': {
    title: 'Rook on the 7th Rank',
    subtitle: 'Invade behind the enemy pawns',
    bookRef: 'Nimzowitsch · My System',
    concept:
      'A rook on the 7th rank ties down the enemy king to the back rank and attacks the base of the pawn structure sideways.',
    goal: 'Use the open file to invade the 7th rank with your rook.',
    hintText: 'Your rook already owns the d-file. Which square hits both b7 and f7 at once?',
    explanation:
      'Rd7! Both wings come under immediate pressure while Black is forced into passivity.',
    takeaway: 'Whenever you control an open file, look first for an invasion square on the 7th rank.',
  },
  'b6-08': {
    title: 'Good Knight vs. Bad Bishop',
    subtitle: 'When one strategic trade decides the whole endgame',
    bookRef: 'Jeremy Silman · How to Reassess Your Chess',
    concept:
      'Almost all of Black’s pawns stand on light squares (c6, d5, e6), locking in the light-squared bishop on d7. By trading off Black’s only active dark-squared bishop on e7, White leaves a dominant knight against a "tall pawn".',
    goal: 'Trade off Black’s only good bishop to lock in a lasting minor-piece advantage.',
    hintText: 'Which black bishop is active and free? Trade that one so Black is stuck with the hemmed-in d7 bishop.',
    explanation:
      'Bxe7! After the trade, your knight dominates the dark squares while Black’s bishop on d7 stays trapped behind its own pawns.',
    takeaway: 'Evaluate trades by what remains on the board: keep active pieces and saddle your opponent with a bad bishop.',
  },
  'b6-03': {
    title: 'Blockading an Isolated Pawn',
    subtitle: 'The knight as the ideal blockader',
    bookRef: 'Nimzowitsch · My System',
    concept:
      'Against an isolated queen pawn (d5), the square directly in front (d4) is the key anchor. A knight stops the pawn while staying fully active.',
    goal: 'Set up the classic blockade in front of the isolated d5 pawn.',
    hintText: 'Which move stops d5 permanently and attacks the bishop on e6 at the same time?',
    explanation:
      'Nd4! The knight freezes the isolated pawn, gains tempo on the e6 bishop, and radiates power across the board.',
    takeaway: 'A knight directly in front of an isolated pawn freezes it while staying super active.',
  },
  'b6-04': {
    title: 'Doubling Rooks on an Open File',
    subtitle: 'Stack heavy pieces to force an invasion',
    bookRef: 'Silman · How to Reassess Your Chess',
    concept:
      'One rook is rarely enough to break through against an opposing rook. Doubling both rooks wins control of the open file.',
    goal: 'Double your rooks on the open c-file.',
    hintText: 'Your c2 rook already made room. Bring the second rook right behind it.',
    explanation:
      'Rfc1! White now commands the c-file with double strength and prepares to invade on c7.',
    takeaway: 'One rook contests an open file; doubled rooks conquer it.',
  },
  'b6-09': {
    title: 'Prophylaxis: Stopping Your Opponent’s Plan',
    subtitle: 'Ask first: what does my opponent want to play next?',
    bookRef: 'Mark Dvoretsky · Prophylactic Thinking',
    concept:
      'Black just prepared Rb8 and plans ...b5 to grab queenside space and start counterplay. Prophylaxis means shutting down your opponent’s main idea before it begins.',
    goal: 'Play a quiet prophylactic pawn move that stops Black’s ...b5 plan cold.',
    hintText: 'Black wants to play b7-b5 next turn. Which white edge pawn takes the sting out of b5 right away?',
    explanation:
      'a4! Now ...b5 is impractical because axb5 weakens c6 and opens the a-file for White, leaving Black’s rook on b8 misplaced.',
    takeaway: 'Before playing your own plan, ask what your opponent wants and stop it first if you can.',
  },
  'b6-05': {
    title: 'The Strong Zwischenzug',
    subtitle: 'Do not recapture automatically; give check first',
    bookRef: 'Yusupov · Chess Evolution',
    concept:
      'A zwischenzug (in-between move) interrupts an expected trade with a stronger threat. Instead of trading queens right away, White hits the back rank.',
    goal: 'Find the winning in-between move instead of simply trading queens.',
    hintText: 'Look at Black’s unguarded back rank! What happens after Re8+?',
    explanation:
      'Re8+!! The black rook must capture on e8 to stop mate, leaving the black queen on c7 undefended.',
    takeaway: 'Never recapture on autopilot: always check for a forcing check or threat in between.',
  },
  'b6-06': {
    title: 'Passed Pawn Deflection in the Endgame',
    subtitle: 'Convert a 7th-rank passed pawn tactically',
    bookRef: 'Dvoretsky · Endgame Manual',
    concept:
      'A protected passed pawn on the 7th rank is often worth as much as a rook. Use a deflection sacrifice to pull the blockading rook away.',
    goal: 'Deflect the blockading rook on c8 and promote your pawn to a queen.',
    hintText: 'Attack the c8 rook directly on the 8th rank. If Black captures, your c7 pawn promotes.',
    explanation:
      'Rd8!! After Rxd8, cxd8=Q wins immediately; if the rook moves away, Black still loses to the c7 pawn.',
    takeaway: 'With a passed pawn on the 7th rank, look for deflection tactics against its sole blockader.',
  },
  'b6-07': {
    title: 'Double Check Finish (Réti vs. Tartakower)',
    subtitle: 'Two pieces give check at the same time',
    bookRef: 'Richard Réti vs. Savielly Tartakower (Vienna, 1910)',
    concept:
      'Against a double check, neither capturing nor blocking works: the king must move. A queen sacrifice lures the king onto the discovered-check file.',
    goal: 'Sacrifice your queen on d8, deliver double check with the bishop, and mate.',
    hintText: 'Start with Qd8+!! After Kxd8, Bg5++ delivers double check from bishop and rook.',
    explanation:
      'Qd8+!! Kxd8 Bg5++ Ke8 Rd8#! Knowing the double-check motif helps you spot sharp mates in your own games.',
    takeaway: 'Against a double check there is only one legal reply: the king must move.',
  },
};

export function localizeBook(book: ChessBook, lang: Language): ChessBook {
  if (lang !== 'en') return book;
  const en = BOOKS_EN[book.id];
  if (!en) return book;
  return { ...book, ...en };
}

export function localizeLesson(lesson: ChessLesson, lang: Language): ChessLesson {
  if (lang !== 'en') return lesson;
  const en = LESSONS_EN[lesson.id];
  if (!en) return lesson;
  return { ...lesson, ...en };
}

export function localizeScenario(scenario: PracticeScenario, lang: Language): PracticeScenario {
  if (lang !== 'en') return scenario;
  const en = SCENARIOS_EN[scenario.id];
  if (!en) return scenario;
  return { ...scenario, ...en };
}
