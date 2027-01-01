import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Compass, Moon, Sun, Swords, Target, Users } from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { ClubView } from './components/ClubView';
import { CurriculumView } from './components/CurriculumView';
import { PlacementTestModal } from './components/PlacementTestModal';
import { PracticeView } from './components/PracticeView';
import { OfflineIndicator } from './components/PWAInstallBanner';
import { RoadmapView } from './components/RoadmapView';
import { TacticsView } from './components/TacticsView';
import { CHESS_LESSONS } from './content/curriculum';
import { useLanguage } from './hooks/useLanguage';
import { useTheme } from './hooks/useTheme';
import { AppView, BoardTheme, ChessLesson, SkillLevel, TacticCategory, UserProgress } from './types/chess';
import { AuthServerStatus, AuthUser } from './types/club';
import { COOKIE_SESSION_MARKER, clubApi } from './utils/api';
import { evaluateAchievements, getRankInfo } from './utils/gamification';
import {
  applyPlacementResult,
  createDefaultProgress,
  getRecommendedLesson,
  loadProgress,
  recordLessonResult,
  saveProgress,
} from './utils/storage';

const NAV_ITEMS: Array<{
  id: AppView;
  labelDe: string;
  labelEn: string;
  shortDe: string;
  shortEn: string;
}> = [
  { id: 'curriculum', labelDe: 'Lehrplan', labelEn: 'Curriculum', shortDe: 'Lehrplan', shortEn: 'Learn' },
  { id: 'tactics', labelDe: 'Taktik', labelEn: 'Tactics', shortDe: 'Taktik', shortEn: 'Tactics' },
  { id: 'practice', labelDe: 'Praxis', labelEn: 'Practice', shortDe: 'Praxis', shortEn: 'Practice' },
  { id: 'club', labelDe: 'Club & Chat', labelEn: 'Club & Chat', shortDe: 'Club', shortEn: 'Club' },
  { id: 'roadmap', labelDe: 'Lernpfad', labelEn: 'Roadmap', shortDe: 'Lernpfad', shortEn: 'Roadmap' },
];

function mergeLocalAndServerProgress(local: UserProgress, remote: UserProgress | null): UserProgress {
  if (!remote) return local;
  const localSolved = Object.values(local.records || {}).filter((r) => r.solved).length;
  const remoteSolved = Object.values(remote.records || {}).filter((r) => r.solved).length;
  if (remote.xp > local.xp || remoteSolved > localSolved) {
    return { ...local, ...remote };
  }
  return local;
}

export default function App() {
  const { isDark, toggleTheme, accentTheme, setAccentTheme } = useTheme();
  const { lang, toggleLang, tr } = useLanguage();

  // Auth state (persisted across restarts via HttpOnly session cookie)
  const [serverStatus, setServerStatus] = useState<AuthServerStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [pendingApprovals, setPendingApprovals] = useState(0);
  const [lastSyncAt, setLastSyncAt] = useState<number | null>(null);

  // Learning state
  const [view, setView] = useState<AppView>('curriculum');
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());
  const [selectedBookId, setSelectedBookId] = useState<string>(() => {
    const p = loadProgress();
    if (p.elo < 520) return 'band-0';
    if (p.elo < 850) return 'band-1';
    if (p.elo < 1150) return 'band-2';
    if (p.elo < 1400) return 'band-3';
    if (p.elo < 1650) return 'band-5';
    return 'band-6';
  });
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [tacticsInitialCategory, setTacticsInitialCategory] = useState<
    TacticCategory | 'all' | 'due'
  >('all');
  const [tacticsInitialMode, setTacticsInitialMode] = useState<'adaptive' | 'rush' | 'coords'>('adaptive');
  const [tacticsKey, setTacticsKey] = useState(0);
  const [showPlacement, setShowPlacement] = useState(false);

  const syncTimerRef = useRef<number | null>(null);

  const loadServerStatus = useCallback(async () => {
    try {
      const s = await clubApi.getAuthStatus();
      setServerStatus(s);
      setStatusError(null);
    } catch {
      setStatusError(
        lang === 'en'
          ? 'Could not connect right now.'
          : 'Verbindung konnte gerade nicht hergestellt werden.'
      );
    }
  }, [lang]);

  useEffect(() => {
    loadServerStatus();
  }, [loadServerStatus]);

  // Restore existing HttpOnly cookie session on app load
  useEffect(() => {
    let cancelled = false;
    clubApi
      .getMe()
      .then((res) => {
        if (cancelled) return;
        setAuthToken(COOKIE_SESSION_MARKER);
        setAuthUser(res.user);
        setPendingApprovals(res.pendingApprovals);
        if (res.user.status === 'approved') {
          const merged = mergeLocalAndServerProgress(loadProgress(), res.user.progress);
          setProgress(merged);
        }
      })
      .catch(() => {
        // Not signed in yet or session expired
      })
      .finally(() => {
        if (!cancelled) setAuthChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Save local offline cache on every change
  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  // Sync learning progress to local SQLite server (debounced 1.8s)
  const pushProgressToServer = useCallback(
    async (tok: string, prog: UserProgress) => {
      try {
        const solvedCount = CHESS_LESSONS.filter((l) => prog.records[l.id]?.solved).length;
        const rankTitle = getRankInfo(prog.xp).current.title;
        const res = await clubApi.syncProgress(tok, {
          progress: prog,
          rankTitle,
          solvedCount,
        });
        setLastSyncAt(res.syncedAt);
      } catch {
        // offline or transient failure; localStorage keeps everything safe
      }
    },
    []
  );

  useEffect(() => {
    if (!authToken || !authUser || authUser.status !== 'approved') return;
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
    }
    syncTimerRef.current = window.setTimeout(() => {
      pushProgressToServer(authToken, progress);
    }, 1800);
    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, [authToken, authUser, progress, pushProgressToServer]);

  const handleAuthenticated = (token: string, user: AuthUser) => {
    setAuthToken(token);
    setAuthUser(user);
    if (user.status === 'approved') {
      const merged = mergeLocalAndServerProgress(loadProgress(), user.progress);
      setProgress(merged);
      pushProgressToServer(token, merged);
      clubApi
        .getMe(token)
        .then((res) => setPendingApprovals(res.pendingApprovals))
        .catch(() => {});
    }
    loadServerStatus();
  };

  const handleRefreshMe = async () => {
    if (!authToken) return;
    try {
      const res = await clubApi.getMe(authToken);
      setAuthUser(res.user);
      setPendingApprovals(res.pendingApprovals);
      if (res.user.status === 'approved') {
        const merged = mergeLocalAndServerProgress(loadProgress(), res.user.progress);
        setProgress(merged);
      }
    } catch {
      setAuthToken(null);
      setAuthUser(null);
    }
  };

  const handleLogout = async () => {
    if (authToken) {
      await clubApi.logout(authToken).catch(() => {});
    }
    setAuthToken(null);
    setAuthUser(null);
    setPendingApprovals(0);
    setView('curriculum');
    setActiveLessonId(null);
    loadServerStatus();
  };

  // Loading / Error state before server status and saved session are checked
  if (!serverStatus || !authChecked) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center p-6">
        <div className="text-center space-y-3 max-w-sm">
          <div className="font-display text-2xl font-bold">SchachZ</div>
          {statusError ? (
            <>
              <p className="text-xs text-red-700 dark:text-red-400">{statusError}</p>
              <button
                type="button"
                onClick={loadServerStatus}
                className="min-h-[42px] px-4 py-2 text-xs font-semibold text-white bg-[#0F5132] rounded-lg cursor-pointer"
              >
                {tr('Erneut verbinden', 'Try again')}
              </button>
            </>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {tr('Lade SchachZ…', 'Loading SchachZ…')}
            </p>
          )}
        </div>
      </div>
    );
  }

  // Strict Login & Admin-Approval Gate
  if (!authToken || !authUser || authUser.status !== 'approved') {
    return (
      <AuthGate
        serverStatus={serverStatus}
        user={authUser}
        token={authToken}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onAuthenticated={handleAuthenticated}
        onRefreshMe={handleRefreshMe}
        onLogout={handleLogout}
      />
    );
  }

  const handleSolved = (lesson: ChessLesson, mistakes: number, hintsUsed: number) => {
    const res = recordLessonResult(progress, lesson, mistakes, hintsUsed);
    setProgress(res.next);
    return { xpEarned: res.xpEarned, eloDelta: res.eloDelta };
  };

  const handleFinishRush = (score: number, xpEarned: number) => {
    setProgress((prev) => {
      const next: UserProgress = {
        ...prev,
        rushBestScore: Math.max(prev.rushBestScore, score),
        xp: prev.xp + xpEarned,
      };
      next.unlockedAchievements = evaluateAchievements(next);
      return next;
    });
  };

  const handleFinishCoords = (score: number) => {
    setProgress((prev) => {
      const next: UserProgress = {
        ...prev,
        coordBestScore: Math.max(prev.coordBestScore, score),
        xp: prev.xp + Math.max(5, score * 2),
        dailyQuests: {
          ...prev.dailyQuests,
          coordBestToday: Math.max(prev.dailyQuests.coordBestToday, score),
        },
      };
      next.unlockedAchievements = evaluateAchievements(next);
      return next;
    });
  };

  const handlePracticeWin = () => {
    setProgress((prev) => {
      const next: UserProgress = {
        ...prev,
        practiceGamesCompleted: prev.practiceGamesCompleted + 1,
        xp: prev.xp + 60,
      };
      next.unlockedAchievements = evaluateAchievements(next);
      return next;
    });
  };

  const handlePlacementComplete = (calibratedElo: number, recommendedBookId: string) => {
    setProgress((prev) => applyPlacementResult(prev, calibratedElo));
    setSelectedBookId(recommendedBookId);
    setShowPlacement(false);
    setView('curriculum');
    setActiveLessonId(null);
  };

  const handleChangeLevel = (skillLevel: SkillLevel) => {
    setProgress((prev) => {
      const hasSolvedAny = Object.keys(prev.records).length > 0;
      const baseElo =
        skillLevel === 'beginner' ? 550 : skillLevel === 'intermediate' ? 1100 : 1500;
      return {
        ...prev,
        skillLevel,
        elo: hasSolvedAny ? prev.elo : baseElo,
        eloHistory: hasSolvedAny ? prev.eloHistory : [baseElo],
      };
    });
  };

  const handleChangeTheme = (boardTheme: BoardTheme) => {
    setProgress((prev) => ({ ...prev, boardTheme }));
  };

  const handleToggleSound = () => {
    setProgress((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  };

  const handleJumpToNextLesson = () => {
    const rec = getRecommendedLesson(progress, lang);
    setView('curriculum');
    setSelectedBookId(rec.lesson.bookId);
    setActiveLessonId(rec.lesson.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTrainCategory = (category: TacticCategory | 'due') => {
    setTacticsInitialCategory(category);
    setTacticsInitialMode('adaptive');
    setTacticsKey((k) => k + 1);
    setView('tactics');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenMiniGame = (mode: 'rush' | 'coords') => {
    setTacticsInitialMode(mode);
    setTacticsKey((k) => k + 1);
    setView('tactics');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetProgress = () => {
    const fresh = createDefaultProgress(progress.skillLevel);
    setProgress({
      ...fresh,
      boardTheme: progress.boardTheme,
      soundEnabled: progress.soundEnabled,
    });
    setActiveLessonId(null);
  };

  const renderMobileIcon = (id: AppView) => {
    switch (id) {
      case 'curriculum':
        return <BookOpen className="w-5 h-5" />;
      case 'tactics':
        return <Target className="w-5 h-5" />;
      case 'practice':
        return <Swords className="w-5 h-5" />;
      case 'club':
        return <Users className="w-5 h-5" />;
      case 'roadmap':
        return <Compass className="w-5 h-5" />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-16 md:pb-0 transition-colors">
      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 h-[54px] md:h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              setView('curriculum');
              setActiveLessonId(null);
            }}
            className="font-display text-lg md:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            SchachZ
          </button>

          {/* Zone 2: Clean Single-Line Navigation Links */}
          <nav
            aria-label={tr('Hauptnavigation', 'Main navigation')}
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setView(item.id);
                    if (item.id !== 'curriculum') {
                      setActiveLessonId(null);
                    }
                  }}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'border-[#0F5132] dark:border-emerald-400 text-slate-900 dark:text-white'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {lang === 'en' ? item.labelEn : item.labelDe}
                  {item.id === 'club' && pendingApprovals > 0 && (
                    <span className="ml-1.5 font-mono text-xs font-semibold text-amber-600 dark:text-amber-400">
                      ({pendingApprovals})
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Language + Theme Toggle + Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              aria-label={tr('Sprache auf Englisch umstellen', 'Switch language to German')}
              title={tr('Auf Englisch umstellen', 'Switch to German')}
              className="min-h-[38px] px-2.5 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 font-mono text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {lang === 'de' ? 'DE' : 'EN'}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                isDark
                  ? tr('Hellen Modus aktivieren', 'Switch to light mode')
                  : tr('Dark Mode aktivieren', 'Switch to dark mode')
              }
              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleJumpToNextLesson}
              className="px-3.5 md:px-4 py-2 text-xs font-semibold text-white bg-[#0F5132] hover:bg-[#0B3E26] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {tr('Nächste Lektion', 'Next Lesson')}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1320px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {view === 'curriculum' && (
          <CurriculumView
            progress={progress}
            activeLessonId={activeLessonId}
            selectedBookId={selectedBookId}
            onSelectBook={setSelectedBookId}
            onSelectLesson={(id) => {
              setActiveLessonId(id);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onChangeLevel={handleChangeLevel}
            onChangeTheme={handleChangeTheme}
            onToggleSound={handleToggleSound}
            onStartPlacement={() => setShowPlacement(true)}
            onOpenMiniGame={handleOpenMiniGame}
            onSolved={handleSolved}
          />
        )}

        {view === 'tactics' && (
          <TacticsView
            key={tacticsKey}
            progress={progress}
            initialCategory={tacticsInitialCategory}
            initialMode={tacticsInitialMode}
            onChangeTheme={handleChangeTheme}
            onToggleSound={handleToggleSound}
            onSolved={handleSolved}
            onFinishRush={handleFinishRush}
            onFinishCoords={handleFinishCoords}
          />
        )}

        {view === 'practice' && (
          <PracticeView
            boardTheme={progress.boardTheme}
            soundEnabled={progress.soundEnabled}
            onChangeTheme={handleChangeTheme}
            onToggleSound={handleToggleSound}
            onPracticeWin={handlePracticeWin}
          />
        )}

        {view === 'club' && (
          <ClubView
            token={authToken}
            currentUser={authUser}
            boardTheme={progress.boardTheme}
            soundEnabled={progress.soundEnabled}
            isDark={isDark}
            accentTheme={accentTheme}
            pendingApprovalsCount={pendingApprovals}
            lastSyncAt={lastSyncAt}
            onToggleTheme={toggleTheme}
            onChangeAccentTheme={setAccentTheme}
            onChangeBoardTheme={handleChangeTheme}
            onToggleSound={handleToggleSound}
            onUserUpdated={setAuthUser}
            onPendingApprovalsChanged={setPendingApprovals}
            onForceSyncProgress={() => pushProgressToServer(authToken, progress)}
            onLogout={handleLogout}
          />
        )}

        {view === 'roadmap' && (
          <RoadmapView
            progress={progress}
            onChangeLevel={handleChangeLevel}
            onTrainCategory={handleTrainCategory}
            onStartPlacement={() => setShowPlacement(true)}
            onOpenPractice={() => {
              setView('practice');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenBook={() => {
              setView('curriculum');
              setActiveLessonId(null);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onResetProgress={handleResetProgress}
          />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 mt-12">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div>
            SchachZ · {tr('Angemeldet als', 'Signed in as')} {authUser.displayName}
            {authUser.teamName ? ` · ${authUser.teamName}` : ''}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setView(item.id);
                  if (item.id !== 'curriculum') setActiveLessonId(null);
                }}
                className="hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                {lang === 'en' ? item.labelEn : item.labelDe}
              </button>
            ))}
          </div>
        </div>
      </footer>

      {/* Ergonomic Mobile Fixed Bottom Tab Bar */}
      <nav
        aria-label={tr('Mobile Hauptnavigation', 'Mobile main navigation')}
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 h-14"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setView(item.id);
                if (item.id !== 'curriculum') {
                  setActiveLessonId(null);
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors cursor-pointer ${
                isActive
                  ? 'text-[#0F5132] dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {renderMobileIcon(item.id)}
              <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
                {lang === 'en' ? item.shortEn : item.shortDe}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Adaptive Placement Test Modal */}
      {showPlacement && (
        <PlacementTestModal
          boardTheme={progress.boardTheme}
          soundEnabled={progress.soundEnabled}
          onComplete={handlePlacementComplete}
          onClose={() => setShowPlacement(false)}
        />
      )}

      {/* Offline PWA Banner */}
      <OfflineIndicator />
    </div>
  );
}
