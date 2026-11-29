import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  HelpCircle,
  Loader2,
  Lock,
  ShieldCheck,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { parseApiJson } from '../lib/imageUtils';
import type { SupportedLanguage } from '../lib/types';

type TutorialVoiceName = 'Sulafat' | 'Achernar' | 'Charon';

const TUTORIAL_VOICE_OPTIONS: Array<{
  id: TutorialVoiceName;
  label: string;
  toneHint: string;
}> = [
  { id: 'Sulafat', label: 'Sulafat', toneHint: 'Warm & Calm' },
  { id: 'Achernar', label: 'Achernar', toneHint: 'Gentle & Clear' },
  { id: 'Charon', label: 'Charon', toneHint: 'Deep & Steady' },
];

// Session-wide in-memory cache so replaying slides in the same session is instant and saves quota
const SESSION_AUDIO_CACHE = new Map<string, string>();

const TUTORIAL_STORAGE_KEY = 'hikmora_welcome_tutorial_seen_v1';

interface TutorialStepCopy {
  stepNum: string;
  kicker: string;
  title: string;
  description: string;
  highlights: string[];
  audioScript: string;
}

interface TutorialLangPack {
  code: SupportedLanguage;
  label: string;
  englishName: string;
  speechLocale: string;
  dir: 'ltr' | 'rtl';
  headerTitle: string;
  headerSubtitle: string;
  playAudio: string;
  loadingAudio: string;
  stopAudio: string;
  speakingAudio: string;
  voiceLabel: string;
  skipLabel: string;
  backLabel: string;
  nextLabel: string;
  finishLabel: string;
  stepOfLabel: (current: number, total: number) => string;
  steps: [
    TutorialStepCopy,
    TutorialStepCopy,
    TutorialStepCopy,
    TutorialStepCopy,
  ];
}

const TUTORIAL_CONTENT: Record<SupportedLanguage, TutorialLangPack> = {
  en: {
    code: 'en',
    label: 'English',
    englishName: 'English',
    speechLocale: 'en-IN',
    dir: 'ltr',
    headerTitle: 'Welcome to Hikmora',
    headerSubtitle: 'Quick 4-step guide for families & students',
    playAudio: 'Play Audio Explanation',
    loadingAudio: 'Generating Audio...',
    stopAudio: 'Stop Audio',
    speakingAudio: 'Speaking...',
    voiceLabel: 'Voice',
    skipLabel: 'Skip',
    backLabel: 'Back',
    nextLabel: 'Next',
    finishLabel: 'Get Started',
    stepOfLabel: (c, t) => `Step ${c} of ${t}`,
    steps: [
      {
        stepNum: '01',
        kicker: 'Welcome & Role Setup',
        title: 'Choose Parent or Student & Set Your Security PIN',
        description:
          'Start by selecting whether you are a Parent or a Student. Parents create a family hub with a 4-digit Security PIN and share a 6-character Pairing Code so Student Mode stays synced and protected.',
        highlights: [
          'Parents set a private 4-digit PIN to lock settings and app gates.',
          'Students link safely using the 6-character Family Pairing Code.',
          'Switch between Student and Parent modes anytime with PIN verification.',
        ],
        audioScript:
          'Assalamu Alaikum and welcome to Hikmora! Step one is role setup. Start by choosing whether you are a Parent or a Student. Parents set up the family hub, create a private four-digit Security PIN, and receive a six-character pairing code so their child can link safely in Student Mode.',
      },
      {
        stepNum: '02',
        kicker: 'Guided AI Tutor',
        title: 'Patient Step-by-Step Learning for Classes 6–12',
        description:
          'Students can type a doubt or snap a photo of a homework question. Instead of giving away shortcut answers, Hikmora teaches step-by-step with guiding questions so concepts truly stick.',
        highlights: [
          'Supports Math, Science, Coding, English, and Social Studies (Classes 6–12).',
          'Guides learners through Step 1, Step 2, and Step 3 before checking mastery.',
          'Includes 30-second Teach-Me-Back voice summaries shared with parents.',
        ],
        audioScript:
          'Step two is the Guided AI Tutor for Classes six to twelve. Students can type any question or snap a homework photo. Instead of giving shortcut answers, the tutor explains patiently step by step and asks guiding questions so students genuinely understand every concept.',
      },
      {
        stepNum: '03',
        kicker: 'Maktabat al-Hikmah',
        title: 'Offline Quran, Sahih Hadith & Daily Duas Library',
        description:
          'Explore all 114 Surahs of the Quran with audio recitations, authentic Hadith collections, and daily Duas—cached right on your device to read and listen anytime, even without internet.',
        highlights: [
          'Available in English, Telugu, Urdu, and Hindi with Arabic script.',
          'Optional Roman transliteration and adjustable font sizes for easy reading.',
          'Download Surahs, Qari audio, Hadith books, and Duas for offline access.',
        ],
        audioScript:
          'Step three is Maktabat al-Hikmah, our offline Islamic library. Read and listen to the Holy Quran, authentic Sahih Hadith collections, and daily Duas with Arabic script, transliteration, and translations in English, Telugu, Urdu, and Hindi—even when your device is offline.',
      },
      {
        stepNum: '04',
        kicker: 'Parent Voice Hub & Safety',
        title: 'Spoken Daily Summaries & Mindful Focus Protection',
        description:
          'Parents can hear today’s study minutes, Salah check-ins, and homework progress spoken aloud in their own language, while Homework-First locks and Salah pauses protect healthy habits.',
        highlights: [
          'One-tap daily spoken summaries in English, Telugu, Urdu, and Hindi.',
          'Homework-First lock keeps entertainment paused until study is verified.',
          'Live Salah countdowns, automatic prayer breaks, GPS Safe Zones, and SOS.',
        ],
        audioScript:
          'Step four is the Parent Voice Hub and Safety Shield. Parents can listen to spoken daily updates of study minutes, prayers, and homework quizzes in English, Telugu, Urdu, or Hindi. Meanwhile, Homework-First app locks, automatic Salah pauses, and live SOS alerts keep learning focused and safe.',
      },
    ],
  },
  te: {
    code: 'te',
    label: 'తెలుగు',
    englishName: 'Telugu',
    speechLocale: 'te-IN',
    dir: 'ltr',
    headerTitle: 'హిక్మోరాకు స్వాగతం',
    headerSubtitle: 'కుటుంబాలు & విద్యార్థుల కోసం 4-దశల గైడ్',
    playAudio: 'ఆడియో వివరణ వినండి',
    loadingAudio: 'ఆడియో సిద్ధమవుతోంది...',
    stopAudio: 'ఆడియో ఆపండి',
    speakingAudio: 'వినిపిస్తోంది...',
    voiceLabel: 'వాయిస్',
    skipLabel: 'దాటవేయండి',
    backLabel: 'వెనుకకు',
    nextLabel: 'తర్వాత',
    finishLabel: 'ప్రారంభించండి',
    stepOfLabel: (c, t) => `దశ ${c} / ${t}`,
    steps: [
      {
        stepNum: '01',
        kicker: 'స్వాగతం & రోల్ సెటప్',
        title: 'తల్లిదండ్రులు లేదా విద్యార్థి రోల్ ఎంచుకుని పిన్ సెట్ చేయండి',
        description:
          'ముందుగా మీరు తల్లిదండ్రులు లేదా విద్యార్థి అనేది ఎంచుకోండి. తల్లిదండ్రులు 4 అంకెల సెక్యూరిటీ పిన్ మరియు 6 అంకెల పెయిరింగ్ కోడ్ ద్వారా పిల్లల ఖాతాను సురక్షితంగా లింక్ చేస్తారు.',
        highlights: [
          'తల్లిదండ్రులు 4 అంకెల ప్రైవేట్ పిన్‌తో సెట్టింగ్‌లను రక్షిస్తారు.',
          'విద్యార్థులు 6 అంకెల ఫ్యామిలీ కోడ్‌తో సులభంగా జాయిన్ అవుతారు.',
          'పిన్ సహాయంతో పేరెంట్ మరియు స్టూడెంట్ మోడ్‌ల మధ్య సురక్షితంగా మారవచ్చు.',
        ],
        audioScript:
          'అస్సలాము అలైకుమ్, హిక్మోరాకు స్వాగతం! మొదటి దశ రోల్ సెటప్. ముందుగా మీరు తల్లిదండ్రులు లేదా విద్యార్థి అనేది ఎంచుకోండి. తల్లిదండ్రులు నాలుగు అంకెల సెక్యూరిటీ పిన్ సెట్ చేసి, ఆరు అంకెల పెయిరింగ్ కోడ్ ద్వారా విద్యార్థి ఖాతాను సురక్షితంగా జత చేస్తారు.',
      },
      {
        stepNum: '02',
        kicker: 'గైడెడ్ AI ట్యూటర్',
        title: '6 నుండి 12వ తరగతి వరకు దశలవారీగా సహనం గల బోధన',
        description:
          'విద్యార్థులు తమ సందేహాన్ని టైప్ చేయవచ్చు లేదా హోమ్‌వర్క్ ఫోటో తీయవచ్చు. నేరుగా సమాధానం ఇవ్వకుండా, ప్రతి అంశాన్ని దశలవారీగా సులభంగా అర్థమయ్యేలా AI ట్యూటర్ బోధిస్తుంది.',
        highlights: [
          'గణితం, సైన్స్, కోడింగ్, ఇంగ్లీష్ & సోషల్ స్టడీస్ సబ్జెక్టులకు సహాయం.',
          'స్టెప్ 1, స్టెప్ 2, స్టెప్ 3 పద్ధతిలో అసలైన అవగాహన పెంచుతుంది.',
          'విద్యార్థి నేర్చుకున్న విషయాన్ని 30 సెకన్ల వాయిస్ నోట్‌గా రికార్డ్ చేయవచ్చు.',
        ],
        audioScript:
          'రెండవ దశ గైడెడ్ ఏఐ ట్యూటర్. ఆరవ నుండి పన్నెండవ తరగతి విద్యార్థులు తమ సందేహాలను టైప్ చేయవచ్చు లేదా హోమ్‌వర్క్ ఫోటో అప్‌లోడ్ చేయవచ్చు. నేరుగా సమాధానం చెప్పకుండా, విద్యార్థికి పూర్తిగా అర్థమయ్యేలా దశలవారీగా బోధిస్తుంది.',
      },
      {
        stepNum: '03',
        kicker: 'మక్తబత్ అల్-హిక్మా',
        title: 'ఆఫ్‌లైన్ ఖురాన్, సహీహ్ హదీసులు & దుఆల లైబ్రరీ',
        description:
          'ఇంటర్నెట్ లేకపోయినా చదవడానికి మరియు వినడానికి పూర్తి ఖురాన్, ప్రామాణిక హదీస్ గ్రంథాలు మరియు రోజువారీ దుఆలను మీ ఫోన్‌లో ఆఫ్‌లైన్‌లో సేవ్ చేసుకోవచ్చు.',
        highlights: [
          'అరబిక్ టెక్స్ట్‌తో పాటు ఇంగ్లీష్, తెలుగు, ఉర్దూ మరియు హిందీ అనువాదాలు.',
          'సులభంగా చదవడానికి రోమన్ ఉచ్చారణ మరియు ఫాంట్ సైజ్ మార్పు సదుపాయం.',
          'పూర్తి సూరాలు, ఖారీ ఆడియో మరియు దుఆలను ఆఫ్‌లైన్ కోసం డౌన్‌లోడ్ చేయండి.',
        ],
        audioScript:
          'మూడవ దశ మక్తబత్ అల్-హిక్మా ఆఫ్‌లైన్ ఇస్లామిక్ లైబ్రరీ. ఇందులో పూర్తి ఖురాన్, ప్రామాణిక సహీహ్ హదీసులు మరియు రోజువారీ దుఆలు ఇంగ్లీష్, తెలుగు, ఉర్దూ మరియు హిందీ భాషలలో ఉంటాయి. ఒక్కసారి డౌన్‌లోడ్ చేస్తే ఇంటర్నెట్ లేకపోయినా వాడుకోవచ్చు.',
      },
      {
        stepNum: '04',
        kicker: 'పేరెంట్ వాయిస్ హబ్ & రక్షణ',
        title: 'రోజువారీ వాయిస్ సారాంశం & చదువు-నమాజ్ రక్షణ',
        description:
          'తల్లిదండ్రులు తమ భాషలోనే చదువు సమయం మరియు నమాజ్ వివరాలను వాయిస్‌లో వినవచ్చు. హోమ్‌వర్క్ పూర్తయ్యే వరకు వినోద యాప్‌ల నియంత్రణ మరియు నమాజ్ విరామాలు సహాయపడతాయి.',
        highlights: [
          'తెలుగు, ఇంగ్లీష్, ఉర్దూ, హిందీ భాషల్లో ఒకే ట్యాప్‌తో వాయిస్ సారాంశం.',
          'హోమ్‌వర్క్ క్విజ్ పూర్తయ్యే వరకు గేమ్స్ & ఎంటర్‌టైన్‌మెంట్‌పై దృష్టి రక్షణ.',
          'నమాజ్ సమయాలకు ఆటోమేటిక్ బ్రేక్, సేఫ్ జోన్‌లు మరియు SOS అలర్ట్.',
        ],
        audioScript:
          'నాల్గవ దశ పేరెంట్ వాయిస్ హబ్ మరియు సేఫ్టీ. తల్లిదండ్రులు తెలుగు, ఇంగ్లీష్, ఉర్దూ లేదా హిందీలో పిల్లల చదువు సమయం మరియు నమాజ్ వివరాలను వాయిస్‌లో వినవచ్చు. హోమ్‌వర్క్ లాక్, ఆటోమేటిక్ నమాజ్ విరామం మరియు ఎస్ఓఎస్ అలర్ట్ పిల్లలను సురక్షితంగా ఉంచుతాయి.',
      },
    ],
  },
  ur: {
    code: 'ur',
    label: 'اردو',
    englishName: 'Urdu',
    speechLocale: 'ur-PK',
    dir: 'rtl',
    headerTitle: 'حکمورہ میں خوش آمدید',
    headerSubtitle: 'والدین اور طلبہ کے لیے 4 آسان مراحل کا تعارف',
    playAudio: 'آواز میں وضاحت سنیں',
    loadingAudio: 'آواز تیار ہو رہی ہے...',
    stopAudio: 'آواز روکیں',
    speakingAudio: 'بیان جاری ہے...',
    voiceLabel: 'آواز',
    skipLabel: 'چھوڑیں',
    backLabel: 'پچھلا',
    nextLabel: 'اگلا',
    finishLabel: 'شروع کریں',
    stepOfLabel: (c, t) => `مرحلہ ${c} از ${t}`,
    steps: [
      {
        stepNum: '01',
        kicker: 'خوش آمدید اور کردار کا انتخاب',
        title: 'والدین یا طالب علم کا انتخاب اور 4 ہندسوں کا سیکیورٹی پن',
        description:
          'سب سے پہلے منتخب کریں کہ آپ والدین ہیں یا طالب علم۔ والدین 4 ہندسوں کا خفیہ پن سیٹ کرتے ہیں اور 6 حروف کا پیئرنگ کوڈ شیئر کرتے ہیں تاکہ طالب علم محفوظ طریقے سے جڑ سکے۔',
        highlights: [
          'والدین 4 ہندسوں کے پن سے سیٹنگز اور ایپ لاک محفوظ رکھتے ہیں۔',
          'طلبہ 6 حروف کے فیملی پیئرنگ کوڈ کے ذریعے فوراً منسلک ہوتے ہیں۔',
          'پن کی تصدیق کے ساتھ دونوں موڈز کے درمیان محفوظ تبدیلی ممکن ہے۔',
        ],
        audioScript:
          'السلام علیکم! حکمورہ میں خوش آمدید۔ پہلا مرحلہ کردار کا انتخاب ہے۔ شروع میں طے کریں کہ آپ والدین ہیں یا طالب علم۔ والدین چار ہندسوں کا سیکیورٹی پن مقرر کرتے ہیں اور چھ حروف کا پیئرنگ کوڈ حاصل کرتے ہیں تاکہ بچہ محفوظ طریقے سے اسٹوڈنٹ موڈ سے جڑ سکے۔',
      },
      {
        stepNum: '02',
        kicker: 'رہنمائی کرنے والا اے آئی ٹیوٹر',
        title: 'کلاس 6 سے 12 کے لیے قدم بہ قدم صبر کے ساتھ تعلیم',
        description:
          'طلبہ کوئی بھی سوال لکھ سکتے ہیں یا ہوم ورک کی تصویر اپ لوڈ کر سکتے ہیں۔ براہِ راست شارٹ کٹ جواب دینے کے بجائے، ٹیوٹر قدم بہ قدم رہنمائی کرتا ہے تاکہ تصور پختہ ہو۔',
        highlights: [
          'ریاضی، سائنس، کوڈنگ، انگریزی اور معاشرتی علوم میں مکمل مدد۔',
          'مرحلہ 1، مرحلہ 2 اور مرحلہ 3 کے ذریعے اصل فہم پیدا کرنا۔',
          'طالب علم 30 سیکنڈ کا ٹیچ می بیک صوتی خلاصہ والدین کو بھیج سکتا ہے۔',
        ],
        audioScript:
          'دوسرا مرحلہ کلاس چھ سے بارہ کے لیے رہنمائی کرنے والا اے آئی ٹیوٹر ہے۔ طلبہ اپنا سوال لکھ سکتے ہیں یا ہوم ورک کی تصویر کھینچ سکتے ہیں۔ سیدھا جواب بتانے کے بجائے ٹیوٹر قدم بہ قدم سمجھاتا ہے اور رہنما سوالات پوچھتا ہے تاکہ بچہ خود حل سیکھ سکے۔',
      },
      {
        stepNum: '03',
        kicker: 'مکتبۃ الحکمہ',
        title: 'آف لائن قرآن، صحیح احادیث اور روزمرہ دعاؤں کی لائبریری',
        description:
          'مکمل قرآن مجید مع تلاوت، مستند صحیح احادیث کی کتابیں اور روزمرہ دعائیں انٹرنیٹ کے بغیر بھی پڑھنے اور سننے کے لیے اپنے فون میں محفوظ کریں۔',
        highlights: [
          'عربی متن کے ساتھ انگریزی، تیلگو، اردو اور ہندی تراجم دستیاب ہیں۔',
          'آسان تلفظ کے لیے رومن نقلِ حرفی اور فونٹ سائز تبدیل کرنے کی سہولت۔',
          'سورتیں، قاری آڈیو، احادیث اور دعائیں آف لائن استعمال کے لیے ڈاؤن لوڈ کریں۔',
        ],
        audioScript:
          'تیسرا مرحلہ مکتبۃ الحکمہ آف لائن اسلامی لائبریری ہے۔ اس میں مکمل قرآن پاک، مستند صحیح احادیث اور مسنون دعائیں انگریزی، تیلگو، اردو اور ہندی تراجم کے ساتھ شامل ہیں، جنہیں آپ ڈاؤن لوڈ کر کے انٹرنیٹ کے بغیر بھی پڑھ اور سن سکتے ہیں۔',
      },
      {
        stepNum: '04',
        kicker: 'والدین کا صوتی مرکز اور تحفظ',
        title: 'روزانہ صوتی خلاصہ اور توجہ و نماز کا تحفظ',
        description:
          'والدین اپنی زبان میں بچے کی پڑھائی اور نمازوں کا خلاصہ سن سکتے ہیں، جبکہ ہوم ورک لاک اور نماز کا خودکار وقفہ صحت مند عادات کو برقرار رکھتا ہے۔',
        highlights: [
          'انگریزی، تیلگو، اردو اور ہندی میں روزانہ کا صوتی خلاصہ ایک ٹچ پر۔',
          'ہوم ورک کوئز مکمل ہونے تک تفریحی ایپس پر پرسکون پابندی۔',
          'نماز کے اوقات میں خودکار وقفہ، محفوظ مقامات اور فوری SOS الرٹ۔',
        ],
        audioScript:
          'چوتھا مرحلہ والدین کا صوتی مرکز اور حفاظتی نظام ہے۔ والدین اردو، انگریزی، تیلگو یا ہندی میں پڑھائی اور نمازوں کا روزانہ کا صوتی خلاصہ سن سکتے ہیں۔ ہوم ورک لاک، نماز کا خودکار وقفہ اور لائیو حفاظت بچوں کی توجہ اور سلامتی یقینی بناتے ہیں۔',
      },
    ],
  },
  hi: {
    code: 'hi',
    label: 'हिन्दी',
    englishName: 'Hindi',
    speechLocale: 'hi-IN',
    dir: 'ltr',
    headerTitle: 'हिकमोरा में आपका स्वागत है',
    headerSubtitle: 'परिवार और छात्रों के लिए 4 आसान चरणों की गाइड',
    playAudio: 'ऑडियो विवरण सुनें',
    loadingAudio: 'ऑडियो तैयार हो रहा है...',
    stopAudio: 'ऑडियो रोकें',
    speakingAudio: 'सुनाया जा रहा है...',
    voiceLabel: 'आवाज़',
    skipLabel: 'छोड़ें',
    backLabel: 'पीछे',
    nextLabel: 'आगे',
    finishLabel: 'शुरू करें',
    stepOfLabel: (c, t) => `चरण ${c} / ${t}`,
    steps: [
      {
        stepNum: '01',
        kicker: 'स्वागत और भूमिका सेटअप',
        title: 'अभिभावक या छात्र चुनें और 4-अंकीय सुरक्षा पिन सेट करें',
        description:
          'शुरुआत में चुनें कि आप अभिभावक हैं या छात्र। अभिभावक 4 अंकों का सुरक्षा पिन बनाते हैं और 6-अक्षरों का पेयरिंग कोड साझा करते हैं ताकि छात्र सुरक्षित रूप से जुड़ सके।',
        highlights: [
          'अभिभावक 4-अंकीय पिन से सेटिंग्स और ऐप लॉक सुरक्षित रखते हैं।',
          'छात्र 6-अक्षरों के फ़ैमिली पेयरिंग कोड से तुरंत जुड़ते हैं।',
          'पिन सत्यापन के साथ पैरेंट और स्टूडेंट मोड में सुरक्षित स्विच करें।',
        ],
        audioScript:
          'अस्सलामु अलैकुम, हिकमोरा में आपका स्वागत है! पहला चरण भूमिका सेटअप है। शुरुआत में चुनें कि आप अभिभावक हैं या छात्र। अभिभावक चार अंकों का सुरक्षा पिन सेट करते हैं और छह अक्षरों का पेयरिंग कोड साझा करते हैं ताकि बच्चा सुरक्षित रूप से स्टूडेंट मोड से जुड़ सके।',
      },
      {
        stepNum: '02',
        kicker: 'गाइडेड एआई ट्यूटर',
        title: 'कक्षा 6 से 12 के लिए चरण-दर-चरण धैर्यपूर्ण पढ़ाई',
        description:
          'छात्र अपना सवाल लिख सकते हैं या होमवर्क की फोटो खींच सकते हैं। सीधे शॉर्टकट उत्तर देने के बजाय, ट्यूटर चरण-दर-चरण समझाता है ताकि हर विषय अच्छी तरह समझ आए।',
        highlights: [
          'गणित, विज्ञान, कोडिंग, अंग्रेज़ी और सामाजिक विज्ञान में मदद।',
          'स्टेप 1, स्टेप 2 और स्टेप 3 के ज़रिए विषय की गहरी समझ।',
          'छात्र सीखे गए विषय को 30-सेकंड के वॉइस नोट में रिकॉर्ड कर सकते हैं।',
        ],
        audioScript:
          'दूसरा चरण कक्षा छह से बारह के लिए गाइडेड एआई ट्यूटर है। छात्र कोई भी सवाल टाइप कर सकते हैं या होमवर्क की फोटो अपलोड कर सकते हैं। सीधे शॉर्टकट उत्तर बताने के बजाय, ट्यूटर चरण-दर-चरण समझाता है और प्रश्न पूछकर सही समझ विकसित करता है।',
      },
      {
        stepNum: '03',
        kicker: 'मकतबत अल-हिकमा',
        title: 'ऑफ़लाइन कुरान, सहीह हदीस और दैनिक दुआओं की लाइब्रेरी',
        description:
          'पूरा कुरान और तिलावत, प्रामाणिक हदीस संग्रह और दैनिक दुआएँ अपने डिवाइस में सेव करें ताकि बिना इंटरनेट के भी कभी भी पढ़ा और सुना जा सके।',
        highlights: [
          'अरबी लिपि के साथ अंग्रेज़ी, तेलुगु, उर्दू और हिन्दी अनुवाद।',
          'आसान उच्चारण के लिए रोमन लिप्यंतरण और फ़ॉन्ट आकार बदलने की सुविधा।',
          'ऑफ़लाइन उपयोग के लिए सूरा, कारी ऑडियो और दुआएँ डाउनलोड करें।',
        ],
        audioScript:
          'तीसरा चरण मकतबत अल-हिकमा ऑफ़लाइन इस्लामी लाइब्रेरी है। इसमें पूरा कुरान, प्रामाणिक सहीह हदीस और दैनिक दुआएँ अंग्रेज़ी, तेलुगु, उर्दू और हिन्दी अनुवाद के साथ उपलब्ध हैं, जिन्हें आप डाउनलोड करके बिना इंटरनेट के भी पढ़ और सुन सकते हैं।',
      },
      {
        stepNum: '04',
        kicker: 'पैरेंट वॉइस हब और सुरक्षा',
        title: 'दैनिक वॉइस सारांश और पढ़ाई-नमाज़ की सुरक्षा',
        description:
          'अभिभावक अपनी भाषा में आज की पढ़ाई और नमाज़ का वॉइस सारांश सुन सकते हैं, जबकि होमवर्क लॉक और नमाज़ ब्रेक अच्छी आदतों को सुरक्षित रखते हैं।',
        highlights: [
          'अंग्रेज़ी, तेलुगु, उर्दू और हिन्दी में एक टैप पर दैनिक वॉइस अपडेट।',
          'होमवर्क क्विज़ पूरा होने तक मनोरंजन ऐप्स पर संतुलित रोक।',
          'नमाज़ के समय स्वचालित विराम, सेफ़ ज़ोन और त्वरित SOS अलर्ट।',
        ],
        audioScript:
          'चौथा चरण पैरेंट वॉइस हब और सुरक्षा है। अभिभावक हिन्दी, अंग्रेज़ी, तेलुगु या उर्दू में पढ़ाई और नमाज़ का दैनिक वॉइस सारांश सुन सकते हैं। होमवर्क लॉक, नमाज़ का स्वचालित विराम और लाइव सुरक्षा अलर्ट बच्चों की पढ़ाई और सुरक्षा बनाए रखते हैं।',
      },
    ],
  },
};

const LANG_BUTTONS: Array<{ code: SupportedLanguage; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'te', label: 'తెలుగు' },
  { code: 'ur', label: 'اردو' },
  { code: 'hi', label: 'हिन्दी' },
];

interface TutorialContextValue {
  isOpen: boolean;
  openTutorial: () => void;
  closeTutorial: () => void;
}

const TutorialContext = createContext<TutorialContextValue>({
  isOpen: false,
  openTutorial: () => {},
  closeTutorial: () => {},
});

export function useTutorial() {
  return useContext(TutorialContext);
}

export const TutorialProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem(TUTORIAL_STORAGE_KEY) !== '1';
    } catch {
      return false;
    }
  });

  // Mark the first-visit auto-open flag as seen once displayed
  useEffect(() => {
    if (isOpen) {
      try {
        localStorage.setItem(TUTORIAL_STORAGE_KEY, '1');
      } catch {
        // Ignore storage errors in restricted contexts
      }
    }
  }, [isOpen]);

  const openTutorial = useCallback(() => {
    setIsOpen(true);
  }, []);

  const closeTutorial = useCallback(() => {
    try {
      localStorage.setItem(TUTORIAL_STORAGE_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsOpen(false);
  }, []);

  return (
    <TutorialContext.Provider value={{ isOpen, openTutorial, closeTutorial }}>
      {children}
      {isOpen && <WelcomeTutorialModal onClose={closeTutorial} />}
    </TutorialContext.Provider>
  );
};

export const AppGuideButton: React.FC<{
  className?: string;
  compactOnMobile?: boolean;
}> = ({ className = '', compactOnMobile = false }) => {
  const { openTutorial } = useTutorial();

  return (
    <button
      type="button"
      onClick={openTutorial}
      aria-label="Open Hikmora App Guide"
      title="App Guide"
      className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 ${className}`}
    >
      <HelpCircle className="w-4 h-4 text-amber-300 shrink-0" />
      <span className={compactOnMobile ? 'hidden sm:inline' : ''}>
        App Guide
      </span>
    </button>
  );
};

const STEP_ICONS = [ShieldCheck, GraduationCap, BookMarked, Volume2];

function pickCalmBrowserVoice(
  voices: SpeechSynthesisVoice[],
  speechLocale: string
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const exactLocale = speechLocale.toLowerCase();
  const langPrefix = exactLocale.split('-')[0];
  const softNamePattern =
    /female|woman|samantha|victoria|karen|veena|lekha|heera|kalpana|swara|shruti|uzma|gul|sara|riya|ananya|neerja|natural|google/i;

  const matching = voices.filter((v) => {
    const vLang = v.lang.toLowerCase();
    return vLang === exactLocale || vLang.startsWith(langPrefix);
  });
  const pool = matching.length ? matching : voices;

  return (
    pool.find(
      (v) =>
        v.lang.toLowerCase() === exactLocale &&
        v.localService &&
        softNamePattern.test(v.name)
    ) ||
    pool.find(
      (v) => v.lang.toLowerCase() === exactLocale && softNamePattern.test(v.name)
    ) ||
    pool.find((v) => v.localService && softNamePattern.test(v.name)) ||
    pool.find((v) => softNamePattern.test(v.name)) ||
    pool.find((v) => v.lang.toLowerCase() === exactLocale && v.localService) ||
    pool.find((v) => v.lang.toLowerCase() === exactLocale) ||
    pool.find((v) => v.localService) ||
    pool[0] ||
    null
  );
}

const WelcomeTutorialModal: React.FC<{ onClose: () => void }> = ({
  onClose,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [language, setLanguage] = useState<SupportedLanguage>('en');
  const [voiceName, setVoiceName] = useState<TutorialVoiceName>('Sulafat');
  const [audioState, setAudioState] = useState<'idle' | 'loading' | 'playing'>(
    'idle'
  );
  const [speechNotice, setSpeechNotice] = useState('');
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fetchAbortRef = useRef<AbortController | null>(null);
  const playbackTokenRef = useRef(0);

  const pack = TUTORIAL_CONTENT[language] || TUTORIAL_CONTENT.en;
  const step = pack.steps[stepIndex];
  const StepIcon = STEP_ICONS[stepIndex] || ShieldCheck;

  const stopSpeech = useCallback(() => {
    playbackTokenRef.current += 1;
    if (fetchAbortRef.current) {
      fetchAbortRef.current.abort();
      fetchAbortRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setAudioState('idle');
  }, []);

  // Load browser voices list and cancel all active audio/fetches on unmount
  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const synth = window.speechSynthesis;
      const syncVoices = () => {
        try {
          voicesRef.current = synth.getVoices();
        } catch {
          voicesRef.current = [];
        }
      };
      syncVoices();
      synth.addEventListener?.('voiceschanged', syncVoices);
      return () => {
        synth.removeEventListener?.('voiceschanged', syncVoices);
        stopSpeech();
      };
    }
    return () => {
      stopSpeech();
    };
  }, [stopSpeech]);

  // Escape key closes modal and stops audio cleanly
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopSpeech();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, stopSpeech]);

  const handleLanguageSwitch = (nextLang: SupportedLanguage) => {
    stopSpeech();
    setSpeechNotice('');
    setLanguage(nextLang);
  };

  const handleVoiceSwitch = (nextVoice: TutorialVoiceName) => {
    stopSpeech();
    setSpeechNotice('');
    setVoiceName(nextVoice);
  };

  const playBrowserSpeechFallback = useCallback(
    (scriptText: string, locale: string, reasonNotice?: string) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setAudioState('idle');
        setSpeechNotice(
          reasonNotice ||
            'Audio playback is unavailable in this browser right now.'
        );
        return;
      }

      const synth = window.speechSynthesis;
      synth.cancel();

      const utterance = new SpeechSynthesisUtterance(scriptText);
      utterance.lang = locale;
      utterance.rate = 0.92;
      utterance.pitch = 1.0;

      const availableVoices = voicesRef.current.length
        ? voicesRef.current
        : synth.getVoices();
      const matchedVoice = pickCalmBrowserVoice(availableVoices, locale);
      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }

      utterance.onend = () => setAudioState('idle');
      utterance.onerror = () => {
        setAudioState('idle');
        setSpeechNotice('Device voice playback could not start on this browser.');
      };

      if (reasonNotice) {
        setSpeechNotice(reasonNotice);
      }
      setAudioState('playing');
      synth.speak(utterance);
    },
    []
  );

  const playAudioDataUrl = useCallback(
    async (
      dataUrl: string,
      token: number,
      fallbackText: string,
      locale: string
    ) => {
      if (playbackTokenRef.current !== token) return;
      const audio = new Audio(dataUrl);
      audioRef.current = audio;

      audio.onended = () => {
        if (audioRef.current === audio) audioRef.current = null;
        if (playbackTokenRef.current === token) setAudioState('idle');
      };
      audio.onerror = () => {
        if (audioRef.current === audio) audioRef.current = null;
        if (playbackTokenRef.current === token) {
          playBrowserSpeechFallback(
            fallbackText,
            locale,
            'Switched smoothly to your device voice.'
          );
        }
      };

      setAudioState('playing');
      try {
        await audio.play();
      } catch {
        if (playbackTokenRef.current === token) {
          if (audioRef.current === audio) audioRef.current = null;
          playBrowserSpeechFallback(
            fallbackText,
            locale,
            'Switched smoothly to your device voice.'
          );
        }
      }
    },
    [playBrowserSpeechFallback]
  );

  const handleToggleAudio = async () => {
    setSpeechNotice('');
    if (audioState === 'playing' || audioState === 'loading') {
      stopSpeech();
      return;
    }

    const token = playbackTokenRef.current + 1;
    playbackTokenRef.current = token;
    const cacheKey = `${language}:${voiceName}:${stepIndex}`;

    // Instant replay from current-session memory cache
    const cachedUrl = SESSION_AUDIO_CACHE.get(cacheKey);
    if (cachedUrl) {
      await playAudioDataUrl(
        cachedUrl,
        token,
        step.audioScript,
        pack.speechLocale
      );
      return;
    }

    const controller = new AbortController();
    fetchAbortRef.current = controller;
    setAudioState('loading');

    try {
      const res = await fetch('/api/tutorial/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          text: step.audioScript,
          language,
          voiceName,
        }),
      });

      const data = await parseApiJson<{
        audioBase64?: string;
        mimeType?: string;
      }>(res, 'Studio voice is temporarily busy.');

      if (playbackTokenRef.current !== token) return;
      if (!data.audioBase64) {
        throw new Error('Studio voice returned empty audio.');
      }

      const dataUrl = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      SESSION_AUDIO_CACHE.set(cacheKey, dataUrl);
      await playAudioDataUrl(
        dataUrl,
        token,
        step.audioScript,
        pack.speechLocale
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      if (playbackTokenRef.current !== token) return;
      const errDetail = err instanceof Error ? err.message : '';
      const isQuota =
        errDetail.toLowerCase().includes('quota') ||
        errDetail.toLowerCase().includes('busy') ||
        errDetail.includes('429');
      playBrowserSpeechFallback(
        step.audioScript,
        pack.speechLocale,
        isQuota
          ? 'Studio voice quota reached — speaking smoothly with your device voice.'
          : 'Using calm device voice fallback for playback.'
      );
    } finally {
      if (fetchAbortRef.current === controller) {
        fetchAbortRef.current = null;
      }
    }
  };

  const handleNext = () => {
    stopSpeech();
    setSpeechNotice('');
    if (stepIndex < pack.steps.length - 1) {
      setStepIndex((i) => i + 1);
    } else {
      onClose();
    }
  };

  const handleBack = () => {
    stopSpeech();
    setSpeechNotice('');
    setStepIndex((i) => Math.max(0, i - 1));
  };

  const handleJumpStep = (idx: number) => {
    stopSpeech();
    setSpeechNotice('');
    setStepIndex(idx);
  };

  const handleSkipOrClose = () => {
    stopSpeech();
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="hikmora-tutorial-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleSkipOrClose();
      }}
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-2xl bg-[#FAF9F6] dark:bg-[#042F2E] rounded-3xl border border-[rgba(6,95,70,0.2)] dark:border-[#F59E0B]/35 shadow-2xl overflow-hidden my-auto transition-colors">
        {/* Top Emerald Lattice Banner */}
        <div className="relative overflow-hidden bg-[#065F46] dark:bg-[#032625] islamic-lattice-header text-white px-5 sm:px-6 py-4 border-b-2 border-[#D97706] dark:border-[#F59E0B]">
          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-amber-300 tracking-wide">
                Assalamu Alaikum · {pack.headerSubtitle}
              </p>
              <h2
                id="hikmora-tutorial-title"
                className="font-display text-xl sm:text-2xl font-semibold text-white mt-0.5 [text-wrap:balance]"
              >
                {pack.headerTitle}
              </h2>
            </div>

            <button
              type="button"
              onClick={handleSkipOrClose}
              aria-label="Close app guide"
              className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 4-Language Selector + Voice Selector Strip */}
          <div className="relative z-10 mt-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <div
              dir="ltr"
              role="group"
              aria-label="Tutorial language"
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-black/25 border border-white/15"
            >
              {LANG_BUTTONS.map((opt) => {
                const active = language === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => handleLanguageSwitch(opt.code)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[34px] ${
                      active
                        ? 'bg-white text-[#065F46] dark:bg-[#F59E0B] dark:text-slate-950 shadow-2xs'
                        : 'text-emerald-100 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div dir="ltr" className="flex items-center gap-2">
              <label
                htmlFor="hikmora-tutorial-voice"
                className="text-[11px] font-medium text-emerald-100 whitespace-nowrap"
              >
                {pack.voiceLabel}:
              </label>
              <select
                id="hikmora-tutorial-voice"
                value={voiceName}
                onChange={(e) =>
                  handleVoiceSwitch(e.target.value as TutorialVoiceName)
                }
                aria-label="Select narrator voice"
                className="px-2.5 py-1.5 rounded-lg bg-black/25 border border-white/20 text-xs font-semibold text-white focus:outline-none focus:border-amber-300 cursor-pointer min-h-[34px]"
              >
                {TUTORIAL_VOICE_OPTIONS.map((v) => (
                  <option
                    key={v.id}
                    value={v.id}
                    className="bg-[#065F46] text-white"
                  >
                    {v.label} ({v.toneHint})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Interactive Slide Body */}
        <div
          dir={pack.dir}
          className="p-5 sm:p-7 space-y-5 bg-[#FAF9F6] dark:bg-[#042F2E]"
        >
          {/* Step Progress Tabs (01–04) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-emerald-200/80">
              <span className="font-mono font-semibold tabular-nums">
                {pack.stepOfLabel(stepIndex + 1, pack.steps.length)}
              </span>
              <span className="font-medium">
                {voiceName} · {pack.englishName}
              </span>
            </div>
            <div
              dir="ltr"
              className="grid grid-cols-4 gap-2"
              aria-label="Tutorial steps"
            >
              {pack.steps.map((s, idx) => {
                const isCurrent = idx === stepIndex;
                const isVisited = idx < stepIndex;
                return (
                  <button
                    key={s.stepNum}
                    type="button"
                    onClick={() => handleJumpStep(idx)}
                    className={`py-2 px-2 rounded-xl border text-center transition-colors cursor-pointer min-h-[40px] ${
                      isCurrent
                        ? 'bg-[#065F46] dark:bg-[#F59E0B] border-[#065F46] dark:border-[#F59E0B] text-white dark:text-slate-950 font-semibold'
                        : isVisited
                          ? 'bg-emerald-50 dark:bg-[#064E3B] border-emerald-200 dark:border-[#F59E0B]/30 text-[#065F46] dark:text-amber-300 font-medium'
                          : 'bg-white dark:bg-[#064E3B]/60 border-stone-200 dark:border-emerald-800 text-slate-600 dark:text-emerald-200/80 hover:border-[#065F46]/40'
                    }`}
                  >
                    <span className="font-mono text-xs tabular-nums whitespace-nowrap">
                      {s.stepNum}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Elevated Slide Content Card */}
          <div className="bg-white dark:bg-[#064E3B] rounded-2xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-[#042F2E] border border-emerald-100 dark:border-[#F59E0B]/30 text-[#065F46] dark:text-[#F59E0B] flex items-center justify-center shrink-0">
                  <StepIcon className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#D97706] dark:text-[#F59E0B]">
                    {step.stepNum} · {step.kicker}
                  </p>
                  <h3 className="font-display text-lg sm:text-xl font-semibold text-[#1C1917] dark:text-[#F8FAFC] mt-0.5 [text-wrap:balance]">
                    {step.title}
                  </h3>
                </div>
              </div>

              {/* Audio Explanation Control (Present on every slide) */}
              <button
                type="button"
                onClick={() => void handleToggleAudio()}
                className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[42px] cursor-pointer ${
                  audioState === 'playing'
                    ? 'bg-red-600 hover:bg-red-700 text-white'
                    : audioState === 'loading'
                      ? 'bg-amber-700 hover:bg-amber-800 text-white'
                      : 'bg-[#D97706] hover:bg-amber-600 text-white'
                }`}
              >
                {audioState === 'loading' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{pack.loadingAudio}</span>
                  </>
                ) : audioState === 'playing' ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>{pack.stopAudio}</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" />
                    <span>{pack.playAudio}</span>
                  </>
                )}
              </button>
            </div>

            <p className="text-sm text-slate-700 dark:text-emerald-100/90 leading-relaxed">
              {step.description}
            </p>

            {/* Step Highlights List */}
            <div className="pt-3 border-t border-stone-100 dark:border-emerald-800 space-y-2">
              {step.highlights.map((item) => (
                <div
                  key={item}
                  className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-emerald-100/90"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#065F46] dark:text-[#F59E0B] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </div>
              ))}
            </div>

            {/* Subtle Visual Summary Strip matching the Step */}
            <div className="pt-3 border-t border-stone-100 dark:border-emerald-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-emerald-200/80">
              {stepIndex === 0 && (
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Lock className="w-3.5 h-3.5 text-[#D97706] dark:text-[#F59E0B]" />
                  4-Digit PIN &amp; 6-Character Pairing Code Sync
                </span>
              )}
              {stepIndex === 1 && (
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <GraduationCap className="w-3.5 h-3.5 text-[#065F46] dark:text-[#F59E0B]" />
                  Classes 6–12 · Step-by-Step Guided Mastery
                </span>
              )}
              {stepIndex === 2 && (
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <BookOpen className="w-3.5 h-3.5 text-[#065F46] dark:text-[#F59E0B]" />
                  114 Surahs · 8 Hadith Books · Daily Duas
                </span>
              )}
              {stepIndex === 3 && (
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#065F46] dark:text-[#F59E0B]" />
                  English · తెలుగు · اردو · हिन्दी
                </span>
              )}

              {audioState === 'playing' && (
                <span className="font-semibold text-[#D97706] dark:text-[#F59E0B]">
                  {pack.speakingAudio}
                </span>
              )}
            </div>

            {speechNotice && (
              <p className="text-xs text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 rounded-xl px-3 py-2">
                {speechNotice}
              </p>
            )}
          </div>

          {/* Footer Navigation Controls */}
          <div
            dir="ltr"
            className="flex items-center justify-between gap-3 pt-1"
          >
            <button
              type="button"
              onClick={handleSkipOrClose}
              className="px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium text-slate-600 dark:text-emerald-200 hover:text-slate-900 dark:hover:text-white hover:bg-stone-200/60 dark:hover:bg-white/10 transition-colors min-h-[44px] whitespace-nowrap cursor-pointer"
            >
              {pack.skipLabel}
            </button>

            <div className="flex items-center gap-2.5">
              {stepIndex > 0 && (
                <button
                  type="button"
                  onClick={handleBack}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white dark:bg-[#064E3B] border border-stone-200 dark:border-[#F59E0B]/30 hover:bg-stone-50 dark:hover:bg-[#064E3B]/80 text-slate-800 dark:text-[#F8FAFC] text-xs sm:text-sm font-semibold transition-colors min-h-[44px] whitespace-nowrap cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  {pack.backLabel}
                </button>
              )}

              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#065F46] dark:bg-[#F59E0B] hover:bg-emerald-900 dark:hover:bg-amber-400 text-white dark:text-slate-950 text-xs sm:text-sm font-semibold transition-colors min-h-[44px] whitespace-nowrap cursor-pointer shadow-xs"
              >
                <span>
                  {stepIndex === pack.steps.length - 1
                    ? pack.finishLabel
                    : pack.nextLabel}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
