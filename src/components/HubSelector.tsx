import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  LayoutGrid,
  LogIn,
  LogOut,
  Settings,
  ShieldCheck,
  Store,
  UserCircle2,
  X,
} from 'lucide-react';
import { CompanionAvatar } from './CompanionAvatar';
import { useCompanion } from '../lib/companionContext';
import {
  COMPANION_LANG_OPTIONS,
  formatTemplate,
  type CompanionLang,
} from '../lib/companionI18n';
import { ThemeToggleButton } from '../lib/theme';

export type HubKey = 'safety' | 'directory' | 'library';
export type ActiveHub = 'hub' | HubKey;

export const LAST_HUB_STORAGE_KEY = 'qalbi_last_hub';

export function readLastHub(): HubKey | null {
  try {
    const raw = localStorage.getItem(LAST_HUB_STORAGE_KEY);
    if (raw === 'safety' || raw === 'directory' || raw === 'library') {
      return raw;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveLastHub(hub: HubKey): void {
  try {
    localStorage.setItem(LAST_HUB_STORAGE_KEY, hub);
  } catch {
    // Ignore storage quota or restricted iframe errors
  }
}

interface HubCopy {
  greeting: string;
  subtitle: string;
  lastUsed: string;
  switchSpace: string;
  signOut: string;
  signIn: string;
  settingsLabel: string;
  appearanceLabel: string;
  companionLabel: string;
  renamePlaceholder: string;
  saveLabel: string;
  accountLabel: string;
  guestLabel: string;
  roleParent: string;
  roleStudent: string;
  safetyTitle: string;
  safetySubtitle: string;
  safetyAction: string;
  directoryTitle: string;
  directorySubtitle: string;
  directoryAction: string;
  libraryTitle: string;
  librarySubtitle: string;
  libraryAction: string;
  tabSafety: string;
  tabDirectory: string;
  tabLibrary: string;
}

const HUB_I18N: Record<CompanionLang, HubCopy> = {
  en: {
    greeting: 'Assalamu Alaikum · {name} is here with you',
    subtitle: "Choose where you'd like to begin",
    lastUsed: 'Last Used',
    switchSpace: 'Switch Space',
    signOut: 'Sign Out',
    signIn: 'Sign In / Family Account',
    settingsLabel: 'Settings & Profile',
    appearanceLabel: 'Theme',
    companionLabel: 'Companion Name',
    renamePlaceholder: 'Haya',
    saveLabel: 'Save',
    accountLabel: 'Account',
    guestLabel: 'Browsing as Guest',
    roleParent: 'Parent',
    roleStudent: 'Student',
    safetyTitle: 'Safety',
    safetySubtitle:
      'Parental alerts, Safe Video Vault, Salah & Focus Lock, {name} Companion, and Prayer Pause.',
    safetyAction: 'Open Safety',
    directoryTitle: 'Khidmat Hub',
    directorySubtitle:
      'Chittoor local directory — verified shops, barbers, autos, clinics, 1-tap Call/WhatsApp/Maps & appointments.',
    directoryAction: 'Open Khidmat Hub',
    libraryTitle: 'Library',
    librarySubtitle:
      'Maktabat al-Hikmah, offline Quran, study guides, AI Tutor & photo homework checker.',
    libraryAction: 'Open Library',
    tabSafety: 'Safety',
    tabDirectory: 'Khidmat Hub',
    tabLibrary: 'Library',
  },
  te: {
    greeting: 'అస్సలాము అలైకుమ్ · {name} మీతోనే ఉంది',
    subtitle: 'మీరు ఎక్కడ ప్రారంభించాలనుకుంటున్నారో ఎంచుకోండి',
    lastUsed: 'చివరిగా వాడినది',
    switchSpace: 'విభాగం మార్చండి',
    signOut: 'సైన్ అవుట్',
    signIn: 'సైన్ ఇన్ / ఫ్యామిలీ ఖాతా',
    settingsLabel: 'సెట్టింగులు & ప్రొఫైల్',
    appearanceLabel: 'థీమ్',
    companionLabel: 'సహచరి పేరు',
    renamePlaceholder: 'Haya',
    saveLabel: 'సేవ్',
    accountLabel: 'ఖాతా',
    guestLabel: 'అతిథిగా చూస్తున్నారు',
    roleParent: 'తల్లిదండ్రులు',
    roleStudent: 'విద్యార్థి',
    safetyTitle: 'Safety',
    safetySubtitle:
      'పేరెంట్ అలర్ట్స్, సేఫ్ వీడియో వాల్ట్, సలాహ్ & ఫోకస్ లాక్, {name} కంపానియన్ మరియు ప్రార్థన విరామం.',
    safetyAction: 'Open Safety',
    directoryTitle: 'Khidmat Hub',
    directorySubtitle:
      'చిత్తూరు లోకల్ డైరెక్టరీ — నమ్మకమైన షాపులు, బార్బర్లు, ఆటోలు, క్లినిక్‌లు, 1-ట్యాప్ కాల్/వాట్సాప్/మ్యాప్స్.',
    directoryAction: 'Open Khidmat Hub',
    libraryTitle: 'Library',
    librarySubtitle:
      'మక్తబత్ అల్-హిక్మా, ఆఫ్‌లైన్ ఖురాన్, స్టడీ గైడ్‌లు, AI ట్యూటర్ & ఫోటో హోమ్‌వర్క్ చెకర్.',
    libraryAction: 'Open Library',
    tabSafety: 'సేఫ్టీ',
    tabDirectory: 'Khidmat Hub',
    tabLibrary: 'లైబ్రరీ',
  },
  ur: {
    greeting: 'السلام علیکم · {name} آپ کے ساتھ ہے',
    subtitle: 'جہاں سے آپ شروع کرنا چاہیں منتخب کریں',
    lastUsed: 'آخری استعمال شدہ',
    switchSpace: 'حصہ بدلیں',
    signOut: 'سائن آؤٹ',
    signIn: 'سائن ان / فیملی اکاؤنٹ',
    settingsLabel: 'ترتیبات اور پروفائل',
    appearanceLabel: 'تھیم',
    companionLabel: 'ساتھی کا نام',
    renamePlaceholder: 'Haya',
    saveLabel: 'محفوظ کریں',
    accountLabel: 'اکاؤنٹ',
    guestLabel: 'بطور مہمان براؤزنگ',
    roleParent: 'والدین',
    roleStudent: 'طالب علم',
    safetyTitle: 'Safety',
    safetySubtitle:
      'والدین کے الرٹس، سیف ویڈیو والٹ، صلاۃ اور فوکس لاک، {name} ساتھی، اور نماز وقفہ۔',
    safetyAction: 'Open Safety',
    directoryTitle: 'Khidmat Hub',
    directorySubtitle:
      'چتور مقامی ڈائریکٹری — تصدیق شدہ دکانیں، نائی، آٹوز، کلینکس، 1-ٹیپ کال/واٹس ایپ/میپس اور اپائنٹمنٹس۔',
    directoryAction: 'Open Khidmat Hub',
    libraryTitle: 'Library',
    librarySubtitle:
      'مکتبۃ الحکمۃ، آف لائن قرآن، اسٹڈی گائیڈز، AI ٹیوٹر اور فوٹو ہوم ورک چیکر۔',
    libraryAction: 'Open Library',
    tabSafety: 'حفاظت',
    tabDirectory: 'Khidmat Hub',
    tabLibrary: 'لائبریری',
  },
  hi: {
    greeting: 'अस्सलामु अलैकुम · {name} आपके साथ है',
    subtitle: 'चुनें कि आप कहाँ से शुरू करना चाहते हैं',
    lastUsed: 'हाल ही में उपयोग किया गया',
    switchSpace: 'जगह बदलें',
    signOut: 'साइन आउट',
    signIn: 'साइन इन / फ़ैमिली अकाउंट',
    settingsLabel: 'सेटिंग्स और प्रोफ़ाइल',
    appearanceLabel: 'थीम',
    companionLabel: 'साथी का नाम',
    renamePlaceholder: 'Haya',
    saveLabel: 'सेव',
    accountLabel: 'खाता',
    guestLabel: 'अतिथि के रूप में',
    roleParent: 'अभिभावक',
    roleStudent: 'विद्यार्थी',
    safetyTitle: 'Safety',
    safetySubtitle:
      'अभिभावक अलर्ट्स, सेफ़ वीडियो वॉल्ट, सलाह व फ़ोकस लॉक, {name} साथी, और प्रार्थना विराम।',
    safetyAction: 'Open Safety',
    directoryTitle: 'Khidmat Hub',
    directorySubtitle:
      'चित्तूर लोकल डायरेक्टरी — सत्यापित दुकानें, नाई, ऑटो, क्लिनिक, 1-टैप कॉल/व्हाट्सऐप/मैप्स और अपॉइंटमेंट।',
    directoryAction: 'Open Khidmat Hub',
    libraryTitle: 'Library',
    librarySubtitle:
      'मकतबत अल-हिकमा, ऑफ़लाइन क़ुरआन, स्टडी गाइड, AI ट्यूटर और फ़ोटो होमवर्क चेकर।',
    libraryAction: 'Open Library',
    tabSafety: 'सुरक्षा',
    tabDirectory: 'Khidmat Hub',
    tabLibrary: 'लाइब्रेरी',
  },
};

function getHubCopy(lang: CompanionLang): HubCopy {
  return HUB_I18N[lang] ?? HUB_I18N.en;
}

interface HubSelectorProps {
  role?: 'parent' | 'student' | null;
  userName?: string;
  isSignedIn?: boolean;
  lastHub: HubKey | null;
  onSelectHub: (hub: HubKey) => void;
  onSignIn?: () => void;
  onSignOut?: () => void;
}

export const HubSelector: React.FC<HubSelectorProps> = ({
  role = null,
  userName,
  isSignedIn = false,
  lastHub,
  onSelectHub,
  onSignIn,
  onSignOut,
}) => {
  const { name: companionName, renameCompanion, mood, language, setLanguage } =
    useCompanion();
  const safeCompanionName = companionName?.trim() || 'Haya';
  const copy = getHubCopy(language);
  const isRtl = language === 'ur';

  const [menuOpen, setMenuOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState(safeCompanionName);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setNameDraft(safeCompanionName);
  }, [safeCompanionName]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameDraft.trim().slice(0, 24);
    if (cleaned) {
      renameCompanion(cleaned);
    }
  };

  const greetingText = formatTemplate(copy.greeting, {
    name: safeCompanionName,
  });

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="min-h-screen w-full bg-[#FAF8F5] dark:bg-[#042F2E] hikmora-global-bg text-[#1C1917] dark:text-[#F8FAFC] flex flex-col"
    >
      {/* Minimal Clean Top Bar: Brand Left, Language + Settings/Profile Right */}
      <header className="w-full bg-[#FAF8F5]/95 dark:bg-[#042F2E]/95 backdrop-blur-sm border-b border-stone-200/75 dark:border-amber-400/15 relative z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <span className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#065F46] dark:text-amber-300 whitespace-nowrap shrink-0">
            Qalbi OS
          </span>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Desktop 4-language switcher */}
            <div
              dir="ltr"
              role="group"
              aria-label="Language"
              className="hidden sm:inline-flex items-center gap-0.5 p-1 rounded-xl bg-stone-200/65 dark:bg-white/10"
            >
              {COMPANION_LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLanguage(opt.code)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    language === opt.code
                      ? 'bg-[#065F46] text-white dark:bg-[#F59E0B] dark:text-slate-950'
                      : 'text-stone-600 dark:text-emerald-100/85 hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  {opt.native}
                </button>
              ))}
            </div>

            {/* Settings / Profile Button & Popover */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                aria-label={copy.settingsLabel}
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((prev) => !prev)}
                className="inline-flex items-center justify-center gap-1.5 w-10 h-10 sm:w-auto sm:px-3 sm:h-10 rounded-xl border border-stone-200 dark:border-emerald-700/70 bg-white dark:bg-[#064E3B] text-[#065F46] dark:text-amber-300 hover:border-[#065F46] dark:hover:border-[#F59E0B] transition-colors cursor-pointer shadow-2xs"
              >
                {isSignedIn ? (
                  <UserCircle2 className="w-5 h-5 shrink-0" />
                ) : (
                  <Settings className="w-5 h-5 shrink-0" />
                )}
                <span className="hidden md:inline text-xs font-semibold text-stone-700 dark:text-emerald-100 whitespace-nowrap">
                  {isSignedIn && userName ? userName : copy.settingsLabel}
                </span>
              </button>

              {menuOpen && (
                <div
                  role="dialog"
                  aria-label={copy.settingsLabel}
                  className={`absolute ${
                    isRtl ? 'left-0' : 'right-0'
                  } mt-2.5 w-72 rounded-2xl bg-white dark:bg-[#064E3B] border border-stone-200 dark:border-amber-400/30 shadow-xl p-4 space-y-4 z-50`}
                >
                  <div className="flex items-center justify-between pb-2.5 border-b border-stone-100 dark:border-emerald-800">
                    <span className="text-sm font-semibold text-stone-900 dark:text-white">
                      {copy.settingsLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => setMenuOpen(false)}
                      aria-label="Close"
                      className="p-1 rounded-lg text-stone-500 hover:text-stone-900 dark:text-emerald-200 dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Theme Switcher */}
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-stone-600 dark:text-emerald-100/85">
                      {copy.appearanceLabel}
                    </span>
                    <ThemeToggleButton />
                  </div>

                  {/* Companion Name Quick Rename */}
                  <form onSubmit={handleSaveName} className="space-y-1.5">
                    <label
                      htmlFor="hub-companion-name"
                      className="block text-xs font-medium text-stone-600 dark:text-emerald-100/85"
                    >
                      {copy.companionLabel}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id="hub-companion-name"
                        type="text"
                        value={nameDraft}
                        maxLength={24}
                        placeholder={copy.renamePlaceholder}
                        onChange={(e) => setNameDraft(e.target.value)}
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-stone-200 dark:border-emerald-700 bg-[#FAF8F5] dark:bg-[#042F2E] text-sm text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#065F46]/40"
                      />
                      <button
                        type="submit"
                        className="px-3 py-2 rounded-xl bg-[#065F46] dark:bg-[#F59E0B] text-white dark:text-slate-950 text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                      >
                        {copy.saveLabel}
                      </button>
                    </div>
                  </form>

                  {/* Account Actions */}
                  <div className="pt-2.5 border-t border-stone-100 dark:border-emerald-800 space-y-2.5">
                    <div className="text-xs text-stone-500 dark:text-emerald-200/80">
                      <span className="font-semibold text-stone-800 dark:text-white">
                        {isSignedIn && userName ? userName : copy.guestLabel}
                      </span>
                      {isSignedIn && role && (
                        <span>
                          {' · '}
                          {role === 'parent' ? copy.roleParent : copy.roleStudent}
                        </span>
                      )}
                    </div>

                    {isSignedIn ? (
                      onSignOut && (
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            onSignOut();
                          }}
                          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-stone-200 dark:border-emerald-700 text-xs font-semibold text-stone-700 dark:text-emerald-100 hover:bg-stone-50 dark:hover:bg-[#042F2E] transition-colors cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          {copy.signOut}
                        </button>
                      )
                    ) : (
                      onSignIn && (
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            onSignIn();
                          }}
                          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[#065F46] dark:bg-[#F59E0B] text-white dark:text-slate-950 text-xs font-semibold hover:bg-emerald-900 transition-colors cursor-pointer"
                        >
                          <LogIn className="w-3.5 h-3.5" />
                          {copy.signIn}
                        </button>
                      )
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main 3-Part Entry Screen */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-6 py-8 sm:py-14 flex flex-col items-center justify-center">
        {/* Compact mobile 4-language switcher */}
        <div
          dir="ltr"
          role="group"
          aria-label="Language"
          className="sm:hidden inline-flex items-center gap-0.5 p-1 rounded-xl bg-stone-200/65 dark:bg-white/10 mb-7"
        >
          {COMPANION_LANG_OPTIONS.map((opt) => (
            <button
              key={opt.code}
              type="button"
              onClick={() => setLanguage(opt.code)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                language === opt.code
                  ? 'bg-[#065F46] text-white dark:bg-[#F59E0B] dark:text-slate-950'
                  : 'text-stone-600 dark:text-emerald-100/85'
              }`}
            >
              {opt.native}
            </button>
          ))}
        </div>

        {/* Centered Warm Greeting with Companion Name */}
        <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12 flex flex-col items-center">
          <CompanionAvatar
            mood={mood}
            name={safeCompanionName}
            animate={mood === 'thriving'}
            className="w-16 h-16 sm:w-20 sm:h-20 rounded-3xl border border-[#D97706]/35 shadow-md mb-5"
          />
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold text-[#1C1917] dark:text-[#F8FAFC] tracking-tight leading-tight [text-wrap:balance]">
            {greetingText}
          </h1>
          <p className="text-sm sm:text-base text-stone-600 dark:text-emerald-100/85 mt-3">
            {copy.subtitle}
          </p>
        </div>

        {/* 3 Bold Attractive Cards — Stacked on Mobile, 3-Column Grid on Desktop */}
        <section
          aria-label={copy.subtitle}
          className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-7 w-full items-stretch"
        >
          {/* Card 1: Safety — Deep Emerald Accent */}
          <button
            type="button"
            onClick={() => onSelectHub('safety')}
            className={`group relative ${
              isRtl ? 'text-right' : 'text-left'
            } bg-[#065F46] rounded-3xl border p-7 lg:p-8 flex flex-col justify-between text-white transition-all duration-200 cursor-pointer hover:-translate-y-1 active:scale-[0.985] shadow-[0_14px_34px_-16px_rgba(6,95,70,0.45)] hover:shadow-[0_22px_44px_-14px_rgba(6,95,70,0.52)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D97706] ${
              lastHub === 'safety'
                ? 'border-[#F59E0B] ring-2 ring-[#F59E0B]/45'
                : 'border-emerald-800 hover:border-amber-300/60'
            }`}
          >
            <div>
              <div className="flex items-start justify-between gap-3 mb-6">
                <div className="w-14 h-14 rounded-2xl bg-white/12 text-amber-300 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 group-hover:bg-white/20">
                  <ShieldCheck className="w-7 h-7" />
                </div>
                {lastHub === 'safety' && (
                  <span className="text-[11px] font-semibold tracking-wide text-amber-300 pt-1">
                    {copy.lastUsed}
                  </span>
                )}
              </div>

              <h2 className="font-display text-2xl sm:text-[26px] font-semibold text-white mb-2.5 leading-snug">
                {copy.safetyTitle}
              </h2>
              <p className="text-sm text-emerald-100/95 leading-relaxed">
                {formatTemplate(copy.safetySubtitle, { name: safeCompanionName })}
              </p>
            </div>

            <div className="mt-8 pt-4 border-t border-white/15 inline-flex items-center gap-2 text-sm font-semibold text-amber-300">
              <span>{copy.safetyAction}</span>
              <ArrowRight
                className={`w-4 h-4 transition-transform duration-200 group-hover:translate-x-1 ${
                  isRtl ? 'rotate-180 group-hover:-translate-x-1' : ''
                }`}
              />
            </div>
          </button>

          {/* Card 2: Khidmat Hub — Warm Sand / Ivory Accent with Gold Highlight */}
          <button
            type="button"
            onClick={() => onSelectHub('directory')}
            className={`group relative ${
              isRtl ? 'text-right' : 'text-left'
            } qalbi-sand-card rounded-3xl p-7 lg:p-8 flex flex-col justify-between transition-all duration-200 cursor-pointer hover:-translate-y-1 active:scale-[0.985] shadow-[0_14px_34px_-18px_rgba(180,83,9,0.28)] hover:shadow-[0_22px_44px_-16px_rgba(217,119,6,0.34)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D97706] ${
              lastHub === 'directory'
                ? 'border-[#D97706] ring-2 ring-[#D97706]/45 dark:border-[#F59E0B] dark:ring-[#F59E0B]/45'
                : 'border-[#D97706]/35 dark:border-[#F59E0B]/35 hover:border-[#D97706] dark:hover:border-[#F59E0B]'
            }`}
          >
            <div>
              <div className="flex items-start justify-between gap-3 mb-6">
                <div className="w-14 h-14 rounded-2xl bg-amber-100/90 dark:bg-[#042F2E] text-[#B45309] dark:text-[#F59E0B] border border-[#D97706]/25 flex items-center justify-center shrink-0 transition-all duration-200 group-hover:scale-105 group-hover:bg-[#D97706] group-hover:text-white">
                  <Store className="w-7 h-7" />
                </div>
                {lastHub === 'directory' && (
                  <span className="text-[11px] font-semibold tracking-wide text-[#B45309] dark:text-[#FCD34D] pt-1">
                    {copy.lastUsed}
                  </span>
                )}
              </div>

              <h2 className="font-display text-2xl sm:text-[26px] font-semibold text-[#1C1917] dark:text-[#F8FAFC] mb-2.5 leading-snug">
                {copy.directoryTitle}
              </h2>
              <p className="text-sm text-stone-600 dark:text-emerald-100/85 leading-relaxed">
                {copy.directorySubtitle}
              </p>
            </div>

            <div className="mt-8 pt-4 border-t border-stone-900/10 dark:border-amber-300/20 inline-flex items-center gap-2 text-sm font-semibold text-[#B45309] dark:text-amber-300">
              <span>{copy.directoryAction}</span>
              <ArrowRight
                className={`w-4 h-4 transition-transform duration-200 group-hover:translate-x-1 ${
                  isRtl ? 'rotate-180 group-hover:-translate-x-1' : ''
                }`}
              />
            </div>
          </button>

          {/* Card 3: Library — Emerald / Ivory Accent */}
          <button
            type="button"
            onClick={() => onSelectHub('library')}
            className={`group relative ${
              isRtl ? 'text-right' : 'text-left'
            } bg-white dark:bg-[#064E3B] rounded-3xl border p-7 lg:p-8 flex flex-col justify-between transition-all duration-200 cursor-pointer hover:-translate-y-1 active:scale-[0.985] shadow-[0_14px_34px_-18px_rgba(6,95,70,0.22)] hover:shadow-[0_22px_44px_-16px_rgba(6,95,70,0.3)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#065F46] ${
              lastHub === 'library'
                ? 'border-[#065F46] ring-2 ring-[#D97706]/45 dark:border-[#F59E0B] dark:ring-[#F59E0B]/45'
                : 'border-[#065F46]/20 dark:border-emerald-700/70 hover:border-[#065F46] dark:hover:border-[#F59E0B]'
            }`}
          >
            <div>
              <div className="flex items-start justify-between gap-3 mb-6">
                <div className="w-14 h-14 rounded-2xl bg-[#065F46]/10 dark:bg-[#042F2E] text-[#065F46] dark:text-emerald-200 flex items-center justify-center shrink-0 transition-all duration-200 group-hover:scale-105 group-hover:bg-[#065F46] group-hover:text-white">
                  <BookOpen className="w-7 h-7" />
                </div>
                {lastHub === 'library' && (
                  <span className="text-[11px] font-semibold tracking-wide text-[#B45309] dark:text-[#FCD34D] pt-1">
                    {copy.lastUsed}
                  </span>
                )}
              </div>

              <h2 className="font-display text-2xl sm:text-[26px] font-semibold text-[#1C1917] dark:text-[#F8FAFC] mb-2.5 leading-snug">
                {copy.libraryTitle}
              </h2>
              <p className="text-sm text-stone-600 dark:text-emerald-100/85 leading-relaxed">
                {copy.librarySubtitle}
              </p>
            </div>

            <div className="mt-8 pt-4 border-t border-stone-900/10 dark:border-emerald-800 inline-flex items-center gap-2 text-sm font-semibold text-[#065F46] dark:text-amber-300">
              <span>{copy.libraryAction}</span>
              <ArrowRight
                className={`w-4 h-4 transition-transform duration-200 group-hover:translate-x-1 ${
                  isRtl ? 'rotate-180 group-hover:-translate-x-1' : ''
                }`}
              />
            </div>
          </button>
        </section>
      </main>
    </div>
  );
};

interface SwitchHubBarProps {
  activeHub: HubKey;
  role?: 'parent' | 'student' | null;
  onSwitchHub: () => void;
  onSelectHub: (hub: HubKey) => void;
}

export const SwitchHubBar: React.FC<SwitchHubBarProps> = ({
  activeHub,
  role = null,
  onSwitchHub,
  onSelectHub,
}) => {
  const { language } = useCompanion();
  const copy = getHubCopy(language);
  const isRtl = language === 'ur';

  const quickTabs: Array<{ key: HubKey; label: string; icon: React.ReactNode }> = [
    { key: 'safety', label: copy.tabSafety, icon: <ShieldCheck className="w-3.5 h-3.5" /> },
    { key: 'directory', label: copy.tabDirectory, icon: <Store className="w-3.5 h-3.5" /> },
    { key: 'library', label: copy.tabLibrary, icon: <BookOpen className="w-3.5 h-3.5" /> },
  ];

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="sticky top-0 z-40 w-full bg-[#042F2E] text-white border-b border-amber-400/35 shadow-sm"
    >
      <div className="max-w-6xl mx-auto px-3 sm:px-6 h-12 flex items-center justify-between gap-2 sm:gap-4">
        <button
          type="button"
          onClick={onSwitchHub}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#D97706] hover:bg-amber-600 active:scale-[0.98] text-white text-xs font-semibold shadow-xs transition-all whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          {copy.switchSpace}
        </button>

        {/* Quick 3-space switcher on desktop */}
        <nav
          aria-label="Qalbi OS Spaces"
          className="hidden md:inline-flex items-center gap-1 p-1 rounded-full bg-white/10 border border-white/15"
        >
          {quickTabs.map((t) => {
            const active = activeHub === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => onSelectHub(t.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-[#065F46] shadow-2xs'
                    : 'text-emerald-100 hover:text-white hover:bg-white/10'
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 text-xs text-emerald-100/90 whitespace-nowrap shrink-0">
          <span className="font-display font-semibold text-amber-200">Qalbi OS</span>
          {role && (
            <>
              <span className="hidden sm:inline text-emerald-300/50">·</span>
              <span className="hidden sm:inline">
                {role === 'parent' ? copy.roleParent : copy.roleStudent}
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
