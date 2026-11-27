import type { SupportedLanguage } from './types';

export interface ParentCopy {
  dir: 'ltr' | 'rtl';
  langName: string;
  nativeLabel: string;
  speechLocale: string;
  greetingPrefix: string;
  safeTitle: string;
  safeSubtitle: string;
  alertTitle: string;
  alertSubtitle: string;
  playSummary: string;
  playingSummary: string;
  loadingSummary: string;
  voiceHint: string;
  studyMinutesLabel: string;
  prayersLoggedLabel: string;
  liveLocationTab: string;
  overviewTab: string;
  getDirections: string;
  callStudent: string;
  resolveAlert: string;
  muteAlarm: string;
  unmuteAlarm: string;
  activityFeedTitle: string;
  noActivityYet: string;
  pairingCodeLabel: string;
  awaitingStudent: string;
  lockParentMode: string;
  switchStudentMode: string;
  pinPromptTitle: string;
  pinPromptSubtitle: string;
}

export const PARENT_TRANSLATIONS: Record<SupportedLanguage, ParentCopy> = {
  en: {
    dir: 'ltr',
    langName: 'English',
    nativeLabel: 'English',
    speechLocale: 'en-IN',
    greetingPrefix: 'Assalamu Alaikum,',
    safeTitle: 'All Safe & Halal Today',
    safeSubtitle: 'Learning focus and prayer habits are on track',
    alertTitle: 'SOS RED ALERT ACTIVE',
    alertSubtitle: 'Your child tapped Emergency SOS — check live location immediately',
    playSummary: "Play Today's Voice Summary",
    playingSummary: 'Speaking Daily Summary...',
    loadingSummary: 'Preparing Voice Summary...',
    voiceHint: 'Tap once to hear today’s study time & prayers aloud',
    studyMinutesLabel: 'Study Minutes Today',
    prayersLoggedLabel: 'Prayers Logged Today',
    liveLocationTab: 'Live Location & Route',
    overviewTab: 'Safety & Voice Hub',
    getDirections: 'Get Directions',
    callStudent: 'Call Student',
    resolveAlert: 'Mark Safe & Clear Alert',
    muteAlarm: 'Silence Alarm',
    unmuteAlarm: 'Sound Alarm',
    activityFeedTitle: 'Live Family Activity',
    noActivityYet: 'Activity from Student Mode will appear here in real time.',
    pairingCodeLabel: 'Family Pairing Code',
    awaitingStudent: 'Waiting for student to enter this code',
    lockParentMode: 'Lock Hub',
    switchStudentMode: 'Student Mode',
    pinPromptTitle: 'Parent Security PIN',
    pinPromptSubtitle: 'Enter your 4-digit PIN to open Parent Mode',
  },
  te: {
    dir: 'ltr',
    langName: 'Telugu',
    nativeLabel: 'తెలుగు',
    speechLocale: 'te-IN',
    greetingPrefix: 'అస్సలాము అలైకుమ్,',
    safeTitle: 'ఈరోజు అంతా సురక్షితం',
    safeSubtitle: 'చదువు మరియు నమాజ్ అలవాట్లు సక్రమంగా ఉన్నాయి',
    alertTitle: 'SOS అత్యవసర హెచ్చరిక',
    alertSubtitle: 'మీ పిల్లలు SOS బటన్ నొక్కారు — వెంటనే లొకేషన్ చూడండి',
    playSummary: 'ఈరోజు వాయిస్ సారాంశం వినండి',
    playingSummary: 'సారాంశం వినిపిస్తోంది...',
    loadingSummary: 'వాయిస్ సిద్ధమవుతోంది...',
    voiceHint: 'ఈరోజు చదువు సమయం మరియు నమాజ్ వివరాలు వినడానికి నొక్కండి',
    studyMinutesLabel: 'ఈరోజు చదువు నిమిషాలు',
    prayersLoggedLabel: 'పూర్తయిన నమాజులు',
    liveLocationTab: 'లైవ్ లొకేషన్ & రూట్',
    overviewTab: 'సేఫ్టీ & వాయిస్ హబ్',
    getDirections: 'దారి చూపించు',
    callStudent: 'విద్యార్థికి ఫోన్ చేయండి',
    resolveAlert: 'సురక్షితమని గుర్తించండి',
    muteAlarm: 'అలారం ఆపండి',
    unmuteAlarm: 'అలారం ఆన్ చేయండి',
    activityFeedTitle: 'తాజా కార్యకలాపాలు',
    noActivityYet: 'విద్యార్థి మోడ్ నుండి కార్యకలాపాలు ఇక్కడ వెంటనే కనిపిస్తాయి.',
    pairingCodeLabel: 'కుటుంబ పెయిరింగ్ కోడ్',
    awaitingStudent: 'విద్యార్థి ఈ కోడ్ నమోదు చేయడానికి వేచి ఉంది',
    lockParentMode: 'లాక్ చేయండి',
    switchStudentMode: 'విద్యార్థి మోడ్',
    pinPromptTitle: 'తల్లిదండ్రుల పిన్',
    pinPromptSubtitle: 'పేరెంట్ మోడ్ తెరవడానికి 4 అంకెల పిన్ నమోదు చేయండి',
  },
  ur: {
    dir: 'rtl',
    langName: 'Urdu',
    nativeLabel: 'اردو',
    speechLocale: 'ur-PK',
    greetingPrefix: 'السلام علیکم،',
    safeTitle: 'آج سب محفوظ اور حلال ہے',
    safeSubtitle: 'پڑھائی اور نماز کا سلسلہ بخوبی جاری ہے',
    alertTitle: 'ہنگامی ریڈ الرٹ فعال ہے',
    alertSubtitle: 'بچے نے ایمرجنسی بٹن دبایا ہے — فوراً لوکیشن دیکھیں',
    playSummary: 'آج کا صوتی خلاصہ سنیں',
    playingSummary: 'خلاصہ سنایا جا رہا ہے...',
    loadingSummary: 'آواز تیار ہو رہی ہے...',
    voiceHint: 'آج کی پڑھائی اور نمازوں کی تفصیل سننے کے لیے دبائیں',
    studyMinutesLabel: 'آج کی پڑھائی (منٹ)',
    prayersLoggedLabel: 'ادا کی گئی نمازیں',
    liveLocationTab: 'لائیو لوکیشن اور راستہ',
    overviewTab: 'حفاظت اور صوتی مرکز',
    getDirections: 'راستہ دیکھیں',
    callStudent: 'طالب علم کو کال کریں',
    resolveAlert: 'محفوظ قرار دیں',
    muteAlarm: 'الارم بند کریں',
    unmuteAlarm: 'الارم چلائیں',
    activityFeedTitle: 'تازہ سرگرمیاں',
    noActivityYet: 'طالب علم کی سرگرمیاں یہاں فوری نظر آئیں گی۔',
    pairingCodeLabel: 'فیملی پیئرنگ کوڈ',
    awaitingStudent: 'طالب علم کے کوڈ درج کرنے کا انتظار ہے',
    lockParentMode: 'لاک کریں',
    switchStudentMode: 'طالب علم موڈ',
    pinPromptTitle: 'والدین کا سیکیورٹی پن',
    pinPromptSubtitle: 'پیرنٹ موڈ کھولنے کے لیے 4 ہندسوں کا پن درج کریں',
  },
  hi: {
    dir: 'ltr',
    langName: 'Hindi',
    nativeLabel: 'हिन्दी',
    speechLocale: 'hi-IN',
    greetingPrefix: 'अस्सलामु अलैकुम,',
    safeTitle: 'आज सब सुरक्षित और हलाल है',
    safeSubtitle: 'पढ़ाई और नमाज़ की आदतें सही चल रही हैं',
    alertTitle: 'SOS रेड अलर्ट सक्रिय है',
    alertSubtitle: 'बच्चे ने इमरजेंसी बटन दबाया है — तुरंत लोकेशन देखें',
    playSummary: 'आज का वॉइस सारांश सुनें',
    playingSummary: 'सारांश सुनाया जा रहा है...',
    loadingSummary: 'वॉइस तैयार हो रहा है...',
    voiceHint: 'आज की पढ़ाई और नमाज़ की जानकारी सुनने के लिए दबाएँ',
    studyMinutesLabel: 'आज की पढ़ाई (मिनट)',
    prayersLoggedLabel: 'पूरी की गई नमाज़ें',
    liveLocationTab: 'लाइव लोकेशन और रास्ता',
    overviewTab: 'सेफ़्टी और वॉइस हब',
    getDirections: 'रास्ता देखें',
    callStudent: 'छात्र को कॉल करें',
    resolveAlert: 'सुरक्षित चिह्नित करें',
    muteAlarm: 'अलार्म बंद करें',
    unmuteAlarm: 'अलार्म चालू करें',
    activityFeedTitle: 'लाइव पारिवारिक गतिविधि',
    noActivityYet: 'छात्र मोड की गतिविधियाँ यहाँ तुरंत दिखाई देंगी।',
    pairingCodeLabel: 'फ़ैमिली पेयरिंग कोड',
    awaitingStudent: 'छात्र के इस कोड को दर्ज करने की प्रतीक्षा है',
    lockParentMode: 'लॉक करें',
    switchStudentMode: 'छात्र मोड',
    pinPromptTitle: 'अभिभावक सुरक्षा पिन',
    pinPromptSubtitle: 'पेरेंट मोड खोलने के लिए 4 अंकों का पिन दर्ज करें',
  },
};

export const LANGUAGE_OPTIONS: Array<{
  code: SupportedLanguage;
  label: string;
  english: string;
}> = [
  { code: 'en', label: 'English', english: 'English' },
  { code: 'te', label: 'తెలుగు', english: 'Telugu' },
  { code: 'ur', label: 'اردو', english: 'Urdu' },
  { code: 'hi', label: 'हिन्दी', english: 'Hindi' },
];
