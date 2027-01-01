import React, { useMemo, useState } from 'react';
import { ArrowRight, Award, CheckCircle2, Download, Gauge, Lock, RotateCcw } from 'lucide-react';
import { CHESS_LESSONS } from '../content/curriculum';
import { Language, useLanguage } from '../hooks/useLanguage';
import { SkillLevel, TacticCategory, UserProgress } from '../types/chess';
import { ACHIEVEMENTS, getRankInfo } from '../utils/gamification';
import { categoryLabel, skillLevelLabel } from '../utils/notation';
import { getDueReviewCount } from '../utils/storage';
import { PWAInstallButton } from './PWAInstallBanner';

interface RoadmapViewProps {
  progress: UserProgress;
  onChangeLevel: (level: SkillLevel) => void;
  onTrainCategory: (category: TacticCategory | 'due') => void;
  onStartPlacement: () => void;
  onOpenPractice: () => void;
  onOpenBook: () => void;
  onResetProgress: () => void;
}

type StudyWeek = { week: string; focus: string; daily: string; target: string };

const STUDY_PLANS: Record<Language, Record<SkillLevel, StudyWeek[]>> = {
  de: {
    beginner: [
      {
        week: 'Woche 1',
        focus: 'Band 0 & 1: Figurenzüge, S-S-W & Sonderregeln',
        daily: '10 Min. Band 0/1 Kapitel · 5 Min. Koordinaten-Sprint · 5 Min. Treppenmatt gegen Engine',
        target: 'Regelsicherheit, keine ungedeckten Figuren mehr übersehen',
      },
      {
        week: 'Woche 2',
        focus: 'Band 2: Gabel, Fesselung & Spieß üben',
        daily: '15 Min. Taktik-Motive im Trainer · 1 Übungspartie auf Stufe 1 mit Patzer-Warnung',
        target: 'Taktische Grundmotive im Spiel schnell erkennen',
      },
      {
        week: 'Woche 3',
        focus: 'Band 3: Die 3 goldenen Eröffnungsregeln',
        daily: 'Zentrum, Entwicklung, Rochade & Schäfermatt abwehren · 3-Min Taktik-Sprint täglich',
        target: 'Sicher ohne Eröffnungsfehler ins Mittelspiel kommen',
      },
      {
        week: 'Woche 4',
        focus: 'Wiederholungen & Grundendspiele',
        daily: 'Fällige Wiederholungen lösen · König & Dame gegen König ohne Patt beherrschen',
        target: 'Solides Niveau um 950-1100 Elo erreichen',
      },
    ],
    intermediate: [
      {
        week: 'Woche 1',
        focus: 'Band 3 & 4: Eröffnungsfallen & klassische Mattbilder',
        daily: '15 Min. Mattbilder (Ersticktes Matt, Anastasia, Morphys Opern-Matt) + Wiederholungen',
        target: '2- und 3-zügige Mattkombinationen sauber vorausberechnen',
      },
      {
        week: 'Woche 2',
        focus: 'Taktik-Schärfung: Abzug, Ablenkung & Taktik-Sprint',
        daily: '15 Min. Taktik (1050-1550 Elo) + 1 Partie Italienisch gegen Stufe 3',
        target: 'Kandidatenzüge nach der Checkliste sauber prüfen',
      },
      {
        week: 'Woche 3',
        focus: 'Band 5: Bauernendspiele (Opposition & Quadratregel)',
        daily: 'Opposition, Durchbruch & Réti-Studie · Bauernendspiel-Drill gegen Stufe 4 gewinnen',
        target: 'Gewonnene Endspiele sicher nach Hause bringen',
      },
      {
        week: 'Woche 4',
        focus: 'Band 6 Einstieg: Vorposten & 7. Reihe',
        daily: 'Isolani-Training mit Bewertungsbalken · Alle bisherigen Bände wiederholen',
        target: 'Stabiler Sprung Richtung 1450-1600 Elo',
      },
    ],
    club: [
      {
        week: 'Woche 1',
        focus: 'Band 5: Lucena, Philidor & Unterverwandlung',
        daily: 'Endspiel-Kapitel ohne Hinweis lösen · König & Turm sowie Bauernendspiel drillen',
        target: 'Endspieltechnik auch unter Zeitdruck abrufen',
      },
      {
        week: 'Woche 2',
        focus: 'Band 6: Nimzowitsch-Strategie & Isolani-Blockade',
        daily: 'Strategie-Kapitel + Isolani-Mittelspiel gegen Engine Stufe 4-5 ausspielen',
        target: 'Planvolles Positionsspiel mit Prophylaxe',
      },
      {
        week: 'Woche 3',
        focus: 'Rechentiefe: Zwischenzüge & Doppelschach',
        daily: 'Schwere Aufgaben (ab 1550 Elo) komplett im Kopf rechnen + 3-Min Taktik-Sprint',
        target: 'Fehlerquote bei scharfen Kombinationen deutlich senken',
      },
      {
        week: 'Woche 4',
        focus: `Wiederholungs-Zyklus aller ${CHESS_LESSONS.length} Lehrbuch-Stellungen`,
        daily: `Alle ${CHESS_LESSONS.length} Schlüsselstellungen zügig und fehlerfrei wiederholen + Partien Stufe 5`,
        target: 'Hohe taktische Wachsamkeit und sicheres Vereinsniveau (1800+ Elo)',
      },
    ],
  },
  en: {
    beginner: [
      {
        week: 'Week 1',
        focus: 'Vol. 0 & 1: Piece moves, basic mates & special rules',
        daily: '10 min Vol. 0/1 chapters · 5 min Coordinate Sprint · 5 min Ladder Mate vs engine',
        target: 'Know all rules cold and stop leaving pieces undefended',
      },
      {
        week: 'Week 2',
        focus: 'Vol. 2: Forks, pins & skewers',
        daily: '15 min tactical motifs · 1 practice game at Level 1 with blunder alerts',
        target: 'Spot core tactical motifs quickly during games',
      },
      {
        week: 'Week 3',
        focus: 'Vol. 3: The 3 golden opening principles',
        daily: 'Center, development, castling & defending Scholar Mate · daily 3-min Tactics Rush',
        target: 'Reach the middlegame safely without opening traps',
      },
      {
        week: 'Week 4',
        focus: 'Spaced repetition & basic endgames',
        daily: 'Clear due reviews · master King & Queen vs King without stalemate',
        target: 'Build a solid ~950-1100 Elo foundation',
      },
    ],
    intermediate: [
      {
        week: 'Week 1',
        focus: 'Vol. 3 & 4: Opening traps & classic checkmate patterns',
        daily: '15 min mate patterns (Smothered, Anastasia, Opera Mate) + spaced reviews',
        target: 'Calculate 2- and 3-move checkmates cleanly',
      },
      {
        week: 'Week 2',
        focus: 'Tactical sharpness: discovered attacks, deflection & rush',
        daily: '15 min tactics (1050-1550 Elo) + 1 Italian Game practice vs Level 3',
        target: 'Check candidate moves cleanly with the checklist',
      },
      {
        week: 'Week 3',
        focus: 'Vol. 5: Pawn endgames (opposition & rule of the square)',
        daily: 'Opposition, breakthrough & Reti study · win the pawn endgame drill vs Level 4',
        target: 'Convert winning endgames reliably',
      },
      {
        week: 'Week 4',
        focus: 'Vol. 6 intro: outposts & 7th rank',
        daily: 'IQP training with evaluation bar · review previous volumes',
        target: 'Push steadily toward 1450-1600 Elo',
      },
    ],
    club: [
      {
        week: 'Week 1',
        focus: 'Vol. 5: Lucena, Philidor & underpromotion',
        daily: 'Solve endgame chapters without hints · drill rook and pawn endgames',
        target: 'Execute endgame technique under time pressure',
      },
      {
        week: 'Week 2',
        focus: 'Vol. 6: Nimzowitsch strategy & IQP blockade',
        daily: 'Strategy chapters + play the IQP middlegame against engine Level 4-5',
        target: 'Planned positional play with prophylaxis',
      },
      {
        week: 'Week 3',
        focus: 'Calculation depth: zwischenzug & double check',
        daily: 'Calculate 1550+ Elo puzzles fully in your head + 3-min Tactics Rush',
        target: 'Cut mistakes in sharp tactical positions',
      },
      {
        week: 'Week 4',
        focus: `Full review cycle across all ${CHESS_LESSONS.length} textbook positions`,
        daily: `Repeat all ${CHESS_LESSONS.length} key positions quickly and accurately + Level 5 games`,
        target: 'Strong tactical alertness and club-level play (1800+ Elo)',
      },
    ],
  },
};

export const RoadmapView: React.FC<RoadmapViewProps> = ({
  progress,
  onChangeLevel,
  onTrainCategory,
  onStartPlacement,
  onOpenPractice,
  onOpenBook,
  onResetProgress,
}) => {
  const { lang, tr } = useLanguage();
  const [confirmReset, setConfirmReset] = useState(false);

  const solvedCount = CHESS_LESSONS.filter((l) => progress.records[l.id]?.solved).length;
  const dueCount = getDueReviewCount(progress);
  const rankInfo = getRankInfo(progress.xp, lang);

  const categoryStats = useMemo(() => {
    const map = new Map<TacticCategory, { total: number; solved: number; mistakes: number }>();
    for (const lesson of CHESS_LESSONS) {
      const entry = map.get(lesson.category) || { total: 0, solved: 0, mistakes: 0 };
      entry.total += 1;
      const rec = progress.records[lesson.id];
      if (rec?.solved) entry.solved += 1;
      if (rec?.mistakes) entry.mistakes += rec.mistakes;
      map.set(lesson.category, entry);
    }
    return Array.from(map.entries()).map(([category, stats]) => ({
      category,
      ...stats,
      pct: Math.round((stats.solved / stats.total) * 100),
    }));
  }, [progress.records]);

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(progress, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `schachz-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const history = progress.eloHistory.length >= 2 ? progress.eloHistory : [progress.elo, progress.elo];
  const minElo = Math.min(...history) - 30;
  const maxElo = Math.max(...history) + 30;
  const range = Math.max(60, maxElo - minElo);
  const sparkPoints = history
    .map((val, idx) => {
      const x = (idx / Math.max(1, history.length - 1)) * 280 + 10;
      const y = 70 - ((val - minElo) / range) * 56;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const activePlan = STUDY_PLANS[lang][progress.skillLevel];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl font-semibold text-slate-900 dark:text-slate-100">
            {tr('Lernpfad, Erfolge & Fortschritt', 'Roadmap, Achievements & Progress')}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            {tr(
              'Dein Überblick mit dynamischer Elo-Berechnung, 10 freischaltbaren Erfolgen und einem klaren 4-Wochen-Plan.',
              'Your overview with dynamic Elo tracking, 10 unlockable achievements, and a clear 4-week study plan.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onStartPlacement}
            className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 text-xs font-semibold text-[#0F5132] dark:text-emerald-400 bg-[#0F5132]/10 dark:bg-emerald-500/15 hover:bg-[#0F5132]/15 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Gauge className="w-3.5 h-3.5" />
            {tr('Elo-Einstufungstest', 'Elo Placement Test')}
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {tr('Fortschritt exportieren', 'Export progress')}
          </button>
        </div>
      </div>

      {/* 4-Column Metric Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {tr('Trainings-Elo', 'Training Elo')}
          </div>
          <div className="font-mono tabular-nums text-3xl font-semibold text-slate-900 dark:text-slate-100 mt-1.5">
            {progress.elo}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {skillLevelLabel(progress.skillLevel, lang)}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {tr('Rang & XP', 'Rank & XP')}
          </div>
          <div className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100 mt-1.5">
            {rankInfo.current.displayTitle}
          </div>
          <div className="text-xs font-mono tabular-nums text-[#0F5132] dark:text-emerald-400 mt-1">
            {progress.xp} XP · {tr('Stufe', 'Level')} {rankInfo.current.level}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {tr('Lehrbuch-Kapitel', 'Study chapters')}
          </div>
          <div className="font-mono tabular-nums text-3xl font-semibold text-slate-900 dark:text-slate-100 mt-1.5">
            {solvedCount}{' '}
            <span className="text-base font-normal text-slate-400">/ {CHESS_LESSONS.length}</span>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {tr('Sprint-Rekord', 'Rush best')}: {progress.rushBestScore} ·{' '}
            {tr('Koordinaten', 'Coords')}: {progress.coordBestScore}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {tr('Fällige Wiederholungen', 'Due reviews')}
            </div>
            <div className="font-mono tabular-nums text-3xl font-semibold text-slate-900 dark:text-slate-100 mt-1.5">
              {dueCount}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onTrainCategory('due')}
            className="text-left text-xs font-medium text-[#0F5132] dark:text-emerald-400 hover:underline underline-offset-2 mt-1 cursor-pointer"
          >
            {tr('Wiederholung starten →', 'Start review →')}
          </button>
        </div>
      </div>

      {/* Achievements Section */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
              {tr('Meilenstein-Erfolge', 'Achievements')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
              {tr(
                `${progress.unlockedAchievements.length} von ${ACHIEVEMENTS.length} freigeschaltet`,
                `${progress.unlockedAchievements.length} of ${ACHIEVEMENTS.length} unlocked`
              )}
            </p>
          </div>
          <Award className="w-5 h-5 text-[#0F5132] dark:text-emerald-400" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {ACHIEVEMENTS.map((ach) => {
            const unlocked = progress.unlockedAchievements.includes(ach.id);
            return (
              <div
                key={ach.id}
                className={`rounded-lg border p-3.5 flex flex-col justify-between gap-2 ${
                  unlocked
                    ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/55 dark:bg-emerald-950/35'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {lang === 'en' ? ach.titleEn : ach.title}
                  </span>
                  {unlocked ? (
                    <CheckCircle2 className="w-4 h-4 text-[#0F5132] dark:text-emerald-400 shrink-0" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  )}
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                  {lang === 'en' ? ach.descriptionEn : ach.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4-Week Study Plan */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
              {tr('4-Wochen-Lernplan (20 Minuten pro Tag)', '4-Week Study Plan (20 minutes a day)')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              {tr(
                'Angepasst an deine Spielstärke. Du kannst die Stufe jederzeit wechseln.',
                'Tailored to your playing strength. Switch levels anytime.'
              )}
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(
              [
                { id: 'beginner', label: tr('Einsteiger', 'Beginner') },
                { id: 'intermediate', label: tr('Fortgeschritten', 'Intermediate') },
                { id: 'club', label: tr('Vereinsspieler', 'Club Player') },
              ] as const
            ).map((lvl) => (
              <button
                key={lvl.id}
                type="button"
                onClick={() => onChangeLevel(lvl.id)}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  progress.skillLevel === lvl.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {lvl.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activePlan.map((step, index) => (
            <div
              key={step.week}
              className="rounded-lg border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-3 bg-[#F6F7F9]/60 dark:bg-slate-950/60"
            >
              <div className="space-y-1.5">
                <div className="text-xs font-mono text-[#0F5132] dark:text-emerald-400 font-semibold">
                  0{index + 1}. {step.week}
                </div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  {step.focus}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {step.daily}
                </p>
              </div>
              <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {tr('Ziel: ', 'Goal: ')}
                </span>
                {step.target}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onOpenBook}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 text-xs font-semibold text-white bg-[#0F5132] hover:bg-[#0B3E26] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {tr('Lehrbuch-Kapitel öffnen', 'Open study chapters')}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onOpenPractice}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {tr('Endspiel-Drill starten', 'Start endgame drill')}
          </button>
        </div>
      </section>

      {/* Bottom Split: Motif Mastery Table + Elo Curve */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              {tr('Fortschritt nach Schach-Motiven', 'Progress by chess motif')}
            </h2>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {categoryStats.map((row) => (
              <div
                key={row.category}
                className="px-6 py-3.5 flex items-center justify-between gap-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {categoryLabel(row.category, lang)}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {row.solved}/{row.total} {tr('gelöst', 'solved')} ({row.pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0F5132] dark:bg-emerald-500 rounded-full transition-all duration-300"
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onTrainCategory(row.category)}
                  className="text-xs font-medium text-[#0F5132] dark:text-emerald-400 hover:underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {tr('Trainieren', 'Train')}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                {tr('Elo-Entwicklung', 'Elo progression')}
              </h2>
              <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                {tr(`Letzte ${history.length} Einträge`, `Last ${history.length} entries`)}
              </span>
            </div>
            <svg
              viewBox="0 0 300 84"
              className="w-full h-24 overflow-visible"
              role="img"
              aria-label={tr('Elo Verlaufskurve', 'Elo history chart')}
            >
              <line x1="10" y1="14" x2="290" y2="14" stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeDasharray="3 3" />
              <line x1="10" y1="42" x2="290" y2="42" stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeDasharray="3 3" />
              <line x1="10" y1="70" x2="290" y2="70" stroke="currentColor" className="text-slate-200 dark:text-slate-800" />
              <polyline
                fill="none"
                stroke="#10B981"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={sparkPoints}
              />
            </svg>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {tr(
                'Am Anfang passt sich deine Elo schnell an dein Niveau an und wird mit jeder gelösten Aufgabe stabiler.',
                'Your Elo adjusts quickly at first to match your level and stabilizes as you solve more puzzles.'
              )}
            </p>
          </div>

          <PWAInstallButton variant="card" />

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {tr('Lernfortschritt & Konto', 'Progress & Account')}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {tr(
                'Dein Fortschritt wird automatisch in deinem Konto gespeichert, damit du auf jedem Gerät direkt weitermachen kannst.',
                'Your progress is saved automatically to your account so you can pick up on any device.'
              )}
            </p>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400 hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {tr('Lernfortschritt zurücksetzen', 'Reset learning progress')}
              </button>
            ) : (
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer"
                >
                  {tr('Wirklich zurücksetzen', 'Confirm reset')}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-md cursor-pointer"
                >
                  {tr('Abbrechen', 'Cancel')}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
