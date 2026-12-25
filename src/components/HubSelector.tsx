import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Copy,
  Crown,
  Flame,
  LayoutGrid,
  LogIn,
  LogOut,
  MoonStar,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  Store,
  UserCircle2,
  X,
} from 'lucide-react';
import { CompanionAvatar } from './CompanionAvatar';
import { MembershipModal, type PlanId } from './MembershipModal';
import { useCompanion } from '../lib/companionContext';
import {
  COMPANION_LANG_OPTIONS,
  COMPANION_UI,
  GREETINGS,
  QURAN_PAUSE_VERSES,
  formatTemplate,
  getDaySlot,
  getLevelInfo,
  type CompanionLang,
} from '../lib/companionI18n';
import {
  markSpaceVisitedToday,
  readDailyProgress,
  saveDailyProgress,
  type DailyProgressState,
} from '../lib/dailyStreak';
import { ThemeToggleButton } from '../lib/theme';
import salahSerenityImg from '../assets/images/ilmsafe_salah_serenity_1795097812990.jpg';
import khidmatMarketImg from '../assets/images/bazaar_kirana_grocery_1797558098964.jpg';
import maktabatHeaderLight from '../assets/images/maktabat_header_light_1795746524461.jpg';
import maktabatHeaderNight from '../assets/images/maktabat_header_night_1795746523797.jpg';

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
  tapHabibiHint: string;
  habibiNotes: [string, string, string];
  lastUsed: string;
  continueIn: string;
  switchSpace: string;
  signOut: string;
  signIn: string;
  settingsLabel: string;
  appearanceLabel: string;
  companionLabel: string;
  renamePlaceholder: string;
  saveLabel: string;
  guestLabel: string;
  roleParent: string;
  roleStudent: string;
  safetyTitle: string;
  safetyMeta: string;
  safetySubtitle: string;
  safetyAction: string;
  directoryTitle: string;
  directoryMeta: string;
  directorySubtitle: string;
  directoryAction: string;
  libraryTitle: string;
  libraryMeta: string;
  librarySubtitle: string;
  libraryAction: string;
  tabSafety: string;
  tabDirectory: string;
  tabLibrary: string;
  plusBtn: string;
  streakUnit: string;
  dailySectionTitle: string;
  dailySectionMeta: string;
  questsTitle: string;
  questDhikrTitle: string;
  questDhikrSub: string;
  questReflectTitle: string;
  questReflectSub: string;
  questSpaceTitle: string;
  questSpaceSub: string;
  questDoneToast: string;
  reflectionTitle: string;
  nextVerse: string;
  copyVerse: string;
  copiedVerse: string;
  plusBannerTitle: string;
  plusBannerSub: string;
  plusBannerCta: string;
}

const HUB_I18N: Record<CompanionLang, HubCopy> = {
  en: {
    greeting: '{name} is here with you',
    subtitle: "Choose where you'd like to begin",
    tapHabibiHint: 'Tap {name} for a gentle reminder',
    habibiNotes: [
      'Meet {name} — Your tiny advisor & guide on the path.',
      '{name} is cheering you on to pray & study on time!',
      '{name} suggests a calm mint-tea breather whenever focus dips.',
    ],
    lastUsed: 'Last Used',
    continueIn: 'Continue in {space}',
    switchSpace: 'Switch Space',
    signOut: 'Sign Out',
    signIn: 'Sign In / Family Account',
    settingsLabel: 'Settings & Profile',
    appearanceLabel: 'Theme',
    companionLabel: 'Name Your Companion',
    renamePlaceholder: 'Habibi',
    saveLabel: 'Save',
    guestLabel: 'Browsing as Guest',
    roleParent: 'Parent',
    roleStudent: 'Student',
    safetyTitle: 'Safety',
    safetyMeta: 'Alerts · Vault · Prayer Pause',
    safetySubtitle:
      'Parental alerts, Safe Video Vault, Salah & Focus Lock, {name} Companion, and Prayer Pause.',
    safetyAction: 'Open Safety',
    directoryTitle: 'Khidmat Hub',
    directoryMeta: 'Chittoor · Verified · 1-Tap Call',
    directorySubtitle:
      'Chittoor local directory — verified shops, barbers, autos, clinics, 1-tap Call/WhatsApp/Maps & appointments.',
    directoryAction: 'Open Khidmat Hub',
    libraryTitle: 'Maktabat al-Hikmah',
    libraryMeta: 'Quran · Hadith · AI Tutor',
    librarySubtitle:
      'Offline Quran, Hadith, Hisn al-Muslim, study guides, AI Tutor & photo homework checker.',
    libraryAction: 'Open Maktabat al-Hikmah',
    tabSafety: 'Safety',
    tabDirectory: 'Khidmat Hub',
    tabLibrary: 'Maktabat al-Hikmah',
    plusBtn: 'Plus',
    streakUnit: 'day streak',
    dailySectionTitle: 'Daily Rhythm',
    dailySectionMeta: 'Small steps build lasting barakah',
    questsTitle: "Today's Quests",
    questDhikrTitle: 'Recite 10× SubhanAllah',
    questDhikrSub: 'Tap to count · +10 Barakah',
    questReflectTitle: "Read today's Quran reflection",
    questReflectSub: 'Tap to mark read · +10 Barakah',
    questSpaceTitle: 'Open a Qalbi OS space',
    questSpaceSub: 'Safety, Khidmat Hub, or Maktabat al-Hikmah · +10 Barakah',
    questDoneToast: 'MashaAllah! Daily quest complete · +10 Barakah',
    reflectionTitle: 'Daily Reflection',
    nextVerse: 'Another Verse',
    copyVerse: 'Copy',
    copiedVerse: 'Verse copied!',
    plusBannerTitle: 'Unlock Qalbi Plus for your home or Chittoor shop',
    plusBannerSub: 'Unlimited AI Tutor, multi-child family sync & verified partner placement — free core features always stay free.',
    plusBannerCta: 'View Plans',
  },
  te: {
    greeting: '{name} మీతోనే ఉంది',
    subtitle: 'మీరు ఎక్కడ ప్రారంభించాలనుకుంటున్నారో ఎంచుకోండి',
    tapHabibiHint: 'ఒక శుభ సూచన కోసం {name} పై ట్యాప్ చేయండి',
    habibiNotes: [
      '{name} ని కలవండి — మీ దారిలో చిన్న మార్గదర్శి & స్నేహితుడు.',
      'సమయానికి నమాజ్ & చదువు కోసం {name} మిమ్మల్ని ప్రోత్సహిస్తోంది!',
      'ఏకాగ్రత తగ్గినప్పుడు {name} ఒక చిన్న విరామం తీసుకోమని సూచిస్తోంది.',
    ],
    lastUsed: 'చివరిగా వాడినది',
    continueIn: '{space} లో కొనసాగండి',
    switchSpace: 'విభాగం మార్చండి',
    signOut: 'సైన్ అవుట్',
    signIn: 'సైన్ ఇన్ / ఫ్యామిలీ ఖాతా',
    settingsLabel: 'సెట్టింగులు & ప్రొఫైల్',
    appearanceLabel: 'థీమ్',
    companionLabel: 'మీ సహచరుడికి పేరు పెట్టండి',
    renamePlaceholder: 'Habibi',
    saveLabel: 'సేవ్',
    guestLabel: 'అతిథిగా చూస్తున్నారు',
    roleParent: 'తల్లిదండ్రులు',
    roleStudent: 'విద్యార్థి',
    safetyTitle: 'Safety',
    safetyMeta: 'అలర్ట్స్ · వాల్ట్ · ప్రార్థన విరామం',
    safetySubtitle:
      'పేరెంట్ అలర్ట్స్, సేఫ్ వీడియో వాల్ట్, సలాహ్ & ఫోకస్ లాక్, {name} కంపానియన్ మరియు ప్రార్థన విరామం.',
    safetyAction: 'Open Safety',
    directoryTitle: 'Khidmat Hub',
    directoryMeta: 'చిత్తూరు · నమ్మకమైనవి · 1-ట్యాప్ కాల్',
    directorySubtitle:
      'చిత్తూరు లోకల్ డైరెక్టరీ — నమ్మకమైన షాపులు, బార్బర్లు, ఆటోలు, క్లినిక్‌లు, 1-ట్యాప్ కాల్/వాట్సాప్/మ్యాప్స్.',
    directoryAction: 'Open Khidmat Hub',
    libraryTitle: 'Maktabat al-Hikmah',
    libraryMeta: 'ఖురాన్ · హదీస్ · AI ట్యూటర్',
    librarySubtitle:
      'ఆఫ్‌లైన్ ఖురాన్, హదీస్, హిస్న్ అల్-ముస్లిం, స్టడీ గైడ్‌లు, AI ట్యూటర్ & ఫోటో హోమ్‌వర్క్ చెకర్.',
    libraryAction: 'Maktabat al-Hikmah తెరవండి',
    tabSafety: 'సేఫ్టీ',
    tabDirectory: 'Khidmat Hub',
    tabLibrary: 'Maktabat al-Hikmah',
    plusBtn: 'Plus',
    streakUnit: 'రోజుల స్ట్రీక్',
    dailySectionTitle: 'రోజువారీ లయ',
    dailySectionMeta: 'చిన్న అడుగులే శాశ్వత బరకత్‌ను తెస్తాయి',
    questsTitle: 'ఈరోజు క్విస్ట్‌లు',
    questDhikrTitle: '10× సుబ్‌హానల్లాహ్ పఠించండి',
    questDhikrSub: 'లెక్కించడానికి నొక్కండి · +10 బరకత్',
    questReflectTitle: 'ఈరోజు ఖురాన్ సందేశం చదవండి',
    questReflectSub: 'చదివినట్లు గుర్తించండి · +10 బరకత్',
    questSpaceTitle: 'ఒక Qalbi OS విభాగాన్ని తెరవండి',
    questSpaceSub: 'Safety, Khidmat Hub, లేదా Maktabat al-Hikmah · +10 బరకత్',
    questDoneToast: 'మాషాఅల్లాహ్! నేటి క్విస్ట్ పూర్తయింది · +10 బరకత్',
    reflectionTitle: 'నేటి సందేశం',
    nextVerse: 'మరో ఆయత్',
    copyVerse: 'కాపీ',
    copiedVerse: 'ఆయత్ కాపీ అయింది!',
    plusBannerTitle: 'మీ ఇంటికి లేదా చిత్తూరు షాప్‌కు Qalbi Plus పొందండి',
    plusBannerSub: 'అపరిమిత AI ట్యూటర్, మల్టీ-చైల్డ్ సింక్ & వెరిఫైడ్ పార్ట్‌నర్ గుర్తింపు — ప్రధాన ఫీచర్లు ఎప్పటికీ ఉచితం.',
    plusBannerCta: 'ప్లాన్‌లు చూడండి',
  },
  ur: {
    greeting: '{name} آپ کے ساتھ ہے',
    subtitle: 'جہاں سے آپ شروع کرنا چاہیں منتخب کریں',
    tapHabibiHint: 'ایک پیاری یاد دہانی کے لیے {name} پر ٹیپ کریں',
    habibiNotes: [
      '{name} سے ملیے — راہِ حق میں آپ کا ننھا مشیر اور رہنما۔',
      '{name} وقت پر نماز اور مطالعے کے لیے آپ کی حوصلہ افزائی کر رہا ہے!',
      'ذہن تھک جائے تو {name} پودینے کی چائے جیسا پُرسکون وقفہ تجویز کرتا ہے۔',
    ],
    lastUsed: 'آخری استعمال شدہ',
    continueIn: '{space} میں جاری رکھیں',
    switchSpace: 'حصہ بدلیں',
    signOut: 'سائن آؤٹ',
    signIn: 'سائن ان / فیملی اکاؤنٹ',
    settingsLabel: 'ترتیبات اور پروفائل',
    appearanceLabel: 'تھیم',
    companionLabel: 'اپنے ساتھی کا نام رکھیں',
    renamePlaceholder: 'Habibi',
    saveLabel: 'محفوظ کریں',
    guestLabel: 'بطور مہمان براؤزنگ',
    roleParent: 'والدین',
    roleStudent: 'طالب علم',
    safetyTitle: 'Safety',
    safetyMeta: 'الرٹس · والٹ · نماز وقفہ',
    safetySubtitle:
      'والدین کے الرٹس، سیف ویڈیو والٹ، صلاۃ اور فوکس لاک، {name} ساتھی، اور نماز وقفہ۔',
    safetyAction: 'Open Safety',
    directoryTitle: 'Khidmat Hub',
    directoryMeta: 'چتور · تصدیق شدہ · 1-ٹیپ کال',
    directorySubtitle:
      'چتور مقامی ڈائریکٹری — تصدیق شدہ دکانیں، نائی، آٹوز، کلینکس، 1-ٹیپ کال/واٹس ایپ/میپس اور اپائنٹمنٹس۔',
    directoryAction: 'Open Khidmat Hub',
    libraryTitle: 'Maktabat al-Hikmah',
    libraryMeta: 'قرآن · حدیث · AI ٹیوٹر',
    librarySubtitle:
      'آف لائن قرآن، حدیث، حصن المسلم، اسٹڈی گائیڈز، AI ٹیوٹر اور فوٹو ہوم ورک چیکر۔',
    libraryAction: 'Maktabat al-Hikmah کھولیں',
    tabSafety: 'حفاظت',
    tabDirectory: 'Khidmat Hub',
    tabLibrary: 'Maktabat al-Hikmah',
    plusBtn: 'Plus',
    streakUnit: 'دن کا تسلسل',
    dailySectionTitle: 'روزمرہ معمول',
    dailySectionMeta: 'چھوٹے قدم مستقل برکت لاتے ہیں',
    questsTitle: 'آج کے اہداف',
    questDhikrTitle: '10 مرتبہ سبحان اللہ پڑھیں',
    questDhikrSub: 'گننے کے لیے ٹیپ کریں · +10 برکت',
    questReflectTitle: 'آج کی قرآنی آیت پڑھیں',
    questReflectSub: 'مکمل نشان لگائیں · +10 برکت',
    questSpaceTitle: 'کوئی Qalbi OS حصہ کھولیں',
    questSpaceSub: 'Safety، Khidmat Hub یا Maktabat al-Hikmah · +10 برکت',
    questDoneToast: 'ماشاءاللہ! آج کا ہدف مکمل · +10 برکت',
    reflectionTitle: 'آج کی روشنی',
    nextVerse: 'اگلی آیت',
    copyVerse: 'کاپی',
    copiedVerse: 'آیت کاپی ہو گئی!',
    plusBannerTitle: 'اپنے گھر یا چتور کی دکان کے لیے Qalbi Plus حاصل کریں',
    plusBannerSub: 'لامحدود AI ٹیوٹر، فیملی سنک اور تصدیق شدہ پارٹنر جگہ — بنیادی فیچرز ہمیشہ مفت ہیں۔',
    plusBannerCta: 'پلانز دیکھیں',
  },
  hi: {
    greeting: '{name} आपके साथ है',
    subtitle: 'चुनें कि आप कहाँ से शुरू करना चाहते हैं',
    tapHabibiHint: 'एक प्यारी याद के लिए {name} पर टैप करें',
    habibiNotes: [
      '{name} से मिलें — राह पर आपका नन्हा सलाहकार और मार्गदर्शक।',
      'समय पर नमाज़ और पढ़ाई के लिए {name} आपका हौसला बढ़ा रहा है!',
      'थकान महसूस हो तो {name} एक छोटा सा शांत विराम लेने का सुझाव देता है।',
    ],
    lastUsed: 'हाल ही में उपयोग किया गया',
    continueIn: '{space} में जारी रखें',
    switchSpace: 'जगह बदलें',
    signOut: 'साइन आउट',
    signIn: 'साइन इन / फ़ैमिली अकाउंट',
    settingsLabel: 'सेटिंग्स और प्रोफ़ाइल',
    appearanceLabel: 'थीम',
    companionLabel: 'अपने साथी का नाम रखें',
    renamePlaceholder: 'Habibi',
    saveLabel: 'सेव',
    guestLabel: 'अतिथि के रूप में',
    roleParent: 'अभिभावक',
    roleStudent: 'विद्यार्थी',
    safetyTitle: 'Safety',
    safetyMeta: 'अलर्ट्स · वॉल्ट · प्रार्थना विराम',
    safetySubtitle:
      'अभिभावक अलर्ट्स, सेफ़ वीडियो वॉल्ट, सलाह व फ़ोकस लॉक, {name} साथी, और प्रार्थना विराम।',
    safetyAction: 'Open Safety',
    directoryTitle: 'Khidmat Hub',
    directoryMeta: 'चित्तूर · सत्यापित · 1-टैप कॉल',
    directorySubtitle:
      'चित्तूर लोकल डायरेक्टरी — सत्यापित दुकानें, नाई, ऑटो, क्लिनिक, 1-टैप कॉल/व्हाट्सऐप/मैप्स और अपॉइंटमेंट।',
    directoryAction: 'Open Khidmat Hub',
    libraryTitle: 'Maktabat al-Hikmah',
    libraryMeta: 'क़ुरआन · हदीस · AI ट्यूटर',
    librarySubtitle:
      'ऑफ़लाइन क़ुरआन, हदीस, हिस्न अल-मुस्लिम, स्टडी गाइड, AI ट्यूटर और फ़ोटो होमवर्क चेकर।',
    libraryAction: 'Maktabat al-Hikmah खोलें',
    tabSafety: 'सुरक्षा',
    tabDirectory: 'Khidmat Hub',
    tabLibrary: 'Maktabat al-Hikmah',
    plusBtn: 'Plus',
    streakUnit: 'दिन की स्ट्रीक',
    dailySectionTitle: 'दैनिक लय',
    dailySectionMeta: 'छोटे कदम सच्ची बरकत लाते हैं',
    questsTitle: 'आज के लक्ष्य',
    questDhikrTitle: '10× सुबहानअल्लाह पढ़ें',
    questDhikrSub: 'गिनने के लिए टैप करें · +10 बरकत',
    questReflectTitle: 'आज का क़ुरआन विचार पढ़ें',
    questReflectSub: 'पढ़ा हुआ चिह्नित करें · +10 बरकत',
    questSpaceTitle: 'कोई Qalbi OS भाग खोलें',
    questSpaceSub: 'Safety, Khidmat Hub, या Maktabat al-Hikmah · +10 बरकत',
    questDoneToast: 'माशाअल्लाह! दैनिक लक्ष्य पूरा · +10 बरकत',
    reflectionTitle: 'दैनिक विचार',
    nextVerse: 'अगली आयत',
    copyVerse: 'कॉपी',
    copiedVerse: 'आयत कॉपी हो गई!',
    plusBannerTitle: 'अपने घर या चित्तूर दुकान के लिए Qalbi Plus चुनें',
    plusBannerSub: 'असीमित AI ट्यूटर, फ़ैमिली सिंक और सत्यापित पार्टनर पहचान — मुख्य सुविधाएँ हमेशा मुफ़्त।',
    plusBannerCta: 'प्लान्स देखें',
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

const CARD_SPRING = {
  type: 'spring' as const,
  stiffness: 340,
  damping: 26,
  mass: 0.9,
};

export const HubSelector: React.FC<HubSelectorProps> = ({
  role = null,
  userName,
  isSignedIn = false,
  lastHub,
  onSelectHub,
  onSignIn,
  onSignOut,
}) => {
  const {
    name: companionName,
    renameCompanion,
    mood,
    language,
    setLanguage,
    barakahPoints,
    dhikrToday,
    prayersToday,
    studyMinutesToday,
    incrementDhikr,
    awardBarakah,
    openPrayerPause,
    showToast,
  } = useCompanion();
  const safeCompanionName = companionName?.trim() || 'Habibi';
  const copy = getHubCopy(language);
  const ui = COMPANION_UI[language] ?? COMPANION_UI.en;
  const levelInfo = getLevelInfo(barakahPoints, language);
  const dayGreeting =
    GREETINGS[language]?.[getDaySlot()] ?? GREETINGS.en[getDaySlot()];
  const isRtl = language === 'ur';

  const [menuOpen, setMenuOpen] = useState(false);
  const [plansOpen, setPlansOpen] = useState(false);
  const [initialPlan, setInitialPlan] = useState<PlanId | null>(null);
  const [nameDraft, setNameDraft] = useState(safeCompanionName);
  const [noteIndex, setNoteIndex] = useState(0);
  const [habibiBounceKey, setHabibiBounceKey] = useState(0);
  const [hoveredCard, setHoveredCard] = useState<HubKey | null>(null);
  const [daily, setDaily] = useState<DailyProgressState>(() => readDailyProgress());
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setNameDraft(safeCompanionName);
  }, [safeCompanionName]);

  // Auto-award 10× SubhanAllah daily quest
  useEffect(() => {
    if (dhikrToday >= 10 && !daily.dhikrGoalAwardedToday) {
      const next = saveDailyProgress({ ...daily, dhikrGoalAwardedToday: true });
      setDaily(next);
      awardBarakah(10, copy.questDoneToast);
    }
  }, [dhikrToday, daily, awardBarakah, copy.questDoneToast]);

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

  const handleTapCompanion = () => {
    setNoteIndex((prev) => (prev + 1) % copy.habibiNotes.length);
    setHabibiBounceKey((prev) => prev + 1);
  };

  const handleEnterHub = (hub: HubKey) => {
    markSpaceVisitedToday();
    const latest = readDailyProgress();
    if (!latest.spaceAwardedToday) {
      saveDailyProgress({ ...latest, spaceVisitedToday: true, spaceAwardedToday: true });
      awardBarakah(10, copy.questDoneToast);
    }
    onSelectHub(hub);
  };

  const handleCompleteReflection = () => {
    const next = saveDailyProgress({
      ...daily,
      reflectionReadToday: true,
      reflectionAwardedToday: true,
    });
    const shouldAward = !daily.reflectionAwardedToday;
    setDaily(next);
    if (shouldAward) {
      awardBarakah(10, copy.questDoneToast);
    }
  };

  const handleNextVerse = () => {
    const nextIdx = (daily.verseIndex + 1) % QURAN_PAUSE_VERSES.length;
    setDaily(saveDailyProgress({ ...daily, verseIndex: nextIdx }));
  };

  const currentVerse = QURAN_PAUSE_VERSES[daily.verseIndex % QURAN_PAUSE_VERSES.length];

  const handleCopyVerse = async () => {
    const text = `${currentVerse.arabic}\n"${currentVerse.translation[language] ?? currentVerse.translation.en}"\n— ${currentVerse.ref} (via Qalbi OS)`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard fallback silently handled
    }
    showToast(copy.copiedVerse);
  };

  const lastHubTitle =
    lastHub === 'safety'
      ? copy.safetyTitle
      : lastHub === 'directory'
        ? copy.directoryTitle
        : lastHub === 'library'
          ? copy.libraryTitle
          : null;

  const completedQuests =
    (dhikrToday >= 10 ? 1 : 0) +
    (daily.reflectionReadToday ? 1 : 0) +
    (daily.spaceVisitedToday ? 1 : 0);

  return (
    <MotionConfig reducedMotion="user">
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        className="relative min-h-screen w-full overflow-x-clip bg-[#FAF8F5] dark:bg-[#042F2E] hikmora-global-bg text-[#1C1917] dark:text-[#F8FAFC] flex flex-col"
      >
        {/* Soft Ambient Light Orbs */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 overflow-hidden z-0"
        >
          <div className="absolute -top-28 -left-24 w-96 h-96 rounded-full bg-emerald-500/8 dark:bg-emerald-400/10 blur-3xl" />
          <div className="absolute top-1/3 -right-28 w-[26rem] h-[26rem] rounded-full bg-amber-400/12 dark:bg-amber-400/8 blur-3xl" />
          <div className="absolute -bottom-32 left-1/3 w-96 h-96 rounded-full bg-emerald-700/6 dark:bg-teal-400/8 blur-3xl" />
        </div>

        {/* Clean Sticky Top Bar */}
        <header className="sticky top-0 z-30 w-full bg-[#FAF8F5]/85 dark:bg-[#042F2E]/85 backdrop-blur-md border-b border-stone-200/70 dark:border-amber-400/15">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-6">
            <span className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#065F46] dark:text-amber-300 whitespace-nowrap shrink-0">
              Qalbi OS
            </span>

            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              {/* Desktop 4-language segmented control */}
              <div
                dir="ltr"
                role="group"
                aria-label="Language"
                className="hidden md:inline-flex items-center gap-0.5 p-1 rounded-xl bg-stone-200/65 dark:bg-white/10"
              >
                {COMPANION_LANG_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setLanguage(opt.code)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer min-h-[34px] ${
                      language === opt.code
                        ? 'bg-[#065F46] text-white dark:bg-[#F59E0B] dark:text-slate-950 shadow-2xs'
                        : 'text-stone-600 dark:text-emerald-100/85 hover:text-stone-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.native}
                  </button>
                ))}
              </div>

              {/* Qalbi Plus Trigger */}
              <button
                type="button"
                onClick={() => {
                  setInitialPlan(null);
                  setPlansOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 h-11 rounded-xl bg-[#D97706] hover:bg-amber-600 text-white text-xs font-semibold shadow-2xs transition-all active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Crown className="w-4 h-4 shrink-0" />
                <span>{copy.plusBtn}</span>
              </button>

              {/* Settings / Profile Button & Animated Popover */}
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  aria-label={copy.settingsLabel}
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((prev) => !prev)}
                  className="inline-flex items-center justify-center gap-2 min-w-[44px] h-11 sm:px-3 rounded-xl border border-stone-200/90 dark:border-emerald-700/70 bg-white/90 dark:bg-[#064E3B]/90 text-[#065F46] dark:text-amber-300 hover:border-[#065F46] dark:hover:border-[#F59E0B] transition-all active:scale-[0.97] cursor-pointer shadow-2xs"
                >
                  {isSignedIn ? (
                    <UserCircle2 className="w-5 h-5 shrink-0" />
                  ) : (
                    <Settings className="w-5 h-5 shrink-0" />
                  )}
                  <span className="hidden lg:inline text-xs font-semibold text-stone-700 dark:text-emerald-100 whitespace-nowrap">
                    {isSignedIn && userName ? userName : copy.settingsLabel}
                  </span>
                </button>

                <AnimatePresence>
                  {menuOpen && (
                    <motion.div
                      role="dialog"
                      aria-label={copy.settingsLabel}
                      initial={{ opacity: 0, y: 8, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.97 }}
                      transition={{ duration: 0.16, ease: 'easeOut' }}
                      className={`absolute ${
                        isRtl ? 'left-0' : 'right-0'
                      } mt-2.5 w-72 rounded-2xl bg-white/98 dark:bg-[#064E3B]/98 backdrop-blur-md border border-stone-200 dark:border-amber-400/30 shadow-2xl p-4 space-y-4 z-50`}
                    >
                      <div className="flex items-center justify-between pb-2.5 border-b border-stone-100 dark:border-emerald-800">
                        <span className="text-sm font-semibold text-stone-900 dark:text-white">
                          {copy.settingsLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => setMenuOpen(false)}
                          aria-label="Close"
                          className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 dark:text-emerald-200 dark:hover:text-white cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-medium text-stone-600 dark:text-emerald-100/85">
                          {copy.appearanceLabel}
                        </span>
                        <ThemeToggleButton />
                      </div>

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
                            className="px-3.5 py-2 rounded-xl bg-[#065F46] dark:bg-[#F59E0B] text-white dark:text-slate-950 text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap min-h-[38px]"
                          >
                            {copy.saveLabel}
                          </button>
                        </div>
                      </form>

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
                              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-stone-200 dark:border-emerald-700 text-xs font-semibold text-stone-700 dark:text-emerald-100 hover:bg-stone-50 dark:hover:bg-[#042F2E] transition-colors cursor-pointer min-h-[42px]"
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
                              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[#065F46] dark:bg-[#F59E0B] text-white dark:text-slate-950 text-xs font-semibold hover:bg-emerald-900 transition-colors cursor-pointer min-h-[42px]"
                            >
                              <LogIn className="w-3.5 h-3.5" />
                              {copy.signIn}
                            </button>
                          )
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </header>

        {/* Main Stage */}
        <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-7 sm:py-10 pb-16 flex flex-col items-center">
          {/* Compact Mobile 4-Language Switcher */}
          <div
            dir="ltr"
            role="group"
            aria-label="Language"
            className="md:hidden inline-flex items-center gap-0.5 p-1 rounded-xl bg-stone-200/70 dark:bg-white/10 mb-6"
          >
            {COMPANION_LANG_OPTIONS.map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => setLanguage(opt.code)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer min-h-[36px] ${
                  language === opt.code
                    ? 'bg-[#065F46] text-white dark:bg-[#F59E0B] dark:text-slate-950'
                    : 'text-stone-600 dark:text-emerald-100/85'
                }`}
              >
                {opt.native}
              </button>
            ))}
          </div>

          {/* Interactive Welcome Header featuring Habibi + Live Level/Streak */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="text-center max-w-2xl mx-auto mb-8 sm:mb-10 flex flex-col items-center w-full"
          >
            <button
              type="button"
              onClick={handleTapCompanion}
              aria-label={formatTemplate(copy.tapHabibiHint, { name: safeCompanionName })}
              className="group relative mb-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#065F46] rounded-[30px]"
            >
              <motion.div
                key={habibiBounceKey}
                initial={habibiBounceKey > 0 ? { scale: 0.88, rotate: -5 } : false}
                animate={{ scale: 1, rotate: 0 }}
                transition={CARD_SPRING}
                className="relative p-1.5 rounded-[28px] bg-gradient-to-br from-[#D97706]/50 via-amber-200/35 to-[#065F46]/45 shadow-[0_14px_32px_-14px_rgba(6,95,70,0.42)] group-hover:scale-105 transition-transform duration-200"
              >
                <CompanionAvatar
                  mood={mood}
                  name={safeCompanionName}
                  animate={mood === 'thriving'}
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-[22px] border border-white/70 dark:border-amber-300/30"
                />
              </motion.div>
            </button>

            <p className="text-xs sm:text-sm font-medium text-[#B45309] dark:text-[#F59E0B] mb-1.5">
              {dayGreeting}
              <span className="mx-1.5 text-stone-400 dark:text-emerald-400/50" aria-hidden="true">
                ·
              </span>
              {formatTemplate(copy.greeting, { name: safeCompanionName })}
            </p>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold text-[#1C1917] dark:text-[#F8FAFC] tracking-tight leading-[1.1] [text-wrap:balance]">
              {copy.subtitle}
            </h1>

            {/* Gently Interactive Rotating Companion Whisper */}
            <div className="min-h-[26px] mt-2 flex items-center justify-center">
              <AnimatePresence mode="wait">
                <motion.p
                  key={`${language}-${noteIndex}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22 }}
                  className="text-xs sm:text-sm text-stone-600 dark:text-emerald-100/80 max-w-md"
                >
                  {habibiBounceKey > 0
                    ? formatTemplate(copy.habibiNotes[noteIndex], { name: safeCompanionName })
                    : formatTemplate(copy.tapHabibiHint, { name: safeCompanionName })}
                </motion.p>
              </AnimatePresence>
            </div>

            {/* Clean Unboxed Streak & Barakah Progress Strip */}
            <div className="w-full max-w-md mt-4 space-y-1.5">
              <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs font-medium text-stone-700 dark:text-emerald-100/90 tabular-nums">
                <span className="inline-flex items-center gap-1 font-semibold text-[#B45309] dark:text-amber-300">
                  <Flame className="w-3.5 h-3.5" />
                  {daily.streakDays} {copy.streakUnit}
                </span>
                <span aria-hidden="true" className="text-stone-300 dark:text-emerald-700">·</span>
                <span>
                  {formatTemplate(ui.levelLine, {
                    level: levelInfo.level,
                    title: levelInfo.title,
                    pts: levelInfo.pointsInLevel,
                  })}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-stone-200/85 dark:bg-emerald-950/75 overflow-hidden">
                <div
                  className="h-full rounded-full barakah-progress-fill transition-all duration-500"
                  style={{ width: `${Math.max(4, levelInfo.pointsInLevel)}%` }}
                />
              </div>
            </div>

            {lastHub && lastHubTitle && (
              <button
                type="button"
                onClick={() => handleEnterHub(lastHub)}
                className="mt-3 inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#065F46] dark:text-amber-300 hover:text-[#D97706] dark:hover:text-amber-200 underline underline-offset-4 decoration-[#065F46]/35 dark:decoration-amber-300/40 transition-colors cursor-pointer min-h-[36px]"
              >
                <span>{formatTemplate(copy.continueIn, { space: lastHubTitle })}</span>
                <ArrowRight className={`w-3.5 h-3.5 ${isRtl ? 'rotate-180' : ''}`} />
              </button>
            )}
          </motion.div>

          {/* 3 Rich Photographic Interactive Space Cards */}
          <section
            aria-label={copy.subtitle}
            className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-7 w-full items-stretch"
          >
            {/* Card 1: Safety */}
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
              whileHover={{ y: -6 }}
              whileTap={{ scale: 0.985 }}
              onMouseEnter={() => setHoveredCard('safety')}
              onMouseLeave={() => setHoveredCard(null)}
              onClick={() => handleEnterHub('safety')}
              className={`group relative overflow-hidden ${
                isRtl ? 'text-right' : 'text-left'
              } bg-[#065F46] rounded-[26px] border flex flex-col justify-between text-white cursor-pointer transition-shadow duration-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D97706] ${
                hoveredCard && hoveredCard !== 'safety'
                  ? 'opacity-92 md:opacity-85'
                  : 'opacity-100'
              } ${
                lastHub === 'safety'
                  ? 'border-[#F59E0B] ring-2 ring-[#F59E0B]/45 shadow-[0_22px_48px_-18px_rgba(6,95,70,0.58)]'
                  : 'border-emerald-800 hover:border-amber-300/65 shadow-[0_18px_40px_-20px_rgba(6,95,70,0.5)] hover:shadow-[0_28px_54px_-18px_rgba(6,95,70,0.62)]'
              }`}
            >
              <div className="relative h-40 sm:h-44 w-full overflow-hidden">
                <img
                  src={salahSerenityImg}
                  alt="Calm sunlit masjid arches representing Safety and Prayer Pause"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-108"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#065F46] via-[#065F46]/45 to-emerald-950/25" />
                {lastHub === 'safety' && (
                  <span
                    className={`absolute top-4 ${
                      isRtl ? 'left-4' : 'right-4'
                    } text-[11px] font-semibold tracking-wide text-amber-200 bg-[#042F2E]/75 backdrop-blur-sm px-2.5 py-1 rounded-lg`}
                  >
                    {copy.lastUsed}
                  </span>
                )}
              </div>

              <div className="relative px-6 sm:px-7 pb-7 pt-2 flex-1 flex flex-col justify-between">
                <div>
                  <div className="-mt-9 mb-4 w-13 h-13 rounded-2xl bg-[#042F2E] border border-amber-300/45 text-amber-300 flex items-center justify-center shadow-lg transition-transform duration-200 group-hover:scale-108">
                    <ShieldCheck className="w-6 h-6" />
                  </div>

                  <p className="text-xs font-medium text-amber-200/95 mb-1.5">
                    {copy.safetyMeta}
                  </p>
                  <h2 className="font-display text-2xl sm:text-[27px] font-semibold text-white mb-2 leading-tight">
                    {copy.safetyTitle}
                  </h2>
                  <p className="text-sm text-emerald-100/90 leading-relaxed">
                    {formatTemplate(copy.safetySubtitle, { name: safeCompanionName })}
                  </p>
                </div>

                <div className="mt-7 pt-4 border-t border-white/15 flex items-center justify-between text-sm font-semibold text-amber-300">
                  <span>{copy.safetyAction}</span>
                  <span className="w-8 h-8 rounded-full bg-white/12 flex items-center justify-center transition-all duration-200 group-hover:bg-[#D97706] group-hover:text-white">
                    <ArrowRight
                      className={`w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 ${
                        isRtl ? 'rotate-180 group-hover:-translate-x-0.5' : ''
                      }`}
                    />
                  </span>
                </div>
              </div>
            </motion.button>

            {/* Card 2: Khidmat Hub */}
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.13, ease: [0.16, 1, 0.3, 1] }}
              whileHover={{ y: -6 }}
              whileTap={{ scale: 0.985 }}
              onMouseEnter={() => setHoveredCard('directory')}
              onMouseLeave={() => setHoveredCard(null)}
              onClick={() => handleEnterHub('directory')}
              className={`group relative overflow-hidden ${
                isRtl ? 'text-right' : 'text-left'
              } qalbi-sand-card rounded-[26px] border flex flex-col justify-between cursor-pointer transition-shadow duration-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D97706] ${
                hoveredCard && hoveredCard !== 'directory'
                  ? 'opacity-92 md:opacity-85'
                  : 'opacity-100'
              } ${
                lastHub === 'directory'
                  ? 'border-[#D97706] ring-2 ring-[#D97706]/45 dark:border-[#F59E0B] dark:ring-[#F59E0B]/45 shadow-[0_22px_48px_-18px_rgba(180,83,9,0.34)]'
                  : 'border-[#D97706]/35 dark:border-[#F59E0B]/35 hover:border-[#D97706] dark:hover:border-[#F59E0B] shadow-[0_18px_40px_-20px_rgba(180,83,9,0.24)] hover:shadow-[0_28px_54px_-18px_rgba(180,83,9,0.34)]'
              }`}
            >
              <div className="relative h-40 sm:h-44 w-full overflow-hidden">
                <img
                  src={khidmatMarketImg}
                  alt="Warm sunlit neighborhood shop representing Khidmat Hub local directory"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-108"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#F5EFE4] via-[#F5EFE4]/35 to-stone-900/20 dark:from-[#064E3B] dark:via-[#064E3B]/45 dark:to-emerald-950/30" />
                {lastHub === 'directory' && (
                  <span
                    className={`absolute top-4 ${
                      isRtl ? 'left-4' : 'right-4'
                    } text-[11px] font-semibold tracking-wide text-amber-100 bg-[#92400E]/85 backdrop-blur-sm px-2.5 py-1 rounded-lg`}
                  >
                    {copy.lastUsed}
                  </span>
                )}
              </div>

              <div className="relative px-6 sm:px-7 pb-7 pt-2 flex-1 flex flex-col justify-between">
                <div>
                  <div className="-mt-9 mb-4 w-13 h-13 rounded-2xl bg-[#D97706] border border-amber-200/70 text-white flex items-center justify-center shadow-lg transition-transform duration-200 group-hover:scale-108">
                    <Store className="w-6 h-6" />
                  </div>

                  <p className="text-xs font-medium text-[#B45309] dark:text-amber-300 mb-1.5">
                    {copy.directoryMeta}
                  </p>
                  <h2 className="font-display text-2xl sm:text-[27px] font-semibold text-[#1C1917] dark:text-[#F8FAFC] mb-2 leading-tight">
                    {copy.directoryTitle}
                  </h2>
                  <p className="text-sm text-stone-700 dark:text-emerald-100/90 leading-relaxed">
                    {copy.directorySubtitle}
                  </p>
                </div>

                <div className="mt-7 pt-4 border-t border-stone-900/12 dark:border-amber-300/20 flex items-center justify-between text-sm font-semibold text-[#B45309] dark:text-amber-300">
                  <span>{copy.directoryAction}</span>
                  <span className="w-8 h-8 rounded-full bg-amber-600/12 dark:bg-white/10 flex items-center justify-center transition-all duration-200 group-hover:bg-[#D97706] group-hover:text-white">
                    <ArrowRight
                      className={`w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 ${
                        isRtl ? 'rotate-180 group-hover:-translate-x-0.5' : ''
                      }`}
                    />
                  </span>
                </div>
              </div>
            </motion.button>

            {/* Card 3: Library */}
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
              whileHover={{ y: -6 }}
              whileTap={{ scale: 0.985 }}
              onMouseEnter={() => setHoveredCard('library')}
              onMouseLeave={() => setHoveredCard(null)}
              onClick={() => handleEnterHub('library')}
              className={`group relative overflow-hidden ${
                isRtl ? 'text-right' : 'text-left'
              } bg-white dark:bg-[#064E3B] rounded-[26px] border flex flex-col justify-between cursor-pointer transition-shadow duration-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#065F46] ${
                hoveredCard && hoveredCard !== 'library'
                  ? 'opacity-92 md:opacity-85'
                  : 'opacity-100'
              } ${
                lastHub === 'library'
                  ? 'border-[#065F46] ring-2 ring-[#D97706]/45 dark:border-[#F59E0B] dark:ring-[#F59E0B]/45 shadow-[0_22px_48px_-18px_rgba(6,95,70,0.34)]'
                  : 'border-[#065F46]/18 dark:border-emerald-700/70 hover:border-[#065F46] dark:hover:border-[#F59E0B] shadow-[0_18px_40px_-20px_rgba(6,95,70,0.22)] hover:shadow-[0_28px_54px_-18px_rgba(6,95,70,0.32)]'
              }`}
            >
              <div className="relative h-40 sm:h-44 w-full overflow-hidden">
                <img
                  src={maktabatHeaderLight}
                  alt="Maktabat al-Hikmah library arches and warm light"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover dark:hidden transition-transform duration-700 ease-out group-hover:scale-108"
                />
                <img
                  src={maktabatHeaderNight}
                  alt="Maktabat al-Hikmah library night arches"
                  referrerPolicy="no-referrer"
                  className="hidden dark:block w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-108"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-white via-white/30 to-emerald-950/18 dark:from-[#064E3B] dark:via-[#064E3B]/45 dark:to-emerald-950/30" />
                {lastHub === 'library' && (
                  <span
                    className={`absolute top-4 ${
                      isRtl ? 'left-4' : 'right-4'
                    } text-[11px] font-semibold tracking-wide text-white bg-[#065F46]/85 backdrop-blur-sm px-2.5 py-1 rounded-lg`}
                  >
                    {copy.lastUsed}
                  </span>
                )}
              </div>

              <div className="relative px-6 sm:px-7 pb-7 pt-2 flex-1 flex flex-col justify-between">
                <div>
                  <div className="-mt-9 mb-4 w-13 h-13 rounded-2xl bg-[#065F46] dark:bg-[#042F2E] border border-emerald-200/60 dark:border-amber-300/35 text-amber-200 dark:text-amber-300 flex items-center justify-center shadow-lg transition-transform duration-200 group-hover:scale-108">
                    <BookOpen className="w-6 h-6" />
                  </div>

                  <p className="text-xs font-medium text-[#065F46] dark:text-emerald-200 mb-1.5">
                    {copy.libraryMeta}
                  </p>
                  <h2 className="font-display text-2xl sm:text-[27px] font-semibold text-[#1C1917] dark:text-[#F8FAFC] mb-2 leading-tight">
                    {copy.libraryTitle}
                  </h2>
                  <p className="text-sm text-stone-600 dark:text-emerald-100/90 leading-relaxed">
                    {copy.librarySubtitle}
                  </p>
                </div>

                <div className="mt-7 pt-4 border-t border-stone-900/10 dark:border-emerald-800 flex items-center justify-between text-sm font-semibold text-[#065F46] dark:text-amber-300">
                  <span>{copy.libraryAction}</span>
                  <span className="w-8 h-8 rounded-full bg-[#065F46]/10 dark:bg-white/10 flex items-center justify-center transition-all duration-200 group-hover:bg-[#065F46] group-hover:text-white dark:group-hover:bg-[#F59E0B] dark:group-hover:text-[#042F2E]">
                    <ArrowRight
                      className={`w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 ${
                        isRtl ? 'rotate-180 group-hover:-translate-x-0.5' : ''
                      }`}
                    />
                  </span>
                </div>
              </div>
            </motion.button>
          </section>

          {/* Daily Rhythm: Wholesome Habit Loop & Daily Reflection */}
          <section
            aria-label={copy.dailySectionTitle}
            className="w-full mt-12 sm:mt-14 pt-8 border-t border-stone-200/80 dark:border-emerald-800/70"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-6">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917] dark:text-amber-50">
                  {copy.dailySectionTitle}
                </h2>
                <p className="text-xs sm:text-sm text-stone-600 dark:text-emerald-100/80 mt-0.5">
                  {copy.dailySectionMeta}
                </p>
              </div>
              <p className="text-xs font-medium text-stone-500 dark:text-emerald-200/80 tabular-nums">
                {prayersToday}/5 {ui.prayersLabel} · {dhikrToday} {ui.dhikrLabel} · {studyMinutesToday} {ui.minUnit}
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
              {/* Today's Quests */}
              <div className="qalbi-sand-card rounded-[26px] border border-[#D97706]/25 dark:border-amber-400/20 p-6 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-xl font-semibold text-[#1C1917] dark:text-amber-50">
                      {copy.questsTitle}
                    </h3>
                    <span className="text-xs font-semibold text-[#065F46] dark:text-amber-300 tabular-nums">
                      {completedQuests}/3
                    </span>
                  </div>

                  <div className="divide-y divide-stone-900/10 dark:divide-emerald-800/80">
                    {/* Quest 1: 10× SubhanAllah */}
                    <button
                      type="button"
                      onClick={() => incrementDhikr(1)}
                      className="w-full py-3.5 flex items-center justify-between gap-3 text-start hover:opacity-85 transition-opacity cursor-pointer min-h-[56px]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {dhikrToday >= 10 ? (
                          <CheckCircle2 className="w-5 h-5 text-[#065F46] dark:text-amber-300 shrink-0" />
                        ) : (
                          <Circle className="w-5 h-5 text-stone-400 dark:text-emerald-500 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-semibold truncate ${
                              dhikrToday >= 10
                                ? 'text-stone-500 dark:text-emerald-300/70 line-through'
                                : 'text-[#1C1917] dark:text-amber-50'
                            }`}
                          >
                            {copy.questDhikrTitle}
                          </p>
                          <p className="text-xs text-stone-600 dark:text-emerald-100/75">
                            {copy.questDhikrSub}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-[#B45309] dark:text-amber-300 tabular-nums shrink-0">
                        {Math.min(10, dhikrToday)}/10
                      </span>
                    </button>

                    {/* Quest 2: Daily Reflection */}
                    <button
                      type="button"
                      onClick={handleCompleteReflection}
                      className="w-full py-3.5 flex items-center justify-between gap-3 text-start hover:opacity-85 transition-opacity cursor-pointer min-h-[56px]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {daily.reflectionReadToday ? (
                          <CheckCircle2 className="w-5 h-5 text-[#065F46] dark:text-amber-300 shrink-0" />
                        ) : (
                          <Circle className="w-5 h-5 text-stone-400 dark:text-emerald-500 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-semibold truncate ${
                              daily.reflectionReadToday
                                ? 'text-stone-500 dark:text-emerald-300/70 line-through'
                                : 'text-[#1C1917] dark:text-amber-50'
                            }`}
                          >
                            {copy.questReflectTitle}
                          </p>
                          <p className="text-xs text-stone-600 dark:text-emerald-100/75">
                            {copy.questReflectSub}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-[#065F46] dark:text-amber-300 shrink-0">
                        {daily.reflectionReadToday ? '1/1' : '0/1'}
                      </span>
                    </button>

                    {/* Quest 3: Visit a Space */}
                    <button
                      type="button"
                      onClick={() => handleEnterHub(lastHub ?? 'library')}
                      className="w-full py-3.5 flex items-center justify-between gap-3 text-start hover:opacity-85 transition-opacity cursor-pointer min-h-[56px]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {daily.spaceVisitedToday ? (
                          <CheckCircle2 className="w-5 h-5 text-[#065F46] dark:text-amber-300 shrink-0" />
                        ) : (
                          <Circle className="w-5 h-5 text-stone-400 dark:text-emerald-500 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-semibold truncate ${
                              daily.spaceVisitedToday
                                ? 'text-stone-500 dark:text-emerald-300/70 line-through'
                                : 'text-[#1C1917] dark:text-amber-50'
                            }`}
                          >
                            {copy.questSpaceTitle}
                          </p>
                          <p className="text-xs text-stone-600 dark:text-emerald-100/75">
                            {copy.questSpaceSub}
                          </p>
                        </div>
                      </div>
                      <ArrowRight
                        className={`w-4 h-4 text-stone-400 dark:text-emerald-300 shrink-0 ${
                          isRtl ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => incrementDhikr(1)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white/90 dark:bg-emerald-950/75 border border-stone-200 dark:border-emerald-700 text-sm font-semibold text-[#065F46] dark:text-amber-200 hover:border-[#065F46] active:scale-[0.98] transition-all cursor-pointer min-h-[46px]"
                  >
                    <Sparkles className="w-4 h-4 text-[#D97706] dark:text-amber-400" />
                    {ui.quickDhikrBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => openPrayerPause('manual')}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#065F46] hover:bg-emerald-900 text-white text-sm font-semibold active:scale-[0.98] transition-all shadow-sm cursor-pointer min-h-[46px]"
                  >
                    <MoonStar className="w-4 h-4 text-amber-300" />
                    {ui.prayerPauseBtn}
                  </button>
                </div>
              </div>

              {/* Daily Quran Reflection */}
              <div className="bg-[#065F46] text-white rounded-[26px] border border-emerald-800 p-6 sm:p-7 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-amber-200/95">
                      {copy.reflectionTitle} · {currentVerse.ref}
                    </span>
                  </div>

                  <p
                    dir="rtl"
                    lang="ar"
                    className="font-arabic text-2xl sm:text-[26px] leading-[1.85] text-amber-100 text-right"
                  >
                    {currentVerse.arabic}
                  </p>

                  <p className="text-sm sm:text-base font-medium text-white leading-relaxed">
                    “{currentVerse.translation[language] ?? currentVerse.translation.en}”
                  </p>

                  <p className="text-xs sm:text-sm text-emerald-100/85 leading-relaxed">
                    {currentVerse.reflection[language] ?? currentVerse.reflection.en}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-white/15">
                  <button
                    type="button"
                    onClick={handleNextVerse}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-semibold transition-colors cursor-pointer min-h-[42px]"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-amber-300" />
                    {copy.nextVerse}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyVerse()}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-semibold transition-colors cursor-pointer min-h-[42px]"
                  >
                    <Copy className="w-3.5 h-3.5 text-amber-300" />
                    {copy.copyVerse}
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Subtle Value-First Qalbi Plus Banner */}
          <section
            aria-label="Qalbi Plus"
            className="w-full mt-8 rounded-[24px] qalbi-sand-card border border-[#D97706]/35 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start sm:items-center gap-4">
              <div className="w-11 h-11 rounded-2xl bg-[#065F46] text-amber-300 flex items-center justify-center shrink-0 shadow-sm">
                <Crown className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <h3 className="font-display text-lg sm:text-xl font-semibold text-[#1C1917] dark:text-amber-50">
                  {copy.plusBannerTitle}
                </h3>
                <p className="text-xs sm:text-sm text-stone-600 dark:text-emerald-100/85 leading-relaxed max-w-2xl">
                  {copy.plusBannerSub}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setInitialPlan('family_plus');
                setPlansOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#D97706] hover:bg-amber-600 text-white text-sm font-semibold shadow-sm transition-all active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
            >
              {copy.plusBannerCta}
              <ArrowRight className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
            </button>
          </section>
        </main>

        <MembershipModal
          open={plansOpen}
          initialPlan={initialPlan}
          onClose={() => setPlansOpen(false)}
        />
      </div>
    </MotionConfig>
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
      className="sticky top-0 z-40 w-full bg-[#042F2E]/95 backdrop-blur-md text-white border-b border-amber-400/35 shadow-sm"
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
