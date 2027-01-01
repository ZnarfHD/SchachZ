import { UserProgress } from '../types/chess';
import {
  AdminUserRow,
  AuthServerStatus,
  AuthUser,
  ChatMessage,
  ClubMember,
  ClubSettings,
  ClubStats,
  OnlineMatch,
} from '../types/club';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export const COOKIE_SESSION_MARKER = 'cookie-session';

async function apiFetch<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    token?: string | null;
    body?: unknown;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'SchachZ',
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token && options.token !== COOKIE_SESSION_MARKER) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const res = await fetch(path, {
    method: options.method || 'GET',
    credentials: 'same-origin',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      typeof data?.error === 'string' ? data.error : `Serverfehler (${res.status})`,
      res.status
    );
  }
  return data as T;
}

export const clubApi = {
  getAuthStatus: () => apiFetch<AuthServerStatus>('/api/auth/status'),

  setupAdmin: (payload: {
    username: string;
    email: string;
    displayName: string;
    password: string;
  }) =>
    apiFetch<{ token: string; user: AuthUser }>('/api/auth/setup-admin', {
      method: 'POST',
      body: payload,
    }),

  register: (payload: {
    username: string;
    email: string;
    displayName: string;
    password: string;
  }) =>
    apiFetch<{ token: string; user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: payload,
    }),

  login: (identifier: string, password: string) =>
    apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: { identifier, password },
    }),

  logout: (token?: string | null) =>
    apiFetch<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
      token,
    }),

  getMe: (token?: string | null) =>
    apiFetch<{
      user: AuthUser;
      pendingApprovals: number;
      clubName: string;
      clubNotice: string;
      registrationOpen: boolean;
    }>('/api/auth/me', { token }),

  syncProgress: (
    token: string,
    payload: { progress: UserProgress; rankTitle: string; solvedCount: number }
  ) =>
    apiFetch<{ ok: boolean; syncedAt: number }>('/api/me/progress', {
      method: 'PUT',
      token,
      body: payload,
    }),

  updateSettings: (
    token: string,
    payload: {
      displayName?: string;
      statusMessage?: string;
      teamName?: string;
      avatarColor?: string;
      allowChallenges?: boolean;
      showProgress?: boolean;
      chatSound?: boolean;
      currentPassword?: string;
      newPassword?: string;
    }
  ) =>
    apiFetch<{ user: AuthUser }>('/api/me/settings', {
      method: 'PUT',
      token,
      body: payload,
    }),

  getMembers: (token: string) =>
    apiFetch<{ members: ClubMember[]; clubName: string; clubNotice: string }>('/api/club/members', {
      token,
    }),

  getMatches: (token: string) =>
    apiFetch<{ matches: OnlineMatch[] }>('/api/matches', { token }),

  createMatch: (
    token: string,
    payload: {
      opponentId: number;
      color: 'white' | 'black' | 'random';
      mode: 'standard' | 'endgame' | 'italian' | 'rook_endgame';
      timeControl: string;
      note: string;
    }
  ) =>
    apiFetch<{ match: OnlineMatch }>('/api/matches', {
      method: 'POST',
      token,
      body: payload,
    }),

  respondMatch: (token: string, matchId: number, accept: boolean) =>
    apiFetch<{ match: OnlineMatch }>(`/api/matches/${matchId}/respond`, {
      method: 'POST',
      token,
      body: { accept },
    }),

  playMatchMove: (
    token: string,
    matchId: number,
    move: { from: string; to: string; promotion?: 'q' | 'r' | 'b' | 'n' }
  ) =>
    apiFetch<{ match: OnlineMatch }>(`/api/matches/${matchId}/move`, {
      method: 'POST',
      token,
      body: move,
    }),

  matchAction: (
    token: string,
    matchId: number,
    action: 'resign' | 'offer_draw' | 'accept_draw' | 'decline_draw'
  ) =>
    apiFetch<{ match: OnlineMatch }>(`/api/matches/${matchId}/action`, {
      method: 'POST',
      token,
      body: { action },
    }),

  getChat: (token: string, channel: string) =>
    apiFetch<{ channel: string; messages: ChatMessage[] }>(
      `/api/chat?channel=${encodeURIComponent(channel)}`,
      { token }
    ),

  sendChat: (token: string, channel: string, body: string) =>
    apiFetch<{ message: ChatMessage }>('/api/chat', {
      method: 'POST',
      token,
      body: { channel, body },
    }),

  getAdminUsers: (token: string) =>
    apiFetch<{ users: AdminUserRow[]; stats: ClubStats; clubSettings: ClubSettings }>(
      '/api/admin/users',
      { token }
    ),

  createAdminUser: (
    token: string,
    payload: {
      username: string;
      email: string;
      displayName: string;
      password: string;
      role: 'admin' | 'member';
      teamName?: string;
    }
  ) =>
    apiFetch<{ ok: boolean; id: number }>('/api/admin/users', {
      method: 'POST',
      token,
      body: payload,
    }),

  setUserStatus: (token: string, userId: number, status: 'approved' | 'rejected' | 'pending') =>
    apiFetch<{ ok: boolean }>(`/api/admin/users/${userId}/status`, {
      method: 'POST',
      token,
      body: { status },
    }),

  setUserRole: (token: string, userId: number, role: 'admin' | 'member') =>
    apiFetch<{ ok: boolean }>(`/api/admin/users/${userId}/role`, {
      method: 'POST',
      token,
      body: { role },
    }),

  setUserTeam: (token: string, userId: number, teamName: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/users/${userId}/team`, {
      method: 'POST',
      token,
      body: { teamName },
    }),

  deleteUser: (token: string, userId: number) =>
    apiFetch<{ ok: boolean }>(`/api/admin/users/${userId}`, {
      method: 'DELETE',
      token,
    }),

  updateClubSettings: (token: string, payload: Partial<ClubSettings>) =>
    apiFetch<{ clubSettings: ClubSettings }>('/api/admin/club-settings', {
      method: 'PUT',
      token,
      body: payload,
    }),
};
