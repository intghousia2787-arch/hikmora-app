import React from 'react';
import {
  ArrowRight,
  BookOpen,
  LayoutGrid,
  LogOut,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { CompanionAvatar } from './CompanionAvatar';
import { useCompanion } from '../lib/companionContext';
import {
  COMPANION_LANG_OPTIONS,
  GREETINGS,
  formatTemplate,
  getDaySlot,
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
  welcomeLine: string;
  chooseHeading: string;
  chooseSub: string;
  lastUsed: string;
  openHub: string;
  switchHub: string;
  signOut: string;
  roleParent: string;
  roleStudent: string;
  safetyTitle: string;
  safetySubtitle: string;
  directoryTitle: string;
  directorySubtitle: string;
  libraryTitle: string;
  librarySubtitle: string;
  tabSafety: string;
  tabDirectory: string;
  tabLibrary: string;
}

const HUB_I18N: Record<CompanionLang, HubCopy> = {
  en: {
    welcomeLine: '{name} is here with you — Assalamu Alaikum!',
    chooseHeading: 'Where would you like to go?',
    chooseSub: 'Choose one calm space to begin. You can switch anytime with one tap.',
    lastUsed: 'Last Used',
    openHub: 'Open',
    switchHub: 'Switch Hub',
    signOut: 'Sign Out',
    roleParent: 'Parent',
    roleStudent: 'Student',
    safetyTitle: 'Safety',
    safetySubtitle:
      'Parental content alerts, Safe Video Vault, Salah & Focus Lock, {name} Companion, Prayer Pause.',
    directoryTitle: 'Local Directory',
    directorySubtitle:
      'Chittoor vendors, barbers, auto drivers, stores, clinics, 1-tap Call/WhatsApp/Maps, Add Your Shop.',
    libraryTitle: 'Library',
    librarySubtitle:
      'Maktabat al-Hikmah, Quran reading, study guides, AI Tutor & homework checker.',
    tabSafety: 'Safety',
    tabDirectory: 'Local Directory',
    tabLibrary: 'Library',
  },
  te: {
    welcomeLine: '{name} మీతోనే ఉంది — అస్సలాము అలైకుమ్!',
    chooseHeading: 'ఈరోజు మీరు ఎక్కడికి వెళ్లాలనుకుంటున్నారు?',
    chooseSub: 'ప్రారంభించడానికి ఒక ప్రశాంతమైన విభాగాన్ని ఎంచుకోండి. ఎప్పుడైనా ఒక్క ట్యాప్‌తో మార్చవచ్చు.',
    lastUsed: 'చివరిగా వాడినది',
    openHub: 'తెరవండి',
    switchHub: 'హబ్ మార్చండి',
    signOut: 'సైన్ అవుట్',
    roleParent: 'తల్లిదండ్రులు',
    roleStudent: 'విద్యార్థి',
    safetyTitle: 'సేఫ్టీ',
    safetySubtitle:
      'పేరెంట్ అలర్ట్స్, సేఫ్ వీడియో వాల్ట్, సలాహ్ & ఫోకస్ లాక్, {name} కంపానియన్, ప్రార్థన విరామం.',
    directoryTitle: 'లోకల్ డైరెక్టరీ',
    directorySubtitle:
      'చిత్తూరు షాపులు, బార్బర్లు, ఆటో డ్రైవర్లు, స్టోర్లు, క్లినిక్‌లు, 1-ట్యాప్ కాల్/వాట్సాప్/మ్యాప్స్, మీ షాప్ చేర్చండి.',
    libraryTitle: 'లైబ్రరీ',
    librarySubtitle:
      'మక్తబత్ అల్-హిక్మా, ఖురాన్ పఠనం, స్టడీ గైడ్‌లు, AI ట్యూటర్ & హోమ్‌వర్క్ చెకర్.',
    tabSafety: 'సేఫ్టీ',
    tabDirectory: 'డైరెక్టరీ',
    tabLibrary: 'లైబ్రరీ',
  },
  ur: {
    welcomeLine: '{name} آپ کے ساتھ ہے — السلام علیکم!',
    chooseHeading: 'آج آپ کہاں جانا چاہتے ہیں؟',
    chooseSub: 'شروع کرنے کے لیے ایک پُرسکون حصہ منتخب کریں۔ آپ جب چاہیں ایک ٹیپ سے بدل سکتے ہیں۔',
    lastUsed: 'آخری استعمال شدہ',
    openHub: 'کھولیں',
    switchHub: 'ہب بدلیں',
    signOut: 'سائن آؤٹ',
    roleParent: 'والدین',
    roleStudent: 'طالب علم',
    safetyTitle: 'حفاظت (Safety)',
    safetySubtitle:
      'والدین کے الرٹس، سیف ویڈیو والٹ، صلاۃ و فوکس لاک، {name} ساتھی، نماز وقفہ۔',
    directoryTitle: 'مقامی ڈائریکٹری',
    directorySubtitle:
      'چتور کی دکانیں، نائی، آٹو ڈرائیور، اسٹورز، کلینکس، 1-ٹیپ کال/واٹس ایپ/میپس، اپنی دکان شامل کریں۔',
    libraryTitle: 'لائبریری',
    librarySubtitle:
      'مکتبۃ الحکمۃ، قرآن خوانی، اسٹڈی گائیڈز، AI ٹیوٹر اور ہوم ورک چیکر۔',
    tabSafety: 'حفاظت',
    tabDirectory: 'ڈائریکٹری',
    tabLibrary: 'لائبریری',
  },
  hi: {
    welcomeLine: '{name} आपके साथ है — अस्सलामु अलैकुम!',
    chooseHeading: 'आज आप कहाँ जाना चाहेंगे?',
    chooseSub: 'शुरू करने के लिए एक शांत हिस्सा चुनें। आप कभी भी एक टैप से बदल सकते हैं।',
    lastUsed: 'हाल ही में उपयोग किया गया',
    openHub: 'खोलें',
    switchHub: 'हब बदलें',
    signOut: 'साइन आउट',
    roleParent: 'अभिभावक',
    roleStudent: 'विद्यार्थी',
    safetyTitle: 'सुरक्षा (Safety)',
    safetySubtitle:
      'अभिभावक अलर्ट्स, सेफ़ वीडियो वॉल्ट, सलाह व फ़ोकस लॉक, {name} साथी, प्रार्थना विराम।',
    directoryTitle: 'लोकल डायरेक्टरी',
    directorySubtitle:
      'चित्तूर विक्रेता, नाई, ऑटो ड्राइवर, स्टोर, क्लिनिक, 1-टैप कॉल/व्हाट्सऐप/मैप्स, अपनी दुकान जोड़ें।',
    libraryTitle: 'लाइब्रेरी',
    librarySubtitle:
      'मकतबत अल-हिकमा, क़ुरआन पठन, स्टडी गाइड, AI ट्यूटर और होमवर्क चेकर।',
    tabSafety: 'सुरक्षा',
    tabDirectory: 'डायरेक्टरी',
    tabLibrary: 'लाइब्रेरी',
  },
};

function getHubCopy(lang: CompanionLang): HubCopy {
  return HUB_I18N[lang] ?? HUB_I18N.en;
}

interface HubSelectorProps {
  role: 'parent' | 'student';
  userName?: string;
  lastHub: HubKey | null;
  onSelectHub: (hub: HubKey) => void;
  onSignOut?: () => void;
}

export const HubSelector: React.FC<HubSelectorProps> = ({
  role,
  userName,
  lastHub,
  onSelectHub,
  onSignOut,
}) => {
  const { name: companionName, mood, language, setLanguage } = useCompanion();
  const safeCompanionName = companionName?.trim() || 'Haya';
  const copy = getHubCopy(language);
  const greeting = GREETINGS[language]?.[getDaySlot()] ?? GREETINGS.en[getDaySlot()];
  const isRtl = language === 'ur';

  const cards: Array<{
    key: HubKey;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
    accentBg: string;
    accentText: string;
  }> = [
    {
      key: 'safety',
      title: copy.safetyTitle || 'Safety',
      subtitle: formatTemplate(copy.safetySubtitle || HUB_I18N.en.safetySubtitle, {
        name: safeCompanionName,
      }),
      icon: <ShieldCheck className="w-7 h-7" />,
      accentBg: 'bg-emerald-800/10 dark:bg-emerald-400/15',
      accentText: 'text-[#065F46] dark:text-amber-300',
    },
    {
      key: 'directory',
      title: copy.directoryTitle || 'Local Directory',
      subtitle: copy.directorySubtitle || HUB_I18N.en.directorySubtitle,
      icon: <Store className="w-7 h-7" />,
      accentBg: 'bg-amber-600/12 dark:bg-amber-400/15',
      accentText: 'text-[#B45309] dark:text-amber-300',
    },
    {
      key: 'library',
      title: copy.libraryTitle || 'Library',
      subtitle: copy.librarySubtitle || HUB_I18N.en.librarySubtitle,
      icon: <BookOpen className="w-7 h-7" />,
      accentBg: 'bg-emerald-900/10 dark:bg-emerald-300/15',
      accentText: 'text-[#065F46] dark:text-emerald-200',
    },
  ];

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="min-h-screen w-full bg-[#FAF8F5] dark:bg-[#042F2E] hikmora-global-bg text-[#1C1917] dark:text-[#F8FAFC] flex flex-col"
    >
      {/* Minimal Distraction-Free Top Bar */}
      <header className="w-full bg-[#065F46] dark:bg-[#042F2E] islamic-lattice-header text-white border-b-2 border-[#D97706] dark:border-[#F59E0B] shadow-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-white whitespace-nowrap">
              Qalbi OS
            </span>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white/15 text-amber-200 whitespace-nowrap">
              {role === 'parent' ? copy.roleParent : copy.roleStudent}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <div
              dir="ltr"
              role="group"
              aria-label="Language"
              className="inline-flex items-center gap-0.5 p-0.5 rounded-xl bg-black/25 border border-white/15 max-w-full overflow-x-auto"
            >
              {COMPANION_LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLanguage(opt.code)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    language === opt.code
                      ? 'bg-white text-[#065F46] dark:bg-[#F59E0B] dark:text-slate-950'
                      : 'text-emerald-100 hover:text-white'
                  }`}
                >
                  {opt.native}
                </button>
              ))}
            </div>
            <ThemeToggleButton />
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold whitespace-nowrap min-h-[36px] cursor-pointer transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{copy.signOut}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main 3-Part Hub Selector */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-14 flex flex-col justify-center gap-8 sm:gap-10">
        {/* Warm Companion Greeting */}
        <section className="flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-start gap-4 sm:gap-5 max-w-3xl">
          <CompanionAvatar
            mood={mood}
            name={safeCompanionName}
            animate={mood === 'thriving'}
            className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl border border-amber-600/25 shadow-md shrink-0"
          />
          <div className="space-y-1.5 min-w-0">
            <p className="text-xs sm:text-sm font-semibold text-[#D97706] dark:text-[#F59E0B]">
              {formatTemplate(copy.welcomeLine, { name: safeCompanionName })}
              {userName ? ` · ${userName}` : ''}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-[#1C1917] dark:text-[#F8FAFC] tracking-tight leading-tight [text-wrap:balance]">
              {copy.chooseHeading}
            </h1>
            <p className="text-sm sm:text-base text-stone-600 dark:text-emerald-100/85 leading-relaxed">
              {greeting} {copy.chooseSub}
            </p>
          </div>
        </section>

        {/* 3 Large Clickable Cards: Stacked on mobile, 3 columns on desktop */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6 items-stretch">
          {cards.map((card) => {
            const isLastUsed = lastHub === card.key;
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => onSelectHub(card.key)}
                className={`group relative text-start rounded-[24px] p-6 sm:p-7 flex flex-col justify-between gap-6 transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#065F46] qalbi-sand-card hover:-translate-y-0.5 hover:shadow-lg ${
                  isLastUsed
                    ? 'ring-2 ring-[#D97706]/55 dark:ring-[#F59E0B]/60'
                    : 'hover:border-[#065F46]/45 dark:hover:border-[#F59E0B]/50'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${card.accentBg} ${card.accentText}`}
                    >
                      {card.icon}
                    </div>
                    {isLastUsed && (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-500/20 text-[#92400E] dark:text-amber-200 border border-amber-300/70 dark:border-amber-400/35 text-[11px] font-semibold whitespace-nowrap">
                        {copy.lastUsed}
                      </span>
                    )}
                  </div>

                  <div className="space-y-2">
                    <h2 className="font-display text-2xl font-bold text-[#1C1917] dark:text-[#F8FAFC] leading-snug">
                      {card.title}
                    </h2>
                    <p className="text-sm text-stone-600 dark:text-emerald-100/85 leading-relaxed">
                      {card.subtitle}
                    </p>
                  </div>
                </div>

                <div className="pt-4 border-t border-stone-900/10 dark:border-amber-300/15 flex items-center justify-between text-sm font-semibold text-[#065F46] dark:text-amber-300">
                  <span>
                    {copy.openHub} {card.title}
                  </span>
                  <ArrowRight
                    className={`w-4 h-4 transition-transform group-hover:translate-x-1 ${
                      isRtl ? 'rotate-180 group-hover:-translate-x-1' : ''
                    }`}
                  />
                </div>
              </button>
            );
          })}
        </section>
      </main>
    </div>
  );
};

interface SwitchHubBarProps {
  activeHub: HubKey;
  role: 'parent' | 'student';
  onSwitchHub: () => void;
  onSelectHub: (hub: HubKey) => void;
}

export const SwitchHubBar: React.FC<SwitchHubBarProps> = ({
  activeHub,
  role,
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
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#D97706] hover:bg-amber-600 text-white text-xs font-semibold shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          {copy.switchHub}
        </button>

        {/* Quick 3-tab switcher on desktop */}
        <nav
          aria-label="Qalbi OS Hubs"
          className="hidden md:inline-flex items-center gap-1 p-1 rounded-full bg-white/10 border border-white/15"
        >
          {quickTabs.map((t) => {
            const active = activeHub === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => onSelectHub(t.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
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
          <span className="hidden sm:inline text-emerald-300/50">·</span>
          <span className="hidden sm:inline">
            {role === 'parent' ? copy.roleParent : copy.roleStudent}
          </span>
        </div>
      </div>
    </div>
  );
};
