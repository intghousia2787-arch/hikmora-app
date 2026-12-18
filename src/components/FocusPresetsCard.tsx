import React from 'react';
import { BookOpenCheck, CalendarHeart, Compass, Moon } from 'lucide-react';
import { useCompanion } from '../lib/companionContext';
import { COMPANION_UI, formatTemplate } from '../lib/companionI18n';
import type { FocusPresetsState } from '../lib/types';

interface FocusPresetsCardProps {
  className?: string;
}

export const FocusPresetsCard: React.FC<FocusPresetsCardProps> = ({ className = '' }) => {
  const { presets, togglePreset, prayersToday, language } = useCompanion();
  const ui = COMPANION_UI[language];
  const isRtl = language === 'ur';
  const isFriday = new Date().getDay() === 5;

  const items: {
    key: keyof FocusPresetsState;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
  }[] = [
    {
      key: 'salahFocus',
      title: ui.presetSalahTitle,
      subtitle: formatTemplate(ui.presetSalahSub, { count: prayersToday }),
      icon: <Compass className="w-5 h-5 text-emerald-700 dark:text-amber-300" />,
    },
    {
      key: 'jummahMode',
      title: ui.presetJummahTitle,
      subtitle: isFriday && presets.jummahMode ? ui.presetJummahActive : ui.presetJummahSub,
      icon: <CalendarHeart className="w-5 h-5 text-emerald-700 dark:text-amber-300" />,
    },
    {
      key: 'tahajjudCalm',
      title: ui.presetTahajjudTitle,
      subtitle: ui.presetTahajjudSub,
      icon: <Moon className="w-5 h-5 text-emerald-700 dark:text-amber-300" />,
    },
    {
      key: 'studyLock',
      title: ui.presetStudyTitle,
      subtitle: presets.studyLock ? ui.presetStudyLocked : ui.presetStudySub,
      icon: <BookOpenCheck className="w-5 h-5 text-emerald-700 dark:text-amber-300" />,
    },
  ];

  return (
    <section
      dir={isRtl ? 'rtl' : 'ltr'}
      className={`qalbi-sand-card rounded-[24px] p-5 sm:p-6 space-y-4 ${className}`}
    >
      <div className="space-y-1">
        <h3 className="font-display text-lg sm:text-xl font-bold text-stone-900 dark:text-amber-50">
          {ui.presetsTitle}
        </h3>
        <p className="text-xs sm:text-sm text-stone-600 dark:text-emerald-100/75">
          {ui.presetsSubtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {items.map((item) => {
          const checked = presets[item.key];
          return (
            <div
              key={item.key}
              className={`rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 transition-colors border ${
                checked
                  ? 'bg-white/90 dark:bg-emerald-950/80 border-emerald-700/25 dark:border-amber-400/35'
                  : 'qalbi-sand-subtle'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-800/10 dark:bg-amber-400/10 flex items-center justify-center shrink-0">
                  {item.icon}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-stone-900 dark:text-amber-50 truncate">
                    {item.title}
                  </p>
                  <p className="text-xs text-stone-600 dark:text-emerald-100/75 truncate tabular-nums">
                    {item.subtitle}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={checked}
                aria-label={item.title}
                onClick={() => togglePreset(item.key)}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-700/40 cursor-pointer ${
                  checked ? 'bg-[#065F46] dark:bg-amber-500' : 'bg-stone-400/45 dark:bg-emerald-900'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transform transition-transform ${
                    checked
                      ? isRtl
                        ? '-translate-x-6'
                        : 'translate-x-6'
                      : isRtl
                        ? '-translate-x-1'
                        : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
};
