import React, { useEffect, useState } from 'react';
import { BookOpen, RefreshCw, Sparkles, X } from 'lucide-react';
import { LIBRARY_LANGUAGE_INFO, type LibraryLanguage } from '../data/islamicLibrarySeed';
import { formatReadableError, parseApiJson } from '../lib/imageUtils';

export interface VerseContextTarget {
  surahNumber: number;
  surahNameEnglish: string;
  surahNameArabic: string;
  ayahNumber: number;
  arabicText: string;
  translationText: string;
}

interface VerseContextDrawerProps {
  verse: VerseContextTarget | null;
  language: LibraryLanguage;
  onClose: () => void;
}

interface VocabularyItem {
  arabic?: string;
  transliteration?: string;
  meaning?: string;
}

interface ExplainVersePayload {
  summary: string;
  historicalContext: string;
  keyVocabulary: Array<string | VocabularyItem>;
  practicalReflection: string;
}

export const VerseContextDrawer: React.FC<VerseContextDrawerProps> = ({
  verse,
  language,
  onClose,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<ExplainVersePayload | null>(null);

  const fetchExplanation = async (target: VerseContextTarget) => {
    setLoading(true);
    setError('');
    setData(null);
    try {
      const res = await fetch('/api/library/explain-verse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          surahNumber: target.surahNumber,
          surahName: target.surahNameEnglish,
          ayahNumber: target.ayahNumber,
          arabicText: target.arabicText,
          translationText: target.translationText,
          language,
        }),
      });
      const json = await parseApiJson<ExplainVersePayload>(
        res,
        'Could not load verse context.'
      );
      if (!json.summary) {
        throw new Error('Could not load verse context.');
      }
      setData(json);
    } catch (err) {
      setError(
        formatReadableError(
          err,
          'Unable to explain verse context right now (check connection).'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (verse) {
      void fetchExplanation(verse);
    }
  }, [verse?.surahNumber, verse?.ayahNumber, language]);

  if (!verse) return null;

  const langInfo = LIBRARY_LANGUAGE_INFO[language];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`AI Context for ${verse.surahNameEnglish} ${verse.surahNumber}:${verse.ayahNumber}`}
    >
      <div className="w-full max-w-lg h-full bg-white dark:bg-[#064E3B] border-l border-[rgba(6,95,70,0.14)] dark:border-amber-500/30 shadow-2xl flex flex-col overflow-hidden">
        {/* Drawer Header */}
        <div className="bg-[#065F46] dark:bg-[#042F2E] islamic-lattice-header text-white px-6 py-5 flex items-start justify-between gap-4 border-b border-white/10 dark:border-amber-500/25">
          <div>
            <p className="text-xs font-semibold text-amber-300 inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Qalbi OS AI Study Tutor · Tafsir &amp; Context
            </p>
            <h2 className="font-display text-xl font-semibold mt-0.5">
              Surah {verse.surahNameEnglish} ({verse.surahNumber}:{verse.ayahNumber})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close context drawer"
            className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Quoted Verse */}
          <div className="p-4 rounded-2xl bg-[#FAF8F5] dark:bg-[#042F2E] border border-[rgba(6,95,70,0.14)] dark:border-amber-500/25 space-y-3">
            {verse.arabicText && (
              <p
                dir="rtl"
                className="font-arabic text-2xl text-right leading-[2.1] text-slate-900 dark:text-[#F8FAFC]"
              >
                {verse.arabicText}
              </p>
            )}
            <p
              dir={langInfo.dir}
              className={`text-sm leading-relaxed text-slate-700 dark:text-emerald-100 ${
                langInfo.dir === 'rtl' ? 'text-right font-arabic' : ''
              }`}
            >
              {verse.translationText}
            </p>
          </div>

          {loading && (
            <div className="py-10 text-center space-y-3">
              <RefreshCw className="w-6 h-6 text-[#065F46] dark:text-[#F59E0B] animate-spin mx-auto" />
              <p className="text-sm font-medium text-slate-600 dark:text-emerald-100">
                Preparing age-appropriate Tafsir context &amp; vocabulary in{' '}
                {langInfo.label}...
              </p>
            </div>
          )}

          {error && (
            <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-500/30 space-y-3">
              <p className="text-xs sm:text-sm text-red-700 dark:text-red-200">
                {error}
              </p>
              <button
                type="button"
                onClick={() => void fetchExplanation(verse)}
                className="px-4 py-2 rounded-xl bg-[#065F46] text-white text-xs font-semibold min-h-[38px]"
              >
                Try Again
              </button>
            </div>
          )}

          {data && !loading && (
            <div
              dir={langInfo.dir}
              className={`space-y-4 ${langInfo.dir === 'rtl' ? 'text-right' : ''}`}
            >
              <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-[#042F2E] border border-emerald-200/80 dark:border-amber-500/25 space-y-1.5">
                <p className="text-xs font-semibold text-[#065F46] dark:text-[#F59E0B]">
                  Core Meaning &amp; Lesson
                </p>
                <p className="text-sm leading-relaxed text-slate-800 dark:text-[#F8FAFC]">
                  {data.summary}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#FAF8F5] dark:bg-[#042F2E] border border-[rgba(6,95,70,0.14)] dark:border-amber-500/25 space-y-1.5">
                <p className="text-xs font-semibold text-[#D97706] dark:text-[#F59E0B]">
                  Historical &amp; Surah Context
                </p>
                <p className="text-sm leading-relaxed text-slate-800 dark:text-emerald-100">
                  {data.historicalContext}
                </p>
              </div>

              {data.keyVocabulary && data.keyVocabulary.length > 0 && (
                <div className="p-4 rounded-2xl bg-[#FAF8F5] dark:bg-[#042F2E] border border-[rgba(6,95,70,0.14)] dark:border-amber-500/25 space-y-2">
                  <p className="text-xs font-semibold text-[#065F46] dark:text-[#F59E0B] flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5" />
                    Key Arabic Vocabulary
                  </p>
                  <ul className="space-y-2 text-sm text-slate-800 dark:text-emerald-100">
                    {data.keyVocabulary.map((term, idx) => {
                      if (typeof term === 'string') {
                        return (
                          <li key={idx} className="leading-relaxed">
                            • {term}
                          </li>
                        );
                      }
                      return (
                        <li
                          key={idx}
                          className="leading-relaxed flex flex-wrap items-baseline gap-x-2 gap-y-0.5"
                        >
                          {term.arabic && (
                            <span
                              dir="rtl"
                              className="font-arabic text-base font-semibold text-[#065F46] dark:text-[#F59E0B]"
                            >
                              {term.arabic}
                            </span>
                          )}
                          {term.transliteration && (
                            <span className="text-xs font-medium italic text-slate-500 dark:text-emerald-200/80">
                              ({term.transliteration})
                            </span>
                          )}
                          {term.meaning && (
                            <span>— {term.meaning}</span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-[#042F2E] border border-amber-200/80 dark:border-amber-500/30 space-y-1.5">
                <p className="text-xs font-semibold text-[#D97706] dark:text-[#F59E0B]">
                  Practical Student Reflection
                </p>
                <p className="text-sm leading-relaxed text-slate-800 dark:text-[#F8FAFC]">
                  {data.practicalReflection}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
