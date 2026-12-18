import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Headphones,
  Loader2,
  Share2,
  Square,
  Volume2,
} from 'lucide-react';
import { PARENT_TRANSLATIONS } from '../lib/i18n';
import { parseApiJson } from '../lib/imageUtils';
import {
  getParentVoiceLabel,
  getSavedParentVoice,
  PARENT_VOICE_OPTIONS,
  playAudioPayload,
  preparePlayableAudio,
  saveParentVoice,
  speakNaturalBrowserVoice,
  stopAllBrowserSpeech,
  type ActiveAudioHandle,
  type ParentVoiceId,
} from '../lib/speechAudio';
import type {
  ExamPlan,
  FamilyDoc,
  FamilyEvent,
  ParentContentAlert,
  SupportedLanguage,
  ToolkitState,
} from '../lib/types';

interface SundayReportCardProps {
  family: FamilyDoc;
  language: SupportedLanguage;
  events: FamilyEvent[];
  examPlans: ExamPlan[];
  toolkit: ToolkitState;
  contentAlerts?: ParentContentAlert[];
  voiceName?: ParentVoiceId;
  onVoiceChange?: (voice: ParentVoiceId) => void;
}

export const SundayReportCard: React.FC<SundayReportCardProps> = ({
  family,
  language,
  events,
  examPlans,
  toolkit,
  contentAlerts = [],
  voiceName,
  onVoiceChange,
}) => {
  const [voiceState, setVoiceState] = useState<'idle' | 'loading' | 'playing'>(
    'idle'
  );
  const [localVoice, setLocalVoice] = useState<ParentVoiceId>(() =>
    getSavedParentVoice()
  );
  const [spokenScript, setSpokenScript] = useState('');
  const [voiceNotice, setVoiceNotice] = useState('');
  const [copiedSummary, setCopiedSummary] = useState(false);

  const activeVoice: ParentVoiceId = voiceName ?? localVoice;

  const activeAudioRef = useRef<ActiveAudioHandle | null>(null);
  const sundayAudioCacheRef = useRef<
    Map<string, { script: string; audioBase64: string; mimeType: string }>
  >(new Map());
  const playSeqRef = useRef(0);
  const copy = PARENT_TRANSLATIONS[language] || PARENT_TRANSLATIONS.en;

  const stopAudio = useCallback(() => {
    playSeqRef.current += 1;
    if (activeAudioRef.current) {
      activeAudioRef.current.stop();
      activeAudioRef.current = null;
    }
    stopAllBrowserSpeech();
    setVoiceState('idle');
  }, []);

  useEffect(() => () => stopAudio(), [stopAudio]);

  const weeklyStats = useMemo(() => {
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const weekEvents = events.filter((ev) => {
      const ms = ev.createdAt?.toMillis?.();
      return !ms || ms >= sevenDaysAgo;
    });

    const masteredSet = new Set<string>();
    for (const plan of examPlans) {
      if (plan.quizPassed) {
        masteredSet.add(`${plan.subject}: ${plan.examTitle}`);
      }
    }
    if (family.homeworkStatus === 'UNLOCKED_PASSED' && family.homeworkTopic) {
      masteredSet.add(`${family.homeworkSubject}: ${family.homeworkTopic}`);
    }
    for (const ev of weekEvents) {
      if (ev.type === 'focus_session_completed' || ev.type === 'study_session') {
        const match = ev.title.match(/\(([^)]+)\)/);
        if (match?.[1]) masteredSet.add(match[1]);
      }
    }

    const weakSet = new Set<string>(family.homeworkMissedConcepts || []);
    for (const plan of examPlans) {
      if (plan.quizScore >= 0 && !plan.quizPassed) {
        weakSet.add(`${plan.subject} (${plan.quizScore}%)`);
      }
    }

    const prayersWeekEvents = weekEvents.filter(
      (ev) => ev.type === 'prayer_completed'
    ).length;
    const prayersLoggedWeek = Math.max(
      prayersWeekEvents,
      family.prayersCompletedToday || 0
    );

    const studyMinutesFromEvents = weekEvents
      .filter(
        (ev) =>
          ev.type === 'study_session' || ev.type === 'focus_session_completed'
      )
      .reduce((acc, ev) => acc + (ev.minutesAdded || 0), 0);

    const totalMinutesWeek = Math.max(
      studyMinutesFromEvents,
      family.studyMinutesToday || 0
    );
    const focusHoursWeek = Number((totalMinutesWeek / 60).toFixed(1));

    const distractionAlertsCount = weekEvents.filter(
      (ev) => ev.type === 'focus_distraction_alert'
    ).length;

    const weekContentAlerts = contentAlerts.filter((a) => {
      const ms = new Date(a.timestamp).getTime();
      return !ms || ms >= sevenDaysAgo;
    });
    const contentAlertsCount = weekContentAlerts.length;
    const contentAlertHighlights = weekContentAlerts
      .slice(0, 3)
      .map((a) => `${a.alertType}: ${a.queryOrTitle}`);

    const prayerDays = new Set<string>();
    for (const ev of weekEvents) {
      if (ev.type === 'prayer_completed' && ev.createdAt?.toDate) {
        const d = ev.createdAt.toDate();
        const localKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        prayerDays.add(localKey);
      }
    }
    const salahStreakDays = Math.max(
      prayerDays.size,
      toolkit.barakahDaysCompleted.length,
      family.prayersCompletedToday > 0 ? 1 : 0
    );

    return {
      topicsMastered: Array.from(masteredSet).slice(0, 5),
      weakChapters: Array.from(weakSet).slice(0, 4),
      salahStreakDays,
      prayersLoggedWeek,
      focusHoursWeek,
      totalMinutesWeek,
      distractionAlertsCount,
      contentAlertsCount,
      contentAlertHighlights,
      barakahDaysCount: toolkit.barakahDaysCompleted.length,
    };
  }, [contentAlerts, events, examPlans, family, toolkit.barakahDaysCompleted.length]);

  const whatsAppText = useMemo(() => {
    const student = family.studentName || 'Student';
    const masteredText = weeklyStats.topicsMastered.length
      ? weeklyStats.topicsMastered.join(', ')
      : 'Daily guided AI Tutor & Quran sessions';
    const weakText = weeklyStats.weakChapters.length
      ? weeklyStats.weakChapters.join(', ')
      : 'None flagged this week';
    const guardHighlightText = weeklyStats.contentAlertHighlights.length
      ? ` (${weeklyStats.contentAlertHighlights.join(' | ')})`
      : '';

    if (language === 'te') {
      return [
        `*కల్బీ ఓఎస్ వారపు ఆదివారం నివేదిక*`,
        `విద్యార్థి: ${student} (${family.studentClass || 'Classes 6–12'})`,
        ``,
        `• *నేర్చుకున్న అంశాలు:* ${masteredText}`,
        `• *పునశ్చరణ అవసరం:* ${weakText}`,
        `• *నమాజ్ & బరకా స్ట్రీక్:* ${weeklyStats.salahStreakDays} రోజులు (${weeklyStats.prayersLoggedWeek} నమాజులు)`,
        `• *ఫోకస్ చదువు:* ${weeklyStats.focusHoursWeek} గంటలు (${weeklyStats.totalMinutesWeek} నిమిషాలు)`,
        `• *డిస్ట్రాక్షన్ & కంటెంట్ అలర్ట్‌లు:* ${weeklyStats.distractionAlertsCount} ట్యాబ్ · ${weeklyStats.contentAlertsCount} కంటెంట్ గార్డ్${guardHighlightText}`,
        ``,
        `Qalbi OS ద్వారా పంపబడింది`,
      ].join('\n');
    }
    if (language === 'ur') {
      return [
        `*قلبی او ایس ہفتہ وار سنڈے رپورٹ کارڈ*`,
        `طالب علم: ${student} (${family.studentClass || 'Classes 6–12'})`,
        ``,
        `• *مکمل کردہ موضوعات:* ${masteredText}`,
        `• *دہرائی کے لیے:* ${weakText}`,
        `• *نماز اور برکہ تسلسل:* ${weeklyStats.salahStreakDays} دن (${weeklyStats.prayersLoggedWeek} نمازیں)`,
        `• *فوکس اسٹڈی:* ${weeklyStats.focusHoursWeek} گھنٹے (${weeklyStats.totalMinutesWeek} منٹ)`,
        `• *توجہ اور مواد کے الرٹس:* ${weeklyStats.distractionAlertsCount} ٹیب · ${weeklyStats.contentAlertsCount} مواد گارڈ${guardHighlightText}`,
        ``,
        `Qalbi OS — Wisdom for Excellence`,
      ].join('\n');
    }
    if (language === 'hi') {
      return [
        `*क़ल्बी ओएस साप्ताहिक संडे रिपोर्ट कार्ड*`,
        `छात्र: ${student} (${family.studentClass || 'Classes 6–12'})`,
        ``,
        `• *मज़बूत विषय:* ${masteredText}`,
        `• *दोहराव योग्य अध्याय:* ${weakText}`,
        `• *नमाज़ व बरका स्ट्रीक:* ${weeklyStats.salahStreakDays} दिन (${weeklyStats.prayersLoggedWeek} नमाज़ें)`,
        `• *फोकस पढ़ाई:* ${weeklyStats.focusHoursWeek} घंटे (${weeklyStats.totalMinutesWeek} मिनट)`,
        `• *ध्यान व सामग्री अलर्ट:* ${weeklyStats.distractionAlertsCount} टैब · ${weeklyStats.contentAlertsCount} सामग्री गार्ड${guardHighlightText}`,
        ``,
        `Qalbi OS — Wisdom for Excellence`,
      ].join('\n');
    }

    return [
      `*Qalbi OS Weekly Sunday Report Card*`,
      `Student: ${student} (${family.studentClass || 'Classes 6–12'})`,
      ``,
      `• *Topics Mastered:* ${masteredText}`,
      `• *Needs Revision:* ${weakText}`,
      `• *Salah & Barakah Streak:* ${weeklyStats.salahStreakDays} days (${weeklyStats.prayersLoggedWeek} prayers logged)`,
      `• *Focus Timer Study:* ${weeklyStats.focusHoursWeek} hrs (${weeklyStats.totalMinutesWeek} min)`,
      `• *Distraction & Content Guard Alerts:* ${weeklyStats.distractionAlertsCount} tab switches · ${weeklyStats.contentAlertsCount} content alerts${guardHighlightText}`,
      ``,
      `Sent with Qalbi OS — Wisdom for Excellence`,
    ].join('\n');
  }, [family.studentClass, family.studentName, language, weeklyStats]);

  const whatsAppHref = useMemo(
    () => `https://wa.me/?text=${encodeURIComponent(whatsAppText)}`,
    [whatsAppText]
  );

  const speakFallback = useCallback(
    (text: string, notice?: string) => {
      if (notice) setVoiceNotice(notice);
      void speakNaturalBrowserVoice({
        text,
        locale: copy.speechLocale,
        voiceId: activeVoice,
        onStart: () => setVoiceState('playing'),
        onEnd: () => setVoiceState('idle'),
        onError: () => setVoiceState('idle'),
      });
    },
    [activeVoice, copy.speechLocale]
  );

  const handleSelectVoice = (next: ParentVoiceId) => {
    stopAudio();
    setVoiceNotice('');
    setLocalVoice(next);
    saveParentVoice(next);
    onVoiceChange?.(next);
  };

  const handlePlaySummary = async () => {
    if (voiceState === 'playing' || voiceState === 'loading') {
      stopAudio();
      return;
    }

    // Unlock audio element synchronously inside gesture before awaiting network/cache
    const unlockedAudio = preparePlayableAudio();
    const seq = ++playSeqRef.current;
    setVoiceNotice('');
    setVoiceState('loading');

    const cacheKey = `${language}:${activeVoice}:${whatsAppText}`;

    const startWavPlayback = async (
      audioBase64: string,
      mimeType: string | null | undefined,
      script: string
    ) => {
      if (playSeqRef.current !== seq) return;
      const handle = await playAudioPayload({
        unlockedAudio,
        audioBase64,
        mimeType,
        onPlay: () => {
          if (playSeqRef.current === seq) {
            setVoiceState('playing');
          }
        },
        onEnded: () => {
          if (playSeqRef.current === seq) {
            activeAudioRef.current = null;
            setVoiceState('idle');
          }
        },
        onError: () => {
          if (playSeqRef.current !== seq) return;
          activeAudioRef.current = null;
          speakFallback(script, 'Switched to natural device voice fallback.');
        },
      });
      if (playSeqRef.current === seq) {
        activeAudioRef.current = handle;
      } else {
        handle.stop();
      }
    };

    const cached = sundayAudioCacheRef.current.get(cacheKey);
    if (cached) {
      setSpokenScript(cached.script);
      await startWavPlayback(cached.audioBase64, cached.mimeType, cached.script);
      return;
    }

    try {
      const res = await fetch('/api/report/sunday-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language,
          voiceName: activeVoice,
          parentName: family.parentName,
          studentName: family.studentName || 'your child',
          studentClass: family.studentClass || 'Class 8',
          ...weeklyStats,
        }),
      });
      const data = await parseApiJson<{
        script?: string;
        audioBase64?: string | null;
        mimeType?: string | null;
        ttsError?: string | null;
      }>(res, 'Could not generate Sunday summary.');

      if (playSeqRef.current !== seq) return;

      const script = data.script || whatsAppText;
      setSpokenScript(script);

      if (data.audioBase64) {
        if (sundayAudioCacheRef.current.size >= 16) {
          const oldest = sundayAudioCacheRef.current.keys().next().value;
          if (oldest) sundayAudioCacheRef.current.delete(oldest);
        }
        sundayAudioCacheRef.current.set(cacheKey, {
          script,
          audioBase64: data.audioBase64,
          mimeType: data.mimeType || 'audio/wav',
        });
        await startWavPlayback(data.audioBase64, data.mimeType, script);
      } else {
        speakFallback(
          script,
          data.ttsError || 'Switched to natural device voice fallback.'
        );
      }
    } catch {
      if (playSeqRef.current !== seq) return;
      speakFallback(
        whatsAppText,
        'Studio voice busy — using natural device voice.'
      );
    }
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(whatsAppText);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <section className="bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 p-6 sm:p-7 shadow-sm space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#D97706] dark:text-[#F59E0B]">
            Weekly 7-Day Digest · {copy.nativeLabel} Audio &amp; Family Share
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-slate-900 dark:text-[#F8FAFC] mt-0.5">
            Weekly &ldquo;Sunday Report Card&rdquo;
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FAF8F5] dark:bg-[#042F2E] border border-stone-200 dark:border-[#F59E0B]/30 min-h-[44px]">
            <Headphones className="w-4 h-4 text-[#065F46] dark:text-[#F59E0B] shrink-0" />
            <select
              aria-label="Select Sunday report voice"
              value={activeVoice}
              onChange={(e) =>
                handleSelectVoice(e.target.value as ParentVoiceId)
              }
              className="bg-transparent text-xs font-semibold text-slate-800 dark:text-[#F8FAFC] focus:outline-none cursor-pointer"
            >
              {PARENT_VOICE_OPTIONS.map((v) => (
                <option
                  key={v.id}
                  value={v.id}
                  className="bg-white dark:bg-[#042F2E] text-slate-900 dark:text-[#F8FAFC]"
                >
                  {v.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={voiceState === 'loading'}
            onClick={() => void handlePlaySummary()}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer ${
              voiceState === 'playing'
                ? 'bg-red-600 hover:bg-red-700 text-white'
                : 'bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:text-slate-950 text-white'
            }`}
          >
            {voiceState === 'loading' ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Preparing Audio...
              </>
            ) : voiceState === 'playing' ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" />
                Stop 60s Audio
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4" />
                Play 60-Second Spoken Summary ({copy.nativeLabel})
              </>
            )}
          </button>

          <a
            href={whatsAppHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-[#042F2E] hover:bg-emerald-100 border border-emerald-300 dark:border-[#F59E0B]/35 text-[#065F46] dark:text-[#F59E0B] text-xs sm:text-sm font-semibold min-h-[44px]"
          >
            <Share2 className="w-4 h-4" />
            Share to WhatsApp
          </a>

          <button
            type="button"
            onClick={() => void handleCopyText()}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-stone-100 dark:bg-[#042F2E] border border-stone-200 dark:border-emerald-800 text-xs font-semibold text-slate-700 dark:text-emerald-100 min-h-[44px] cursor-pointer"
          >
            {copiedSummary ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#065F46] dark:text-[#F59E0B]" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy Card
              </>
            )}
          </button>
        </div>
      </div>

      {/* 5-Metric Sunday Summary Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="p-4 rounded-2xl bg-[#FAF8F5] dark:bg-[#042F2E] border border-stone-200 dark:border-[#F59E0B]/20">
          <p className="text-[11px] font-semibold text-[#065F46] dark:text-[#F59E0B]">
            Topics Mastered
          </p>
          <p className="text-xs text-slate-800 dark:text-[#F8FAFC] font-medium mt-1.5 leading-relaxed">
            {weeklyStats.topicsMastered.length > 0
              ? weeklyStats.topicsMastered.join(' · ')
              : 'Steady daily AI Tutor & Quran sessions'}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#FAF8F5] dark:bg-[#042F2E] border border-stone-200 dark:border-[#F59E0B]/20">
          <p className="text-[11px] font-semibold text-[#D97706] dark:text-[#F59E0B]">
            Needs Revision
          </p>
          <p className="text-xs text-slate-800 dark:text-[#F8FAFC] font-medium mt-1.5 leading-relaxed">
            {weeklyStats.weakChapters.length > 0
              ? weeklyStats.weakChapters.join(' · ')
              : 'No weak chapters flagged'}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#FAF8F5] dark:bg-[#042F2E] border border-stone-200 dark:border-[#F59E0B]/20">
          <p className="text-[11px] font-semibold text-slate-600 dark:text-emerald-200/80">
            Salah &amp; Barakah Streak
          </p>
          <p className="font-mono text-2xl font-bold text-[#D97706] dark:text-[#F59E0B] tabular-nums mt-1">
            {weeklyStats.salahStreakDays}d
          </p>
          <p className="text-[11px] text-slate-500 dark:text-emerald-200/75 tabular-nums">
            {weeklyStats.prayersLoggedWeek} prayers logged
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#FAF8F5] dark:bg-[#042F2E] border border-stone-200 dark:border-[#F59E0B]/20">
          <p className="text-[11px] font-semibold text-slate-600 dark:text-emerald-200/80">
            Focus Timer Hours
          </p>
          <p className="font-mono text-2xl font-bold text-[#065F46] dark:text-[#F59E0B] tabular-nums mt-1">
            {weeklyStats.focusHoursWeek}h
          </p>
          <p className="text-[11px] text-slate-500 dark:text-emerald-200/75 tabular-nums">
            {weeklyStats.totalMinutesWeek} total min
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#FAF8F5] dark:bg-[#042F2E] border border-stone-200 dark:border-[#F59E0B]/20">
          <p className="text-[11px] font-semibold text-slate-600 dark:text-emerald-200/80">
            Safety &amp; Focus Alerts
          </p>
          <p
            className={`font-mono text-2xl font-bold tabular-nums mt-1 ${
              weeklyStats.distractionAlertsCount + weeklyStats.contentAlertsCount > 0
                ? 'text-red-700 dark:text-red-300'
                : 'text-[#065F46] dark:text-emerald-300'
            }`}
          >
            {weeklyStats.contentAlertsCount + weeklyStats.distractionAlertsCount}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-emerald-200/75 tabular-nums">
            {weeklyStats.contentAlertsCount} content · {weeklyStats.distractionAlertsCount} focus
          </p>
        </div>
      </div>

      {voiceNotice && (
        <p className="text-xs text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-[#042F2E] border border-amber-200 dark:border-[#F59E0B]/30 rounded-xl px-3.5 py-2">
          {voiceNotice}
        </p>
      )}

      {spokenScript && (
        <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-[#042F2E] border border-emerald-200 dark:border-[#F59E0B]/30">
          <p className="text-[11px] font-semibold text-[#065F46] dark:text-[#F59E0B] mb-1">
            Spoken Sunday Summary ({copy.nativeLabel} · {getParentVoiceLabel(activeVoice)})
          </p>
          <p className="text-xs sm:text-sm text-slate-800 dark:text-emerald-100 leading-relaxed">
            &ldquo;{spokenScript}&rdquo;
          </p>
        </div>
      )}
    </section>
  );
};

