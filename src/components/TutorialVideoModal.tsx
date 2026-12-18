import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { ArrowRight, PlayCircle, Sparkles, Subtitles, X } from 'lucide-react';

// Paste your own YouTube embed URL (e.g. 'https://www.youtube-nocookie.com/embed/VIDEO_ID?rel=0')
// or leave '/tutorial.mp4' to play the built-in 2-minute Qalbi OS walkthrough video.
export const TUTORIAL_VIDEO_URL = '/tutorial.mp4';

const TUTORIAL_VIDEO_SEEN_KEY = 'hikmora_tutorial_video_seen_v1';

interface TutorialVideoContextValue {
  openVideo: () => void;
  closeVideo: () => void;
}

const TutorialVideoContext = createContext<TutorialVideoContextValue>({
  openVideo: () => {},
  closeVideo: () => {},
});

export const useTutorialVideo = () => useContext(TutorialVideoContext);

function isYouTubeEmbedUrl(url: string): boolean {
  const trimmed = url.trim().toLowerCase();
  return (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://')
  ) && (trimmed.includes('youtube') || trimmed.includes('youtu.be') || trimmed.includes('vimeo'));
}

function safeMarkSeen() {
  try {
    localStorage.setItem(TUTORIAL_VIDEO_SEEN_KEY, '1');
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export const TutorialVideoProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const isDirectBazaar =
        params.get('view')?.toLowerCase() === 'bazaartrust' ||
        window.location.hash.toLowerCase() === '#bazaartrust';
      if (isDirectBazaar) return;
      const seen = localStorage.getItem(TUTORIAL_VIDEO_SEEN_KEY);
      if (!seen) {
        const timer = window.setTimeout(() => setIsOpen(true), 350);
        return () => window.clearTimeout(timer);
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  const openVideo = useCallback(() => {
    setIsOpen(true);
  }, []);

  const closeVideo = useCallback((rememberDismissal = true) => {
    if (rememberDismissal) {
      safeMarkSeen();
    }
    setIsOpen(false);
  }, []);

  return (
    <TutorialVideoContext.Provider
      value={{ openVideo, closeVideo: () => closeVideo(true) }}
    >
      {children}
      {isOpen && (
        <TutorialVideoModal
          onSkipForever={() => closeVideo(true)}
          onGetStarted={() => closeVideo(true)}
        />
      )}
    </TutorialVideoContext.Provider>
  );
};

export const TutorialVideoHeaderLink: React.FC<{
  className?: string;
}> = ({ className = '' }) => {
  const { openVideo } = useTutorialVideo();
  return (
    <button
      type="button"
      onClick={openVideo}
      aria-label="Watch Qalbi OS Tutorial Video"
      title="Tutorial Video"
      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap min-h-[40px] cursor-pointer ${className}`}
    >
      <PlayCircle className="w-4 h-4 text-amber-300 shrink-0" />
      <span className="hidden sm:inline">Tutorial Video</span>
      <span className="sm:hidden">Video</span>
    </button>
  );
};

const TutorialVideoModal: React.FC<{
  onSkipForever: () => void;
  onGetStarted: () => void;
}> = ({ onSkipForever, onGetStarted }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onSkipForever();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onSkipForever]);

  const useIframe = isYouTubeEmbedUrl(TUTORIAL_VIDEO_URL);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="hikmora-tutorial-video-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/65 backdrop-blur-xs"
    >
      <div className="w-full max-w-4xl bg-[#FAF8F5] dark:bg-[#042F2E] border-2 border-[#065F46] dark:border-[#F59E0B] rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Crisp Emerald Header */}
        <div className="bg-[#065F46] dark:bg-[#064E3B] text-white px-5 py-4 border-b border-[#D97706]/60 dark:border-[#F59E0B]/40 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-amber-300/40 flex items-center justify-center shrink-0">
              <PlayCircle className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2
                id="hikmora-tutorial-video-title"
                className="font-display text-lg sm:text-xl font-semibold tracking-tight truncate"
              >
                How Qalbi OS Works (2 Min Walkthrough)
              </h2>
              <p className="text-xs text-emerald-100 truncate">
                Wisdom for Excellence · Student Academics, Maktabat al-Hikmah &amp; Parent Shield
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSkipForever}
            aria-label="Close tutorial video"
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Video Body + 2-Line Summary Card */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto">
          {/* Responsive 16:9 Player */}
          <div className="aspect-video w-full rounded-2xl overflow-hidden border-2 border-[#065F46]/30 dark:border-[#F59E0B]/40 bg-[#042F2E] shadow-sm">
            {useIframe ? (
              <iframe
                src={TUTORIAL_VIDEO_URL}
                title="How Qalbi OS Works — 2 Minute Walkthrough"
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <video
                src={TUTORIAL_VIDEO_URL}
                controls
                playsInline
                preload="metadata"
                className="w-full h-full object-contain bg-[#042F2E]"
              >
                Your browser does not support embedded MP4 playback.
              </video>
            )}
          </div>

          {/* Language Note / Subtitles 2-Line Summary Card */}
          <div className="rounded-2xl bg-white dark:bg-[#064E3B] border border-[rgba(6,95,70,0.16)] dark:border-[#F59E0B]/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 text-xs sm:text-sm text-[#1C1917] dark:text-[#F8FAFC]">
              <p className="font-semibold text-[#065F46] dark:text-[#F59E0B] inline-flex items-center gap-1.5">
                <Subtitles className="w-4 h-4 shrink-0" />
                Quick Start &amp; Multilingual Guide (English · Telugu · Urdu · Hindi)
              </p>
              <p className="text-slate-600 dark:text-emerald-100/90 leading-relaxed">
                Choose <strong>I am a Student</strong> or <strong>I am a Parent</strong> on the home screen to pair your family with a 4-digit Parent PIN, and open the <strong>Maktabat al-Hikmah</strong> tab anytime for offline Quran, Hadith, and Duas.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onSkipForever}
                className="px-4 py-2.5 rounded-xl border border-[rgba(6,95,70,0.2)] dark:border-[#F59E0B]/30 bg-[#FAF8F5] dark:bg-[#042F2E] text-xs sm:text-sm font-medium text-slate-700 dark:text-emerald-100 hover:bg-stone-100 dark:hover:bg-[#064E3B] min-h-[42px] cursor-pointer transition-colors"
              >
                Don&apos;t show again
              </button>
              <button
                type="button"
                onClick={onGetStarted}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:text-slate-950 text-white text-xs sm:text-sm font-semibold min-h-[42px] cursor-pointer shadow-xs transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                Get Started Now
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
