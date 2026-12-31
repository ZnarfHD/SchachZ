import { UserProgress } from './chess';

export type UserRole = 'admin' | 'member';
export type UserStatus = 'pending' | 'approved' | 'rejected';

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: UserStatus;
  avatarColor: string;
  statusMessage: string;
  teamName: string;
  elo: number;
  xp: number;
  rankTitle: string;
  solvedCount: number;
  streakDays: number;
  rushBestScore: number;
  coordBestScore: number;
  allowChallenges: boolean;
  showProgress: boolean;
  chatSound: boolean;
  progress: UserProgress | null;
  createdAt: number;
  lastSeenAt: number;
}

export interface AuthServerStatus {
  needsAdminSetup: boolean;
  hasEnvAdminPasscode: boolean;
  registrationOpen: boolean;
  clubName: string;
  clubNotice: string;
  defaultAdminEmail: string;
}

export interface ClubMember {
  id: number;
  username: string;
  displayName: string;
  role: UserRole;
  avatarColor: string;
  statusMessage: string;
  teamName: string;
  elo: number | null;
  xp: number | null;
  rankTitle: string;
  solvedCount: number | null;
  streakDays: number | null;
  rushBestScore: number | null;
  coordBestScore: number | null;
  allowChallenges: boolean;
  showProgress: boolean;
  isOnline: boolean;
  lastSeenAt: number;
}

export interface OnlineMatch {
  id: number;
  whiteUserId: number;
  blackUserId: number;
  whiteName: string;
  blackName: string;
  whiteElo: number;
  blackElo: number;
  challengerId: number;
  opponentId: number;
  status: 'pending' | 'active' | 'finished' | 'declined';
  mode: 'standard' | 'endgame' | 'italian' | 'rook_endgame';
  modeLabel: string;
  timeControl: string;
  startFen: string;
  fen: string;
  turn: 'w' | 'b';
  lastMove: { from: string; to: string } | null;
  movesSan: string[];
  winner: 'w' | 'b' | 'draw' | null;
  resultReason: string | null;
  drawOfferBy: number | null;
  note: string;
  createdAt: number;
  updatedAt: number;
}

export interface ChatMessage {
  id: number;
  channelId: string;
  senderId: number;
  senderName: string;
  senderUsername: string;
  senderColor: string;
  senderRole: UserRole;
  body: string;
  createdAt: number;
}

export interface AdminUserRow {
  id: number;
  username: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: UserStatus;
  teamName: string;
  elo: number;
  xp: number;
  solvedCount: number;
  createdAt: number;
  lastSeenAt: number;
}

export interface ClubStats {
  totalUsers: number;
  pendingUsers: number;
  approvedUsers: number;
  totalMatches: number;
  totalMessages: number;
}

export interface ClubSettings {
  registrationOpen: boolean;
  clubName: string;
  clubNotice: string;
}
