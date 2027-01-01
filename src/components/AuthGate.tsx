import React, { useState } from 'react';
import {
  Clock,
  Lock,
  LogOut,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { CHESS_LESSONS } from '../content/curriculum';
import { useLanguage } from '../hooks/useLanguage';
import { AuthServerStatus, AuthUser } from '../types/club';
import { ApiError, clubApi } from '../utils/api';

interface AuthGateProps {
  serverStatus: AuthServerStatus;
  user: AuthUser | null;
  token: string | null;
  isDark: boolean;
  onToggleTheme: () => void;
  onAuthenticated: (token: string, user: AuthUser) => void;
  onRefreshMe: () => Promise<void>;
  onLogout: () => Promise<void>;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  serverStatus,
  user,
  isDark,
  onToggleTheme,
  onAuthenticated,
  onRefreshMe,
  onLogout,
}) => {
  const { lang, toggleLang, tr } = useLanguage();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState(serverStatus.needsAdminSetup ? 'admin' : '');
  const [email, setEmail] = useState(
    serverStatus.needsAdminSetup ? serverStatus.defaultAdminEmail : ''
  );
  const [displayName, setDisplayName] = useState(serverStatus.needsAdminSetup ? 'Admin' : '');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);

  const topControls = (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={toggleLang}
        aria-label={tr('Sprache auf Englisch umstellen', 'Switch language to German')}
        className="min-h-[40px] px-3 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
      >
        {lang === 'de' ? 'DE' : 'EN'}
      </button>
      <button
        type="button"
        onClick={onToggleTheme}
        aria-label={
          isDark
            ? tr('Hellen Modus aktivieren', 'Switch to light mode')
            : tr('Dunklen Modus aktivieren', 'Switch to dark mode')
        }
        className="min-h-[40px] px-3 inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
      >
        {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        <span className="hidden sm:inline">
          {isDark ? tr('Hell', 'Light') : tr('Dark Mode', 'Dark Mode')}
        </span>
      </button>
    </div>
  );

  // ---------------- Pending or Rejected Account Screen ----------------
  if (user && user.status !== 'approved') {
    const isRejected = user.status === 'rejected';
    return (
      <div className="min-h-screen bg-[#F6F7F9] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-between p-4 sm:p-6">
        <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
          <span className="font-display text-xl font-bold tracking-tight">SchachZ</span>
          {topControls}
        </div>

        <div className="max-w-lg w-full mx-auto my-10 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex items-start gap-4">
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                isRejected
                  ? 'bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300'
                  : 'bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
              }`}
            >
              {isRejected ? <XCircle className="w-6 h-6" /> : <Clock className="w-6 h-6" />}
            </div>
            <div className="space-y-1">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {serverStatus.clubName}
              </div>
              <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">
                {isRejected
                  ? tr('Zugang nicht freigegeben', 'Access not approved')
                  : tr('Warte auf Freischaltung', 'Waiting for admin approval')}
              </h1>
            </div>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {isRejected
              ? tr(
                  'Dein Konto wurde nicht freigegeben. Falls das ein Versehen ist, melde dich bitte direkt beim Admin.',
                  'Your account was not approved. If this was a mistake, please contact an admin directly.'
                )
              : tr(
                  'Deine Anfrage wurde gesendet. Sobald ein Admin dein Konto freischaltet, kannst du sofort loslegen.',
                  'Your request has been sent. As soon as an admin approves your account, you can sign in and play.'
                )}
          </p>

          <div className="rounded-xl bg-[#F6F7F9] dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-4 text-xs space-y-1.5 font-mono">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">
                {tr('Anzeigename', 'Display name')}
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {user.displayName}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">
                {tr('Benutzername', 'Username')}
              </span>
              <span className="text-slate-800 dark:text-slate-200">@{user.username}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">Status</span>
              <span
                className={
                  isRejected
                    ? 'text-red-700 dark:text-red-400 font-semibold'
                    : 'text-amber-700 dark:text-amber-400 font-semibold'
                }
              >
                {isRejected
                  ? tr('Nicht freigegeben', 'Declined')
                  : tr('Ausstehend (Admin-Prüfung)', 'Pending approval')}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {!isRejected && (
              <button
                type="button"
                disabled={checkingStatus}
                onClick={async () => {
                  setCheckingStatus(true);
                  await onRefreshMe();
                  setCheckingStatus(false);
                }}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F5132] hover:bg-[#0B3E26] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${checkingStatus ? 'animate-spin' : ''}`} />
                {tr('Freischaltung prüfen', 'Check status')}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onLogout().catch(() => {});
              }}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              {tr('Abmelden', 'Sign out')}
            </button>
          </div>
        </div>

        <div className="text-center text-xs text-slate-500 dark:text-slate-400">
          SchachZ · {tr('Schach lernen & gemeinsam spielen', 'Learn chess & play together')}
        </div>
      </div>
    );
  }

  // ---------------- Submit Handlers ----------------
  const handleFirstAdminSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== passwordConfirm) {
      setError(tr('Die beiden Passwörter stimmen nicht überein.', 'Passwords do not match.'));
      return;
    }
    setSubmitting(true);
    try {
      const res = await clubApi.setupAdmin({ username, email, displayName, password });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : tr('Einrichtung fehlgeschlagen.', 'Setup failed.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await clubApi.login(identifier, password);
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : tr('Anmeldung fehlgeschlagen.', 'Sign in failed.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== passwordConfirm) {
      setError(tr('Die beiden Passwörter stimmen nicht überein.', 'Passwords do not match.'));
      return;
    }
    setSubmitting(true);
    try {
      const res = await clubApi.register({ username, email, displayName, password });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : tr('Registrierung fehlgeschlagen.', 'Registration failed.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-between p-4 sm:p-6">
      {/* Top Bar */}
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="font-display text-xl font-bold tracking-tight">SchachZ</span>
          {serverStatus.clubName && serverStatus.clubName !== 'SchachZ' && (
            <>
              <span className="text-xs text-slate-400 dark:text-slate-500">·</span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {serverStatus.clubName}
              </span>
            </>
          )}
        </div>
        {topControls}
      </div>

      {/* Main Split Card */}
      <div className="max-w-5xl w-full mx-auto my-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Editorial Pitch */}
        <div className="lg:col-span-6 space-y-5">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
            <span>{tr('Schach lernen', 'Learn Chess')}</span>
            <span aria-hidden="true">·</span>
            <span>{tr('Taktik-Trainer', 'Tactics Trainer')}</span>
            <span aria-hidden="true">·</span>
            <span>{tr('Partien & Teams', 'Matches & Teams')}</span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.12] text-balance">
            {tr('Gemeinsam besser Schach spielen.', 'Get better at chess together.')}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-[54ch]">
            {tr(
              `Übe mit ${CHESS_LESSONS.length} Kapiteln, Taktik-Aufgaben und Zeit-Challenges. Speichere deinen Fortschritt, bilde Teams, fordere Freunde heraus und prüfe jede Partie Zug für Zug.`,
              `Practice with ${CHESS_LESSONS.length} lessons, tactics puzzles, and timed sprints. Save your progress, join teams, challenge friends, and review every game move by move.`
            )}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-1">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                {tr('Geschützter Zugang', 'Invite-Only Access')}
              </div>
              <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                {tr(
                  'Nur für eingeladene Freunde: Neue Konten werden erst nach persönlicher Freigabe aktiv.',
                  'Friends only: new accounts stay locked until an admin approves them.'
                )}
              </p>
            </div>
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-1">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                {tr('Zug-für-Zug-Analyse', 'Move-by-Move Review')}
              </div>
              <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                {tr(
                  'Sieh im Verlauf jeder Partie, welche Züge stark waren, wo bessere Züge lagen und wie du dich verbesserst.',
                  'See which moves were strong, where better options were available, and get tips after every match.'
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="lg:col-span-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
            {serverStatus.needsAdminSetup ? (
              <>
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F5132] dark:text-emerald-400">
                    <ShieldCheck className="w-4 h-4" />
                    {tr('Einmalige Erst-Einrichtung', 'One-Time First Setup')}
                  </div>
                  <h2 className="font-display text-2xl font-semibold">
                    {tr('Admin-Konto festlegen', 'Create Admin Account')}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {tr(
                      'Es gibt noch kein Admin-Konto. Lege jetzt dein erstes Konto an. Danach wird dieses Formular dauerhaft geschlossen.',
                      'No admin account exists yet. Create your first admin account now. Afterwards this setup form closes permanently.'
                    )}
                  </p>
                </div>

                <form onSubmit={handleFirstAdminSetup} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        {tr('Anzeigename', 'Display name')}
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:border-[#0F5132] dark:focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        {tr('Benutzername', 'Username')}
                      </label>
                      <input
                        type="text"
                        required
                        minLength={3}
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono focus:outline-none focus:border-[#0F5132] dark:focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {tr('Admin E-Mail', 'Admin Email')}
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:border-[#0F5132] dark:focus:border-emerald-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        {tr('Passwort (mind. 8 Zeichen)', 'Password (min. 8 chars)')}
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:border-[#0F5132] dark:focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        {tr('Passwort wiederholen', 'Confirm password')}
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={passwordConfirm}
                        onChange={(e) => setPasswordConfirm(e.target.value)}
                        className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:border-[#0F5132] dark:focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 px-3.5 py-2.5 text-xs text-red-800 dark:text-red-300"
                    >
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F5132] hover:bg-[#0B3E26] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    {submitting
                      ? tr('Erstelle Admin-Konto…', 'Creating admin account…')
                      : tr('Admin-Konto anlegen & starten', 'Create Admin Account & Start')}
                  </button>
                </form>
              </>
            ) : (
              <>
                {/* Tab Switcher: Login vs Register */}
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                    }}
                    className={`min-h-[42px] text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      mode === 'login'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {tr('Anmelden', 'Sign in')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setError(null);
                    }}
                    className={`min-h-[42px] text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      mode === 'register'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {tr('Zugang beantragen', 'Request access')}
                  </button>
                </div>

                {mode === 'login' ? (
                  <form onSubmit={handleLogin} className="space-y-4">
                    <div>
                      <h2 className="font-display text-2xl font-semibold">
                        {tr('Willkommen zurück', 'Welcome back')}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {tr(
                          'Melde dich mit deinem Benutzernamen oder deiner E-Mail an.',
                          'Sign in with your username or email.'
                        )}
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        {tr('Benutzername oder E-Mail', 'Username or email')}
                      </label>
                      <input
                        type="text"
                        required
                        autoComplete="username"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder={tr('z. B. admin oder name@beispiel.de', 'e.g. admin or name@example.com')}
                        className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm focus:outline-none focus:border-[#0F5132] dark:focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        {tr('Passwort', 'Password')}
                      </label>
                      <input
                        type="password"
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm focus:outline-none focus:border-[#0F5132] dark:focus:border-emerald-500"
                      />
                    </div>

                    {error && (
                      <div
                        role="alert"
                        className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 px-3.5 py-2.5 text-xs text-red-800 dark:text-red-300"
                      >
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F5132] hover:bg-[#0B3E26] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                    >
                      <Lock className="w-4 h-4" />
                      {submitting ? tr('Prüfe Zugangsdaten…', 'Signing in…') : tr('Anmelden', 'Sign in')}
                    </button>
                  </form>
                ) : !serverStatus.registrationOpen ? (
                  <div className="py-6 text-center space-y-2">
                    <div className="font-display text-lg font-semibold">
                      {tr('Registrierung derzeit pausiert', 'Registration is currently paused')}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {tr(
                        'Der Admin hat neue Anmeldungen vorübergehend deaktiviert.',
                        'The admin has temporarily paused new sign-ups.'
                      )}
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleRegister} className="space-y-4">
                    <div>
                      <h2 className="font-display text-2xl font-semibold">
                        {tr('Zugang beantragen', 'Request an Account')}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {tr(
                          'Nach deiner Anfrage schaltet dich der Admin manuell frei.',
                          'After signing up, an admin will approve your account manually.'
                        )}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          {tr('Anzeigename', 'Display name')}
                        </label>
                        <input
                          type="text"
                          required
                          minLength={2}
                          placeholder={tr('z. B. Lukas', 'e.g. Alex')}
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:border-[#0F5132] dark:focus:border-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          {tr('Benutzername', 'Username')}
                        </label>
                        <input
                          type="text"
                          required
                          minLength={3}
                          placeholder={tr('z. B. lukas_k', 'e.g. alex_k')}
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono focus:outline-none focus:border-[#0F5132] dark:focus:border-emerald-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        {tr('E-Mail-Adresse', 'Email address')}
                      </label>
                      <input
                        type="email"
                        required
                        placeholder={tr('freund@beispiel.de', 'friend@example.com')}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:border-[#0F5132] dark:focus:border-emerald-500"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          {tr('Passwort (mind. 8 Zeichen)', 'Password (min. 8 chars)')}
                        </label>
                        <input
                          type="password"
                          required
                          minLength={8}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:border-[#0F5132] dark:focus:border-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          {tr('Passwort bestätigen', 'Confirm password')}
                        </label>
                        <input
                          type="password"
                          required
                          minLength={8}
                          value={passwordConfirm}
                          onChange={(e) => setPasswordConfirm(e.target.value)}
                          className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:border-[#0F5132] dark:focus:border-emerald-500"
                        />
                      </div>
                    </div>

                    {error && (
                      <div
                        role="alert"
                        className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 px-3.5 py-2.5 text-xs text-red-800 dark:text-red-300"
                      >
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F5132] hover:bg-[#0B3E26] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      {submitting
                        ? tr('Sende Anfrage…', 'Sending request…')
                        : tr('Registrieren & Freischaltung anfragen', 'Sign up & request approval')}
                    </button>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="max-w-5xl w-full mx-auto text-center text-xs text-slate-500 dark:text-slate-400">
        SchachZ · {tr('Training, Teams & Partien mit Freunden', 'Training, teams & matches with friends')}
      </div>
    </div>
  );
};
