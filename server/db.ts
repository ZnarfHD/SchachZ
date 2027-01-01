import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type UserRole = 'admin' | 'member';
export type UserStatus = 'pending' | 'approved' | 'rejected';

export interface DbUserRow {
  id: number;
  username: string;
  email: string;
  display_name: string;
  password_hash: string;
  role: UserRole;
  status: UserStatus;
  avatar_color: string;
  status_message: string;
  team_name: string;
  elo: number;
  xp: number;
  rank_title: string;
  solved_count: number;
  streak_days: number;
  rush_best_score: number;
  coord_best_score: number;
  progress_json: string | null;
  allow_challenges: number;
  show_progress: number;
  chat_sound: number;
  created_at: number;
  updated_at: number;
  last_seen_at: number;
}

export interface DbMatchRow {
  id: number;
  white_user_id: number;
  black_user_id: number;
  challenger_id: number;
  opponent_id: number;
  status: 'pending' | 'active' | 'finished' | 'declined';
  mode: 'standard' | 'endgame' | 'italian' | 'rook_endgame';
  time_control: string;
  fen: string;
  turn: 'w' | 'b';
  last_move_from: string | null;
  last_move_to: string | null;
  moves_san_json: string;
  winner: 'w' | 'b' | 'draw' | null;
  result_reason: string | null;
  draw_offer_by: number | null;
  note: string;
  created_at: number;
  updated_at: number;
}

export interface DbChatRow {
  id: number;
  channel_id: string;
  sender_id: number;
  body: string;
  created_at: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_FILE = path.join(DATA_DIR, 'schachwerk.db');

export const db = new DatabaseSync(DB_FILE);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;
`);

export function runInTransaction<T>(fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback errors if transaction already aborted
    }
    throw err;
  }
}

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    avatar_color TEXT NOT NULL DEFAULT '#0F5132',
    status_message TEXT NOT NULL DEFAULT '',
    team_name TEXT NOT NULL DEFAULT '',
    elo INTEGER NOT NULL DEFAULT 800,
    xp INTEGER NOT NULL DEFAULT 0,
    rank_title TEXT NOT NULL DEFAULT 'Bauer',
    solved_count INTEGER NOT NULL DEFAULT 0,
    streak_days INTEGER NOT NULL DEFAULT 0,
    rush_best_score INTEGER NOT NULL DEFAULT 0,
    coord_best_score INTEGER NOT NULL DEFAULT 0,
    progress_json TEXT,
    allow_challenges INTEGER NOT NULL DEFAULT 1,
    show_progress INTEGER NOT NULL DEFAULT 1,
    chat_sound INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    last_seen_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

  CREATE TABLE IF NOT EXISTS matches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    white_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    black_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    challenger_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    opponent_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'finished', 'declined')),
    mode TEXT NOT NULL DEFAULT 'standard',
    time_control TEXT NOT NULL DEFAULT 'Freies Tempo',
    fen TEXT NOT NULL,
    turn TEXT NOT NULL DEFAULT 'w' CHECK (turn IN ('w', 'b')),
    last_move_from TEXT,
    last_move_to TEXT,
    moves_san_json TEXT NOT NULL DEFAULT '[]',
    winner TEXT CHECK (winner IN ('w', 'b', 'draw') OR winner IS NULL),
    result_reason TEXT,
    draw_offer_by INTEGER,
    note TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_matches_players ON matches(white_user_id, black_user_id, status);

  CREATE TABLE IF NOT EXISTS chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    channel_id TEXT NOT NULL,
    sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    body TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_chat_channel_time ON chat_messages(channel_id, created_at);

  CREATE TABLE IF NOT EXISTS club_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

// Safe idempotent schema migration for existing databases
const userColumns = db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
if (!userColumns.some((col) => col.name === 'team_name')) {
  db.exec("ALTER TABLE users ADD COLUMN team_name TEXT NOT NULL DEFAULT ''");
}

const defaultSettings: Array<[string, string]> = [
  ['registration_open', '1'],
  ['club_name', 'SchachZ'],
  ['club_notice', 'Willkommen bei SchachZ! Trainiere Schritt für Schritt und spiele gegen deine Freunde.'],
];

const insertSettingStmt = db.prepare(
  'INSERT OR IGNORE INTO club_settings (key, value) VALUES (?, ?)'
);
for (const [k, v] of defaultSettings) {
  insertSettingStmt.run(k, v);
}

// Smoothly migrate unmodified legacy club name to SchachZ
db.prepare("UPDATE club_settings SET value = 'SchachZ' WHERE key = 'club_name' AND value = 'SchachWerk Privat-Club'").run();
db.prepare(
  "UPDATE club_settings SET value = 'Willkommen bei SchachZ! Trainiere Schritt für Schritt und spiele gegen deine Freunde.' WHERE key = 'club_notice' AND value = 'Willkommen! Trainiere lokal und fordere deine Freunde online heraus.'"
).run();

// Password hashing via Node's native scrypt (zero native build extras)
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hashHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(hashHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
const SESSION_RENEW_THRESHOLD_MS = 1000 * 60 * 60 * 24 * 20; // renew if < 20 days left

export function createSession(userId: number): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256Hex(rawToken);
  const now = Date.now();
  db.prepare(
    'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
  ).run(tokenHash, userId, now + SESSION_TTL_MS, now);
  return rawToken;
}

export function extendSessionIfNeeded(rawToken: string): boolean {
  const tokenHash = sha256Hex(rawToken);
  const row = db
    .prepare('SELECT expires_at FROM sessions WHERE token_hash = ?')
    .get(tokenHash) as { expires_at: number } | undefined;
  if (!row) return false;
  const now = Date.now();
  if (row.expires_at - now < SESSION_RENEW_THRESHOLD_MS) {
    db.prepare('UPDATE sessions SET expires_at = ? WHERE token_hash = ?').run(
      now + SESSION_TTL_MS,
      tokenHash
    );
    return true;
  }
  return false;
}

export function deleteSession(rawToken: string): void {
  const tokenHash = sha256Hex(rawToken);
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
}

export function pruneExpiredSessions(): void {
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
}

export function getClubSetting(key: string, fallback = ''): string {
  const row = db.prepare('SELECT value FROM club_settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row ? row.value : fallback;
}

export function setClubSetting(key: string, value: string): void {
  db.prepare(
    'INSERT INTO club_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run(key, value);
}

export function getAdminCount(): number {
  const row = db
    .prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'admin' AND status = 'approved'")
    .get() as { cnt: number };
  return row.cnt;
}

export function getDbFilePath(): string {
  return DB_FILE;
}
