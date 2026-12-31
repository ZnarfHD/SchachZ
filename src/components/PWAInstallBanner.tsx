import React, { useState } from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ variant?: 'compact' | 'card' }> = ({ variant = 'compact' }) => {
  const { tr } = useLanguage();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = () => {
    if (isInstallable) {
      install().catch(() => {});
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      {variant === 'card' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-[#0F5132]/10 dark:bg-emerald-500/15 text-[#0F5132] dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {tr(
                  'SchachZ als App auf Handy oder PC installieren',
                  'Install SchachZ on your phone or computer'
                )}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                {tr(
                  'Startet im Vollbild wie eine normale App. Alle Lektionen und das Training funktionieren auch offline.',
                  'Runs full-screen like a native app. Lessons and training also work offline.'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClick}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold text-white bg-[#0F5132] hover:bg-[#0B3E26] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {isInstallable
              ? tr('Jetzt installieren', 'Install now')
              : isIOS
              ? tr('Auf iPhone installieren', 'Install on iPhone')
              : tr('Installations-Anleitung', 'Install guide')}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F5132] dark:text-emerald-400 bg-[#0F5132]/10 dark:bg-emerald-500/15 hover:bg-[#0F5132]/15 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          {tr('App installieren', 'Install app')}
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label={tr('App installieren', 'Install app')}
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl space-y-4">
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              {isIOS
                ? tr('Auf iPhone / iPad installieren', 'Install on iPhone / iPad')
                : tr('SchachZ als App installieren', 'Install SchachZ as an app')}
            </h3>
            {isIOS ? (
              <ol className="text-sm text-slate-700 dark:text-slate-300 space-y-2 list-decimal list-inside leading-relaxed">
                <li>
                  {tr(
                    'Tippe unten in Safari auf das Teilen-Symbol (Quadrat mit Pfeil nach oben).',
                    'Tap the Share icon at the bottom of Safari (square with an upward arrow).'
                  )}
                </li>
                <li>
                  {tr(
                    'Scrolle nach unten und tippe auf „Zum Home-Bildschirm“.',
                    'Scroll down and tap "Add to Home Screen".'
                  )}
                </li>
                <li>
                  {tr(
                    'Bestätige oben rechts mit „Hinzufügen“.',
                    'Confirm by tapping "Add" in the top right.'
                  )}
                </li>
              </ol>
            ) : (
              <ol className="text-sm text-slate-700 dark:text-slate-300 space-y-2 list-decimal list-inside leading-relaxed">
                <li>
                  {tr(
                    'Öffne SchachZ in Chrome, Edge oder Samsung Internet (auf Android oder Desktop).',
                    'Open SchachZ in Chrome, Edge, or Samsung Internet (Android or desktop).'
                  )}
                </li>
                <li>
                  {tr(
                    'Tippe im Browser-Menü auf „App installieren“ bzw. „Zum Startbildschirm zufügen“.',
                    'Open the browser menu and select "Install app" or "Add to Home Screen".'
                  )}
                </li>
                <li>
                  {tr(
                    'Danach läuft SchachZ im Vollbild ohne Browserleiste und auch offline unterwegs.',
                    'SchachZ will then launch full-screen and keep working offline.'
                  )}
                </li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-lg bg-[#0F5132] hover:bg-[#0B3E26] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {tr('Verstanden', 'Got it')}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const { tr } = useLanguage();
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-800 border border-slate-700 text-white px-3.5 py-2 text-xs font-medium shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      <span>
        {tr(
          'Offline-Modus aktiv: Lektionen & Training bleiben verfügbar',
          'Offline mode: lessons & training remain available'
        )}
      </span>
    </div>
  );
};
