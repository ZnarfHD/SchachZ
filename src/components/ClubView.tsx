import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Check,
  CheckCircle2,
  CloudUpload,
  Flame,
  Languages,
  Lock,
  LogOut,
  MessageSquare,
  Moon,
  RefreshCw,
  Send,
  Settings,
  Shield,
  Sun,
  Swords,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CHESS_LESSONS } from '../content/curriculum';
import { useLanguage } from '../hooks/useLanguage';
import { ACCENT_THEMES, AccentTheme } from '../hooks/useTheme';
import { BoardTheme } from '../types/chess';
import {
  AdminUserRow,
  AuthUser,
  ChatMessage,
  ClubMember,
  ClubSettings,
  ClubStats,
  OnlineMatch,
} from '../types/club';
import { ApiError, clubApi } from '../utils/api';
import { accentThemeLabel, boardThemeLabel } from '../utils/notation';
import { MatchAnalysisModal } from './MatchAnalysisModal';
import { OnlineMatchBoard } from './OnlineMatchBoard';

interface ClubViewProps {
  token: string;
  currentUser: AuthUser;
  boardTheme: BoardTheme;
  soundEnabled: boolean;
  isDark: boolean;
  accentTheme: AccentTheme;
  pendingApprovalsCount: number;
  lastSyncAt: number | null;
  initialSubTab?: ClubSubTab;
  onToggleTheme: () => void;
  onChangeAccentTheme: (accent: AccentTheme) => void;
  onChangeBoardTheme: (theme: BoardTheme) => void;
  onToggleSound: () => void;
  onUserUpdated: (user: AuthUser) => void;
  onPendingApprovalsChanged: (count: number) => void;
  onForceSyncProgress: () => Promise<void>;
  onLogout: () => Promise<void>;
}

export type ClubSubTab = 'friends' | 'matches' | 'chat' | 'settings' | 'admin';

const AVATAR_PALETTE = [
  '#0F5132',
  '#1E40AF',
  '#9A3412',
  '#6B21A8',
  '#0F766E',
  '#B45309',
  '#BE123C',
  '#334155',
];

const PRESET_TEAMS = ['Team Springer', 'Team Turm', 'Team Läufer', 'Team Dame'];

function makeDmChannel(a: number, b: number): string {
  return `dm:${Math.min(a, b)}:${Math.max(a, b)}`;
}

function makeTeamChannel(teamName: string): string {
  const slug = teamName
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return slug ? `team:${slug}` : 'global';
}

export const ClubView: React.FC<ClubViewProps> = ({
  token,
  currentUser,
  boardTheme,
  soundEnabled,
  isDark,
  accentTheme,
  pendingApprovalsCount,
  lastSyncAt,
  initialSubTab = 'friends',
  onToggleTheme,
  onChangeAccentTheme,
  onChangeBoardTheme,
  onToggleSound,
  onUserUpdated,
  onPendingApprovalsChanged,
  onForceSyncProgress,
  onLogout,
}) => {
  const { lang, setLang, tr } = useLanguage();
  const [subTab, setSubTab] = useState<ClubSubTab>(initialSubTab);
  const [members, setMembers] = useState<ClubMember[]>([]);
  const [selectedTeamFilter, setSelectedTeamFilter] = useState<string>('all');
  const [clubName, setClubName] = useState('SchachZ');
  const [clubNotice, setClubNotice] = useState('');
  const [matches, setMatches] = useState<OnlineMatch[]>([]);
  const [activeMatchId, setActiveMatchId] = useState<number | null>(null);
  const [analyzingMatch, setAnalyzingMatch] = useState<OnlineMatch | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Challenge Composer Modal State
  const [challengeTarget, setChallengeTarget] = useState<ClubMember | null>(null);
  const [challengeColor, setChallengeColor] = useState<'random' | 'white' | 'black'>('random');
  const [challengeMode, setChallengeMode] = useState<'standard' | 'italian' | 'endgame' | 'rook_endgame'>('standard');
  const [challengeTempo, setChallengeTempo] = useState('Freies Tempo');
  const [challengeNote, setChallengeNote] = useState('');
  const [sendingChallenge, setSendingChallenge] = useState(false);

  // Chat State
  const [chatChannel, setChatChannel] = useState<string>('global');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatText, setChatText] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  // User Settings Form State
  const [displayNameInput, setDisplayNameInput] = useState(currentUser.displayName);
  const [statusMessageInput, setStatusMessageInput] = useState(currentUser.statusMessage);
  const [teamNameInput, setTeamNameInput] = useState(currentUser.teamName || '');
  const [avatarColorInput, setAvatarColorInput] = useState(currentUser.avatarColor);
  const [allowChallengesInput, setAllowChallengesInput] = useState(currentUser.allowChallenges);
  const [showProgressInput, setShowProgressInput] = useState(currentUser.showProgress);
  const [chatSoundInput, setChatSoundInput] = useState(currentUser.chatSound);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  // Admin State
  const [adminUsers, setAdminUsers] = useState<AdminUserRow[]>([]);
  const [adminStats, setAdminStats] = useState<ClubStats | null>(null);
  const [adminClubSettings, setAdminClubSettings] = useState<ClubSettings>({
    registrationOpen: true,
    clubName: 'SchachZ',
    clubNotice: '',
  });
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [newUserDisplay, setNewUserDisplay] = useState('');
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPw, setNewUserPw] = useState('');
  const [newUserRole, setNewUserRole] = useState<'member' | 'admin'>('member');
  const [newUserTeam, setNewUserTeam] = useState('');
  const [creatingUser, setCreatingUser] = useState(false);

  const showNotice = (msg: string) => {
    setFeedback(msg);
    setError(null);
    window.setTimeout(() => setFeedback(null), 3500);
  };

  const loadCoreData = useCallback(async () => {
    if (document.hidden) return;
    try {
      const [mRes, gRes] = await Promise.all([
        clubApi.getMembers(token),
        clubApi.getMatches(token),
      ]);
      setMembers(mRes.members);
      setClubName(mRes.clubName);
      setClubNotice(mRes.clubNotice);
      setMatches(gRes.matches);
    } catch {
      // keep previous data on transient error
    } finally {
      setLoading(false);
    }
  }, [token]);

  const loadAdminData = useCallback(async () => {
    if (currentUser.role !== 'admin') return;
    try {
      const res = await clubApi.getAdminUsers(token);
      setAdminUsers(res.users);
      setAdminStats(res.stats);
      setAdminClubSettings(res.clubSettings);
      onPendingApprovalsChanged(res.stats.pendingUsers);
    } catch {
      // ignore
    }
  }, [token, currentUser.role, onPendingApprovalsChanged]);

  useEffect(() => {
    loadCoreData();
    const interval = window.setInterval(loadCoreData, activeMatchId ? 2500 : 8000);
    return () => window.clearInterval(interval);
  }, [loadCoreData, activeMatchId]);

  useEffect(() => {
    if (subTab === 'admin' && currentUser.role === 'admin') {
      loadAdminData();
    }
  }, [subTab, currentUser.role, loadAdminData]);

  useEffect(() => {
    if (subTab !== 'chat') return;
    let active = true;
    const load = async () => {
      if (document.hidden) return;
      try {
        const res = await clubApi.getChat(token, chatChannel);
        if (active) setChatMessages(res.messages);
      } catch {
        // ignore
      }
    };
    load();
    const id = window.setInterval(load, 2500);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [subTab, token, chatChannel]);

  useEffect(() => {
    if (subTab === 'chat') {
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [chatMessages.length, subTab]);

  const teamSummaries = useMemo(() => {
    const map = new Map<string, { name: string; members: number; totalXp: number; eloSum: number; eloCount: number }>();
    for (const m of members) {
      if (!m.teamName) continue;
      const existing = map.get(m.teamName) || {
        name: m.teamName,
        members: 0,
        totalXp: 0,
        eloSum: 0,
        eloCount: 0,
      };
      existing.members += 1;
      if (m.xp !== null) existing.totalXp += m.xp;
      if (m.elo !== null) {
        existing.eloSum += m.elo;
        existing.eloCount += 1;
      }
      map.set(m.teamName, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.totalXp - a.totalXp);
  }, [members]);

  const filteredMembers = useMemo(() => {
    if (selectedTeamFilter === 'all') return members;
    return members.filter((m) => m.teamName === selectedTeamFilter);
  }, [members, selectedTeamFilter]);

  const myTeamChannel = currentUser.teamName ? makeTeamChannel(currentUser.teamName) : null;

  const activeMatch = activeMatchId ? matches.find((m) => m.id === activeMatchId) || null : null;
  if (activeMatch) {
    return (
      <OnlineMatchBoard
        token={token}
        currentUser={currentUser}
        match={activeMatch}
        boardTheme={boardTheme}
        soundEnabled={soundEnabled}
        onMatchUpdated={(updated) => {
          setMatches((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
        }}
        onBack={() => setActiveMatchId(null)}
      />
    );
  }

  const incomingChallenges = matches.filter(
    (m) => m.status === 'pending' && m.opponentId === currentUser.id
  );
  const outgoingChallenges = matches.filter(
    (m) => m.status === 'pending' && m.challengerId === currentUser.id
  );
  const activeMatches = matches.filter((m) => m.status === 'active');
  const finishedMatches = matches.filter((m) => m.status === 'finished');
  const myTurnCount = activeMatches.filter(
    (m) =>
      (m.turn === 'w' && m.whiteUserId === currentUser.id) ||
      (m.turn === 'b' && m.blackUserId === currentUser.id)
  ).length;

  const handleSendChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challengeTarget || sendingChallenge) return;
    setSendingChallenge(true);
    setError(null);
    try {
      const res = await clubApi.createMatch(token, {
        opponentId: challengeTarget.id,
        color: challengeColor,
        mode: challengeMode,
        timeControl: challengeTempo,
        note: challengeNote,
      });
      setMatches((prev) => [res.match, ...prev]);
      setChallengeTarget(null);
      setChallengeNote('');
      setSubTab('matches');
      showNotice(
        tr(
          `Herausforderung an ${challengeTarget.displayName} gesendet!`,
          `Challenge sent to ${challengeTarget.displayName}!`
        )
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : tr('Herausforderung fehlgeschlagen.', 'Failed to send challenge.')
      );
    } finally {
      setSendingChallenge(false);
    }
  };

  const handleRespondMatch = async (matchId: number, accept: boolean) => {
    try {
      const res = await clubApi.respondMatch(token, matchId, accept);
      setMatches((prev) => prev.map((m) => (m.id === matchId ? res.match : m)));
      if (accept) {
        setActiveMatchId(matchId);
      } else {
        showNotice(tr('Herausforderung abgelehnt.', 'Challenge declined.'));
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : tr('Fehler beim Antworten.', 'Could not respond.')
      );
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatText.trim();
    if (!text || sendingChat) return;
    setSendingChat(true);
    try {
      const res = await clubApi.sendChat(token, chatChannel, text);
      setChatMessages((prev) => [...prev, res.message]);
      setChatText('');
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : tr('Nachricht konnte nicht gesendet werden.', 'Could not send message.')
      );
    } finally {
      setSendingChat(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setError(null);
    try {
      const res = await clubApi.updateSettings(token, {
        displayName: displayNameInput,
        statusMessage: statusMessageInput,
        teamName: teamNameInput,
        avatarColor: avatarColorInput,
        allowChallenges: allowChallengesInput,
        showProgress: showProgressInput,
        chatSound: chatSoundInput,
        currentPassword: newPw ? currentPw : undefined,
        newPassword: newPw || undefined,
      });
      onUserUpdated(res.user);
      setCurrentPw('');
      setNewPw('');
      await loadCoreData();
      showNotice(tr('Einstellungen gespeichert.', 'Settings saved.'));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : tr('Speichern fehlgeschlagen.', 'Could not save.')
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAdminStatus = async (userId: number, status: 'approved' | 'rejected' | 'pending') => {
    try {
      await clubApi.setUserStatus(token, userId, status);
      await loadAdminData();
      await loadCoreData();
      showNotice(
        status === 'approved'
          ? tr('Benutzer wurde freigeschaltet.', 'User approved.')
          : status === 'rejected'
          ? tr('Benutzer wurde gesperrt.', 'User blocked.')
          : tr('Benutzer auf wartend gesetzt.', 'User set to pending.')
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tr('Aktion fehlgeschlagen.', 'Action failed.'));
    }
  };

  const handleAdminRole = async (userId: number, role: 'admin' | 'member') => {
    try {
      await clubApi.setUserRole(token, userId, role);
      await loadAdminData();
      showNotice(tr('Rolle aktualisiert.', 'Role updated.'));
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : tr('Rollenänderung fehlgeschlagen.', 'Could not update role.')
      );
    }
  };

  const handleAdminDelete = async (userId: number) => {
    try {
      await clubApi.deleteUser(token, userId);
      setConfirmDeleteId(null);
      await loadAdminData();
      await loadCoreData();
      showNotice(tr('Konto wurde entfernt.', 'Account removed.'));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : tr('Löschen fehlgeschlagen.', 'Could not delete.')
      );
    }
  };

  const handleSaveClubSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await clubApi.updateClubSettings(token, adminClubSettings);
      setAdminClubSettings(res.clubSettings);
      setClubName(res.clubSettings.clubName);
      setClubNotice(res.clubSettings.clubNotice);
      showNotice(tr('Einstellungen gespeichert.', 'Settings saved.'));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : tr('Speichern fehlgeschlagen.', 'Could not save.')
      );
    }
  };

  const handleAdminTeam = async (userId: number, teamName: string) => {
    try {
      await clubApi.setUserTeam(token, userId, teamName);
      await loadAdminData();
      await loadCoreData();
      if (userId === currentUser.id) {
        onUserUpdated({ ...currentUser, teamName });
        setTeamNameInput(teamName);
      }
      showNotice(
        teamName
          ? tr(`Team "${teamName}" zugewiesen.`, `Assigned team "${teamName}".`)
          : tr('Team entfernt.', 'Team removed.')
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : tr('Team konnte nicht geändert werden.', 'Could not update team.')
      );
    }
  };

  const handleCreateAdminUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingUser) return;
    setCreatingUser(true);
    setError(null);
    try {
      await clubApi.createAdminUser(token, {
        displayName: newUserDisplay,
        username: newUserName,
        email: newUserEmail,
        password: newUserPw,
        role: newUserRole,
        teamName: newUserTeam,
      });
      setNewUserDisplay('');
      setNewUserName('');
      setNewUserEmail('');
      setNewUserPw('');
      setNewUserRole('member');
      setNewUserTeam('');
      await loadAdminData();
      await loadCoreData();
      showNotice(
        newUserRole === 'admin'
          ? tr(
              'Neues Admin-Konto wurde direkt angelegt und freigeschaltet.',
              'New admin account created and approved.'
            )
          : tr(
              'Freundes-Konto wurde direkt angelegt und freigeschaltet.',
              'Friend account created and approved.'
            )
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : tr('Konto konnte nicht angelegt werden.', 'Could not create account.')
      );
    } finally {
      setCreatingUser(false);
    }
  };

  const activeDmMember = chatChannel.startsWith('dm:')
    ? members.find((m) => makeDmChannel(currentUser.id, m.id) === chatChannel) || null
    : null;

  return (
    <div className="space-y-6">
      {/* Top Club Header & Sub-Navigation */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {tr('Angemeldet als', 'Signed in as')} <strong>{currentUser.displayName}</strong> (@
              {currentUser.username}) ·{' '}
              {currentUser.role === 'admin'
                ? tr('Administrator', 'Administrator')
                : tr('Mitglied', 'Member')}
            </div>
            <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
              {clubName}
            </h1>
            {clubNotice && (
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{clubNotice}</p>
            )}
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(
              [
                { id: 'friends', label: tr('Freunde', 'Friends'), icon: Users, count: 0 },
                {
                  id: 'matches',
                  label: tr('Partien', 'Matches'),
                  icon: Swords,
                  count: incomingChallenges.length + myTurnCount,
                },
                { id: 'chat', label: 'Chat', icon: MessageSquare, count: 0 },
                { id: 'settings', label: tr('Einstellungen', 'Settings'), icon: Settings, count: 0 },
                ...(currentUser.role === 'admin'
                  ? [
                      {
                        id: 'admin' as const,
                        label: 'Admin',
                        icon: Shield,
                        count: pendingApprovalsCount,
                      },
                    ]
                  : []),
              ] as Array<{
                id: ClubSubTab;
                label: string;
                icon: React.ComponentType<{ className?: string }>;
                count: number;
              }>
            ).map((tab) => {
              const Icon = tab.icon;
              const active = subTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSubTab(tab.id)}
                  className={`min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  {tab.count > 0 && (
                    <span className="font-mono tabular-nums text-[11px] font-bold text-[#0F5132] dark:text-emerald-400">
                      ({tab.count})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {feedback && (
          <div
            role="status"
            className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-3.5 py-2.5 text-xs font-medium text-[#0F5132] dark:text-emerald-300 flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {feedback}
          </div>
        )}
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 px-3.5 py-2.5 text-xs text-red-800 dark:text-red-300"
          >
            {error}
          </div>
        )}
      </div>

      {/* TAB 1: FRIENDS, TEAMS & LEADERBOARD */}
      {subTab === 'friends' && (
        <div className="space-y-4">
          {/* Teams Summary & Filter Strip */}
          {teamSummaries.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {tr('Teams & Team-Rangliste', 'Teams & Team Leaderboard')}
                </div>
                <button
                  type="button"
                  onClick={() => setSubTab('settings')}
                  className="text-xs font-medium text-[#0F5132] dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  {currentUser.teamName
                    ? `${tr('Mein Team', 'My team')}: ${currentUser.teamName}`
                    : tr('Team wählen →', 'Pick a team →')}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedTeamFilter('all')}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    selectedTeamFilter === 'all'
                      ? 'bg-[#0F5132] text-white border-[#0F5132]'
                      : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  {tr('Alle', 'All')} ({members.length})
                </button>
                {teamSummaries.map((team, idx) => {
                  const active = selectedTeamFilter === team.name;
                  const avgElo =
                    team.eloCount > 0 ? Math.round(team.eloSum / team.eloCount) : null;
                  return (
                    <button
                      key={team.name}
                      type="button"
                      onClick={() => setSelectedTeamFilter(active ? 'all' : team.name)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer font-mono tabular-nums ${
                        active
                          ? 'bg-[#0F5132] text-white border-[#0F5132]'
                          : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-slate-300'
                      }`}
                    >
                      #{idx + 1} {team.name} · {team.members} · {team.totalXp} XP
                      {avgElo ? ` · ${tr('Ø', 'avg')} ${avgElo} Elo` : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {filteredMembers.length} {tr('Mitglieder', 'members')}
              {selectedTeamFilter !== 'all' ? ` ${tr('in', 'in')} ${selectedTeamFilter}` : ''} ·{' '}
              {filteredMembers.filter((m) => m.isOnline).length}{' '}
              {tr('gerade aktiv', 'active now')}
            </div>
            <button
              type="button"
              onClick={() => loadCoreData()}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {tr('Aktualisieren', 'Refresh')}
            </button>
          </div>

          {loading ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500">
              {tr('Lade Rangliste…', 'Loading leaderboard…')}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredMembers.map((member, index) => {
                const isMe = member.id === currentUser.id;
                const progressPct =
                  member.solvedCount !== null
                    ? Math.round((member.solvedCount / CHESS_LESSONS.length) * 100)
                    : null;

                return (
                  <div
                    key={member.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-11 h-11 rounded-xl text-white font-display font-bold text-lg flex items-center justify-center shrink-0"
                          style={{ backgroundColor: member.avatarColor }}
                        >
                          {member.displayName.slice(0, 1).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                              #{index + 1} {member.displayName}
                            </span>
                            {isMe && (
                              <span className="text-[11px] font-medium text-[#0F5132] dark:text-emerald-400">
                                ({tr('Du', 'You')})
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                            <span>@{member.username}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {member.isOnline ? tr('Aktiv', 'Online') : tr('Offline', 'Offline')}
                            </span>
                            {member.teamName && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-medium text-[#0F5132] dark:text-emerald-400">
                                  {member.teamName}
                                </span>
                              </>
                            )}
                            {member.role === 'admin' && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Admin</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-right font-mono tabular-nums shrink-0">
                        <div className="text-base font-bold text-slate-900 dark:text-slate-100">
                          {member.elo !== null ? `${member.elo} Elo` : tr('Privat', 'Private')}
                        </div>
                        <div className="text-xs text-[#0F5132] dark:text-emerald-400">
                          {member.xp !== null ? `${member.xp} XP` : '-'}
                        </div>
                      </div>
                    </div>

                    {member.statusMessage && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 italic">
                        "{member.statusMessage}"
                      </p>
                    )}

                    {/* Learning Progress Summary */}
                    {member.showProgress && member.solvedCount !== null ? (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          <span>
                            {member.rankTitle} · {member.solvedCount}/{CHESS_LESSONS.length}{' '}
                            {tr('Kapitel', 'chapters')}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Flame className="w-3.5 h-3.5 text-amber-500" />
                            {member.streakDays ?? 0}d · {tr('Sprint', 'Rush')}:{' '}
                            {member.rushBestScore ?? 0}
                          </span>
                        </div>
                        <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#0F5132] dark:bg-emerald-500 rounded-full"
                            style={{ width: `${progressPct ?? 0}%` }}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-400 dark:text-slate-500">
                        {tr(
                          'Lernstand in den Privatsphäre-Einstellungen ausgeblendet.',
                          'Progress hidden in privacy settings.'
                        )}
                      </div>
                    )}

                    {/* Action Row */}
                    {!isMe && (
                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={!member.allowChallenges}
                          onClick={() => setChallengeTarget(member)}
                          className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0F5132] hover:bg-[#0B3E26] disabled:opacity-45 rounded-lg transition-colors cursor-pointer"
                        >
                          <Swords className="w-3.5 h-3.5" />
                          {member.allowChallenges
                            ? tr('Herausfordern', 'Challenge')
                            : tr('Keine Challenges', 'Challenges off')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setChatChannel(makeDmChannel(currentUser.id, member.id));
                            setSubTab('chat');
                          }}
                          className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          {tr('Nachricht', 'Message')}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MATCHES & CHALLENGES */}
      {subTab === 'matches' && (
        <div className="space-y-6">
          {/* Incoming Challenges */}
          {incomingChallenges.length > 0 && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 text-sm font-semibold text-slate-900 dark:text-slate-100">
                {tr('Offene Herausforderungen an dich', 'Incoming challenges')} (
                {incomingChallenges.length})
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {incomingChallenges.map((m) => {
                  const challengerName =
                    m.challengerId === m.whiteUserId ? m.whiteName : m.blackName;
                  return (
                    <div
                      key={m.id}
                      className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="space-y-0.5">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {tr(
                            `${challengerName} fordert dich heraus`,
                            `${challengerName} challenged you`
                          )}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {m.modeLabel} · {m.timeControl} ·{' '}
                          {tr(
                            `Du spielst ${m.whiteUserId === currentUser.id ? 'Weiß' : 'Schwarz'}`,
                            `You play ${m.whiteUserId === currentUser.id ? 'White' : 'Black'}`
                          )}
                        </div>
                        {m.note && (
                          <div className="text-xs text-slate-600 dark:text-slate-300 italic pt-0.5">
                            "{m.note}"
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleRespondMatch(m.id, true)}
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F5132] hover:bg-[#0B3E26] rounded-lg cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          {tr('Annehmen & spielen', 'Accept & play')}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRespondMatch(m.id, false)}
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          {tr('Ablehnen', 'Decline')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Active Matches */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {tr('Laufende Partien', 'Active matches')} ({activeMatches.length})
              </span>
              <button
                type="button"
                onClick={() => setSubTab('friends')}
                className="text-xs font-medium text-[#0F5132] dark:text-emerald-400 hover:underline cursor-pointer"
              >
                {tr('Freund herausfordern →', 'Challenge a friend →')}
              </button>
            </div>
            {activeMatches.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                {tr(
                  'Noch keine laufende Online-Partie. Wähle unter "Freunde" jemanden aus und sende eine Herausforderung.',
                  'No active online matches yet. Pick someone in "Friends" and send a challenge.'
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {activeMatches.map((m) => {
                  const amWhite = m.whiteUserId === currentUser.id;
                  const myTurn = (amWhite && m.turn === 'w') || (!amWhite && m.turn === 'b');
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setActiveMatchId(m.id)}
                      className="w-full text-left p-4 sm:px-5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors flex flex-wrap items-center justify-between gap-4 cursor-pointer"
                    >
                      <div className="space-y-0.5">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {m.whiteName} ({tr('Weiß', 'White')}) vs. {m.blackName} (
                          {tr('Schwarz', 'Black')})
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          {m.modeLabel} · {m.movesSan.length} {tr('Halbzüge', 'plies')} ·{' '}
                          {m.timeControl}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span
                          className={`text-xs font-semibold ${
                            myTurn
                              ? 'text-[#0F5132] dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {myTurn ? tr('Du bist am Zug!', 'Your turn!') : tr('Gegner am Zug', "Opponent's turn")}
                        </span>
                        <span className="px-3 py-1.5 rounded-lg bg-[#0F5132] text-white text-xs font-semibold">
                          {tr('Öffnen', 'Open')}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Outgoing Pending Challenges */}
          {outgoingChallenges.length > 0 && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 text-sm font-semibold text-slate-900 dark:text-slate-100">
                {tr('Deine gesendeten Herausforderungen', 'Sent challenges')} (
                {outgoingChallenges.length})
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {outgoingChallenges.map((m) => {
                  const oppName = m.opponentId === m.whiteUserId ? m.whiteName : m.blackName;
                  return (
                    <div
                      key={m.id}
                      className="p-4 sm:px-5 flex items-center justify-between gap-4 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {tr(`Wartet auf ${oppName}`, `Waiting for ${oppName}`)}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">
                          {m.modeLabel} · {m.timeControl}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRespondMatch(m.id, false)}
                        className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md cursor-pointer"
                      >
                        {tr('Zurückziehen', 'Cancel')}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Finished Matches */}
          {finishedMatches.length > 0 && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 text-sm font-semibold text-slate-900 dark:text-slate-100">
                {tr('Abgeschlossene Partien', 'Finished matches')} ({finishedMatches.length})
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {finishedMatches.slice(0, 10).map((m) => {
                  const myColor = m.whiteUserId === currentUser.id ? 'w' : 'b';
                  const outcomeKey =
                    m.winner === 'draw' ? 'draw' : m.winner === myColor ? 'win' : 'loss';
                  const outcomeLabel =
                    outcomeKey === 'draw'
                      ? tr('Remis', 'Draw')
                      : outcomeKey === 'win'
                      ? tr('Gewonnen', 'Won')
                      : tr('Verloren', 'Lost');
                  return (
                    <div
                      key={m.id}
                      className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => setActiveMatchId(m.id)}
                        className="text-left flex-1 min-w-0 hover:opacity-80 cursor-pointer"
                      >
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {m.whiteName} vs. {m.blackName}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">
                          {m.modeLabel} · {m.resultReason || tr('Beendet', 'Finished')} ·{' '}
                          {m.movesSan.length} {tr('Halbzüge', 'plies')}
                        </div>
                      </button>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`font-semibold ${
                            outcomeKey === 'win'
                              ? 'text-[#0F5132] dark:text-emerald-400'
                              : outcomeKey === 'loss'
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {outcomeLabel}
                        </span>
                        {m.movesSan.length >= 2 && (
                          <button
                            type="button"
                            onClick={() => setAnalyzingMatch(m)}
                            className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-md bg-[#0F5132]/10 dark:bg-emerald-500/15 text-[#0F5132] dark:text-emerald-400 font-semibold hover:bg-[#0F5132]/20 cursor-pointer"
                          >
                            <Activity className="w-3.5 h-3.5" />
                            {tr('Analyse', 'Analyze')}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 3: LIVE CLUB & DIRECT CHAT */}
      {subTab === 'chat' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Channel List */}
          <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100">
              {tr('Chat-Kanäle', 'Chat channels')}
            </div>
            <div className="p-2 space-y-1 max-h-[420px] overflow-y-auto">
              <button
                type="button"
                onClick={() => setChatChannel('global')}
                className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-lg text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                  chatChannel === 'global'
                    ? 'bg-[#0F5132] text-white'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span># {tr('Alle Freunde', 'All friends')}</span>
              </button>

              {myTeamChannel && currentUser.teamName && (
                <button
                  type="button"
                  onClick={() => setChatChannel(myTeamChannel)}
                  className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-lg text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                    chatChannel === myTeamChannel
                      ? 'bg-[#0F5132] text-white'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="truncate"># {currentUser.teamName}</span>
                </button>
              )}

              <div className="px-3 pt-3 pb-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                {tr('Direktnachrichten', 'Direct messages')}
              </div>

              {members
                .filter((m) => m.id !== currentUser.id)
                .map((m) => {
                  const dmId = makeDmChannel(currentUser.id, m.id);
                  const active = chatChannel === dmId;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setChatChannel(dmId)}
                      className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-lg text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0F5132] text-white font-semibold'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="truncate">{m.displayName}</span>
                      <span
                        className={`text-[10px] shrink-0 ${
                          active
                            ? 'text-emerald-100'
                            : m.isOnline
                            ? 'text-[#0F5132] dark:text-emerald-400'
                            : 'text-slate-400'
                        }`}
                      >
                        {m.isOnline ? tr('Aktiv', 'Online') : tr('Offline', 'Offline')}
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>

          {/* Messages Panel */}
          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col h-[500px]">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {chatChannel === 'global'
                    ? `# ${tr('Alle Freunde', 'All friends')}`
                    : myTeamChannel && chatChannel === myTeamChannel
                    ? `# ${tr('Team-Chat', 'Team chat')} · ${currentUser.teamName}`
                    : activeDmMember
                    ? `${tr('Direkt-Chat mit', 'Direct chat with')} ${activeDmMember.displayName}`
                    : tr('Direkt-Chat', 'Direct chat')}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {tr('Nachrichten aktualisieren sich automatisch', 'Messages update automatically')}
                </div>
              </div>
              {activeDmMember && activeDmMember.allowChallenges && (
                <button
                  type="button"
                  onClick={() => setChallengeTarget(activeDmMember)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F5132] dark:text-emerald-400 bg-[#0F5132]/10 dark:bg-emerald-500/15 rounded-lg cursor-pointer"
                >
                  <Swords className="w-3.5 h-3.5" />
                  {tr('Herausfordern', 'Challenge')}
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 text-sm">
              {chatMessages.length === 0 ? (
                <div className="text-center text-xs text-slate-400 dark:text-slate-500 py-16">
                  {tr(
                    'Noch keine Nachrichten in diesem Kanal. Sag einfach Hallo!',
                    'No messages in this channel yet. Say hello!'
                  )}
                </div>
              ) : (
                chatMessages.map((msg) => {
                  const mine = msg.senderId === currentUser.id;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed ${
                          mine
                            ? 'bg-[#0F5132] text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        <div className="break-words whitespace-pre-wrap">{msg.body}</div>
                      </div>
                      <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-1 px-1">
                        {msg.senderName} ·{' '}
                        {new Date(msg.createdAt).toLocaleTimeString(lang === 'en' ? 'en-US' : 'de-DE', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={chatBottomRef} />
            </div>

            <form
              onSubmit={handleSendChat}
              className="p-3 border-t border-slate-100 dark:border-slate-800 flex gap-2"
            >
              <input
                type="text"
                maxLength={500}
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder={tr('Nachricht schreiben…', 'Write a message…')}
                className="flex-1 min-w-0 min-h-[44px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F6F7F9] dark:bg-slate-950 px-3.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0F5132] dark:focus:border-emerald-500"
              />
              <button
                type="submit"
                disabled={sendingChat || !chatText.trim()}
                className="min-h-[44px] px-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0F5132] hover:bg-[#0B3E26] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">{tr('Senden', 'Send')}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 4: USER SETTINGS */}
      {subTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveSettings}
            className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5"
          >
            <div>
              <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
                {tr('Profil, Privatsphäre & Sicherheit', 'Profile, Privacy & Security')}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {tr(
                  'Passe dein Profil an und entscheide, was Freunde sehen dürfen.',
                  'Customize your profile and decide what friends can see.'
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {tr('Anzeigename', 'Display name')}
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={40}
                  value={displayNameInput}
                  onChange={(e) => setDisplayNameInput(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0F5132]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {tr('Statusmeldung (optional)', 'Status message (optional)')}
                </label>
                <input
                  type="text"
                  maxLength={90}
                  placeholder={tr('z. B. Übe gerade Endspiele', 'e.g. Practicing endgames')}
                  value={statusMessageInput}
                  onChange={(e) => setStatusMessageInput(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0F5132]"
                />
              </div>
            </div>

            {/* Team Selection */}
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                {tr(
                  'Dein Team (für Team-Rangliste & eigenen Team-Chat)',
                  'Your team (for team leaderboard & team chat)'
                )}
              </label>
              <input
                type="text"
                maxLength={30}
                placeholder={tr(
                  'Eigenen Teamnamen eingeben oder unten wählen…',
                  'Enter a custom team name or choose below…'
                )}
                value={teamNameInput}
                onChange={(e) => setTeamNameInput(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0F5132]"
              />
              <div className="flex flex-wrap gap-1.5">
                {PRESET_TEAMS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTeamNameInput(preset)}
                    className={`min-h-[34px] px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                      teamNameInput === preset
                        ? 'bg-[#0F5132] text-white border-[#0F5132]'
                        : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
                {teamNameInput && (
                  <button
                    type="button"
                    onClick={() => setTeamNameInput('')}
                    className="min-h-[34px] px-2.5 py-1 text-xs font-medium rounded-md text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {tr('Kein Team', 'No team')}
                  </button>
                )}
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                {tr('Avatar-Farbe', 'Avatar color')}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {AVATAR_PALETTE.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setAvatarColorInput(hex)}
                    aria-label={`${tr('Farbe', 'Color')} ${hex}`}
                    className={`w-9 h-9 rounded-lg transition-transform cursor-pointer ${
                      avatarColorInput === hex
                        ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900 scale-105'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <label className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#F6F7F9] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs cursor-pointer">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {tr('Herausforderungen von Freunden erlauben', 'Allow friend challenges')}
                  </div>
                  <div className="text-slate-500 dark:text-slate-400">
                    {tr(
                      'Wenn deaktiviert, kann dich niemand zu neuen Partien einladen.',
                      'When disabled, no one can send you new match invites.'
                    )}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={allowChallengesInput}
                  onChange={(e) => setAllowChallengesInput(e.target.checked)}
                  className="w-4 h-4 accent-[#0F5132]"
                />
              </label>

              <label className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#F6F7F9] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs cursor-pointer">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {tr('Lernstand in der Rangliste teilen', 'Share progress on leaderboard')}
                  </div>
                  <div className="text-slate-500 dark:text-slate-400">
                    {tr(
                      'Zeigt Freunden deine Elo, XP, gelösten Kapitel und Serie.',
                      'Shows your Elo, XP, solved chapters, and streak to friends.'
                    )}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={showProgressInput}
                  onChange={(e) => setShowProgressInput(e.target.checked)}
                  className="w-4 h-4 accent-[#0F5132]"
                />
              </label>

              <label className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#F6F7F9] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs cursor-pointer">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {tr('Chat-Hinweistöne aktivieren', 'Enable chat notification sounds')}
                  </div>
                  <div className="text-slate-500 dark:text-slate-400">
                    {tr(
                      'Spielt einen kurzen Ton bei neuen Zügen und Nachrichten ab.',
                      'Plays a subtle sound on new moves and messages.'
                    )}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={chatSoundInput}
                  onChange={(e) => setChatSoundInput(e.target.checked)}
                  className="w-4 h-4 accent-[#0F5132]"
                />
              </label>
            </div>

            {/* Optional Password Change */}
            <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#0F5132] dark:text-emerald-400" />
                {tr('Passwort ändern (optional)', 'Change password (optional)')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="password"
                  placeholder={tr('Aktuelles Passwort', 'Current password')}
                  value={currentPw}
                  onChange={(e) => setCurrentPw(e.target.value)}
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  type="password"
                  placeholder={tr('Neues Passwort (mind. 8 Zeichen)', 'New password (8+ chars)')}
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="min-h-[44px] px-5 py-2.5 text-xs font-semibold text-white bg-[#0F5132] hover:bg-[#0B3E26] disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {savingSettings
                ? tr('Speichere…', 'Saving…')
                : tr('Einstellungen speichern', 'Save settings')}
            </button>
          </form>

          {/* Right Column: Language, Appearance, Audio, Sync & Logout */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                {tr('Sprache, Darstellung & Brett', 'Language, Appearance & Board')}
              </h3>

              {/* Language Switcher */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Languages className="w-4 h-4 text-[#0F5132] dark:text-emerald-400 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {tr('Sprache', 'Language')}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {lang === 'de' ? 'Deutsch' : 'English'}
                    </div>
                  </div>
                </div>
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setLang('de')}
                    className={`min-h-[34px] px-3 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      lang === 'de'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Deutsch
                  </button>
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    className={`min-h-[34px] px-3 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      lang === 'en'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    English
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {tr('Farbschema', 'Color mode')}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isDark
                      ? tr('Dark Mode aktiv', 'Dark mode active')
                      : tr('Heller Modus aktiv', 'Light mode active')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="min-h-[40px] px-3.5 py-2 inline-flex items-center gap-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
                >
                  {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  {isDark ? tr('Auf Hell wechseln', 'Switch to light') : tr('Dark Mode aktivieren', 'Enable dark mode')}
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {tr('Akzent-Farbe', 'Accent color')}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {ACCENT_THEMES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onChangeAccentTheme(item.id)}
                      className={`min-h-[38px] px-2.5 py-1.5 text-xs font-medium rounded-lg border flex items-center gap-2 transition-colors cursor-pointer ${
                        accentTheme === item.id
                          ? 'border-slate-900 dark:border-white bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.swatch }}
                      />
                      <span className="truncate">{accentThemeLabel(item.id, lang)}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {tr('Brett-Design', 'Board style')}
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                  {(['tournament', 'walnut', 'slate', 'ocean', 'marble'] as const).map((themeId) => (
                    <button
                      key={themeId}
                      type="button"
                      onClick={() => onChangeBoardTheme(themeId)}
                      className={`min-h-[36px] px-1 text-[11px] font-medium rounded-md cursor-pointer ${
                        boardTheme === themeId
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {boardThemeLabel(themeId, lang)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {tr('Schach-Zugtöne', 'Move sounds')}
                </span>
                <button
                  type="button"
                  onClick={onToggleSound}
                  className="min-h-[40px] px-3.5 py-2 inline-flex items-center gap-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                  {soundEnabled ? tr('Aktiviert', 'On') : tr('Stumm', 'Muted')}
                </button>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                {tr('Fortschritt & Konto', 'Progress & Account')}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {tr(
                  'Dein Lernfortschritt wird automatisch für dein Konto gesichert.',
                  'Your learning progress is saved automatically to your account.'
                )}
                {lastSyncAt
                  ? ` ${tr('Zuletzt gespeichert', 'Last saved')}: ${new Date(
                      lastSyncAt
                    ).toLocaleTimeString(lang === 'en' ? 'en-US' : 'de-DE')}.`
                  : ''}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={async () => {
                    await onForceSyncProgress();
                    showNotice(tr('Lernstand erfolgreich gespeichert.', 'Progress saved.'));
                  }}
                  className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F5132] dark:text-emerald-400 bg-[#0F5132]/10 dark:bg-emerald-500/15 rounded-lg cursor-pointer"
                >
                  <CloudUpload className="w-4 h-4" />
                  {tr('Jetzt sichern', 'Save now')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onLogout().catch(() => {});
                  }}
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-950/70 rounded-lg cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  {tr('Abmelden', 'Sign out')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: ADMIN PANEL */}
      {subTab === 'admin' && currentUser.role === 'admin' && (
        <div className="space-y-6">
          {/* Stats Strip */}
          {adminStats && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {tr('Wartende Anfragen', 'Pending requests')}
                </div>
                <div className="font-mono tabular-nums text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
                  {adminStats.pendingUsers}
                </div>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {tr('Freigeschaltet', 'Approved')}
                </div>
                <div className="font-mono tabular-nums text-2xl font-bold text-[#0F5132] dark:text-emerald-400 mt-1">
                  {adminStats.approvedUsers}
                </div>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {tr('Online-Partien', 'Online matches')}
                </div>
                <div className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                  {adminStats.totalMatches}
                </div>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {tr('Chat-Nachrichten', 'Chat messages')}
                </div>
                <div className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                  {adminStats.totalMessages}
                </div>
              </div>
            </div>
          )}

          {/* Direct Friend / Co-Admin Account Creation */}
          <form
            onSubmit={handleCreateAdminUser}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
          >
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                {tr(
                  'Neues Konto direkt anlegen (Freund oder weiterer Admin)',
                  'Create a new account directly (friend or co-admin)'
                )}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {tr(
                  'Erstellt ein sofort freigeschaltetes Konto für Freunde oder einen zweiten Admin. Das Passwort kann danach unter "Einstellungen" geändert werden.',
                  'Creates an immediately approved account for a friend or co-admin. They can change their password later in Settings.'
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <input
                type="text"
                required
                minLength={2}
                placeholder={tr('Anzeigename (z. B. Max)', 'Display name (e.g. Max)')}
                value={newUserDisplay}
                onChange={(e) => setNewUserDisplay(e.target.value)}
                className="min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-slate-100"
              />
              <input
                type="text"
                required
                minLength={3}
                placeholder={tr('Benutzername (max_99)', 'Username (max_99)')}
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                className="min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs font-mono text-slate-900 dark:text-slate-100"
              />
              <input
                type="email"
                required
                placeholder={tr('E-Mail-Adresse', 'Email address')}
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
                className="min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-slate-100"
              />
              <input
                type="password"
                required
                minLength={8}
                placeholder={tr('Start-Passwort (8+ Zeichen)', 'Initial password (8+ chars)')}
                value={newUserPw}
                onChange={(e) => setNewUserPw(e.target.value)}
                className="min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-slate-100"
              />
              <input
                type="text"
                maxLength={30}
                placeholder={tr('Team (optional)', 'Team (optional)')}
                value={newUserTeam}
                onChange={(e) => setNewUserTeam(e.target.value)}
                className="min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-slate-100"
              />
              <select
                value={newUserRole}
                onChange={(e) => setNewUserRole(e.target.value as 'member' | 'admin')}
                className="min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs font-medium text-slate-900 dark:text-slate-100"
              >
                <option value="member">{tr('Rolle: Mitglied (Freund)', 'Role: Member (Friend)')}</option>
                <option value="admin">{tr('Rolle: Weiterer Admin', 'Role: Co-Admin')}</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={creatingUser}
              className="min-h-[42px] px-4 py-2 text-xs font-semibold text-white bg-[#0F5132] hover:bg-[#0B3E26] disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {creatingUser
                ? tr('Erstelle Konto…', 'Creating account…')
                : tr('Konto direkt anlegen & freischalten', 'Create & approve account')}
            </button>
          </form>

          {/* User Approvals & Management */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {tr('Benutzer & Freischaltungen verwalten', 'Manage users & approvals')}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {tr(
                    'Neue Registrierungen erscheinen ganz oben und erhalten erst nach deinem Klick Zugang.',
                    'New sign-ups appear at the top and only get access after you approve them.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => loadAdminData()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {tr('Neu laden', 'Reload')}
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {adminUsers.map((u) => {
                const isSelf = u.id === currentUser.id;
                return (
                  <div
                    key={u.id}
                    className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                        <span>{u.displayName}</span>
                        <span className="text-xs font-mono font-normal text-slate-500 dark:text-slate-400">
                          @{u.username}
                        </span>
                        <span
                          className={`text-xs font-semibold ${
                            u.status === 'pending'
                              ? 'text-amber-600 dark:text-amber-400'
                              : u.status === 'approved'
                              ? 'text-[#0F5132] dark:text-emerald-400'
                              : 'text-red-700 dark:text-red-400'
                          }`}
                        >
                          ·{' '}
                          {u.status === 'pending'
                            ? tr('Wartet auf Freischaltung', 'Pending approval')
                            : u.status === 'approved'
                            ? tr('Freigeschaltet', 'Approved')
                            : tr('Gesperrt', 'Blocked')}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {u.email} · {u.elo} Elo · {u.solvedCount} {tr('Kapitel', 'chapters')} ·{' '}
                        {u.role === 'admin' ? 'Admin' : tr('Mitglied', 'Member')}
                        {u.teamName ? ` · ${u.teamName}` : ''}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {u.status === 'approved' && (
                        <select
                          aria-label={`${tr('Team für', 'Team for')} ${u.displayName}`}
                          value={u.teamName}
                          onChange={(e) => handleAdminTeam(u.id, e.target.value)}
                          className="min-h-[38px] rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 text-xs text-slate-700 dark:text-slate-200"
                        >
                          <option value="">{tr('Kein Team', 'No team')}</option>
                          {Array.from(
                            new Set([
                              ...PRESET_TEAMS,
                              ...(u.teamName ? [u.teamName] : []),
                              ...teamSummaries.map((t) => t.name),
                            ])
                          ).map((teamOption) => (
                            <option key={teamOption} value={teamOption}>
                              {teamOption}
                            </option>
                          ))}
                        </select>
                      )}
                      {!isSelf && (
                        <>
                          {u.status !== 'approved' && (
                            <button
                              type="button"
                              onClick={() => handleAdminStatus(u.id, 'approved')}
                              className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F5132] hover:bg-[#0B3E26] rounded-md cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              {tr('Freischalten', 'Approve')}
                            </button>
                          )}
                          {u.status !== 'rejected' && (
                            <button
                              type="button"
                              onClick={() => handleAdminStatus(u.id, 'rejected')}
                              className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 rounded-md cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                              {u.status === 'pending' ? tr('Ablehnen', 'Reject') : tr('Sperren', 'Block')}
                            </button>
                          )}
                          {u.status === 'approved' && (
                            <button
                              type="button"
                              onClick={() =>
                                handleAdminRole(u.id, u.role === 'admin' ? 'member' : 'admin')
                              }
                              className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md cursor-pointer"
                            >
                              {u.role === 'admin'
                                ? tr('Admin entziehen', 'Remove admin')
                                : tr('Zum Admin machen', 'Make admin')}
                            </button>
                          )}
                          {confirmDeleteId === u.id ? (
                            <button
                              type="button"
                              onClick={() => handleAdminDelete(u.id)}
                              className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer"
                            >
                              {tr('Endgültig löschen', 'Delete permanently')}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(u.id)}
                              aria-label={tr('Konto löschen', 'Delete account')}
                              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 rounded-md cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Portal Settings + Teams Overview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleSaveClubSettings}
              className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
            >
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                {tr('Allgemeine Einstellungen', 'General settings')}
              </h3>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {tr('Name der Schachgruppe', 'Group name')}
                </label>
                <input
                  type="text"
                  value={adminClubSettings.clubName}
                  onChange={(e) =>
                    setAdminClubSettings((s) => ({ ...s, clubName: e.target.value }))
                  }
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {tr('Begrüßung / Ankündigung für Mitglieder', 'Welcome message / notice')}
                </label>
                <input
                  type="text"
                  value={adminClubSettings.clubNotice}
                  onChange={(e) =>
                    setAdminClubSettings((s) => ({ ...s, clubNotice: e.target.value }))
                  }
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <label className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#F6F7F9] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs cursor-pointer">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {tr('Neue Registrierungen erlauben', 'Allow new registrations')}
                  </div>
                  <div className="text-slate-500 dark:text-slate-400">
                    {tr(
                      'Deaktiviere dies, wenn vorerst keine weiteren Freunde hinzukommen sollen.',
                      'Turn this off if you do not want new sign-ups right now.'
                    )}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={adminClubSettings.registrationOpen}
                  onChange={(e) =>
                    setAdminClubSettings((s) => ({ ...s, registrationOpen: e.target.checked }))
                  }
                  className="w-4 h-4 accent-[#0F5132]"
                />
              </label>
              <button
                type="submit"
                className="min-h-[42px] px-4 py-2 text-xs font-semibold text-white bg-[#0F5132] hover:bg-[#0B3E26] rounded-lg cursor-pointer"
              >
                {tr('Einstellungen speichern', 'Save settings')}
              </button>
            </form>

            <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                {tr('Aktive Teams im Überblick', 'Active teams overview')}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {tr(
                  'Weise Mitgliedern oben direkt ein Team zu oder lass sie in ihren Einstellungen selbst ein Team wählen. Jedes Team erhält eine eigene Rangliste und einen eigenen Team-Chat.',
                  'Assign teams above or let members pick a team in their settings. Each team gets its own leaderboard and private team chat.'
                )}
              </p>
              {teamSummaries.length === 0 ? (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-[#F6F7F9] dark:bg-slate-950 p-4 text-xs text-slate-500 dark:text-slate-400">
                  {tr(
                    'Noch keine Teams zugewiesen. Wähle oben bei einem Mitglied ein Team (z. B. Team Springer oder Team Turm).',
                    'No teams assigned yet. Pick a team for a member above (e.g. Team Springer or Team Turm).'
                  )}
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
                  {teamSummaries.map((team, idx) => (
                    <div
                      key={team.name}
                      className="px-4 py-3 flex items-center justify-between gap-3 text-xs bg-white dark:bg-slate-950/60"
                    >
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        #{idx + 1} {team.name}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {team.members} {tr('Spieler', team.members === 1 ? 'player' : 'players')} ·{' '}
                        {team.totalXp} XP
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Challenge Composer Modal */}
      {challengeTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={tr('Freund herausfordern', 'Challenge friend')}
        >
          <form
            onSubmit={handleSendChallenge}
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
                {tr(
                  `${challengeTarget.displayName} herausfordern`,
                  `Challenge ${challengeTarget.displayName}`
                )}
              </h3>
              <button
                type="button"
                onClick={() => setChallengeTarget(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {tr('Deine Farbe', 'Your color')}
              </div>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {(
                  [
                    { id: 'random', label: tr('Zufall', 'Random') },
                    { id: 'white', label: tr('Weiß', 'White') },
                    { id: 'black', label: tr('Schwarz', 'Black') },
                  ] as const
                ).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setChallengeColor(c.id)}
                    className={`min-h-[38px] text-xs font-medium rounded-md cursor-pointer ${
                      challengeColor === c.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {tr('Startstellung / Modus', 'Starting position / mode')}
              </div>
              <select
                value={challengeMode}
                onChange={(e) =>
                  setChallengeMode(
                    e.target.value as 'standard' | 'italian' | 'endgame' | 'rook_endgame'
                  )
                }
                className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="standard">
                  {tr('Klassische Partie (Grundstellung)', 'Classic Game (Starting Position)')}
                </option>
                <option value="italian">
                  {tr('Italienisches Mittelspiel (Training)', 'Italian Middlegame (Training)')}
                </option>
                <option value="endgame">{tr('Bauernendspiel-Duell', 'Pawn Endgame Duel')}</option>
                <option value="rook_endgame">{tr('Turmendspiel-Duell', 'Rook Endgame Duel')}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {tr('Spieltempo-Absprache', 'Time control')}
              </div>
              <select
                value={challengeTempo}
                onChange={(e) => setChallengeTempo(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="Freies Tempo">
                  {tr('Freies Tempo (ohne Zeitdruck)', 'Casual (no clock)')}
                </option>
                <option value="Schnellpartie (10 Min)">
                  {tr('Schnellpartie (Absprache 10 Min)', 'Rapid (10 min agreement)')}
                </option>
                <option value="Fernschach (Tageszüge)">
                  {tr('Fernschach (entspannt über den Tag)', 'Daily (play at your own pace)')}
                </option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                {tr('Nachricht (optional)', 'Message (optional)')}
              </label>
              <input
                type="text"
                maxLength={140}
                value={challengeNote}
                onChange={(e) => setChallengeNote(e.target.value)}
                placeholder={tr('z. B. Revanche für gestern!', 'e.g. Rematch for yesterday!')}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="submit"
                disabled={sendingChallenge}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F5132] hover:bg-[#0B3E26] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                <Swords className="w-4 h-4" />
                {sendingChallenge
                  ? tr('Sende…', 'Sending…')
                  : tr('Herausforderung senden', 'Send challenge')}
              </button>
              <button
                type="button"
                onClick={() => setChallengeTarget(null)}
                className="min-h-[44px] px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-lg cursor-pointer"
              >
                {tr('Abbrechen', 'Cancel')}
              </button>
            </div>
          </form>
        </div>
      )}
      {analyzingMatch && (
        <MatchAnalysisModal
          title={`${analyzingMatch.whiteName} vs. ${analyzingMatch.blackName} (${analyzingMatch.modeLabel})`}
          whiteName={analyzingMatch.whiteName}
          blackName={analyzingMatch.blackName}
          startFen={analyzingMatch.startFen}
          movesSan={analyzingMatch.movesSan}
          defaultOrientation={analyzingMatch.whiteUserId === currentUser.id ? 'w' : 'b'}
          focusColor={analyzingMatch.whiteUserId === currentUser.id ? 'w' : 'b'}
          boardTheme={boardTheme}
          onClose={() => setAnalyzingMatch(null)}
        />
      )}
    </div>
  );
};
