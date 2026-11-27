import React from 'react';
import { CheckCircle2, Clock, Moon, PauseCircle } from 'lucide-react';
import {
  format12Hour,
  PRAYER_ORDER,
  type NextPrayerInfo,
} from '../lib/prayerUtils';
import type {
  PrayerName,
  PrayerTimingsData,
} from '../lib/types';

interface PrayerTimesWidgetProps {
  studentCity: string;
  prayerData: PrayerTimingsData | null;
  prayerError: string;
  countdown: NextPrayerInfo | null;
  prayersLoggedNames: string[];
  autoPauseEnabled: boolean;
  onToggleAutoPause: (next: boolean) => void;
  onStartSalahPause: (prayerName: string) => void;
}

export const PrayerTimesWidget: React.FC<PrayerTimesWidgetProps> = ({
  studentCity,
  prayerData,
  prayerError,
  countdown,
  prayersLoggedNames,
  autoPauseEnabled,
  onToggleAutoPause,
  onStartSalahPause,
}) => {
  const activeWindowPrayer = countdown?.activeWindowPrayer || null;
  const activeNotYetLogged =
    activeWindowPrayer && !prayersLoggedNames.includes(activeWindowPrayer);

  // Compute progress percentage toward next prayer (assuming max 6-hour interval)
  const countdownProgress = countdown
    ? Math.max(
        6,
        Math.min(
          100,
          Math.round(
            (1 - Math.min(countdown.secondsRemaining, 6 * 3600) / (6 * 3600)) *
              100
          )
        )
      )
    : 0;

  return (
    <section className="bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 p-6 shadow-sm space-y-4 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#D97706] dark:text-[#F59E0B]">
            Salah &amp; Mindful Breaks · {studentCity}
          </p>
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-[#F8FAFC] mt-0.5">
            Prayer Times &amp; Salah Pause
          </h2>
          {prayerData?.hijriDate && (
            <p className="text-[11px] text-slate-500 dark:text-emerald-200/80 mt-0.5">
              {prayerData.hijriDate} · {prayerData.readableDate}
            </p>
          )}
        </div>
        <Moon className="w-5 h-5 text-[#065F46] dark:text-[#F59E0B] shrink-0 mt-0.5" />
      </div>

      {/* Live Next Salah Countdown Card */}
      <div
        className={`p-4 rounded-2xl border space-y-2.5 ${
          activeNotYetLogged
            ? 'bg-emerald-950 dark:bg-[#042F2E] text-white border-emerald-900 dark:border-[#F59E0B]/30'
            : 'bg-emerald-50/60 dark:bg-[#042F2E]/85 text-slate-900 dark:text-[#F8FAFC] border-emerald-200/80 dark:border-[#F59E0B]/25'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p
              className={`text-[11px] font-semibold ${
                activeNotYetLogged ? 'text-amber-300' : 'text-[#065F46] dark:text-[#F59E0B]'
              }`}
            >
              {activeNotYetLogged
                ? `Active 15-Min Salah Window · ${activeWindowPrayer}`
                : countdown
                  ? `Next Prayer · ${countdown.nextPrayer} (${countdown.nextTimeLabel})`
                  : 'Loading Live Timings'}
            </p>
            <p className="font-mono text-2xl font-bold tabular-nums mt-0.5">
              {countdown
                ? activeNotYetLogged
                  ? 'Time for Salah'
                  : countdown.countdownText
                : prayerError || '--:--:--'}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onStartSalahPause(
                activeWindowPrayer || countdown?.nextPrayer || 'Dhuhr'
              )
            }
            className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors min-h-[40px] ${
              activeNotYetLogged
                ? 'bg-[#D97706] hover:bg-amber-600 text-white'
                : 'bg-[#065F46] hover:bg-emerald-900 text-white'
            }`}
          >
            <PauseCircle className="w-4 h-4" />
            Pause Now
          </button>
        </div>

        {countdown && !activeNotYetLogged && (
          <div className="w-full h-1.5 rounded-full bg-emerald-200/60 overflow-hidden">
            <div
              className="h-full bg-[#065F46] rounded-full transition-all"
              style={{ width: `${countdownProgress}%` }}
            />
          </div>
        )}

        {/* Auto Salah Pause Toggle */}
        <div
          className={`flex items-center justify-between pt-2 border-t text-xs ${
            activeNotYetLogged
              ? 'border-white/15 text-emerald-100'
              : 'border-emerald-200/70 dark:border-emerald-800 text-slate-700 dark:text-emerald-100'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#D97706]" />
            Auto-overlay at prayer time (15-min break)
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={autoPauseEnabled}
            onClick={() => onToggleAutoPause(!autoPauseEnabled)}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 ${
              autoPauseEnabled ? 'bg-[#065F46]' : 'bg-stone-300'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                autoPauseEnabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </div>

      {/* 5 Daily Prayers Schedule */}
      <div className="space-y-1.5">
        {PRAYER_ORDER.map((p: PrayerName) => {
          const done = prayersLoggedNames.includes(p);
          const isNext = countdown?.nextPrayer === p;
          const isActiveWindow = activeWindowPrayer === p;
          const timeStr = prayerData?.timings?.[p]
            ? format12Hour(prayerData.timings[p])
            : '--:--';

          return (
            <div
              key={p}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs transition-colors ${
                done
                  ? 'bg-emerald-50/70 dark:bg-[#042F2E]/70 text-[#065F46] dark:text-emerald-300'
                  : isActiveWindow
                    ? 'bg-amber-100/80 dark:bg-[#F59E0B]/20 text-amber-950 dark:text-amber-200 font-semibold'
                    : isNext
                      ? 'bg-amber-50/70 dark:bg-[#F59E0B]/10 text-amber-950 dark:text-amber-100 font-semibold'
                      : 'bg-stone-50 dark:bg-[#042F2E]/50 text-slate-700 dark:text-emerald-100'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <CheckCircle2
                  className={`w-4 h-4 ${
                    done ? 'text-[#065F46] dark:text-emerald-300' : 'text-stone-300 dark:text-emerald-700'
                  }`}
                />
                <span>{p}</span>
                {isActiveWindow && !done && (
                  <span className="text-[11px] text-[#D97706] dark:text-[#F59E0B] font-semibold">
                    · Active
                  </span>
                )}
                {isNext && !isActiveWindow && !done && (
                  <span className="text-[11px] text-[#D97706] dark:text-[#F59E0B] font-medium">
                    · Next
                  </span>
                )}
              </span>

              <div className="flex items-center gap-3">
                <span className="font-mono tabular-nums">{timeStr}</span>
                {!done ? (
                  <button
                    type="button"
                    onClick={() => onStartSalahPause(p)}
                    className="text-[11px] font-semibold text-[#065F46] dark:text-[#F59E0B] hover:underline min-h-[28px]"
                  >
                    Pray
                  </button>
                ) : (
                  <span className="text-[11px] font-medium text-[#065F46] dark:text-emerald-300">
                    Done
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
