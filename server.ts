import 'dotenv/config';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { Chess } from 'chess.js';
import {
  createSession,
  db,
  deleteSession,
  extendSessionIfNeeded,
  getAdminCount,
  getClubSetting,
  hashPassword,
  pruneExpiredSessions,
  runInTransaction,
  setClubSetting,
  sha256Hex,
  timingSafeStringEqual,
  verifyPassword,
} from './server/db.ts';
import type { DbChatRow, DbMatchRow, DbUserRow } from './server/db.ts';

interface AuthedRequest extends Request {
  user?: DbUserRow;
  sessionToken?: string;
}

const MATCH_MODE_FENS: Record<string, { fen: string; label: string }> = {
  standard: {
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    label: 'Klassische Partie',
  },
  italian: {
    fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    label: 'Italienisches Mittelspiel',
  },
  endgame: {
    fen: '8/5pk1/6p1/8/4P3/5K2/5P2/8 w - - 0 1',
    label: 'Bauernendspiel-Duell',
  },
  rook_endgame: {
    fen: '3r2k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    label: 'Turmendspiel-Duell',
  },
};

const AVATAR_COLORS = [
  '#0F5132',
  '#1E40AF',
  '#9A3412',
  '#6B21A8',
  '#0F766E',
  '#B45309',
  '#BE123C',
  '#334155',
];

// Lightweight in-memory rate limiter for auth endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function rateLimitAuth(req: Request, res: Response, next: NextFunction): void {
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const windowMs = 60_000;
  const maxAttempts = 25;

  const current = rateBuckets.get(key);
  if (!current || current.resetAt < now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    next();
    return;
  }
  if (current.count >= maxAttempts) {
    res.status(429).json({
      error: 'Zu viele Anfragen. Bitte warte eine Minute und versuche es erneut.',
    });
    return;
  }
  current.count += 1;
  next();
}

function serializeSelfUser(u: DbUserRow) {
  let progress: unknown = null;
  if (u.progress_json) {
    try {
      progress = JSON.parse(u.progress_json);
    } catch {
      progress = null;
    }
  }
  return {
    id: u.id,
    username: u.username,
    email: u.email,
    displayName: u.display_name,
    role: u.role,
    status: u.status,
    avatarColor: u.avatar_color,
    statusMessage: u.status_message,
    teamName: u.team_name || '',
    elo: u.elo,
    xp: u.xp,
    rankTitle: u.rank_title,
    solvedCount: u.solved_count,
    streakDays: u.streak_days,
    rushBestScore: u.rush_best_score,
    coordBestScore: u.coord_best_score,
    allowChallenges: Boolean(u.allow_challenges),
    showProgress: Boolean(u.show_progress),
    chatSound: Boolean(u.chat_sound),
    progress,
    createdAt: u.created_at,
    lastSeenAt: u.last_seen_at,
  };
}

function serializeMember(u: DbUserRow, isOnlineThresholdMs = 90_000) {
  const showProgress = Boolean(u.show_progress);
  return {
    id: u.id,
    username: u.username,
    displayName: u.display_name,
    role: u.role,
    avatarColor: u.avatar_color,
    statusMessage: u.status_message,
    teamName: u.team_name || '',
    elo: showProgress ? u.elo : null,
    xp: showProgress ? u.xp : null,
    rankTitle: showProgress ? u.rank_title : 'Privat',
    solvedCount: showProgress ? u.solved_count : null,
    streakDays: showProgress ? u.streak_days : null,
    rushBestScore: showProgress ? u.rush_best_score : null,
    coordBestScore: showProgress ? u.coord_best_score : null,
    allowChallenges: Boolean(u.allow_challenges),
    showProgress,
    isOnline: Date.now() - u.last_seen_at < isOnlineThresholdMs,
    lastSeenAt: u.last_seen_at,
  };
}

const SESSION_COOKIE_NAME = 'schachz_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

function parseCookie(req: Request, name: string): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      const val = part.slice(idx + 1).trim();
      try {
        return decodeURIComponent(val);
      } catch {
        return val;
      }
    }
  }
  return null;
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const xfp = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  if (xfp === 'https') return true;
  const origin = String(req.headers.origin || '').toLowerCase();
  if (origin.startsWith('https://')) return true;
  const referer = String(req.headers.referer || '').toLowerCase();
  if (referer.startsWith('https://')) return true;
  return false;
}

function setSessionCookie(req: Request, res: Response, rawToken: string): void {
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${SESSION_MAX_AGE_SECONDS}`,
  ];
  if (isHttpsRequest(req)) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (isHttpsRequest(req)) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function verifyCookieMutationCsrf(req: Request): boolean {
  if (req.headers['x-requested-with'] !== 'SchachZ') {
    return false;
  }
  const originHeader = req.headers.origin;
  if (originHeader) {
    try {
      const originHost = new URL(originHeader).host.toLowerCase();
      const forwardedHost = String(req.headers['x-forwarded-host'] || '')
        .split(',')[0]
        .trim()
        .toLowerCase();
      const hostHeader = String(req.headers.host || '').toLowerCase();
      const isLoopbackHost =
        hostHeader.startsWith('127.0.0.1') || hostHeader.startsWith('localhost');
      const expectedHost = forwardedHost || (isLoopbackHost ? '' : hostHeader);
      if (expectedHost && originHost !== expectedHost) {
        return false;
      }
    } catch {
      return false;
    }
  }
  return true;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  let rawToken: string | null = null;
  let viaCookie = false;

  if (header && header.startsWith('Bearer ')) {
    rawToken = header.slice('Bearer '.length).trim();
  } else {
    const cookieToken = parseCookie(req, SESSION_COOKIE_NAME);
    if (cookieToken) {
      rawToken = cookieToken.trim();
      viaCookie = true;
    }
  }

  if (!rawToken) {
    res.status(401).json({ error: 'Nicht angemeldet.' });
    return;
  }
  if (rawToken.length < 32 || rawToken.length > 128) {
    if (viaCookie) clearSessionCookie(req, res);
    res.status(401).json({ error: 'Ungültige Sitzung.' });
    return;
  }

  const isMutating = !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase());
  if (viaCookie && isMutating && !verifyCookieMutationCsrf(req)) {
    res.status(403).json({ error: 'Anfrage blockiert (Origin-Prüfung fehlgeschlagen).' });
    return;
  }

  const tokenHash = sha256Hex(rawToken);
  const row = db
    .prepare(
      `SELECT u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`
    )
    .get(tokenHash, Date.now()) as DbUserRow | undefined;

  if (!row) {
    if (viaCookie) clearSessionCookie(req, res);
    res.status(401).json({ error: 'Sitzung abgelaufen. Bitte erneut anmelden.' });
    return;
  }

  const now = Date.now();
  if (now - row.last_seen_at > 25_000) {
    db.prepare('UPDATE users SET last_seen_at = ? WHERE id = ?').run(now, row.id);
    row.last_seen_at = now;
  }

  req.user = row;
  req.sessionToken = rawToken;
  next();
}

function requireApproved(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Nicht angemeldet.' });
    return;
  }
  if (req.user.status !== 'approved') {
    res.status(403).json({
      error:
        req.user.status === 'pending'
          ? 'Dein Konto wartet noch auf Freischaltung durch den Admin.'
          : 'Dein Konto wurde nicht freigegeben.',
      status: req.user.status,
    });
    return;
  }
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.status !== 'approved' || req.user.role !== 'admin') {
    res.status(403).json({ error: 'Nur Administratoren dürfen diese Aktion ausführen.' });
    return;
  }
  next();
}

function validateUsername(raw: string): string | null {
  const cleaned = raw.trim();
  if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(cleaned)) return null;
  return cleaned;
}

function validateEmail(raw: string): string | null {
  const cleaned = raw.trim().toLowerCase();
  if (cleaned.length < 5 || cleaned.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

function sanitizeTeamName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/\s+/g, ' ').slice(0, 30);
}

function normalizeTeamSlug(teamName: string): string {
  return teamName
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

function canAccessChannel(channelId: string, userId: number): boolean {
  if (channelId === 'global') return true;
  if (channelId.startsWith('team:')) {
    const slug = channelId.slice('team:'.length);
    if (!slug || !/^[a-z0-9-]{1,32}$/.test(slug)) return false;
    const row = db
      .prepare('SELECT team_name FROM users WHERE id = ?')
      .get(userId) as { team_name: string } | undefined;
    if (!row || !row.team_name) return false;
    return normalizeTeamSlug(row.team_name) === slug;
  }
  if (channelId.startsWith('dm:')) {
    const parts = channelId.split(':');
    if (parts.length !== 3) return false;
    const a = Number(parts[1]);
    const b = Number(parts[2]);
    if (!Number.isInteger(a) || !Number.isInteger(b) || a <= 0 || b <= 0 || a >= b) return false;
    return a === userId || b === userId;
  }
  if (channelId.startsWith('match:')) {
    const matchId = Number(channelId.slice('match:'.length));
    if (!Number.isInteger(matchId) || matchId <= 0) return false;
    const match = db
      .prepare('SELECT white_user_id, black_user_id FROM matches WHERE id = ?')
      .get(matchId) as { white_user_id: number; black_user_id: number } | undefined;
    if (!match) return false;
    return match.white_user_id === userId || match.black_user_id === userId;
  }
  return false;
}

function formatMatchRow(m: DbMatchRow, userMap: Map<number, DbUserRow>) {
  const white = userMap.get(m.white_user_id);
  const black = userMap.get(m.black_user_id);
  let movesSan: string[] = [];
  try {
    const parsed = JSON.parse(m.moves_san_json);
    if (Array.isArray(parsed)) movesSan = parsed;
  } catch {
    movesSan = [];
  }
  return {
    id: m.id,
    whiteUserId: m.white_user_id,
    blackUserId: m.black_user_id,
    whiteName: white?.display_name || 'Weiß',
    blackName: black?.display_name || 'Schwarz',
    whiteElo: white?.elo ?? 800,
    blackElo: black?.elo ?? 800,
    challengerId: m.challenger_id,
    opponentId: m.opponent_id,
    status: m.status,
    mode: m.mode,
    modeLabel: MATCH_MODE_FENS[m.mode]?.label || 'Partie',
    timeControl: m.time_control,
    startFen: MATCH_MODE_FENS[m.mode]?.fen || MATCH_MODE_FENS.standard.fen,
    fen: m.fen,
    turn: m.turn,
    lastMove: m.last_move_from && m.last_move_to ? { from: m.last_move_from, to: m.last_move_to } : null,
    movesSan,
    winner: m.winner,
    resultReason: m.result_reason,
    drawOfferBy: m.draw_offer_by,
    note: m.note,
    createdAt: m.created_at,
    updatedAt: m.updated_at,
  };
}

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '150kb' }));

  // Basic security headers (no X-Frame-Options so AI Studio preview iframe works smoothly)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Periodic cleanup of expired sessions
  pruneExpiredSessions();

  // ---------------- Public Auth Status ----------------
  app.get('/api/auth/status', (_req, res) => {
    const adminCount = getAdminCount();
    const hasEnvAdminPasscode = Boolean(process.env.ADMIN_PASSCODE?.trim());
    res.json({
      needsAdminSetup: adminCount === 0 && !hasEnvAdminPasscode,
      hasEnvAdminPasscode,
      registrationOpen: getClubSetting('registration_open', '1') === '1',
      clubName: getClubSetting('club_name', 'SchachZ'),
      clubNotice: getClubSetting('club_notice', ''),
      defaultAdminEmail: process.env.ADMIN_EMAIL?.trim() || 'ZnarfHD@gmail.com',
    });
  });

  // ---------------- First-Run One-Time Admin Setup ----------------
  app.post('/api/auth/setup-admin', rateLimitAuth, (req, res) => {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode) {
      res.status(409).json({
        error: 'Admin-Zugang ist bereits über Server-Umgebungsvariablen konfiguriert.',
      });
      return;
    }

    const username = validateUsername(String(req.body?.username || ''));
    const email = validateEmail(String(req.body?.email || ''));
    const displayName = String(req.body?.displayName || '').trim().slice(0, 40);
    const password = String(req.body?.password || '');

    if (!username) {
      res.status(400).json({ error: 'Benutzername: 3–24 Zeichen (Buchstaben, Zahlen, _, ., -).' });
      return;
    }
    if (!email) {
      res.status(400).json({ error: 'Bitte gib eine gültige E-Mail-Adresse ein.' });
      return;
    }
    if (displayName.length < 2) {
      res.status(400).json({ error: 'Anzeigename muss mindestens 2 Zeichen haben.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Passwort muss mindestens 8 Zeichen lang sein.' });
      return;
    }

    try {
      const outcome = runInTransaction(() => {
        if (getAdminCount() > 0) {
          return { conflict: true as const };
        }
        const now = Date.now();
        const pwHash = hashPassword(password);
        const result = db
          .prepare(
            `INSERT INTO users (
              username, email, display_name, password_hash, role, status,
              avatar_color, created_at, updated_at, last_seen_at
            ) VALUES (?, ?, ?, ?, 'admin', 'approved', '#0F5132', ?, ?, ?)`
          )
          .run(username, email, displayName, pwHash, now, now, now);

        const userId = Number(result.lastInsertRowid);
        const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as unknown as DbUserRow;
        const token = createSession(userId);
        return { conflict: false as const, user, token };
      });
      if (outcome.conflict) {
        res.status(409).json({ error: 'Es existiert bereits ein Admin-Konto.' });
        return;
      }
      setSessionCookie(req, res, outcome.token);
      res.setHeader('Cache-Control', 'no-store');
      res.status(201).json({
        token: outcome.token,
        user: serializeSelfUser(outcome.user),
      });
    } catch {
      res.status(409).json({ error: 'Benutzername oder E-Mail ist bereits vergeben.' });
    }
  });

  // ---------------- Register (Always Pending Approval!) ----------------
  app.post('/api/auth/register', rateLimitAuth, (req, res) => {
    if (getClubSetting('registration_open', '1') !== '1') {
      res.status(403).json({
        error: 'Neue Registrierungen sind vom Admin derzeit pausiert.',
      });
      return;
    }

    const username = validateUsername(String(req.body?.username || ''));
    const email = validateEmail(String(req.body?.email || ''));
    const displayName = String(req.body?.displayName || '').trim().slice(0, 40);
    const password = String(req.body?.password || '');

    if (!username) {
      res.status(400).json({ error: 'Benutzername: 3–24 Zeichen (Buchstaben, Zahlen, _, ., -).' });
      return;
    }
    if (!email) {
      res.status(400).json({ error: 'Bitte gib eine gültige E-Mail-Adresse ein.' });
      return;
    }
    if (displayName.length < 2) {
      res.status(400).json({ error: 'Anzeigename muss mindestens 2 Zeichen haben.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Passwort muss mindestens 8 Zeichen lang sein.' });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM users WHERE username = ? OR email = ?')
      .get(username, email);
    if (existing) {
      res.status(409).json({ error: 'Benutzername oder E-Mail wird bereits verwendet.' });
      return;
    }

    const now = Date.now();
    const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
    const pwHash = hashPassword(password);

    const info = db
      .prepare(
        `INSERT INTO users (
          username, email, display_name, password_hash, role, status,
          avatar_color, created_at, updated_at, last_seen_at
        ) VALUES (?, ?, ?, ?, 'member', 'pending', ?, ?, ?, ?)`
      )
      .run(username, email, displayName, pwHash, color, now, now, now);

    const userId = Number(info.lastInsertRowid);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as unknown as DbUserRow;
    const token = createSession(userId);

    setSessionCookie(req, res, token);
    res.setHeader('Cache-Control', 'no-store');
    res.status(201).json({
      token,
      user: serializeSelfUser(user),
    });
  });

  // ---------------- Login ----------------
  app.post('/api/auth/login', rateLimitAuth, (req, res) => {
    const identifier = String(req.body?.identifier || '').trim();
    const password = String(req.body?.password || '');

    if (!identifier || !password) {
      res.status(400).json({ error: 'Bitte Benutzername/E-Mail und Passwort eingeben.' });
      return;
    }

    // Check configured process.env.ADMIN_PASSCODE override if set on Ubuntu server
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    const envAdminEmail = (process.env.ADMIN_EMAIL?.trim() || 'ZnarfHD@gmail.com').toLowerCase();

    if (
      envPasscode &&
      (identifier.toLowerCase() === envAdminEmail || identifier.toLowerCase() === 'admin') &&
      timingSafeStringEqual(password, envPasscode)
    ) {
      let adminUser = db
        .prepare("SELECT * FROM users WHERE email = ? OR (role = 'admin' AND username = 'admin') LIMIT 1")
        .get(envAdminEmail) as DbUserRow | undefined;

      const now = Date.now();
      if (!adminUser) {
        const resInsert = db
          .prepare(
            `INSERT INTO users (
              username, email, display_name, password_hash, role, status,
              avatar_color, created_at, updated_at, last_seen_at
            ) VALUES (?, ?, ?, ?, 'admin', 'approved', '#0F5132', ?, ?, ?)`
          )
          .run('admin', envAdminEmail, 'Club-Admin', hashPassword(envPasscode), now, now, now);
        adminUser = db
          .prepare('SELECT * FROM users WHERE id = ?')
          .get(Number(resInsert.lastInsertRowid)) as unknown as DbUserRow;
      } else if (adminUser.role !== 'admin' || adminUser.status !== 'approved') {
        db.prepare("UPDATE users SET role = 'admin', status = 'approved', updated_at = ? WHERE id = ?").run(
          now,
          adminUser.id
        );
        adminUser = db.prepare('SELECT * FROM users WHERE id = ?').get(adminUser.id) as unknown as DbUserRow;
      }

      db.prepare('UPDATE users SET last_seen_at = ? WHERE id = ?').run(now, adminUser.id);
      const token = createSession(adminUser.id);
      setSessionCookie(req, res, token);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ token, user: serializeSelfUser(adminUser) });
      return;
    }

    const user = db
      .prepare('SELECT * FROM users WHERE username = ? OR email = ? LIMIT 1')
      .get(identifier, identifier.toLowerCase()) as DbUserRow | undefined;

    if (!user || !verifyPassword(password, user.password_hash)) {
      res.status(401).json({ error: 'Ungültige Zugangsdaten.' });
      return;
    }

    const now = Date.now();
    db.prepare('UPDATE users SET last_seen_at = ? WHERE id = ?').run(now, user.id);
    user.last_seen_at = now;
    const token = createSession(user.id);
    setSessionCookie(req, res, token);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ token, user: serializeSelfUser(user) });
  });

  // ---------------- Logout & Current Session ----------------
  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    if (req.sessionToken) {
      deleteSession(req.sessionToken);
    }
    clearSessionCookie(req, res);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    if (req.sessionToken && extendSessionIfNeeded(req.sessionToken)) {
      setSessionCookie(req, res, req.sessionToken);
    }
    const pendingApprovals =
      user.role === 'admin' && user.status === 'approved'
        ? (
            db.prepare("SELECT COUNT(*) as cnt FROM users WHERE status = 'pending'").get() as {
              cnt: number;
            }
          ).cnt
        : 0;

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      user: serializeSelfUser(user),
      pendingApprovals,
      clubName: getClubSetting('club_name', 'SchachZ'),
      clubNotice: getClubSetting('club_notice', ''),
      registrationOpen: getClubSetting('registration_open', '1') === '1',
    });
  });

  // ---------------- Sync Learning Progress & User Settings ----------------
  app.put('/api/me/progress', requireAuth, requireApproved, (req: AuthedRequest, res) => {
    const user = req.user!;
    const progress = req.body?.progress;
    const rankTitle = String(req.body?.rankTitle || 'Bauer').slice(0, 40);
    const solvedCount = Math.max(0, Math.min(500, Number(req.body?.solvedCount) || 0));

    if (!progress || typeof progress !== 'object') {
      res.status(400).json({ error: 'Ungültige Fortschrittsdaten.' });
      return;
    }

    const serialized = JSON.stringify(progress);
    if (serialized.length > 96_000) {
      res.status(413).json({ error: 'Fortschrittsdaten zu groß.' });
      return;
    }

    const elo = Math.max(200, Math.min(3000, Math.round(Number(progress.elo) || 800)));
    const xp = Math.max(0, Math.min(10_000_000, Math.round(Number(progress.xp) || 0)));
    const streakDays = Math.max(0, Math.min(5000, Math.round(Number(progress.streakDays) || 0)));
    const rushBest = Math.max(0, Math.min(500, Math.round(Number(progress.rushBestScore) || 0)));
    const coordBest = Math.max(0, Math.min(500, Math.round(Number(progress.coordBestScore) || 0)));
    const now = Date.now();

    db.prepare(
      `UPDATE users SET
        elo = ?, xp = ?, rank_title = ?, solved_count = ?, streak_days = ?,
        rush_best_score = ?, coord_best_score = ?, progress_json = ?, updated_at = ?
       WHERE id = ?`
    ).run(elo, xp, rankTitle, solvedCount, streakDays, rushBest, coordBest, serialized, now, user.id);

    res.json({ ok: true, syncedAt: now });
  });

  app.put('/api/me/settings', requireAuth, requireApproved, (req: AuthedRequest, res) => {
    const user = req.user!;
    const displayName =
      typeof req.body?.displayName === 'string'
        ? req.body.displayName.trim().slice(0, 40)
        : user.display_name;
    const statusMessage =
      typeof req.body?.statusMessage === 'string'
        ? req.body.statusMessage.trim().slice(0, 90)
        : user.status_message;
    const teamName =
      typeof req.body?.teamName === 'string'
        ? sanitizeTeamName(req.body.teamName)
        : user.team_name || '';
    const avatarColor =
      typeof req.body?.avatarColor === 'string' && AVATAR_COLORS.includes(req.body.avatarColor)
        ? req.body.avatarColor
        : user.avatar_color;
    const allowChallenges =
      typeof req.body?.allowChallenges === 'boolean'
        ? req.body.allowChallenges
          ? 1
          : 0
        : user.allow_challenges;
    const showProgress =
      typeof req.body?.showProgress === 'boolean'
        ? req.body.showProgress
          ? 1
          : 0
        : user.show_progress;
    const chatSound =
      typeof req.body?.chatSound === 'boolean' ? (req.body.chatSound ? 1 : 0) : user.chat_sound;

    if (displayName.length < 2) {
      res.status(400).json({ error: 'Anzeigename muss mindestens 2 Zeichen lang sein.' });
      return;
    }

    const now = Date.now();
    db.prepare(
      `UPDATE users SET
        display_name = ?, status_message = ?, team_name = ?, avatar_color = ?,
        allow_challenges = ?, show_progress = ?, chat_sound = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      displayName,
      statusMessage,
      teamName,
      avatarColor,
      allowChallenges,
      showProgress,
      chatSound,
      now,
      user.id
    );

    // Optional password change
    if (typeof req.body?.newPassword === 'string' && req.body.newPassword.length > 0) {
      const currentPassword = String(req.body?.currentPassword || '');
      const newPassword = req.body.newPassword;
      if (newPassword.length < 8 || newPassword.length > 128) {
        res.status(400).json({ error: 'Neues Passwort muss mindestens 8 Zeichen haben.' });
        return;
      }
      if (!verifyPassword(currentPassword, user.password_hash)) {
        res.status(400).json({ error: 'Aktuelles Passwort stimmt nicht.' });
        return;
      }
      db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
        hashPassword(newPassword),
        now,
        user.id
      );
    }

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as unknown as DbUserRow;
    res.json({ user: serializeSelfUser(updated) });
  });

  // ---------------- Club Members / Leaderboard ----------------
  app.get('/api/club/members', requireAuth, requireApproved, (_req, res) => {
    const rows = db
      .prepare(
        `SELECT * FROM users
         WHERE status = 'approved'
         ORDER BY xp DESC, elo DESC
         LIMIT 100`
      )
      .all() as unknown as DbUserRow[];

    res.json({
      members: rows.map((u) => serializeMember(u)),
      clubName: getClubSetting('club_name', 'SchachZ'),
      clubNotice: getClubSetting('club_notice', ''),
    });
  });

  // ---------------- Online Matches & Friend Challenges ----------------
  app.get('/api/matches', requireAuth, requireApproved, (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const rows = db
      .prepare(
        `SELECT * FROM matches
         WHERE white_user_id = ? OR black_user_id = ?
         ORDER BY updated_at DESC
         LIMIT 40`
      )
      .all(userId, userId) as unknown as DbMatchRow[];

    const userIds = new Set<number>();
    for (const m of rows) {
      userIds.add(m.white_user_id);
      userIds.add(m.black_user_id);
    }
    const userMap = new Map<number, DbUserRow>();
    if (userIds.size > 0) {
      const idArr = Array.from(userIds);
      const placeholders = idArr.map(() => '?').join(',');
      const users = db
        .prepare(`SELECT * FROM users WHERE id IN (${placeholders})`)
        .all(...idArr) as unknown as DbUserRow[];
      for (const u of users) userMap.set(u.id, u);
    }

    res.json({
      matches: rows.map((m) => formatMatchRow(m, userMap)),
    });
  });

  app.post('/api/matches', requireAuth, requireApproved, (req: AuthedRequest, res) => {
    const me = req.user!;
    const opponentId = Number(req.body?.opponentId);
    const colorChoice = String(req.body?.color || 'random');
    const mode = String(req.body?.mode || 'standard');
    const timeControl = String(req.body?.timeControl || 'Freies Tempo').trim().slice(0, 32);
    const note = String(req.body?.note || '').trim().slice(0, 140);

    if (!Number.isInteger(opponentId) || opponentId <= 0 || opponentId === me.id) {
      res.status(400).json({ error: 'Bitte wähle einen gültigen Gegner.' });
      return;
    }

    const opponent = db
      .prepare("SELECT * FROM users WHERE id = ? AND status = 'approved'")
      .get(opponentId) as DbUserRow | undefined;

    if (!opponent) {
      res.status(404).json({ error: 'Freund wurde nicht gefunden oder ist nicht freigeschaltet.' });
      return;
    }
    if (!opponent.allow_challenges) {
      res.status(403).json({
        error: `${opponent.display_name} nimmt derzeit keine Herausforderungen an.`,
      });
      return;
    }

    const modeInfo = MATCH_MODE_FENS[mode] || MATCH_MODE_FENS.standard;
    const chosenMode = MATCH_MODE_FENS[mode] ? mode : 'standard';

    let whiteId = me.id;
    let blackId = opponent.id;
    if (colorChoice === 'black' || (colorChoice === 'random' && Math.random() < 0.5)) {
      whiteId = opponent.id;
      blackId = me.id;
    }

    const now = Date.now();
    const info = db
      .prepare(
        `INSERT INTO matches (
          white_user_id, black_user_id, challenger_id, opponent_id,
          status, mode, time_control, fen, turn, moves_san_json, note,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, 'pending', ?, ?, ?, 'w', '[]', ?, ?, ?)`
      )
      .run(whiteId, blackId, me.id, opponent.id, chosenMode, timeControl, modeInfo.fen, note, now, now);

    const created = db
      .prepare('SELECT * FROM matches WHERE id = ?')
      .get(Number(info.lastInsertRowid)) as unknown as DbMatchRow;
    const map = new Map<number, DbUserRow>([
      [me.id, me],
      [opponent.id, opponent],
    ]);

    res.status(201).json({ match: formatMatchRow(created, map) });
  });

  app.post('/api/matches/:id/respond', requireAuth, requireApproved, (req: AuthedRequest, res) => {
    const me = req.user!;
    const matchId = Number(req.params.id);
    const accept = Boolean(req.body?.accept);

    if (!Number.isInteger(matchId) || matchId <= 0) {
      res.status(400).json({ error: 'Ungültige Partie-ID.' });
      return;
    }

    const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as
      | DbMatchRow
      | undefined;
    if (!match || match.status !== 'pending') {
      res.status(404).json({ error: 'Offene Herausforderung nicht gefunden.' });
      return;
    }

    // Opponent can accept/decline; challenger can cancel (decline)
    if (accept && match.opponent_id !== me.id) {
      res.status(403).json({ error: 'Nur der Herausgeforderte kann annehmen.' });
      return;
    }
    if (!accept && match.opponent_id !== me.id && match.challenger_id !== me.id) {
      res.status(403).json({ error: 'Keine Berechtigung für diese Herausforderung.' });
      return;
    }

    const nextStatus = accept ? 'active' : 'declined';
    db.prepare('UPDATE matches SET status = ?, updated_at = ? WHERE id = ?').run(
      nextStatus,
      Date.now(),
      matchId
    );

    const updated = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as unknown as DbMatchRow;
    const users = db
      .prepare('SELECT * FROM users WHERE id IN (?, ?)')
      .all(updated.white_user_id, updated.black_user_id) as unknown as DbUserRow[];
    const map = new Map(users.map((u) => [u.id, u]));

    res.json({ match: formatMatchRow(updated, map) });
  });

  app.post('/api/matches/:id/move', requireAuth, requireApproved, (req: AuthedRequest, res) => {
    const me = req.user!;
    const matchId = Number(req.params.id);
    const from = String(req.body?.from || '').trim();
    const to = String(req.body?.to || '').trim();
    const promotion =
      typeof req.body?.promotion === 'string' && ['q', 'r', 'b', 'n'].includes(req.body.promotion)
        ? (req.body.promotion as 'q' | 'r' | 'b' | 'n')
        : undefined;

    if (!Number.isInteger(matchId) || matchId <= 0) {
      res.status(400).json({ error: 'Ungültige Partie-ID.' });
      return;
    }

    const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as
      | DbMatchRow
      | undefined;
    if (!match || match.status !== 'active') {
      res.status(400).json({ error: 'Diese Partie ist nicht aktiv.' });
      return;
    }

    const expectedPlayerId = match.turn === 'w' ? match.white_user_id : match.black_user_id;
    if (expectedPlayerId !== me.id) {
      res.status(403).json({ error: 'Du bist gerade nicht am Zug.' });
      return;
    }

    const chess = new Chess(match.fen);
    let moveResult;
    try {
      moveResult = chess.move({ from, to, promotion });
    } catch {
      moveResult = null;
    }
    if (!moveResult) {
      res.status(400).json({ error: 'Ungültiger Schachzug.' });
      return;
    }

    let moves: string[] = [];
    try {
      const parsed = JSON.parse(match.moves_san_json);
      if (Array.isArray(parsed)) moves = parsed;
    } catch {
      moves = [];
    }
    moves.push(moveResult.san);

    let nextStatus: 'active' | 'finished' = 'active';
    let winner: 'w' | 'b' | 'draw' | null = null;
    let resultReason: string | null = null;

    if (chess.isCheckmate()) {
      nextStatus = 'finished';
      winner = match.turn;
      resultReason = 'Schachmatt';
    } else if (chess.isStalemate()) {
      nextStatus = 'finished';
      winner = 'draw';
      resultReason = 'Patt';
    } else if (chess.isDraw()) {
      nextStatus = 'finished';
      winner = 'draw';
      resultReason = 'Remis';
    }

    const now = Date.now();
    db.prepare(
      `UPDATE matches SET
        fen = ?, turn = ?, last_move_from = ?, last_move_to = ?,
        moves_san_json = ?, status = ?, winner = ?, result_reason = ?,
        draw_offer_by = NULL, updated_at = ?
       WHERE id = ?`
    ).run(
      chess.fen(),
      chess.turn(),
      moveResult.from,
      moveResult.to,
      JSON.stringify(moves),
      nextStatus,
      winner,
      resultReason,
      now,
      matchId
    );

    const updated = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as unknown as DbMatchRow;
    const users = db
      .prepare('SELECT * FROM users WHERE id IN (?, ?)')
      .all(updated.white_user_id, updated.black_user_id) as unknown as DbUserRow[];
    const map = new Map(users.map((u) => [u.id, u]));

    res.json({ match: formatMatchRow(updated, map) });
  });

  app.post('/api/matches/:id/action', requireAuth, requireApproved, (req: AuthedRequest, res) => {
    const me = req.user!;
    const matchId = Number(req.params.id);
    const action = String(req.body?.action || '');

    if (!Number.isInteger(matchId) || matchId <= 0) {
      res.status(400).json({ error: 'Ungültige Partie-ID.' });
      return;
    }

    const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as
      | DbMatchRow
      | undefined;
    if (!match || match.status !== 'active') {
      res.status(400).json({ error: 'Diese Partie ist nicht aktiv.' });
      return;
    }
    if (match.white_user_id !== me.id && match.black_user_id !== me.id) {
      res.status(403).json({ error: 'Du bist kein Spieler dieser Partie.' });
      return;
    }

    const now = Date.now();
    if (action === 'resign') {
      const winner = match.white_user_id === me.id ? 'b' : 'w';
      db.prepare(
        `UPDATE matches SET status = 'finished', winner = ?, result_reason = 'Aufgabe', draw_offer_by = NULL, updated_at = ? WHERE id = ?`
      ).run(winner, now, matchId);
    } else if (action === 'offer_draw') {
      db.prepare('UPDATE matches SET draw_offer_by = ?, updated_at = ? WHERE id = ?').run(
        me.id,
        now,
        matchId
      );
    } else if (action === 'accept_draw') {
      if (!match.draw_offer_by || match.draw_offer_by === me.id) {
        res.status(400).json({ error: 'Kein offenes Remis-Angebot des Gegners.' });
        return;
      }
      db.prepare(
        `UPDATE matches SET status = 'finished', winner = 'draw', result_reason = 'Remis vereinbart', draw_offer_by = NULL, updated_at = ? WHERE id = ?`
      ).run(now, matchId);
    } else if (action === 'decline_draw') {
      db.prepare('UPDATE matches SET draw_offer_by = NULL, updated_at = ? WHERE id = ?').run(
        now,
        matchId
      );
    } else {
      res.status(400).json({ error: 'Unbekannte Aktion.' });
      return;
    }

    const updated = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as unknown as DbMatchRow;
    const users = db
      .prepare('SELECT * FROM users WHERE id IN (?, ?)')
      .all(updated.white_user_id, updated.black_user_id) as unknown as DbUserRow[];
    const map = new Map(users.map((u) => [u.id, u]));

    res.json({ match: formatMatchRow(updated, map) });
  });

  // ---------------- Live Chat (Club, DM, Match) ----------------
  app.get('/api/chat', requireAuth, requireApproved, (req: AuthedRequest, res) => {
    const channelId = String(req.query.channel || 'global').trim();
    if (!canAccessChannel(channelId, req.user!.id)) {
      res.status(403).json({ error: 'Kein Zugriff auf diesen Chat-Kanal.' });
      return;
    }

    const rows = db
      .prepare(
        `SELECT c.id, c.channel_id, c.sender_id, c.body, c.created_at,
                u.display_name, u.username, u.avatar_color, u.role
         FROM chat_messages c
         JOIN users u ON u.id = c.sender_id
         WHERE c.channel_id = ?
         ORDER BY c.id DESC
         LIMIT 60`
      )
      .all(channelId) as unknown as Array<
      DbChatRow & { display_name: string; username: string; avatar_color: string; role: string }
    >;

    res.json({
      channel: channelId,
      messages: rows.reverse().map((r) => ({
        id: r.id,
        channelId: r.channel_id,
        senderId: r.sender_id,
        senderName: r.display_name,
        senderUsername: r.username,
        senderColor: r.avatar_color,
        senderRole: r.role,
        body: r.body,
        createdAt: r.created_at,
      })),
    });
  });

  app.post('/api/chat', requireAuth, requireApproved, (req: AuthedRequest, res) => {
    const me = req.user!;
    const channelId = String(req.body?.channel || 'global').trim();
    const body = String(req.body?.body || '').trim();

    if (!canAccessChannel(channelId, me.id)) {
      res.status(403).json({ error: 'Kein Zugriff auf diesen Chat-Kanal.' });
      return;
    }
    if (body.length === 0 || body.length > 500) {
      res.status(400).json({ error: 'Nachricht muss zwischen 1 und 500 Zeichen lang sein.' });
      return;
    }

    const now = Date.now();
    const info = db
      .prepare(
        'INSERT INTO chat_messages (channel_id, sender_id, body, created_at) VALUES (?, ?, ?, ?)'
      )
      .run(channelId, me.id, body, now);

    res.status(201).json({
      message: {
        id: Number(info.lastInsertRowid),
        channelId,
        senderId: me.id,
        senderName: me.display_name,
        senderUsername: me.username,
        senderColor: me.avatar_color,
        senderRole: me.role,
        body,
        createdAt: now,
      },
    });
  });

  // ---------------- Admin Panel Routes ----------------
  app.get('/api/admin/users', requireAuth, requireAdmin, (_req, res) => {
    const rows = db
      .prepare('SELECT * FROM users ORDER BY CASE status WHEN \'pending\' THEN 0 WHEN \'approved\' THEN 1 ELSE 2 END, created_at DESC LIMIT 200')
      .all() as unknown as DbUserRow[];

    const matchCount = (db.prepare('SELECT COUNT(*) as cnt FROM matches').get() as { cnt: number }).cnt;
    const msgCount = (db.prepare('SELECT COUNT(*) as cnt FROM chat_messages').get() as { cnt: number }).cnt;

    res.json({
      users: rows.map((u) => ({
        id: u.id,
        username: u.username,
        email: u.email,
        displayName: u.display_name,
        role: u.role,
        status: u.status,
        teamName: u.team_name || '',
        elo: u.elo,
        xp: u.xp,
        solvedCount: u.solved_count,
        createdAt: u.created_at,
        lastSeenAt: u.last_seen_at,
      })),
      stats: {
        totalUsers: rows.length,
        pendingUsers: rows.filter((u) => u.status === 'pending').length,
        approvedUsers: rows.filter((u) => u.status === 'approved').length,
        totalMatches: matchCount,
        totalMessages: msgCount,
      },
      clubSettings: {
        registrationOpen: getClubSetting('registration_open', '1') === '1',
        clubName: getClubSetting('club_name', 'SchachZ'),
        clubNotice: getClubSetting('club_notice', ''),
      },
    });
  });

  app.post('/api/admin/users', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const username = validateUsername(String(req.body?.username || ''));
    const email = validateEmail(String(req.body?.email || ''));
    const displayName = String(req.body?.displayName || '').trim().slice(0, 40);
    const password = String(req.body?.password || '');
    const role = req.body?.role === 'admin' ? 'admin' : 'member';
    const teamName = sanitizeTeamName(req.body?.teamName);

    if (!username) {
      res.status(400).json({ error: 'Benutzername: 3–24 Zeichen (Buchstaben, Zahlen, _, ., -).' });
      return;
    }
    if (!email) {
      res.status(400).json({ error: 'Bitte eine gültige E-Mail-Adresse eingeben.' });
      return;
    }
    if (displayName.length < 2) {
      res.status(400).json({ error: 'Anzeigename muss mindestens 2 Zeichen lang sein.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Start-Passwort muss mindestens 8 Zeichen lang sein.' });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM users WHERE username = ? OR email = ?')
      .get(username, email);
    if (existing) {
      res.status(409).json({ error: 'Benutzername oder E-Mail existiert bereits.' });
      return;
    }

    const now = Date.now();
    const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
    const info = db
      .prepare(
        `INSERT INTO users (
          username, email, display_name, password_hash, role, status, team_name,
          avatar_color, created_at, updated_at, last_seen_at
        ) VALUES (?, ?, ?, ?, ?, 'approved', ?, ?, ?, ?, ?)`
      )
      .run(username, email, displayName, hashPassword(password), role, teamName, color, now, now, now);

    res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
  });

  app.post('/api/admin/users/:id/status', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const targetId = Number(req.params.id);
    const status = String(req.body?.status || '');
    if (!Number.isInteger(targetId) || !['approved', 'rejected', 'pending'].includes(status)) {
      res.status(400).json({ error: 'Ungültige Anfrage.' });
      return;
    }
    if (targetId === req.user!.id && status !== 'approved') {
      res.status(400).json({ error: 'Du kannst dein eigenes Admin-Konto nicht sperren.' });
      return;
    }

    db.prepare('UPDATE users SET status = ?, updated_at = ? WHERE id = ?').run(
      status,
      Date.now(),
      targetId
    );
    if (status === 'rejected') {
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(targetId);
    }
    res.json({ ok: true });
  });

  app.post('/api/admin/users/:id/role', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const targetId = Number(req.params.id);
    const role = String(req.body?.role || '');
    if (!Number.isInteger(targetId) || !['admin', 'member'].includes(role)) {
      res.status(400).json({ error: 'Ungültige Rolle.' });
      return;
    }
    if (targetId === req.user!.id && role !== 'admin' && getAdminCount() <= 1) {
      res.status(400).json({ error: 'Es muss mindestens ein aktiver Admin bestehen bleiben.' });
      return;
    }
    db.prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ?').run(
      role,
      Date.now(),
      targetId
    );
    res.json({ ok: true });
  });

  app.post('/api/admin/users/:id/team', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      res.status(400).json({ error: 'Ungültige Benutzer-ID.' });
      return;
    }
    const teamName = sanitizeTeamName(req.body?.teamName);
    db.prepare('UPDATE users SET team_name = ?, updated_at = ? WHERE id = ?').run(
      teamName,
      Date.now(),
      targetId
    );
    res.json({ ok: true });
  });

  app.delete('/api/admin/users/:id', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId === req.user!.id) {
      res.status(400).json({ error: 'Eigenes Konto kann hier nicht gelöscht werden.' });
      return;
    }
    db.prepare('DELETE FROM users WHERE id = ?').run(targetId);
    res.json({ ok: true });
  });

  app.put('/api/admin/club-settings', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    if (typeof req.body?.registrationOpen === 'boolean') {
      setClubSetting('registration_open', req.body.registrationOpen ? '1' : '0');
    }
    if (typeof req.body?.clubName === 'string' && req.body.clubName.trim().length >= 2) {
      setClubSetting('club_name', req.body.clubName.trim().slice(0, 60));
    }
    if (typeof req.body?.clubNotice === 'string') {
      setClubSetting('club_notice', req.body.clubNotice.trim().slice(0, 220));
    }
    res.json({
      clubSettings: {
        registrationOpen: getClubSetting('registration_open', '1') === '1',
        clubName: getClubSetting('club_name', 'SchachZ'),
        clubNotice: getClubSetting('club_notice', ''),
      },
    });
  });

  // Return JSON 404 for unknown /api routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API-Endpunkt nicht gefunden.' });
  });

  // ---------------- Vite Dev Middleware OR Production Static Files ----------------
  const httpServer = http.createServer(app);
  const distDir = path.resolve(process.cwd(), 'dist');
  const isProd =
    process.env.NODE_ENV === 'production' ||
    (process.env.npm_lifecycle_event === 'start' && fs.existsSync(distDir));

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`SchachZ Server läuft auf http://0.0.0.0:${port} (${isProd ? 'production' : 'development'})`);
  });
}

createApp().catch((err) => {
  console.error('Fehler beim Starten des SchachZ Servers:', err);
  process.exit(1);
});
