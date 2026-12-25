export type CompanionLang = 'en' | 'te' | 'ur' | 'hi';

export type DaySlot =
  | 'tahajjud'
  | 'fajr'
  | 'morning'
  | 'dhuhr'
  | 'asr'
  | 'maghrib'
  | 'isha';

export const COMPANION_LANG_OPTIONS: { code: CompanionLang; label: string; native: string }[] = [
  { code: 'en', label: 'English', native: 'EN' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు' },
  { code: 'ur', label: 'Urdu', native: 'اردو' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
];

export function normalizeCompanionLang(raw?: string | null): CompanionLang {
  if (!raw) return 'en';
  const v = raw.trim().toLowerCase();
  if (v === 'te' || v.startsWith('tel')) return 'te';
  if (v === 'ur' || v.startsWith('urd')) return 'ur';
  if (v === 'hi' || v.startsWith('hin')) return 'hi';
  return 'en';
}

export function getDaySlot(date: Date = new Date()): DaySlot {
  const hour = date.getHours();
  if (hour >= 0 && hour < 4) return 'tahajjud';
  if (hour >= 4 && hour < 6) return 'fajr';
  if (hour >= 6 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 15) return 'dhuhr';
  if (hour >= 15 && hour < 18) return 'asr';
  if (hour >= 18 && hour < 20) return 'maghrib';
  return 'isha';
}

export function formatTemplate(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    vars[key] !== undefined ? String(vars[key]) : `{${key}}`,
  );
}

export const GREETINGS: Record<CompanionLang, Record<DaySlot, string>> = {
  en: {
    tahajjud: 'Peace in the quiet hours—may your night be gentle.',
    fajr: 'Assalamu Alaikum, ready for Fajr focus?',
    morning: 'Assalamu Alaikum, wishing you a calm, blessed morning.',
    dhuhr: 'Good midday—pause, breathe, and renew your Dhuhr intention.',
    asr: 'Good evening—time for a calm Asr pause.',
    maghrib: 'Assalamu Alaikum, welcome the stillness of Maghrib.',
    isha: 'Peaceful night—wind down gently after Isha.',
  },
  te: {
    tahajjud: 'నిశ్శబ్ద రాత్రి వేళల్లో శాంతి—మీ రాత్రి ప్రశాంతంగా ఉండాలి.',
    fajr: 'అస్సలాము అలైకుమ్, ఫజ్ర్ ధ్యానానికి సిద్ధమా?',
    morning: 'అస్సలాము అలైకుమ్, ప్రశాంతమైన, శుభోదయం.',
    dhuhr: 'శుభ మధ్యాహ్నం—కొద్దిసేపు ఆగి, జుహ్ర్ సంకల్పాన్ని తాజా చేసుకోండి.',
    asr: 'శుభ సాయంత్రం—ప్రశాంతమైన అస్ర్ విరామానికి సమయం.',
    maghrib: 'అస్సలాము అలైకుమ్, మగ్రిబ్ ప్రశాంతతను స్వాగతించండి.',
    isha: 'శాంతియుత రాత్రి—ఇషా తర్వాత ప్రశాంతంగా విశ్రాంతి తీసుకోండి.',
  },
  ur: {
    tahajjud: 'رات کی خاموشی میں سکون—آپ کی رات خیریت سے گزرے۔',
    fajr: 'السلام علیکم، کیا فجر کی توجہ کے لیے تیار ہیں؟',
    morning: 'السلام علیکم، آپ کی صبح بابرکت اور پُرسکون ہو۔',
    dhuhr: 'دوپہر بخیر—ذرا رکیں، سانس لیں اور ظہر کی نیت تازہ کریں۔',
    asr: 'شام بخیر—پُرسکون عصر کے وقفے کا وقت ہے۔',
    maghrib: 'السلام علیکم، مغرب کے سکون کو خوش آمدید کہیں۔',
    isha: 'پُرسکون رات—عشاء کے بعد آرام سے دن سمیٹیں۔',
  },
  hi: {
    tahajjud: 'खामोश रात में सुकून—आपकी रात शांत और भली रहे।',
    fajr: 'अस्सलामु अलैकुम, फज्र की एकाग्रता के लिए तैयार हैं?',
    morning: 'अस्सलामु अलैकुम, आपकी सुबह शांत और बरकत भरी हो।',
    dhuhr: 'शुभ दोपहर—थोड़ा रुकें, सांस लें और जुहर की नीयत ताज़ा करें।',
    asr: 'शुभ शाम—एक शांत अस्र विराम का समय है।',
    maghrib: 'अस्सलामु अलैकुम, मग़रिब की शांति का स्वागत करें।',
    isha: 'शांत रात—इशा के बाद आराम से दिन समेटें।',
  },
};

export const LEVEL_TITLES: Record<CompanionLang, string[]> = {
  en: [
    'Wise Little Companion',
    'Dawn Seeker',
    'Mint Tea Sage',
    'Desert Pathfinder',
    'Golden Star Guide',
    'Guardian of Sakina',
  ],
  te: [
    'తెలివైన చిన్న సహచరుడు',
    'ఉదయ అన్వేషి',
    'పుదీనా టీ జ్ఞాని',
    'ఎడారి మార్గదర్శి',
    'బంగారు నక్షత్ర మార్గదర్శి',
    'సకీనా రక్షకుడు',
  ],
  ur: [
    'سمجھدار ننھا ساتھی',
    'سحر کا متلاشی',
    'پودینہ چائے کے حکیم',
    'صحرا کا رہبر',
    'سنہری ستارہ رہنما',
    'سکینہ کا محافظ',
  ],
  hi: [
    'समझदार नन्हा साथी',
    'भोर का साधक',
    'पुदीना चाय के ज्ञानी',
    'मरुस्थल पथिक',
    'स्वर्णिम सितारा मार्गदर्शक',
    'सकीना का रक्षक',
  ],
};

export function getLevelInfo(points: number, lang: CompanionLang) {
  const safe = Math.max(0, Math.floor(points));
  const level = Math.floor(safe / 100) + 1;
  const pointsInLevel = safe % 100;
  const titles = LEVEL_TITLES[lang] ?? LEVEL_TITLES.en;
  const title = titles[Math.min(level - 1, titles.length - 1)];
  return { level, pointsInLevel, title, totalPoints: safe };
}

export interface CompanionUiStrings {
  companionLabel: string;
  companionTagline: string;
  rename: string;
  save: string;
  cancel: string;
  renamePlaceholder: string;
  moodThriving: string;
  moodResting: string;
  moodSleepy: string;
  msgThriving: string;
  msgThrivingPrayer: string;
  msgResting: string;
  msgRestingPrayer: string;
  msgSleepy: string;
  levelLine: string;
  prayersLabel: string;
  dhikrLabel: string;
  studyLabel: string;
  minUnit: string;
  quickDhikrBtn: string;
  prayerPauseBtn: string;
  toastBarakah: string;
  toastPrayer: string;
  toastStudy: string;
  toastDhikrBatch: string;
  presetsTitle: string;
  presetsSubtitle: string;
  presetSalahTitle: string;
  presetSalahSub: string;
  presetJummahTitle: string;
  presetJummahSub: string;
  presetJummahActive: string;
  presetTahajjudTitle: string;
  presetTahajjudSub: string;
  presetStudyTitle: string;
  presetStudySub: string;
  presetStudyLocked: string;
  pauseTitle: string;
  pauseSubtitleVault: string;
  pauseSubtitleManual: string;
  pauseTabDhikr: string;
  pauseTabQuran: string;
  pauseTabQuiz: string;
  pauseTarget: string;
  pauseTapToCount: string;
  pauseRemaining: string;
  pauseNextVerse: string;
  pauseCompletedReading: string;
  pauseQuizRetry: string;
  pauseQuizCorrect: string;
  pauseNextQuestion: string;
  pauseDoneTitle: string;
  pauseDoneVault: string;
  pauseDoneManual: string;
  pauseContinueVault: string;
  pauseReturn: string;
  pauseClose: string;
  chatFabLabel: string;
  chatTitle: string;
  chatSubtitle: string;
  chatWelcome: string;
  chatPlaceholder: string;
  chatSend: string;
  chatThinking: string;
  chatRetry: string;
  chatErrorFallback: string;
  chatStarters: [string, string, string];
  vaultLockedTitle: string;
  vaultLockedBody: string;
  vaultUnlockPause: string;
  vaultRewardDone: string;
  homeworkWarmTitle: string;
  salahPauseWarm: string;
}

export const COMPANION_UI: Record<CompanionLang, CompanionUiStrings> = {
  en: {
    companionLabel: 'Name Your Companion',
    companionTagline: 'Meet {name} — Your tiny advisor & guide on the path.',
    rename: 'Rename',
    save: 'Save',
    cancel: 'Cancel',
    renamePlaceholder: 'Name your companion (e.g., Habibi)',
    moodThriving: 'Thriving & Cheering',
    moodResting: 'Resting & Reading',
    moodSleepy: 'Sleeping Under Stars',
    msgThriving: "{name} is cheering you on! Let's keep this rhythm.",
    msgThrivingPrayer: '{name} is cheering you on to pray & study on time!',
    msgResting: '{name} suggests taking a short breather.',
    msgRestingPrayer: '{name} is reading calmly nearby—whenever you are ready, pause for prayer.',
    msgSleepy: 'The desert stars are out. {name} is sleeping peacefully under the stars—join soon.',
    levelLine: 'Level {level} • {title} • {pts}/100 Barakah Points',
    prayersLabel: 'Prayers',
    dhikrLabel: 'Dhikr',
    studyLabel: 'Study',
    minUnit: 'min',
    quickDhikrBtn: 'SubhanAllah +1',
    prayerPauseBtn: 'Prayer Pause',
    toastBarakah: '+{pts} Barakah Points — {name} cheers you on!',
    toastPrayer: 'Alhamdulillah! Prayer logged · +{pts} Barakah Points',
    toastStudy: 'MashaAllah! +{mins} min of steady focus · +{pts} Barakah Points',
    toastDhikrBatch: 'Ten moments of remembrance · +{pts} Barakah Points',
    presetsTitle: 'Salah Focus & Rhythm',
    presetsSubtitle: 'Gentle guardrails you can switch on anytime.',
    presetSalahTitle: 'Salah Focus',
    presetSalahSub: '{count}/5 today',
    presetJummahTitle: 'Jummah Mode',
    presetJummahSub: 'Fridays',
    presetJummahActive: 'Active Friday',
    presetTahajjudTitle: 'Tahajjud Calm',
    presetTahajjudSub: 'Last third of night',
    presetStudyTitle: 'Study Lock',
    presetStudySub: 'Keeps Video Vault tucked away',
    presetStudyLocked: 'Video Vault resting',
    pauseTitle: 'Prayer Pause',
    pauseSubtitleVault: 'Take a calm breath with {name} before opening the Safe Video Vault.',
    pauseSubtitleManual: 'Step away from noise for a minute with {name} and refresh your heart.',
    pauseTabDhikr: 'Make Dhikr',
    pauseTabQuran: 'Read Quran',
    pauseTabQuiz: 'Answer a Quiz',
    pauseTarget: 'Target',
    pauseTapToCount: 'Tap to count',
    pauseRemaining: '{count} left',
    pauseNextVerse: 'Another Verse',
    pauseCompletedReading: 'Completed Reading',
    pauseQuizRetry: 'Almost there—{name} believes in you. Try another answer.',
    pauseQuizCorrect: 'MashaAllah! Beautifully answered.',
    pauseNextQuestion: 'Finish Pause',
    pauseDoneTitle: 'Heart refreshed',
    pauseDoneVault: '{name} is proud of you (+{pts} Barakah Points). Your Safe Video Vault is open for 20 calm minutes.',
    pauseDoneManual: '{name} is proud of you (+{pts} Barakah Points). Carry this sakina back into your day.',
    pauseContinueVault: 'Open Safe Video Vault',
    pauseReturn: 'Return Gently',
    pauseClose: 'Close',
    chatFabLabel: 'Ask {name}',
    chatTitle: '{name} · Qalbi Guide',
    chatSubtitle: 'Warm guidance for study, deen & Qalbi OS',
    chatWelcome: 'Assalamu Alaikum! I am {name}, your companion in Qalbi OS. Ask me about using the app, staying focused, or learning something meaningful today.',
    chatPlaceholder: 'Ask {name} anything gently...',
    chatSend: 'Send',
    chatThinking: '{name} is thinking...',
    chatRetry: 'Try again',
    chatErrorFallback: '{name} could not reach the guide just now. Please try again in a moment.',
    chatStarters: [
      'How do I use Qalbi OS?',
      'Give me a calm study tip',
      'Explain Prayer Pause & Barakah Points',
    ],
    vaultLockedTitle: 'Video Vault is taking a peaceful rest',
    vaultLockedBody: "{name} is keeping videos tucked away while you focus. Take a quick Prayer Pause or finish today's learning goal to unlock.",
    vaultUnlockPause: 'Unlock with Prayer Pause',
    vaultRewardDone: 'Your screen-time break has wrapped up gently. {name} suggests a short stretch or a few words of dhikr before earning more.',
    homeworkWarmTitle: "Today's Learning Step — Waiting for You",
    salahPauseWarm: '{name} is pausing beside you—take these calm minutes for your Lord.',
  },
  te: {
    companionLabel: 'మీ సహచరుడికి పేరు పెట్టండి',
    companionTagline: '{name} ని కలవండి — మీ దారిలో చిన్న మార్గదర్శి & స్నేహితుడు.',
    rename: 'పేరు మార్చండి',
    save: 'సేవ్',
    cancel: 'రద్దు',
    renamePlaceholder: 'సహచరుడి పేరు (ఉదా., Habibi)',
    moodThriving: 'ఉత్సాహంగా ప్రోత్సహిస్తోంది',
    moodResting: 'విశ్రాంతి & చదువు',
    moodSleepy: 'నక్షత్రాల కింద నిద్ర',
    msgThriving: '{name} మిమ్మల్ని ఉత్సాహపరుస్తోంది! ఈ లయను ఇలాగే కొనసాగిద్దాం.',
    msgThrivingPrayer: 'సమయానికి నమాజ్ & చదువు కోసం {name} మిమ్మల్ని ప్రోత్సహిస్తోంది!',
    msgResting: '{name} ఒక చిన్న విరామం తీసుకోమని సూచిస్తోంది.',
    msgRestingPrayer: '{name} దగ్గరే ప్రశాంతంగా చదువుతోంది—సిద్ధమైనప్పుడు నమాజ్ కోసం విరామం తీసుకోండి.',
    msgSleepy: 'ఆకాశంలో నక్షత్రాలు వెలుగుతున్నాయి. {name} నక్షత్రాల కింద ప్రశాంతంగా నిద్రిస్తోంది—మీరూ విశ్రమించండి.',
    levelLine: 'స్థాయి {level} • {title} • {pts}/100 బరకత్ పాయింట్లు',
    prayersLabel: 'నమాజులు',
    dhikrLabel: 'జిక్ర్',
    studyLabel: 'చదువు',
    minUnit: 'ని.',
    quickDhikrBtn: 'సుబ్‌హానల్లాహ్ +1',
    prayerPauseBtn: 'నమాజ్ విరామం',
    toastBarakah: '+{pts} బరకత్ పాయింట్లు — {name} మిమ్మల్ని అభినందిస్తోంది!',
    toastPrayer: 'అల్హమ్దులిల్లాహ్! నమాజ్ నమోదైంది · +{pts} బరకత్ పాయింట్లు',
    toastStudy: 'మాషాఅల్లాహ్! +{mins} నిమిషాల ఏకాగ్రత · +{pts} బరకత్ పాయింట్లు',
    toastDhikrBatch: 'పది స్మరణలు · +{pts} బరకత్ పాయింట్లు',
    presetsTitle: 'సలాహ్ ఫోకస్ & లయ',
    presetsSubtitle: 'ఎప్పుడైనా ఆన్ చేసుకోగల మృదువైన నియమాలు.',
    presetSalahTitle: 'సలాహ్ ఫోకస్',
    presetSalahSub: 'ఈరోజు {count}/5',
    presetJummahTitle: 'జుమ్మా మోడ్',
    presetJummahSub: 'శుక్రవారాలు',
    presetJummahActive: 'ఈరోజు శుక్రవారం యాక్టివ్',
    presetTahajjudTitle: 'తహజ్జుద్ ప్రశాంతత',
    presetTahajjudSub: 'రాత్రి చివరి భాగం',
    presetStudyTitle: 'స్టడీ లాక్',
    presetStudySub: 'వీడియో వాల్ట్‌ను పక్కన ఉంచుతుంది',
    presetStudyLocked: 'వీడియో వాల్ట్ విశ్రాంతిలో ఉంది',
    pauseTitle: 'ప్రార్థన విరామం',
    pauseSubtitleVault: 'సేఫ్ వీడియో వాల్ట్ తెరవడానికి ముందు {name} తో ప్రశాంతంగా ఒక నిమిషం గడపండి.',
    pauseSubtitleManual: '{name} తో కొద్దిసేపు ఆగి మీ హృదయాన్ని తాజా చేసుకోండి.',
    pauseTabDhikr: 'జిక్ర్ చేయండి',
    pauseTabQuran: 'ఖురాన్ చదవండి',
    pauseTabQuiz: 'క్విజ్ సమాధానం',
    pauseTarget: 'లక్ష్యం',
    pauseTapToCount: 'లెక్కించడానికి నొక్కండి',
    pauseRemaining: '{count} మిగిలాయి',
    pauseNextVerse: 'మరో ఆయత్',
    pauseCompletedReading: 'చదవడం పూర్తయింది',
    pauseQuizRetry: 'దగ్గరలోనే ఉన్నారు—{name} కి మీపై నమ్మకం ఉంది. మరో సమాధానం ప్రయత్నించండి.',
    pauseQuizCorrect: 'మాషాఅల్లాహ్! చక్కని సమాధానం.',
    pauseNextQuestion: 'విరామం పూర్తి చేయండి',
    pauseDoneTitle: 'హృదయం ప్రశాంతమైంది',
    pauseDoneVault: '{name} మీ గురించి గర్వపడుతోంది (+{pts} బరకత్ పాయింట్లు). సేఫ్ వీడియో వాల్ట్ 20 నిమిషాలు తెరిచి ఉంటుంది.',
    pauseDoneManual: '{name} మీ గురించి గర్వపడుతోంది (+{pts} బరకత్ పాయింట్లు). ఈ ప్రశాంతతను రోజంతా నిలుపుకోండి.',
    pauseContinueVault: 'సేఫ్ వీడియో వాల్ట్ తెరవండి',
    pauseReturn: 'నెమ్మదిగా తిరిగి వెళ్లండి',
    pauseClose: 'మూసివేయి',
    chatFabLabel: '{name} ని అడగండి',
    chatTitle: '{name} · కల్బీ గైడ్',
    chatSubtitle: 'చదువు, దీన్ & Qalbi OS మార్గదర్శకం',
    chatWelcome: 'అస్సలాము అలైకుమ్! నేను {name}, Qalbi OS లో మీ సహచరుడిని. యాప్ వాడకం, చదువులో ఏకాగ్రత లేదా మంచి జ్ఞానం గురించి నన్ను అడగండి.',
    chatPlaceholder: '{name} ని ఏదైనా అడగండి...',
    chatSend: 'పంపు',
    chatThinking: '{name} ఆలోచిస్తోంది...',
    chatRetry: 'మళ్లీ ప్రయత్నించండి',
    chatErrorFallback: '{name} ప్రస్తుతం సమాధానం తీసుకురాలేకపోయింది. దయచేసి కొద్దిసేపటి తర్వాత ప్రయత్నించండి.',
    chatStarters: [
      'Qalbi OS ఎలా ఉపయోగించాలి?',
      'ప్రశాంతంగా చదవడానికి చిట్కా ఇవ్వండి',
      'ప్రార్థన విరామం & బరకత్ పాయింట్లు వివరించండి',
    ],
    vaultLockedTitle: 'వీడియో వాల్ట్ ప్రశాంత విశ్రాంతిలో ఉంది',
    vaultLockedBody: 'మీరు దృష్టి పెట్టేటప్పుడు {name} వీడియోలను పక్కన ఉంచింది. అన్‌లాక్ చేయడానికి చిన్న ప్రార్థన విరామం తీసుకోండి లేదా ఈరోజు లక్ష్యాన్ని పూర్తి చేయండి.',
    vaultUnlockPause: 'ప్రార్థన విరామంతో అన్‌లాక్ చేయండి',
    vaultRewardDone: 'మీ స్క్రీన్-టైమ్ విరామం ముగిసింది. {name} కొద్దిసేపు విశ్రాంతి లేదా జిక్ర్ చేయమని సూచిస్తోంది.',
    homeworkWarmTitle: 'ఈరోజు అభ్యాస అడుగు — మీ కోసం వేచి ఉంది',
    salahPauseWarm: '{name} మీ పక్కనే ఆగింది—ఈ ప్రశాంత నిమిషాలను మీ ప్రభువుకు ఇవ్వండి.',
  },
  ur: {
    companionLabel: 'اپنے ساتھی کا نام رکھیں',
    companionTagline: '{name} سے ملیے — راہِ حق میں آپ کا ننھا مشیر اور رہنما۔',
    rename: 'نام بدلیں',
    save: 'محفوظ کریں',
    cancel: 'منسوخ',
    renamePlaceholder: 'ساتھی کا نام لکھیں (مثلاً Habibi)',
    moodThriving: 'خوش اور حوصلہ افزا',
    moodResting: 'آرام اور مطالعہ',
    moodSleepy: 'ستاروں تلے آرام',
    msgThriving: '{name} آپ کی حوصلہ افزائی کر رہا ہے! آئیے یہ سلسلہ جاری رکھیں۔',
    msgThrivingPrayer: '{name} وقت پر نماز اور مطالعے کے لیے آپ کو حوصلہ دے رہا ہے!',
    msgResting: '{name} ایک چھوٹا سا آرام دہ وقفہ لینے کا مشورہ دیتا ہے۔',
    msgRestingPrayer: '{name} پاس ہی پُرسکون مطالعہ کر رہا ہے—جب تیار ہوں، نماز کے لیے وقفہ لیں۔',
    msgSleepy: 'صحرا کے ستارے نکل آئے ہیں۔ {name} ستاروں تلے پُرسکون سو رہا ہے—آپ بھی جلد آرام کریں۔',
    levelLine: 'درجہ {level} • {title} • {pts}/100 برکت پوائنٹس',
    prayersLabel: 'نمازیں',
    dhikrLabel: 'ذکر',
    studyLabel: 'مطالعہ',
    minUnit: 'منٹ',
    quickDhikrBtn: 'سبحان اللہ +1',
    prayerPauseBtn: 'نماز وقفہ',
    toastBarakah: '+{pts} برکت پوائنٹس — {name} آپ کی حوصلہ افزائی کر رہا ہے!',
    toastPrayer: 'الحمدللہ! نماز درج ہو گئی · +{pts} برکت پوائنٹس',
    toastStudy: 'ماشاءاللہ! +{mins} منٹ کی توجہ · +{pts} برکت پوائنٹس',
    toastDhikrBatch: 'دس مرتبہ یادِ الٰہی · +{pts} برکت پوائنٹس',
    presetsTitle: 'صلاۃ فوکس اور ترتیب',
    presetsSubtitle: 'نرم اصول جنہیں آپ جب چاہیں آن کریں۔',
    presetSalahTitle: 'صلاۃ فوکس',
    presetSalahSub: 'آج {count}/5',
    presetJummahTitle: 'جمعہ موڈ',
    presetJummahSub: 'جمعہ کے دن',
    presetJummahActive: 'جمعہ فعال ہے',
    presetTahajjudTitle: 'تہجد سکون',
    presetTahajjudSub: 'رات کا آخری پہر',
    presetStudyTitle: 'اسٹڈی لاک',
    presetStudySub: 'ویڈیو والٹ کو آرام پر رکھتا ہے',
    presetStudyLocked: 'ویڈیو والٹ بند ہے',
    pauseTitle: 'نماز وقفہ',
    pauseSubtitleVault: 'سیف ویڈیو والٹ کھولنے سے پہلے {name} کے ساتھ ایک پُرسکون سانس لیں۔',
    pauseSubtitleManual: '{name} کے ساتھ ایک لمحہ شور سے دور ہو کر دل کو تازہ کریں۔',
    pauseTabDhikr: 'ذکر کریں',
    pauseTabQuran: 'قرآن پڑھیں',
    pauseTabQuiz: 'سوال کا جواب',
    pauseTarget: 'ہدف',
    pauseTapToCount: 'گننے کے لیے ٹیپ کریں',
    pauseRemaining: '{count} باقی',
    pauseNextVerse: 'اگلی آیت',
    pauseCompletedReading: 'تلاوت مکمل ہوئی',
    pauseQuizRetry: 'قریب ہیں—{name} کو آپ پر یقین ہے۔ دوسرا جواب آزمائیں۔',
    pauseQuizCorrect: 'ماشاءاللہ! خوبصورت جواب۔',
    pauseNextQuestion: 'وقفہ مکمل کریں',
    pauseDoneTitle: 'دل تازہ دم ہو گیا',
    pauseDoneVault: '{name} کو آپ پر فخر ہے (+{pts} برکت پوائنٹس)۔ سیف ویڈیو والٹ 20 پُرسکون منٹوں کے لیے کھل گیا ہے۔',
    pauseDoneManual: '{name} کو آپ پر فخر ہے (+{pts} برکت پوائنٹس)۔ یہ سکون اپنے دن میں ساتھ رکھیں۔',
    pauseContinueVault: 'سیف ویڈیو والٹ کھولیں',
    pauseReturn: 'نرمی سے واپس جائیں',
    pauseClose: 'بند کریں',
    chatFabLabel: '{name} سے پوچھیں',
    chatTitle: '{name} · قلبی رہنما',
    chatSubtitle: 'مطالعہ، دین اور Qalbi OS کے لیے پُرخلوص رہنمائی',
    chatWelcome: 'السلام علیکم! میں {name} ہوں، Qalbi OS میں آپ کا ساتھی۔ ایپ استعمال کرنے، توجہ برقرار رکھنے یا آج کچھ مفید سیکھنے کے بارے میں پوچھیں۔',
    chatPlaceholder: '{name} سے کچھ پوچھیں...',
    chatSend: 'بھیجیں',
    chatThinking: '{name} سوچ رہا ہے...',
    chatRetry: 'دوبارہ کوشش کریں',
    chatErrorFallback: '{name} اس وقت رہنما سے رابطہ نہیں کر سکا۔ براہ کرم تھوڑی دیر بعد کوشش کریں۔',
    chatStarters: [
      'Qalbi OS کیسے استعمال کروں؟',
      'پُرسکون مطالعہ کا کوئی مشورہ دیں',
      'نماز وقفہ اور برکت پوائنٹس کیا ہیں؟',
    ],
    vaultLockedTitle: 'ویڈیو والٹ پُرسکون آرام پر ہے',
    vaultLockedBody: 'آپ کی توجہ کے دوران {name} نے ویڈیوز سنبھال کر رکھی ہیں۔ کھولنے کے لیے مختصر نماز وقفہ لیں یا آج کا سبق مکمل کریں۔',
    vaultUnlockPause: 'نماز وقفہ سے کھولیں',
    vaultRewardDone: 'آپ کا اسکرین ٹائم وقفہ نرمی سے مکمل ہو گیا۔ {name} تھوڑے آرام یا ذکر کا مشورہ دیتا ہے۔',
    homeworkWarmTitle: 'آج کا سیکھنے کا قدم — آپ کا منتظر',
    salahPauseWarm: '{name} آپ کے ساتھ رکا ہے—یہ پُرسکون لمحات اپنے رب کے نام کریں۔',
  },
  hi: {
    companionLabel: 'अपने साथी का नाम रखें',
    companionTagline: '{name} से मिलें — राह पर आपका नन्हा सलाहकार और मार्गदर्शक।',
    rename: 'नाम बदलें',
    save: 'सहेजें',
    cancel: 'रद्द करें',
    renamePlaceholder: 'साथी का नाम लिखें (जैसे Habibi)',
    moodThriving: 'खुश और उत्साहित',
    moodResting: 'विश्राम और पढ़ाई',
    moodSleepy: 'तारों तले विश्राम',
    msgThriving: '{name} आपका उत्साह बढ़ा रहा है! आइए यही लय बनाए रखें।',
    msgThrivingPrayer: 'समय पर नमाज़ और पढ़ाई के लिए {name} आपका हौसला बढ़ा रहा है!',
    msgResting: '{name} एक छोटा सा आरामदेह विराम लेने का सुझाव देता है।',
    msgRestingPrayer: '{name} पास ही शांत होकर पढ़ रहा है—जब तैयार हों, नमाज़ के लिए रुकें।',
    msgSleepy: 'आसमान में तारे निकल आए हैं। {name} तारों के नीचे शांति से सो रहा है—आप भी जल्द विश्राम करें।',
    levelLine: 'स्तर {level} • {title} • {pts}/100 बरकत अंक',
    prayersLabel: 'नमाज़',
    dhikrLabel: 'ज़िक्र',
    studyLabel: 'पढ़ाई',
    minUnit: 'मिनट',
    quickDhikrBtn: 'सुबहानअल्लाह +1',
    prayerPauseBtn: 'प्रार्थना विराम',
    toastBarakah: '+{pts} बरकत अंक — {name} आपका उत्साह बढ़ा रहा है!',
    toastPrayer: 'अल्हम्दुलिल्लाह! नमाज़ दर्ज हुई · +{pts} बरकत अंक',
    toastStudy: 'माशाअल्लाह! +{mins} मिनट की एकाग्रता · +{pts} बरकत अंक',
    toastDhikrBatch: 'दस बार स्मरण · +{pts} बरकत अंक',
    presetsTitle: 'सलाह फ़ोकस और लय',
    presetsSubtitle: 'सौम्य नियम जिन्हें आप कभी भी चालू कर सकते हैं।',
    presetSalahTitle: 'सलाह फ़ोकस',
    presetSalahSub: 'आज {count}/5',
    presetJummahTitle: 'जुम्मा मोड',
    presetJummahSub: 'शुक्रवार',
    presetJummahActive: 'शुक्रवार सक्रिय',
    presetTahajjudTitle: 'तहज्जुद शांति',
    presetTahajjudSub: 'रात का अंतिम पहर',
    presetStudyTitle: 'स्टडी लॉक',
    presetStudySub: 'वीडियो वॉल्ट को विश्राम पर रखता है',
    presetStudyLocked: 'वीडियो वॉल्ट विश्राम में है',
    pauseTitle: 'प्रार्थना विराम',
    pauseSubtitleVault: 'सेफ़ वीडियो वॉल्ट खोलने से पहले {name} के साथ एक शांत साँस लें।',
    pauseSubtitleManual: '{name} के साथ एक पल शोर से दूर हटें और दिल को तरोताज़ा करें।',
    pauseTabDhikr: 'ज़िक्र करें',
    pauseTabQuran: 'क़ुरआन पढ़ें',
    pauseTabQuiz: 'क्विज़ का उत्तर दें',
    pauseTarget: 'लक्ष्य',
    pauseTapToCount: 'गिनने के लिए टैप करें',
    pauseRemaining: '{count} शेष',
    pauseNextVerse: 'अगली आयत',
    pauseCompletedReading: 'पढ़ना पूरा हुआ',
    pauseQuizRetry: 'लगभग सही—{name} को आप पर भरोसा है। दूसरा विकल्प आज़माएँ।',
    pauseQuizCorrect: 'माशाअल्लाह! बहुत सुंदर उत्तर।',
    pauseNextQuestion: 'विराम पूरा करें',
    pauseDoneTitle: 'मन शांत हुआ',
    pauseDoneVault: '{name} को आप पर गर्व है (+{pts} बरकत अंक)। सेफ़ वीडियो वॉल्ट 20 शांत मिनटों के लिए खुला है।',
    pauseDoneManual: '{name} को आप पर गर्व है (+{pts} बरकत अंक)। यह शांति अपने दिन में साथ रखें।',
    pauseContinueVault: 'सेफ़ वीडियो वॉल्ट खोलें',
    pauseReturn: 'आराम से वापस जाएँ',
    pauseClose: 'बंद करें',
    chatFabLabel: '{name} से पूछें',
    chatTitle: '{name} · क़ल्बी मार्गदर्शक',
    chatSubtitle: 'पढ़ाई, दीन और Qalbi OS के लिए आत्मीय मदद',
    chatWelcome: 'अस्सलामु अलैकुम! मैं {name} हूँ, Qalbi OS में आपका साथी। ऐप के उपयोग, पढ़ाई में ध्यान या आज कुछ सार्थक सीखने के बारे में पूछें।',
    chatPlaceholder: '{name} से कुछ पूछें...',
    chatSend: 'भेजें',
    chatThinking: '{name} सोच रहा है...',
    chatRetry: 'फिर कोशिश करें',
    chatErrorFallback: '{name} अभी मार्गदर्शक तक नहीं पहुँच सका। कृपया थोड़ी देर बाद प्रयास करें।',
    chatStarters: [
      'Qalbi OS कैसे इस्तेमाल करें?',
      'शांत पढ़ाई के लिए कोई सुझाव दें',
      'प्रार्थना विराम और बरकत अंक समझाएँ',
    ],
    vaultLockedTitle: 'वीडियो वॉल्ट शांत विश्राम में है',
    vaultLockedBody: 'जब आप ध्यान लगा रहे हैं, {name} ने वीडियो सुरक्षित रखे हैं। खोलने के लिए छोटा प्रार्थना विराम लें या आज का लक्ष्य पूरा करें।',
    vaultUnlockPause: 'प्रार्थना विराम से खोलें',
    vaultRewardDone: 'आपका स्क्रीन-टाइम ब्रेक पूरा हुआ। {name} थोड़ा आराम या ज़िक्र करने का सुझाव देता है।',
    homeworkWarmTitle: 'आज का सीखने का कदम — आपकी प्रतीक्षा में',
    salahPauseWarm: '{name} आपके साथ रुका है—ये शांत पल अपने रब को समर्पित करें।',
  },
};

export interface DhikrOption {
  id: string;
  arabic: string;
  translit: string;
  meaning: Record<CompanionLang, string>;
}

export const DHIKR_OPTIONS: DhikrOption[] = [
  {
    id: 'subhanallah',
    arabic: 'سُبْحَانَ اللَّهِ',
    translit: 'SubhanAllah',
    meaning: {
      en: 'Glory be to Allah',
      te: 'అల్లాహ్ అత్యంత పవిత్రుడు',
      ur: 'اللہ پاک ہے',
      hi: 'अल्लाह पाक है',
    },
  },
  {
    id: 'alhamdulillah',
    arabic: 'الْحَمْدُ لِلَّهِ',
    translit: 'Alhamdulillah',
    meaning: {
      en: 'All praise and gratitude belong to Allah',
      te: 'సమస్త ప్రశంసలు అల్లాహ్‌కే చెందుతాయి',
      ur: 'تمام تعریفیں اللہ کے لیے ہیں',
      hi: 'सारी तारीफ़ अल्लाह के लिए है',
    },
  },
  {
    id: 'allahuakbar',
    arabic: 'اللَّهُ أَكْبَرُ',
    translit: 'Allahu Akbar',
    meaning: {
      en: 'Allah is the Greatest',
      te: 'అల్లాహ్ అత్యంత గొప్పవాడు',
      ur: 'اللہ سب سے بڑا ہے',
      hi: 'अल्लाह सबसे बड़ा है',
    },
  },
  {
    id: 'istighfar',
    arabic: 'أَسْتَغْفِرُ اللَّهَ',
    translit: 'Astaghfirullah',
    meaning: {
      en: 'I seek forgiveness from Allah',
      te: 'నేను అల్లాహ్ క్షమాపణ కోరుతున్నాను',
      ur: 'میں اللہ سے بخشش مانگتا ہوں',
      hi: 'मैं अल्लाह से माफ़ी माँगता हूँ',
    },
  },
];

export interface QuranPauseVerse {
  id: string;
  arabic: string;
  ref: string;
  translation: Record<CompanionLang, string>;
  reflection: Record<CompanionLang, string>;
}

export const QURAN_PAUSE_VERSES: QuranPauseVerse[] = [
  {
    id: 'rad-28',
    arabic: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
    ref: 'Surah Ar-Ra’d 13:28',
    translation: {
      en: 'Surely, in the remembrance of Allah do hearts find rest.',
      te: 'నిశ్చయంగా, అల్లాహ్ స్మరణలోనే హృదయాలకు ప్రశాంతత లభిస్తుంది.',
      ur: 'خبردار! اللہ کے ذکر سے ہی دلوں کو اطمینان ملتا ہے۔',
      hi: 'बेशक, अल्लाह के ज़िक्र में ही दिलों को सुकून मिलता है।',
    },
    reflection: {
      en: 'Let your shoulders drop and hold this calm before returning to screens.',
      te: 'భుజాలను సడలించి, తిరిగి స్క్రీన్‌కు వెళ్లే ముందు ఈ శాంతిని అనుభవించండి.',
      ur: 'اپنے کندھوں کو ہلکا کریں اور اسکرین پر لوٹنے سے پہلے اس سکون کو محسوس کریں۔',
      hi: 'अपने कंधों को ढीला छोड़ें और स्क्रीन पर लौटने से पहले इस शांति को महसूस करें।',
    },
  },
  {
    id: 'sharh-6',
    arabic: 'إِنَّ مَعَ الْعُسْرِ يُسْرًا',
    ref: 'Surah Ash-Sharh 94:6',
    translation: {
      en: 'Indeed, with hardship comes ease.',
      te: 'నిశ్చయంగా, కష్టంతో పాటు సులభం కూడా వస్తుంది.',
      ur: 'بے شک مشکل کے ساتھ آسانی ہے۔',
      hi: 'बेशक, मुश्किल के साथ आसानी है।',
    },
    reflection: {
      en: 'Even a tricky chapter becomes lighter one patient step at a time.',
      te: 'కష్టమైన పాఠం కూడా ఓపికతో ఒక్కో అడుగు వేస్తే సులభమవుతుంది.',
      ur: 'مشکل سبق بھی صبر کے ساتھ ایک ایک قدم پر آسان ہو جاتا ہے۔',
      hi: 'कठिन पाठ भी धैर्य से एक-एक कदम बढ़ाने पर हल्का हो जाता है।',
    },
  },
  {
    id: 'taha-114',
    arabic: 'رَّبِّ زِدْنِي عِلْمًا',
    ref: 'Surah Ta-Ha 20:114',
    translation: {
      en: 'My Lord, increase me in knowledge.',
      te: 'నా ప్రభూ, నా జ్ఞానాన్ని పెంచుము.',
      ur: 'اے میرے رب! میرے علم میں اضافہ فرما۔',
      hi: 'ऐ मेरे रब, मेरे इल्म में इज़ाफ़ा फ़रमा।',
    },
    reflection: {
      en: 'Turn every study minute into an act of quiet gratitude and purpose.',
      te: 'ప్రతి చదువు నిమిషాన్ని కృతజ్ఞత మరియు సదుద్దేశ్యంగా మార్చండి.',
      ur: 'مطالعے کے ہر منٹ کو شکر اور نیک مقصد میں بدل دیں۔',
      hi: 'पढ़ाई के हर मिनट को शुक्र और नेक नीयत में बदल दें।',
    },
  },
  {
    id: 'baqarah-152',
    arabic: 'فَاذْكُرُونِي أَذْكُرْكُمْ',
    ref: 'Surah Al-Baqarah 2:152',
    translation: {
      en: 'So remember Me; I will remember you.',
      te: 'కాబట్టి నన్ను స్మరించండి; నేను మిమ్మల్ని స్మరిస్తాను.',
      ur: 'پس تم مجھے یاد کرو، میں تمہیں یاد رکھوں گا۔',
      hi: 'तो तुम मुझे याद करो, मैं तुम्हें याद रखूँगा।',
    },
    reflection: {
      en: 'Pause just three seconds and whisper gratitude for one blessing today.',
      te: 'మూడు సెకన్లు ఆగి, ఈరోజు ఉన్న ఒక అనుగ్రహానికి కృతజ్ఞత చెప్పండి.',
      ur: 'تین سیکنڈ رکیں اور آج کی کسی ایک نعمت پر شکر ادا کریں۔',
      hi: 'तीन सेकंड रुकें और आज की किसी एक नेमत के लिए शुक्र अदा करें।',
    },
  },
  {
    id: 'asr-2-3',
    arabic: 'وَتَوَاصَوْا بِالْحَقِّ وَتَوَاصَوْا بِالصَّبْرِ',
    ref: 'Surah Al-Asr 103:3',
    translation: {
      en: 'And encourage one another to truth and to patience.',
      te: 'మరియు ఒకరికొకరు సత్యాన్ని, సహనాన్ని బోధించుకుంటారు.',
      ur: 'اور ایک دوسرے کو حق اور صبر کی نصیحت کی۔',
      hi: 'और एक-दूसरे को सच और सब्र की नसीहत दी।',
    },
    reflection: {
      en: 'Guarding your time with patience is one of the highest daily habits.',
      te: 'సహనంతో సమయాన్ని కాపాడుకోవడం అత్యుత్తమ దినచర్య.',
      ur: 'صبر کے ساتھ وقت کی حفاظت بہترین روزمرہ عادت ہے۔',
      hi: 'सब्र के साथ समय की हिफ़ाज़त सबसे अच्छी रोज़मर्रा की आदत है।',
    },
  },
  {
    id: 'baqarah-286',
    arabic: 'لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا',
    ref: 'Surah Al-Baqarah 2:286',
    translation: {
      en: 'Allah does not burden a soul beyond what it can bear.',
      te: 'అల్లాహ్ ఏ ప్రాణిపైనా దాని శక్తికి మించిన భారం మోపడు.',
      ur: 'اللہ کسی جان پر اس کی طاقت سے زیادہ بوجھ نہیں ڈالتا۔',
      hi: 'अल्लाह किसी जान पर उसकी ताक़त से ज़्यादा बोझ नहीं डालता।',
    },
    reflection: {
      en: 'You do not need perfection—only sincere, gentle effort today.',
      te: 'పరిపూర్ణత అవసరం లేదు—ఈరోజు నిజాయితీగల, ప్రశాంత ప్రయత్నం చాలు.',
      ur: 'آپ کو کمال کی ضرورت نہیں—بس آج کی سچی اور نرم کوشش کافی ہے۔',
      hi: 'आपको पूर्णता की ज़रूरत नहीं—बस आज की सच्ची और सौम्य कोशिश काफी है।',
    },
  },
  {
    id: 'baqarah-153',
    arabic: 'إِنَّ اللَّهَ مَعَ الصَّابِرِينَ',
    ref: 'Surah Al-Baqarah 2:153',
    translation: {
      en: 'Indeed, Allah is with the patient.',
      te: 'నిశ్చయంగా, అల్లాహ్ సహనం గలవారితో ఉంటాడు.',
      ur: 'بے شک اللہ صبر کرنے والوں کے ساتھ ہے۔',
      hi: 'बेशक, अल्लाह सब्र करने वालों के साथ है।',
    },
    reflection: {
      en: 'Choosing calm over rushing is a quiet strength.',
      te: 'తొందరపాటు కంటే ప్రశాంతతను ఎంచుకోవడం నిశ్శబ్ద బలం.',
      ur: 'جلد بازی پر سکون کو چننا خاموش طاقت ہے۔',
      hi: 'जल्दबाज़ी की जगह शांति चुनना एक शांत ताक़त है।',
    },
  },
  {
    id: 'duha-5',
    arabic: 'وَلَسَوْفَ يُعْطِيكَ رَبُّكَ فَتَرْضَىٰ',
    ref: 'Surah Ad-Duha 93:5',
    translation: {
      en: 'And your Lord is going to give you, and you will be satisfied.',
      te: 'మరియు నీ ప్రభువు త్వరలోనే నీకు ఇస్తాడు, నీవు సంతృప్తి చెందుతావు.',
      ur: 'اور عنقریب آپ کا رب آپ کو اتنا دے گا کہ آپ راضی ہو جائیں گے۔',
      hi: 'और जल्द ही आपका रब आपको इतना देगा कि आप राज़ी हो जाएँगे।',
    },
    reflection: {
      en: 'Step back into your day carrying quiet hope and warmth.',
      te: 'ప్రశాంతమైన ఆశ మరియు ఆత్మీయతతో మీ రోజులోకి అడుగు పెట్టండి.',
      ur: 'خاموش امید اور نرمی کے ساتھ اپنے دن میں واپس قدم رکھیں۔',
      hi: 'शांत उम्मीद और गरमाहट के साथ अपने दिन में वापस कदम रखें।',
    },
  },
];

export interface PauseQuizQuestion {
  id: string;
  question: Record<CompanionLang, string>;
  options: Record<CompanionLang, [string, string, string]>;
  correctIndex: number;
  explanation: Record<CompanionLang, string>;
}

export const PAUSE_QUIZ_QUESTIONS: PauseQuizQuestion[] = [
  {
    id: 'q1',
    question: {
      en: 'Which Surah is known as the heart of the Quran?',
      te: 'ఖురాన్ హృదయంగా పిలువబడే సూరా ఏది?',
      ur: 'قرآن کا دل کس سورت کو کہا جاتا ہے؟',
      hi: 'क़ुरआन का दिल किस सूरह को कहा जाता है?',
    },
    options: {
      en: ['Surah Ya-Sin', 'Surah Al-Fil', 'Surah Al-Masad'],
      te: ['సూరా యాసీన్', 'సూరా అల్-ఫీల్', 'సూరా అల్-మసద్'],
      ur: ['سورہ یٰسین', 'سورہ الفیل', 'سورہ المسد'],
      hi: ['सूरह यासीन', 'सूरह अल-फ़ील', 'सूरह अल-मसद'],
    },
    correctIndex: 0,
    explanation: {
      en: 'Surah Ya-Sin (36) is warmly remembered for its reminders of mercy and faith.',
      te: 'సూరా యాసీన్ (36) కరుణ మరియు విశ్వాస సందేశాలకు ప్రసిద్ధి.',
      ur: 'سورہ یٰسین (36) رحمت اور ایمان کی یاددہانی کے لیے مشہور ہے۔',
      hi: 'सूरह यासीन (36) रहमत और ईमान की याद दिलाने के लिए जानी जाती है।',
    },
  },
  {
    id: 'q2',
    question: {
      en: 'How many daily obligatory (Fard) prayers are there in Islam?',
      te: 'ఇస్లాంలో రోజువారీ ఫర్జ్ నమాజులు ఎన్ని?',
      ur: 'اسلام میں روزانہ کتنی فرض نمازیں ہیں؟',
      hi: 'इस्लाम में रोज़ाना कितनी फ़र्ज़ नमाज़ें हैं?',
    },
    options: {
      en: ['Three', 'Five', 'Seven'],
      te: ['మూడు', 'ఐదు', 'ఏడు'],
      ur: ['تین', 'پانچ', 'سات'],
      hi: ['तीन', 'पाँच', 'सात'],
    },
    correctIndex: 1,
    explanation: {
      en: 'Fajr, Dhuhr, Asr, Maghrib, and Isha anchor the day with five calm pauses.',
      te: 'ఫజ్ర్, జుహ్ర్, అస్ర్, మగ్రిబ్, ఇషా అనే ఐదు నమాజులు రోజును ప్రశాంతంగా నడిపిస్తాయి.',
      ur: 'فجر، ظہر، عصر، مغرب اور عشاء دن کو پانچ پُرسکون وقفے دیتی ہیں۔',
      hi: 'फ़ज्र, ज़ुहर, अस्र, मग़रिब और इशा दिन को पाँच शांत विराम देती हैं।',
    },
  },
  {
    id: 'q3',
    question: {
      en: 'What does "Rabbi zidni ilma" mean?',
      te: '"రబ్బి జిద్నీ ఇల్మా" అర్థం ఏమిటి?',
      ur: '"رَبِّ زِدْنِي عِلْمًا" کا کیا مطلب ہے؟',
      hi: '"रब्बि ज़िदनी इल्मा" का क्या अर्थ है?',
    },
    options: {
      en: ['My Lord, grant me travel', 'My Lord, increase me in knowledge', 'My Lord, make it rain'],
      te: ['నా ప్రభూ, నాకు ప్రయాణం ఇవ్వు', 'నా ప్రభూ, నా జ్ఞానాన్ని పెంచుము', 'నా ప్రభూ, వర్షం కురిపించు'],
      ur: ['اے میرے رب! مجھے سفر عطا فرما', 'اے میرے رب! میرے علم میں اضافہ فرما', 'اے میرے رب! بارش برسا'],
      hi: ['ऐ मेरे रब, मुझे सफ़र दे', 'ऐ मेरे रब, मेरे इल्म में इज़ाफ़ा फ़रमा', 'ऐ मेरे रब, बारिश बरसा'],
    },
    correctIndex: 1,
    explanation: {
      en: 'From Surah Ta-Ha 20:114—a beloved short dua before opening any book.',
      te: 'సూరా తా-హా 20:114 నుండి—ఏ పుస్తకం తెరిచే ముందైనా చదివే అందమైన దుఆ.',
      ur: 'سورہ طٰہٰ 20:114 سے—کوئی بھی کتاب کھولنے سے پہلے کی پیاری دعا۔',
      hi: 'सूरह ता-हा 20:114 से—कोई भी किताब खोलने से पहले की प्यारी दुआ।',
    },
  },
  {
    id: 'q4',
    question: {
      en: 'Which phrase expresses gratitude and praise to Allah?',
      te: 'అల్లాహ్‌కు కృతజ్ఞత మరియు ప్రశంసను తెలిపే పదం ఏది?',
      ur: 'اللہ کا شکر اور تعریف کس کلمے سے ادا ہوتی ہے؟',
      hi: 'अल्लाह का शुक्र और तारीफ़ किस शब्द से की जाती है?',
    },
    options: {
      en: ['Alhamdulillah', 'InshaAllah', 'Astaghfirullah'],
      te: ['అల్హమ్దులిల్లాహ్', 'ఇన్షాఅల్లాహ్', 'అస్తగ్ఫిరుల్లాహ్'],
      ur: ['الحمدللہ', 'ان شاء اللہ', 'استغفراللہ'],
      hi: ['अल्हम्दुलिल्लाह', 'इंशाअल्लाह', 'अस्तग़फ़िरुल्लाह'],
    },
    correctIndex: 0,
    explanation: {
      en: 'Alhamdulillah means "All praise and thanks belong to Allah."',
      te: 'అల్హమ్దులిల్లాహ్ అంటే "సమస్త ప్రశంసలు అల్లాహ్‌కే".',
      ur: 'الحمدللہ کا مطلب ہے "تمام تعریفیں اللہ کے لیے ہیں"۔',
      hi: 'अल्हम्दुलिल्लाह का अर्थ है "सारी तारीफ़ अल्लाह के लिए है"।',
    },
  },
  {
    id: 'q5',
    question: {
      en: 'Which prayer is performed right before sunrise?',
      te: 'సూర్యోదయానికి ముందు చేసే నమాజ్ ఏది?',
      ur: 'طلوعِ آفتاب سے پہلے کون سی نماز پڑھی جاتی ہے؟',
      hi: 'सूर्योदय से पहले कौन सी नमाज़ पढ़ी जाती है?',
    },
    options: {
      en: ['Asr', 'Fajr', 'Maghrib'],
      te: ['అస్ర్', 'ఫజ్ర్', 'మగ్రిబ్'],
      ur: ['عصر', 'فجر', 'مغرب'],
      hi: ['अस्र', 'फ़ज्र', 'मग़रिब'],
    },
    correctIndex: 1,
    explanation: {
      en: 'Fajr begins at dawn and starts the morning with calm barakah.',
      te: 'ఫజ్ర్ వేకువజామున ప్రారంభమై ఉదయానికి శుభాన్ని ఇస్తుంది.',
      ur: 'فجر صبح صادق پر ادا کی جاتی ہے اور دن میں برکت لاتی ہے۔',
      hi: 'फ़ज्र भोर में पढ़ी जाती है और सुबह में बरकत लाती है।',
    },
  },
  {
    id: 'q6',
    question: {
      en: 'What helps you remember a study topic best?',
      te: 'చదివిన పాఠం బాగా గుర్తుండటానికి ఏది సహాయపడుతుంది?',
      ur: 'سبق کو بہتر یاد رکھنے میں کیا مدد دیتا ہے؟',
      hi: 'पढ़ा हुआ विषय सबसे अच्छे से याद रखने में क्या मदद करता है?',
    },
    options: {
      en: ['Multitasking with short reels', 'Skipping sleep all night', 'Focused study and active recall'],
      te: ['షార్ట్ రీల్స్ చూస్తూ చదవడం', 'రాత్రంతా నిద్ర మానడం', 'ఏకాగ్రతతో చదివి గుర్తుకు తెచ్చుకోవడం'],
      ur: ['شارٹ ریلز دیکھتے ہوئے پڑھنا', 'پوری رات نیند چھوڑ دینا', 'توجہ سے پڑھنا اور دہرانا'],
      hi: ['शॉर्ट रील्स देखते हुए पढ़ना', 'पूरी रात नींद छोड़ देना', 'ध्यान से पढ़ना और दोहराना'],
    },
    correctIndex: 2,
    explanation: {
      en: 'Active recall without distractions strengthens memory far better than passive scrolling.',
      te: 'అంతరాయాలు లేకుండా గుర్తుకు తెచ్చుకోవడం జ్ఞాపకశక్తిని పెంచుతుంది.',
      ur: 'بغیر خلفشار کے دہرانا یادداشت کو مضبوط کرتا ہے۔',
      hi: 'बिना भटकाव के दोहराना याददाश्त को मज़बूत करता है।',
    },
  },
  {
    id: 'q7',
    question: {
      en: 'On which day of the week is Jummah prayer held?',
      te: 'జుమ్మా నమాజ్ వారంలో ఏ రోజు నిర్వహిస్తారు?',
      ur: 'جمعہ کی نماز ہفتے کے کس دن ہوتی ہے؟',
      hi: 'जुम्मा की नमाज़ सप्ताह के किस दिन होती है?',
    },
    options: {
      en: ['Monday', 'Wednesday', 'Friday'],
      te: ['సోమవారం', 'బుధవారం', 'శుక్రవారం'],
      ur: ['پیر', 'بدھ', 'جمعہ'],
      hi: ['सोमवार', 'बुधवार', 'शुक्रवार'],
    },
    correctIndex: 2,
    explanation: {
      en: 'Friday (Jummah) is a blessed day for gathering, reflection, and Surah Al-Kahf.',
      te: 'శుక్రవారం (జుమ్మా) ఆలోచన మరియు సూరా అల్-కహ్ఫ్ కోసం శుభదినం.',
      ur: 'جمعہ اجتماع، غور و فکر اور سورہ الکہف کا بابرکت دن ہے۔',
      hi: 'शुक्रवार (जुम्मा) चिंतन और सूरह अल-कहफ़ का बरकत भरा दिन है।',
    },
  },
  {
    id: 'q8',
    question: {
      en: 'Which month do Muslims fast during from dawn to sunset?',
      te: 'ముస్లింలు ఏ నెలలో వేకువజాము నుండి సూర్యాస్తమయం వరకు ఉపవాసం ఉంటారు?',
      ur: 'مسلمان کس مہینے میں صبح صادق سے غروبِ آفتاب تک روزہ رکھتے ہیں؟',
      hi: 'मुसलमान किस महीने में भोर से सूर्यास्त तक रोज़ा रखते हैं?',
    },
    options: {
      en: ['Ramadan', 'Safar', 'Rajab'],
      te: ['రంజాన్', 'సఫర్', 'రజబ్'],
      ur: ['رمضان', 'صفر', 'رجب'],
      hi: ['रमज़ान', 'सफ़र', 'रजब'],
    },
    correctIndex: 0,
    explanation: {
      en: 'Ramadan nurtures patience, gratitude, and care for neighbors.',
      te: 'రంజాన్ సహనం, కృతజ్ఞత మరియు ఇతరుల పట్ల దయను పెంచుతుంది.',
      ur: 'رمضان صبر، شکر اور دوسروں کی فکر سکھاتا ہے۔',
      hi: 'रमज़ान सब्र, शुक्र और दूसरों की देखभाल सिखाता है।',
    },
  },
  {
    id: 'q9',
    question: {
      en: 'What does "Assalamu Alaikum" wish for the other person?',
      te: '"అస్సలాము అలైకుమ్" ఇతరులకు ఏమి కోరుకుంటుంది?',
      ur: '"السلام علیکم" سے دوسرے کے لیے کیا دعا دی جاتی ہے؟',
      hi: '"अस्सलामु अलैकुम" दूसरे व्यक्ति के लिए क्या दुआ है?',
    },
    options: {
      en: ['Peace be upon you', 'Good luck today', 'See you tomorrow'],
      te: ['మీకు శాంతి కలుగుగాక', 'ఈరోజు శుభాకాంక్షలు', 'రేపు కలుద్దాం'],
      ur: ['آپ پر سلامتی ہو', 'آج کے لیے نیک خواہشات', 'کل ملتے ہیں'],
      hi: ['आप पर शांति हो', 'आज के लिए शुभकामनाएँ', 'कल मिलते हैं'],
    },
    correctIndex: 0,
    explanation: {
      en: 'Greeting with salam spreads warmth and safety in every home and street.',
      te: 'సలామ్ చెప్పడం ప్రతి ఇంటా ఆత్మీయత మరియు శాంతిని పంచుతుంది.',
      ur: 'سلام کرنا ہر گھر میں محبت اور سکون پھیلاتا ہے۔',
      hi: 'सलाम कहना हर घर में गरमाहट और शांति फैलाता है।',
    },
  },
  {
    id: 'q10',
    question: {
      en: 'What should you say before beginning a good task or study session?',
      te: 'మంచి పని లేదా చదువు ప్రారంభించే ముందు ఏమి చెప్పాలి?',
      ur: 'کوئی اچھا کام یا مطالعہ شروع کرنے سے پہلے کیا کہنا چاہیے؟',
      hi: 'कोई अच्छा काम या पढ़ाई शुरू करने से पहले क्या कहना चाहिए?',
    },
    options: {
      en: ['Bismillah', 'YarhamukAllah', 'Fi amanillah'],
      te: ['బిస్మిల్లాహ్', 'యర్హముకల్లాహ్', 'ఫీ అమానిల్లాహ్'],
      ur: ['بسم اللہ', 'یرحمک اللہ', 'فی امان اللہ'],
      hi: ['बिस्मिल्लाह', 'यरहमुकअल्लाह', 'फ़ी अमानिल्लाह'],
    },
    correctIndex: 0,
    explanation: {
      en: 'Beginning with Bismillah invites focus and blessing into your effort.',
      te: 'బిస్మిల్లాహ్‌తో ప్రారంభించడం మీ ప్రయత్నానికి ఏకాగ్రత, శుభాన్ని ఇస్తుంది.',
      ur: 'بسم اللہ سے آغاز آپ کی کوشش میں توجہ اور برکت لاتا ہے۔',
      hi: 'बिस्मिल्लाह से शुरुआत आपकी मेहनत में एकाग्रता और बरकत लाती है।',
    },
  },
];
