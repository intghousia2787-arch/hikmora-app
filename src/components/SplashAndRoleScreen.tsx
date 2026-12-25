import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Clock,
  MapPin,
  PhoneCall,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Store,
} from 'lucide-react';
import { ThemeToggleButton } from '../lib/theme';
import { QalamStarWatermark } from './HikmoraBrandMarks';
import {
  PWAInstallButton,
  StoreReadinessButton,
} from './PWAInstallControls';
import {
  TutorialVideoHeaderLink,
  useTutorialVideo,
} from './TutorialVideoModal';
import { CompanionProfileCard } from './CompanionProfileCard';
import { FocusPresetsCard } from './FocusPresetsCard';
import { useCompanion } from '../lib/companionContext';
import {
  COMPANION_LANG_OPTIONS,
  GREETINGS,
  formatTemplate,
  getDaySlot,
  type CompanionLang,
} from '../lib/companionI18n';
import type { HubKey } from './HubSelector';

interface SplashAndRoleScreenProps {
  initialStep?: 'splash' | 'role';
  onSelectHub: (hub: HubKey) => void;
  onOpenBazaarTrust?: () => void;
}

interface SpaceSelectorCopy {
  exploreCta: string;
  headerHint: string;
  heading: string;
  subheading: string;
  safetyTitle: string;
  safetySubtitle: string;
  safetyBullet1: string;
  safetyBullet2: string;
  safetyCta: string;
  directoryTitle: string;
  directorySubtitle: string;
  directoryBullet1: string;
  directoryBullet2: string;
  directoryCta: string;
  libraryTitle: string;
  librarySubtitle: string;
  libraryBullet1: string;
  libraryBullet2: string;
  libraryCta: string;
}

const SPACE_COPY: Record<CompanionLang, SpaceSelectorCopy> = {
  en: {
    exploreCta: 'Explore Qalbi OS',
    headerHint: 'Choose a Space to Continue',
    heading: 'Where would you like to begin?',
    subheading:
      'Pick any space below—Safety, Local Directory, or Maktabat al-Hikmah. Switch anytime with one tap.',
    safetyTitle: 'Safety',
    safetySubtitle:
      'Parental content alerts, Safe Video Vault, Salah & Focus Lock, {name} Companion, and Prayer Pause.',
    safetyBullet1: 'Content alerts & Safe Video Vault',
    safetyBullet2: 'Salah focus lock & Prayer Pause',
    safetyCta: 'Open Safety',
    directoryTitle: 'Local Directory',
    directorySubtitle:
      'Khidmat Hub — Chittoor vendors, barbers, auto drivers, stores, clinics, and 1-tap Call/WhatsApp/Maps.',
    directoryBullet1: 'Chittoor shops, barbers, autos & clinics',
    directoryBullet2: '1-tap Call, WhatsApp & Maps directions',
    directoryCta: 'Open Local Directory',
    libraryTitle: 'Maktabat al-Hikmah',
    librarySubtitle:
      'Offline Quran, Hadith, Hisn al-Muslim, study guides, AI Tutor, and photo homework checker.',
    libraryBullet1: 'Offline Quran, Hadith & Hisn al-Muslim',
    libraryBullet2: 'Step-by-step AI Tutor & homework check',
    libraryCta: 'Open Maktabat al-Hikmah',
  },
  te: {
    exploreCta: 'Qalbi OS ను అన్వేషించండి',
    headerHint: 'కొనసాగడానికి ఒక విభాగాన్ని ఎంచుకోండి',
    heading: 'ఈరోజు ఎక్కడి నుండి ప్రారంభించాలనుకుంటున్నారు?',
    subheading:
      'సేఫ్టీ, లోకల్ డైరెక్టరీ లేదా Maktabat al-Hikmah ను ఎంచుకోండి. ఎప్పుడైనా ఒక్క ట్యాప్‌తో మార్చుకోవచ్చు.',
    safetyTitle: 'Safety',
    safetySubtitle:
      'పేరెంట్ కంటెంట్ అలర్ట్స్, సేఫ్ వీడియో వాల్ట్, సలాహ్ & ఫోకస్ లాక్, {name} కంపానియన్, మరియు ప్రార్థన విరామం.',
    safetyBullet1: 'కంటెంట్ అలర్ట్స్ & సేఫ్ వీడియో వాల్ట్',
    safetyBullet2: 'సలాహ్ ఫోకస్ లాక్ & ప్రార్థన విరామం',
    safetyCta: 'Safety తెరవండి',
    directoryTitle: 'Local Directory',
    directorySubtitle:
      'Khidmat Hub — చిత్తూరు షాపులు, బార్బర్లు, ఆటో డ్రైవర్లు, స్టోర్లు, క్లినిక్‌లు మరియు 1-ట్యాప్ కాల్/వాట్సాప్/మ్యాప్స్.',
    directoryBullet1: 'చిత్తూరు షాపులు, బార్బర్లు, ఆటోలు & క్లినిక్‌లు',
    directoryBullet2: '1-ట్యాప్ కాల్, వాట్సాప్ & మ్యాప్స్ దిశలు',
    directoryCta: 'Local Directory తెరవండి',
    libraryTitle: 'Maktabat al-Hikmah',
    librarySubtitle:
      'ఆఫ్‌లైన్ ఖురాన్, హదీస్, హిస్న్ అల్-ముస్లిం, స్టడీ గైడ్‌లు, AI ట్యూటర్ మరియు ఫోటో హోమ్‌వర్క్ చెకర్.',
    libraryBullet1: 'ఆఫ్‌లైన్ ఖురాన్, హదీస్ & హిస్న్ అల్-ముస్లిం',
    libraryBullet2: 'దశలవారీ AI ట్యూటర్ & హోమ్‌వర్క్ చెకర్',
    libraryCta: 'Maktabat al-Hikmah తెరవండి',
  },
  ur: {
    exploreCta: 'Qalbi OS دریافت کریں',
    headerHint: 'جاری رکھنے کے لیے ایک حصہ منتخب کریں',
    heading: 'آج آپ کہاں سے شروع کرنا چاہتے ہیں؟',
    subheading:
      'نیچے سے کوئی بھی حصہ منتخب کریں—حفاظت، مقامی ڈائریکٹری یا Maktabat al-Hikmah۔ کسی بھی وقت ایک ٹیپ سے بدلیں۔',
    safetyTitle: 'Safety',
    safetySubtitle:
      'والدین کے الرٹس، سیف ویڈیو والٹ، صلاۃ اور فوکس لاک، {name} ساتھی، اور نماز وقفہ۔',
    safetyBullet1: 'کنٹینٹ الرٹس اور سیف ویڈیو والٹ',
    safetyBullet2: 'صلاۃ فوکس لاک اور نماز وقفہ',
    safetyCta: 'Safety کھولیں',
    directoryTitle: 'Local Directory',
    directorySubtitle:
      'Khidmat Hub — چتور کی دکانیں، نائی، آٹو ڈرائیور، اسٹورز، کلینکس، اور 1-ٹیپ کال/واٹس ایپ/میپس۔',
    directoryBullet1: 'چتور کی دکانیں، نائی، آٹوز اور کلینکس',
    directoryBullet2: '1-ٹیپ کال، واٹس ایپ اور میپس رہنمائی',
    directoryCta: 'Local Directory کھولیں',
    libraryTitle: 'Maktabat al-Hikmah',
    librarySubtitle:
      'آف لائن قرآن، حدیث، حصن المسلم، اسٹڈی گائیڈز، AI ٹیوٹر، اور فوٹو ہوم ورک چیکر۔',
    libraryBullet1: 'آف لائن قرآن، حدیث اور حصن المسلم',
    libraryBullet2: 'قدم بہ قدم AI ٹیوٹر اور ہوم ورک چیکر',
    libraryCta: 'Maktabat al-Hikmah کھولیں',
  },
  hi: {
    exploreCta: 'Qalbi OS देखें',
    headerHint: 'जारी रखने के लिए एक जगह चुनें',
    heading: 'आज आप कहाँ से शुरू करना चाहेंगे?',
    subheading:
      'नीचे से कोई भी जगह चुनें—सुरक्षा, लोकल डायरेक्टरी या Maktabat al-Hikmah। कभी भी एक टैप से बदलें।',
    safetyTitle: 'Safety',
    safetySubtitle:
      'अभिभावक कंटेंट अलर्ट्स, सेफ़ वीडियो वॉल्ट, सलाह व फ़ोकस लॉक, {name} साथी, और प्रार्थना विराम।',
    safetyBullet1: 'कंटेंट अलर्ट्स और सेफ़ वीडियो वॉल्ट',
    safetyBullet2: 'सलाह फ़ोकस लॉक और प्रार्थना विराम',
    safetyCta: 'Safety खोलें',
    directoryTitle: 'Local Directory',
    directorySubtitle:
      'Khidmat Hub — चित्तूर विक्रेता, नाई, ऑटो ड्राइवर, स्टोर, क्लिनिक, और 1-टैप कॉल/व्हाट्सऐप/मैप्स।',
    directoryBullet1: 'चित्तूर दुकानें, नाई, ऑटो और क्लिनिक',
    directoryBullet2: '1-टैप कॉल, व्हाट्सऐप और मैप्स दिशा',
    directoryCta: 'Local Directory खोलें',
    libraryTitle: 'Maktabat al-Hikmah',
    librarySubtitle:
      'ऑफ़लाइन क़ुरआन, हदीस, हिस्न अल-मुस्लिम, स्टडी गाइड, AI ट्यूटर, और फ़ोटो होमवर्क चेकर।',
    libraryBullet1: 'ऑफ़लाइन क़ुरआन, हदीस और हिस्न अल-मुस्लिम',
    libraryBullet2: 'स्टेप-बाय-स्टेप AI ट्यूटर और होमवर्क चेकर',
    libraryCta: 'Maktabat al-Hikmah खोलें',
  },
};

export const SplashAndRoleScreen: React.FC<SplashAndRoleScreenProps> = ({
  initialStep = 'splash',
  onSelectHub,
  onOpenBazaarTrust,
}) => {
  const [step, setStep] = useState<'splash' | 'role'>(initialStep);
  const { openVideo } = useTutorialVideo();
  const { name: companionName, language, setLanguage } = useCompanion();
  const safeCompanionName = companionName?.trim() || 'Habibi';
  const greeting = GREETINGS[language]?.[getDaySlot()] ?? GREETINGS.en[getDaySlot()];
  const copy = SPACE_COPY[language] ?? SPACE_COPY.en;
  const isRtl = language === 'ur';

  if (step === 'splash') {
    return (
      <div className="min-h-screen flex flex-col">
        <header className="relative overflow-hidden bg-[#065F46] dark:bg-[#042F2E] islamic-lattice-header text-white border-b-2 border-[#D97706] dark:border-[#F59E0B] shadow-sm">
          <QalamStarWatermark className="hidden sm:block absolute right-6 top-1/2 -translate-y-1/2 w-40 h-24" />
          <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 py-3.5 sm:py-4 flex flex-wrap items-center justify-between gap-3 sm:gap-6">
            <div className="shrink-0">
              <span className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-white whitespace-nowrap block leading-none">
                Qalbi OS
              </span>
              <span className="text-[11px] font-medium text-amber-300 tracking-wide block mt-0.5">
                Wisdom for Excellence
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 min-w-0">
              {onOpenBazaarTrust && (
                <button
                  type="button"
                  onClick={onOpenBazaarTrust}
                  className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-2 text-sm font-medium text-emerald-100 hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
                >
                  <Store className="w-4 h-4 text-amber-300 shrink-0" />
                  Khidmat Hub
                </button>
              )}
              <PWAInstallButton />
              <TutorialVideoHeaderLink />
              <ThemeToggleButton />
              <button
                type="button"
                onClick={() => setStep('role')}
                className="px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-600 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[40px] sm:min-h-[42px] cursor-pointer"
              >
                Get Started
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-8 lg:py-12 pb-24 space-y-10">
          <div
            dir={isRtl ? 'rtl' : 'ltr'}
            className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200/80 dark:border-amber-400/15 pb-3.5"
          >
            <p className="text-sm sm:text-base font-medium text-[#065F46] dark:text-amber-200">
              {greeting}
            </p>
            <div className="flex items-center gap-1" role="group" aria-label="Language">
              {COMPANION_LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLanguage(opt.code)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    language === opt.code
                      ? 'bg-[#065F46] text-white'
                      : 'text-stone-600 dark:text-emerald-100/80 hover:bg-stone-900/5 dark:hover:bg-white/10'
                  }`}
                >
                  {opt.native}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-7 space-y-6 flex flex-col justify-center">
              <p className="text-xs sm:text-sm font-semibold uppercase tracking-[0.14em] text-[#D97706] dark:text-[#F59E0B]">
                Qalbi OS · Wisdom for Excellence · Classes 6–12
              </p>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-semibold text-[#1C1917] dark:text-[#F8FAFC] tracking-tight leading-[1.08] [text-wrap:balance]">
                Calm, faith-grounded learning for the whole family.
              </h1>
              <p className="text-base sm:text-lg text-stone-600 dark:text-emerald-100/90 max-w-xl leading-relaxed">
                Qalbi OS brings together a gentle study companion, the Maktabat
                al-Hikmah offline library, a 4-language parent voice hub, and the
                local Khidmat Hub directory—designed to feel like home.
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setStep('role')}
                  className="inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-2xl bg-[#065F46] text-white text-base font-semibold hover:bg-emerald-900 active:scale-[0.99] transition-all shadow-sm min-h-[52px] cursor-pointer"
                >
                  {copy.exploreCta}
                  <ArrowRight className={`w-5 h-5 ${isRtl ? 'rotate-180' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={openVideo}
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-2xl bg-white dark:bg-[#064E3B] border-2 border-[#065F46] dark:border-[#F59E0B] text-[#065F46] dark:text-[#F8FAFC] text-base font-semibold hover:bg-emerald-50 dark:hover:bg-[#042F2E] active:scale-[0.99] transition-all shadow-xs min-h-[52px] cursor-pointer"
                >
                  <PlayCircle className="w-5 h-5 text-[#D97706] dark:text-[#F59E0B] shrink-0" />
                  Watch How Qalbi OS Works (2 Min)
                </button>
                <PWAInstallButton variant="hero" />
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <StoreReadinessButton compact />
              </div>

              <div className="pt-6 border-t border-stone-200/80 dark:border-[#F59E0B]/20 grid grid-cols-1 sm:grid-cols-3 gap-6">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    Guided AI Tutor
                  </p>
                  <p className="text-xs text-slate-500 dark:text-emerald-200/80 mt-1">
                    Teaches in steps, never shortcuts homework answers.
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    Maktabat al-Hikmah
                  </p>
                  <p className="text-xs text-slate-500 dark:text-emerald-200/80 mt-1">
                    Offline Quran, 8 Hadith books &amp; Hisn al-Muslim Duas.
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    4-Language Voice Hub
                  </p>
                  <p className="text-xs text-slate-500 dark:text-emerald-200/80 mt-1">
                    English, Telugu, Urdu, and Hindi spoken daily summaries.
                  </p>
                </div>
              </div>

              {onOpenBazaarTrust && (
                <div className="pt-4 border-t border-stone-200/80 dark:border-[#F59E0B]/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#065F46] dark:text-amber-300">
                      Khidmat Hub · Local Community Directory
                    </p>
                    <p className="text-xs text-slate-600 dark:text-emerald-100/80 mt-0.5">
                      Find verified barbers, auto drivers, halal meat shops, clinics, and masjids near you.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenBazaarTrust}
                    className="self-start sm:self-auto inline-flex items-center gap-1.5 text-sm font-semibold text-[#065F46] dark:text-[#F8FAFC] hover:text-[#D97706] dark:hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
                  >
                    Open Khidmat Hub
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 flex">
              <CompanionProfileCard className="w-full" />
            </div>
          </div>

          <FocusPresetsCard />
        </main>
      </div>
    );
  }

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="min-h-screen flex flex-col">
      <header className="relative overflow-hidden bg-[#065F46] dark:bg-[#042F2E] islamic-lattice-header text-white border-b-2 border-[#D97706] dark:border-[#F59E0B] shadow-sm">
        <QalamStarWatermark className="hidden sm:block absolute right-6 top-1/2 -translate-y-1/2 w-40 h-24" />
        <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 py-3.5 sm:py-4 flex flex-wrap items-center justify-between gap-3 sm:gap-6">
          <button
            type="button"
            onClick={() => setStep('splash')}
            className="text-left whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-white block leading-none">
              Qalbi OS
            </span>
            <span className="text-[11px] font-medium text-amber-300 tracking-wide block mt-0.5">
              Wisdom for Excellence
            </span>
          </button>
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 min-w-0">
            <div
              dir="ltr"
              role="group"
              aria-label="Language"
              className="hidden sm:inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-black/20"
            >
              {COMPANION_LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLanguage(opt.code)}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    language === opt.code
                      ? 'bg-white text-[#065F46] dark:bg-[#F59E0B] dark:text-slate-950'
                      : 'text-emerald-100 hover:text-white'
                  }`}
                >
                  {opt.native}
                </button>
              ))}
            </div>
            <PWAInstallButton />
            <TutorialVideoHeaderLink />
            <ThemeToggleButton />
            <span className="hidden lg:inline text-xs font-medium text-emerald-100 whitespace-nowrap">
              {copy.headerHint}
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-6 py-8 lg:py-12 pb-24 flex flex-col justify-center">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <p className="text-sm font-medium text-[#D97706] dark:text-[#F59E0B] mb-2">
            {greeting}
          </p>
          <h1 className="text-3xl sm:text-4xl font-semibold text-[#1C1917] dark:text-[#F8FAFC] tracking-tight [text-wrap:balance]">
            {copy.heading}
          </h1>
          <p className="text-sm sm:text-base text-stone-600 dark:text-emerald-100/85 mt-2.5">
            {copy.subheading}
          </p>
          {/* Compact mobile language switcher */}
          <div
            dir="ltr"
            role="group"
            aria-label="Language"
            className="sm:hidden inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-stone-200/70 dark:bg-white/10 mt-5"
          >
            {COMPANION_LANG_OPTIONS.map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => setLanguage(opt.code)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  language === opt.code
                    ? 'bg-[#065F46] text-white dark:bg-[#F59E0B] dark:text-slate-950'
                    : 'text-stone-600 dark:text-emerald-100/80'
                }`}
              >
                {opt.native}
              </button>
            ))}
          </div>
        </div>

        {/* 3 Space Cards — Exact Role-Card Visual System */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {/* Card 1: Safety (Ivory/Sand with Emerald accents) */}
          <button
            type="button"
            onClick={() => onSelectHub('safety')}
            className={`group ${isRtl ? 'text-right' : 'text-left'} qalbi-sand-card rounded-3xl hover:border-[#065F46] dark:hover:border-[#F59E0B] p-7 lg:p-8 transition-all hover:shadow-md flex flex-col justify-between focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#065F46] cursor-pointer`}
          >
            <div>
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-[#042F2E] text-[#065F46] dark:text-[#F59E0B] flex items-center justify-center mb-6 group-hover:bg-[#065F46] group-hover:text-white transition-colors">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <h2 className="text-2xl font-semibold text-slate-900 dark:text-[#F8FAFC] mb-2">
                {copy.safetyTitle}
              </h2>
              <p className="text-sm text-slate-600 dark:text-emerald-100/85 leading-relaxed mb-6">
                {formatTemplate(copy.safetySubtitle, { name: safeCompanionName })}
              </p>

              <div className="space-y-2.5 text-sm text-slate-700 dark:text-emerald-100 border-t border-stone-200/80 dark:border-emerald-800 pt-5">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#065F46] dark:text-emerald-300 shrink-0" />
                  <span>{copy.safetyBullet1}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-[#D97706] dark:text-[#F59E0B] shrink-0" />
                  <span>{copy.safetyBullet2}</span>
                </div>
              </div>
            </div>

            <div className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-[#065F46] dark:text-[#F59E0B] group-hover:translate-x-1 transition-transform">
              {copy.safetyCta}
              <ArrowRight className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
            </div>
          </button>

          {/* Card 2: Local Directory (Ivory/Sand with Warm Gold accents) */}
          <button
            type="button"
            onClick={() => onSelectHub('directory')}
            className={`group ${isRtl ? 'text-right' : 'text-left'} qalbi-sand-card rounded-3xl hover:border-[#065F46] dark:hover:border-[#F59E0B] p-7 lg:p-8 transition-all hover:shadow-md flex flex-col justify-between focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#065F46] cursor-pointer`}
          >
            <div>
              <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-[#042F2E] text-[#B45309] dark:text-[#F59E0B] flex items-center justify-center mb-6 group-hover:bg-[#D97706] group-hover:text-white transition-colors">
                <Store className="w-7 h-7" />
              </div>
              <h2 className="text-2xl font-semibold text-slate-900 dark:text-[#F8FAFC] mb-2">
                {copy.directoryTitle}
              </h2>
              <p className="text-sm text-slate-600 dark:text-emerald-100/85 leading-relaxed mb-6">
                {copy.directorySubtitle}
              </p>

              <div className="space-y-2.5 text-sm text-slate-700 dark:text-emerald-100 border-t border-stone-200/80 dark:border-emerald-800 pt-5">
                <div className="flex items-center gap-2.5">
                  <MapPin className="w-4 h-4 text-[#065F46] dark:text-emerald-300 shrink-0" />
                  <span>{copy.directoryBullet1}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <PhoneCall className="w-4 h-4 text-[#D97706] dark:text-[#F59E0B] shrink-0" />
                  <span>{copy.directoryBullet2}</span>
                </div>
              </div>
            </div>

            <div className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-[#065F46] dark:text-[#F59E0B] group-hover:translate-x-1 transition-transform">
              {copy.directoryCta}
              <ArrowRight className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
            </div>
          </button>

          {/* Card 3: Library (Deep Emerald) */}
          <button
            type="button"
            onClick={() => onSelectHub('library')}
            className={`group ${isRtl ? 'text-right' : 'text-left'} bg-[#065F46] rounded-3xl border border-emerald-800 hover:bg-emerald-900 p-7 lg:p-8 transition-all shadow-sm hover:shadow-md flex flex-col justify-between text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97706] cursor-pointer`}
          >
            <div>
              <div className="w-14 h-14 rounded-2xl bg-white/10 text-amber-300 flex items-center justify-center mb-6 group-hover:bg-white/15 transition-colors">
                <BookOpen className="w-7 h-7" />
              </div>
              <h2 className="text-2xl font-semibold text-white mb-2">
                {copy.libraryTitle}
              </h2>
              <p className="text-sm text-emerald-100 leading-relaxed mb-6">
                {copy.librarySubtitle}
              </p>

              <div className="space-y-2.5 text-sm text-emerald-50 border-t border-white/15 pt-5">
                <div className="flex items-center gap-2.5">
                  <BookOpen className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>{copy.libraryBullet1}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>{copy.libraryBullet2}</span>
                </div>
              </div>
            </div>

            <div className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-amber-300 group-hover:translate-x-1 transition-transform">
              {copy.libraryCta}
              <ArrowRight className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
            </div>
          </button>
        </div>
      </main>
    </div>
  );
};
