import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Share,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../lib/usePWAInstall';

export const PWAInstallButton: React.FC<{
  variant?: 'header' | 'hero' | 'surface';
}> = ({ variant = 'header' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={
          variant === 'hero'
            ? 'inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-[#D97706] hover:bg-amber-600 text-white text-sm font-semibold transition-all shadow-sm min-h-[52px] cursor-pointer whitespace-nowrap'
            : 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#D97706] hover:bg-amber-600 text-white text-xs font-semibold transition-colors whitespace-nowrap min-h-[40px] cursor-pointer shadow-2xs'
        }
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Install Qalbi OS</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === 'hero'
              ? 'inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-white dark:bg-[#064E3B] border border-[rgba(6,95,70,0.2)] dark:border-[#F59E0B]/30 text-[#065F46] dark:text-[#F8FAFC] text-sm font-semibold hover:bg-emerald-50 transition-all shadow-sm min-h-[52px] cursor-pointer whitespace-nowrap'
              : variant === 'surface'
                ? 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-[#064E3B] border border-stone-300 dark:border-emerald-700 text-[#065F46] dark:text-emerald-100 text-xs font-semibold hover:border-[#065F46] transition-colors whitespace-nowrap min-h-[40px] cursor-pointer'
                : 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-semibold transition-colors whitespace-nowrap min-h-[40px] cursor-pointer'
          }
        >
          <Smartphone
            className={`w-3.5 h-3.5 shrink-0 ${
              variant === 'surface' ? 'text-[#D97706] dark:text-amber-300' : 'text-amber-300'
            }`}
          />
          <span>Install Qalbi OS</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
            <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#064E3B] border border-[rgba(6,95,70,0.18)] dark:border-[#F59E0B]/30 p-6 shadow-xl text-slate-900 dark:text-[#F8FAFC] space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/pwa-192x192.png"
                    alt="Qalbi OS icon"
                    className="w-11 h-11 rounded-2xl border border-amber-400/40"
                  />
                  <div>
                    <h3 className="font-display text-lg font-semibold">
                      Install Qalbi OS on iOS
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-emerald-200">
                      Full-screen app experience
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close iOS install instructions"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <ol className="space-y-2.5 text-sm text-slate-700 dark:text-emerald-100 list-decimal pl-5">
                <li>
                  Tap the{' '}
                  <span className="inline-flex items-center gap-1 font-semibold text-[#065F46] dark:text-[#F59E0B]">
                    <Share className="w-3.5 h-3.5" /> Share
                  </span>{' '}
                  button in Safari’s toolbar.
                </li>
                <li>
                  Scroll down and tap{' '}
                  <strong className="text-[#065F46] dark:text-[#F59E0B]">
                    Add to Home Screen
                  </strong>
                  .
                </li>
                <li>Tap Add to launch Qalbi OS offline-ready from your home screen.</li>
              </ol>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-xl bg-[#065F46] dark:bg-[#F59E0B] text-white dark:text-slate-950 text-sm font-semibold min-h-[42px]"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-[#D97706] px-3.5 py-2 text-xs font-semibold text-white shadow-lg border border-amber-300/40"
    >
      <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
      <span>Offline Mode · Maktabat al-Hikmah Cached Data Active</span>
    </div>
  );
};

export const StoreReadinessButton: React.FC<{
  compact?: boolean;
}> = ({ compact = false }) => {
  const [open, setOpen] = useState(false);

  const checklist = [
    {
      label: 'Web App Manifest & Standalone Display',
      detail: 'Configured at /manifest.json as Qalbi OS with #065F46 theme, #FAF8F5 splash, and standalone mode',
    },
    {
      label: 'Store & Adaptive Icons (192px, 512px, Maskable & 180px iOS)',
      detail: 'Full-bleed PNG icon assets hosted in /public with separate any and maskable entries',
    },
    {
      label: 'Offline Service Worker + IndexedDB Quran/Hadith/Duas Cache',
      detail: 'Lightweight /sw.js app-shell caching that safely passes Firebase & API traffic through',
    },
    {
      label: 'Play Store TWA Asset Links & Public Privacy Policy',
      detail: 'Hosted at /.well-known/assetlinks.json and /privacy-policy.html',
    },
  ];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-emerald-200 hover:text-[#065F46] dark:hover:text-[#F59E0B] underline-offset-4 hover:underline cursor-pointer'
            : 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-medium text-emerald-100 cursor-pointer whitespace-nowrap'
        }
      >
        <ShieldCheck className="w-3.5 h-3.5 text-[#D97706] dark:text-[#F59E0B]" />
        <span>Play Store / App Store &amp; Privacy</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#064E3B] border border-[rgba(6,95,70,0.18)] dark:border-[#F59E0B]/30 p-6 shadow-xl text-slate-900 dark:text-[#F8FAFC] space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="Qalbi OS App Icon"
                  className="w-12 h-12 rounded-2xl border border-amber-400/40 shrink-0"
                />
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#D97706] dark:text-[#F59E0B]">
                    Store Release &amp; Compliance
                  </p>
                  <h3 className="font-display text-xl font-semibold">
                    Google Play Store &amp; Apple App Store
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close store launch readiness dialog"
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              {checklist.map((item) => (
                <div
                  key={item.label}
                  className="p-3.5 rounded-2xl bg-stone-50 dark:bg-[#042F2E]/80 border border-stone-200/80 dark:border-emerald-800 flex items-start gap-2.5"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#065F46] dark:text-emerald-300 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold">{item.label}</p>
                    <p className="text-[11px] text-slate-600 dark:text-emerald-200/80 mt-0.5">
                      {item.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-4 rounded-2xl bg-amber-50/80 dark:bg-[#042F2E] border border-amber-200 dark:border-[#F59E0B]/30 text-xs space-y-1.5">
              <p className="font-semibold text-amber-950 dark:text-[#F59E0B]">
                Next Publishing Steps After Deployment:
              </p>
              <p className="text-slate-700 dark:text-emerald-100 leading-relaxed">
                1. Deploy your live production HTTPS URL (e.g., Cloud Run / Firebase Hosting).
                <br />
                2. For <strong>Google Play Store</strong>, package your live URL using{' '}
                <strong>PWABuilder</strong> or <strong>Bubblewrap TWA</strong> (package ID{' '}
                <code className="font-mono">com.qalbios.app</code>) and paste your Play App Signing
                SHA-256 fingerprint into <code className="font-mono">/.well-known/assetlinks.json</code>.
                <br />
                3. For <strong>Apple App Store</strong>, wrap the built <code className="font-mono">dist/</code> bundle
                in <strong>Capacitor iOS</strong> (or PWABuilder iOS) and submit via Xcode / TestFlight using{' '}
                <code className="font-mono">/privacy-policy.html</code> as your Privacy Policy URL.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <a
                href="/privacy-policy.html"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#065F46] dark:text-[#F59E0B] hover:underline"
              >
                Open Public Privacy Policy
                <ExternalLink className="w-3.5 h-3.5" />
              </a>

              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-5 py-2.5 rounded-xl bg-[#065F46] dark:bg-[#F59E0B] text-white dark:text-slate-950 text-xs font-semibold min-h-[40px]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
