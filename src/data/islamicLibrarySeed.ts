export type LibraryLanguage = 'en' | 'ur' | 'hi' | 'te';
export type LibraryFontSize = 'sm' | 'md' | 'lg' | 'xl';

export interface SurahMeta {
  number: number;
  nameArabic: string;
  nameEnglish: string;
  meaningEnglish: string;
  ayahCount: number;
  revelationType: 'Meccan' | 'Medinan';
  globalStartAyah: number;
  startJuz: number;
}

export interface JuzMeta {
  number: number;
  nameArabic: string;
  nameEnglish: string;
  startSurah: number;
  startAyah: number;
  endSurah: number;
  endAyah: number;
}

export interface QariReciter {
  id: string;
  name: string;
  style: string;
  bitrate: number;
}

export interface QuranVerse {
  numberInSurah: number;
  globalNumber?: number;
  juzNumber?: number;
  arabic: string;
  transliteration: string;
  translations: Record<LibraryLanguage, string>;
}

export interface CachedSurahData {
  surahNumber: number;
  isPartialSeed?: boolean;
  offlineReady: boolean;
  cachedAt: string;
  sourceNote: string;
  verses: QuranVerse[];
}

export type HadithCollectionId =
  | 'bukhari'
  | 'muslim'
  | 'abudawud'
  | 'tirmidhi'
  | 'nasai'
  | 'ibnmajah'
  | 'riyadussalihin'
  | 'nawawi';

export type HadithCategory =
  | 'Salah'
  | 'Seeking Knowledge'
  | 'Parents'
  | 'Honesty'
  | 'Patience'
  | 'Good Character';

export interface HadithSectionMeta {
  sectionNumber: string;
  title: string;
  count: number;
}

export interface HadithEntry {
  id: string;
  collectionId: HadithCollectionId;
  collectionName: string;
  hadithNumber: string;
  sectionNumber?: string;
  bookName?: string;
  category: HadithCategory;
  narrator: string;
  grade: string;
  arabic: string;
  translations: Partial<Record<LibraryLanguage, string>> & { en: string };
  audioUrl?: string;
}

export interface CachedHadithCollection {
  collectionId: HadithCollectionId;
  isFullDownload?: boolean;
  offlineReady: boolean;
  cachedAt: string;
  sourceNote: string;
  hasRegionalTranslation?: boolean;
  sections: HadithSectionMeta[];
  entries: HadithEntry[];
}

export type DuaCategory =
  | 'Morning & Evening Adhkar'
  | 'Wudu, Adhan & Salah Duas'
  | 'Student, Knowledge & Exam Duas'
  | 'Home, Sleep, Eating & Travel Duas'
  | 'Parents, Family, Forgiveness & Protection';

export interface DuaEntry {
  id: string;
  category: DuaCategory;
  title: string;
  reference: string;
  repeatTarget?: number;
  arabic: string;
  transliteration: string;
  translations: Partial<Record<LibraryLanguage, string>> & { en: string };
  /** Exact Quran ayahs recited directly by the user's selected Qari from the Quran tab. */
  quranAyahs?: Array<{ surah: number; ayah: number }>;
  /** Verified authentic Arabic Qari MP3 recitation clips (played sequentially when >1). */
  audioUrls?: string[];
}

export function resolveNawawiHadithAudioUrl(
  hadithNumber: string | number
): string | undefined {
  const num = Number(hadithNumber);
  if (!Number.isInteger(num) || num < 1 || num > 42) return undefined;
  return `https://raw.githubusercontent.com/uthumany/audio-hosting/main/hadith_${String(num).padStart(2, '0')}.mp3`;
}

export const LIBRARY_LANGUAGE_INFO: Record<
  LibraryLanguage,
  {
    label: string;
    nativeLabel: string;
    dir: 'ltr' | 'rtl';
    speechLocale: string;
    quranTranslator: string;
  }
> = {
  en: {
    label: 'English',
    nativeLabel: 'English',
    dir: 'ltr',
    speechLocale: 'en-US',
    quranTranslator: 'Saheeh International',
  },
  ur: {
    label: 'Urdu',
    nativeLabel: 'اردو',
    dir: 'rtl',
    speechLocale: 'ur-PK',
    quranTranslator: 'Fateh Muhammad Jalandhry',
  },
  hi: {
    label: 'Hindi',
    nativeLabel: 'हिन्दी',
    dir: 'ltr',
    speechLocale: 'hi-IN',
    quranTranslator: 'Suhel Farooq Khan & S. Nadwi',
  },
  te: {
    label: 'Telugu',
    nativeLabel: 'తెలుగు',
    dir: 'ltr',
    speechLocale: 'te-IN',
    quranTranslator: 'Abdul Raheem Mohammed',
  },
};

export const QARI_RECITERS: QariReciter[] = [
  {
    id: 'ar.alafasy',
    name: 'Mishary Rashid Alafasy',
    style: 'Murattal · Kuwait',
    bitrate: 128,
  },
  {
    id: 'ar.husary',
    name: 'Mahmoud Khalil Al-Husary',
    style: 'Classic Tajweed · Egypt',
    bitrate: 128,
  },
  {
    id: 'ar.minshawi',
    name: 'Muhammad Siddiq Al-Minshawi',
    style: 'Murattal · Egypt',
    bitrate: 128,
  },
  {
    id: 'ar.abdulbasitmurattal',
    name: "Abdul Basit 'Abd us-Samad",
    style: 'Murattal · Egypt',
    bitrate: 192,
  },
  {
    id: 'ar.mahermuaiqly',
    name: 'Maher Al-Muaiqly',
    style: 'Haramain · Makkah',
    bitrate: 128,
  },
];

export const HADITH_COLLECTION_IDS: HadithCollectionId[] = [
  'bukhari',
  'muslim',
  'abudawud',
  'tirmidhi',
  'nasai',
  'ibnmajah',
  'riyadussalihin',
  'nawawi',
];

export const HADITH_COLLECTION_META: Record<
  HadithCollectionId,
  { name: string; arabicTitle: string; compiler: string; approxTotal: string }
> = {
  bukhari: {
    name: 'Sahih al-Bukhari',
    arabicTitle: 'صحيح البخاري',
    compiler: 'Imam Muhammad al-Bukhari (d. 256 AH)',
    approxTotal: '7,563 narrations',
  },
  muslim: {
    name: 'Sahih Muslim',
    arabicTitle: 'صحيح مسلم',
    compiler: 'Imam Muslim ibn al-Hajjaj (d. 261 AH)',
    approxTotal: '7,500+ narrations',
  },
  abudawud: {
    name: 'Sunan Abi Dawud',
    arabicTitle: 'سنن أبي داود',
    compiler: 'Imam Abu Dawud as-Sijistani (d. 275 AH)',
    approxTotal: '5,274 narrations',
  },
  tirmidhi: {
    name: 'Jami` at-Tirmidhi',
    arabicTitle: 'جامع الترمذي',
    compiler: 'Imam Abu `Isa at-Tirmidhi (d. 279 AH)',
    approxTotal: '3,956 narrations',
  },
  nasai: {
    name: "Sunan an-Nasa'i",
    arabicTitle: 'سنن النسائي',
    compiler: "Imam Ahmad an-Nasa'i (d. 303 AH)",
    approxTotal: '5,758 narrations',
  },
  ibnmajah: {
    name: 'Sunan Ibn Majah',
    arabicTitle: 'سنن ابن ماجه',
    compiler: 'Imam Muhammad ibn Majah (d. 273 AH)',
    approxTotal: '4,341 narrations',
  },
  riyadussalihin: {
    name: 'Riyad as-Salihin',
    arabicTitle: 'رياض الصالحين',
    compiler: 'Imam Yahya ibn Sharaf an-Nawawi (d. 676 AH)',
    approxTotal: '1,896 narrations',
  },
  nawawi: {
    name: '40 Hadith Nawawi',
    arabicTitle: 'الأربعون النووية',
    compiler: 'Imam an-Nawawi · Foundational 42 Hadiths',
    approxTotal: '42 narrations',
  },
};

export const HADITH_CATEGORIES: HadithCategory[] = [
  'Salah',
  'Seeking Knowledge',
  'Parents',
  'Honesty',
  'Patience',
  'Good Character',
];

export const DUA_CATEGORIES: DuaCategory[] = [
  'Morning & Evening Adhkar',
  'Wudu, Adhan & Salah Duas',
  'Student, Knowledge & Exam Duas',
  'Home, Sleep, Eating & Travel Duas',
  'Parents, Family, Forgiveness & Protection',
];

export const QURAN_JUZ_INDEX: JuzMeta[] = [
  { number: 1, nameArabic: 'الم', nameEnglish: 'Alif Lam Meem', startSurah: 1, startAyah: 1, endSurah: 2, endAyah: 141 },
  { number: 2, nameArabic: 'سيقول', nameEnglish: 'Sayaqool', startSurah: 2, startAyah: 142, endSurah: 2, endAyah: 252 },
  { number: 3, nameArabic: 'تلك الرسل', nameEnglish: 'Tilkar-Rusul', startSurah: 2, startAyah: 253, endSurah: 3, endAyah: 92 },
  { number: 4, nameArabic: 'لن تنالوا', nameEnglish: 'Lan Tanaaloo', startSurah: 3, startAyah: 93, endSurah: 4, endAyah: 23 },
  { number: 5, nameArabic: 'والمحصنات', nameEnglish: 'Wal-Muhsanaat', startSurah: 4, startAyah: 24, endSurah: 4, endAyah: 147 },
  { number: 6, nameArabic: 'لا يحب الله', nameEnglish: 'Laa Yuhibbullaah', startSurah: 4, startAyah: 148, endSurah: 5, endAyah: 81 },
  { number: 7, nameArabic: 'وإذا سمعوا', nameEnglish: "Wa Idhaa Sami'oo", startSurah: 5, startAyah: 82, endSurah: 6, endAyah: 110 },
  { number: 8, nameArabic: 'ولو أننا', nameEnglish: 'Wa Law Annanaa', startSurah: 6, startAyah: 111, endSurah: 7, endAyah: 87 },
  { number: 9, nameArabic: 'قال الملأ', nameEnglish: "Qaalal-Mala'u", startSurah: 7, startAyah: 88, endSurah: 8, endAyah: 40 },
  { number: 10, nameArabic: 'واعلموا', nameEnglish: "Wa'lamoo", startSurah: 8, startAyah: 41, endSurah: 9, endAyah: 92 },
  { number: 11, nameArabic: 'يعتذرون', nameEnglish: "Ya'tadhiroon", startSurah: 9, startAyah: 93, endSurah: 11, endAyah: 5 },
  { number: 12, nameArabic: 'وما من دابة', nameEnglish: 'Wa Maa Min Daabbah', startSurah: 11, startAyah: 6, endSurah: 12, endAyah: 52 },
  { number: 13, nameArabic: 'وما أبرئ', nameEnglish: "Wa Maa Ubarri'u", startSurah: 12, startAyah: 53, endSurah: 14, endAyah: 52 },
  { number: 14, nameArabic: 'ربما', nameEnglish: 'Rubamaa', startSurah: 15, startAyah: 1, endSurah: 16, endAyah: 128 },
  { number: 15, nameArabic: 'سبحان الذي', nameEnglish: 'Subhaanalladhee', startSurah: 17, startAyah: 1, endSurah: 18, endAyah: 74 },
  { number: 16, nameArabic: 'قال ألم', nameEnglish: 'Qaala Alam', startSurah: 18, startAyah: 75, endSurah: 20, endAyah: 135 },
  { number: 17, nameArabic: 'اقترب', nameEnglish: 'Iqtaraba', startSurah: 21, startAyah: 1, endSurah: 22, endAyah: 78 },
  { number: 18, nameArabic: 'قد أفلح', nameEnglish: 'Qad Aflaha', startSurah: 23, startAyah: 1, endSurah: 25, endAyah: 20 },
  { number: 19, nameArabic: 'وقال الذين', nameEnglish: 'Wa Qaalalladheena', startSurah: 25, startAyah: 21, endSurah: 27, endAyah: 55 },
  { number: 20, nameArabic: 'أمن خلق', nameEnglish: 'Amman Khalaqa', startSurah: 27, startAyah: 56, endSurah: 29, endAyah: 45 },
  { number: 21, nameArabic: 'اتل ما أوحي', nameEnglish: 'Utlu Maa Oohiya', startSurah: 29, startAyah: 46, endSurah: 33, endAyah: 30 },
  { number: 22, nameArabic: 'ومن يقنت', nameEnglish: 'Wa Man Yaqnut', startSurah: 33, startAyah: 31, endSurah: 36, endAyah: 27 },
  { number: 23, nameArabic: 'وما لي', nameEnglish: 'Wa Maa Liya', startSurah: 36, startAyah: 28, endSurah: 39, endAyah: 31 },
  { number: 24, nameArabic: 'فمن أظلم', nameEnglish: 'Fa-Man Azlamu', startSurah: 39, startAyah: 32, endSurah: 41, endAyah: 46 },
  { number: 25, nameArabic: 'إليه يرد', nameEnglish: 'Ilayhi Yuraddu', startSurah: 41, startAyah: 47, endSurah: 45, endAyah: 37 },
  { number: 26, nameArabic: 'حم', nameEnglish: 'Haa Meem', startSurah: 46, startAyah: 1, endSurah: 51, endAyah: 30 },
  { number: 27, nameArabic: 'قال فما خطبكم', nameEnglish: 'Qaala Famaa Khatbukum', startSurah: 51, startAyah: 31, endSurah: 57, endAyah: 29 },
  { number: 28, nameArabic: 'قد سمع الله', nameEnglish: "Qad Sami'allaah", startSurah: 58, startAyah: 1, endSurah: 66, endAyah: 12 },
  { number: 29, nameArabic: 'تبارك الذي', nameEnglish: 'Tabaarakalladhee', startSurah: 67, startAyah: 1, endSurah: 77, endAyah: 50 },
  { number: 30, nameArabic: 'عم', nameEnglish: 'Amma (Juz Amma)', startSurah: 78, startAyah: 1, endSurah: 114, endAyah: 6 },
];

// Complete 114-Surah Quran index (number, Arabic title, English name, meaning, ayah count, revelation, startJuz)
const RAW_SURAH_INDEX: Array<
  [number, string, string, string, number, 'Meccan' | 'Medinan', number]
> = [
  [1, 'الفاتحة', 'Al-Fatiha', 'The Opening', 7, 'Meccan', 1],
  [2, 'البقرة', 'Al-Baqarah', 'The Cow', 286, 'Medinan', 1],
  [3, 'آل عمران', 'Aal-E-Imran', 'Family of Imran', 200, 'Medinan', 3],
  [4, 'النساء', 'An-Nisa', 'The Women', 176, 'Medinan', 4],
  [5, 'المائدة', 'Al-Ma’idah', 'The Table Spread', 120, 'Medinan', 6],
  [6, 'الأنعام', 'Al-An’am', 'The Cattle', 165, 'Meccan', 7],
  [7, 'الأعراف', 'Al-A’raf', 'The Heights', 206, 'Meccan', 8],
  [8, 'الأنفال', 'Al-Anfal', 'The Spoils of War', 75, 'Medinan', 9],
  [9, 'التوبة', 'At-Tawbah', 'The Repentance', 129, 'Medinan', 10],
  [10, 'يونس', 'Yunus', 'Jonah', 109, 'Meccan', 11],
  [11, 'هود', 'Hud', 'Hud', 123, 'Meccan', 11],
  [12, 'يوسف', 'Yusuf', 'Joseph', 111, 'Meccan', 12],
  [13, 'الرعد', 'Ar-Ra’d', 'The Thunder', 43, 'Medinan', 13],
  [14, 'إبراهيم', 'Ibrahim', 'Abraham', 52, 'Meccan', 13],
  [15, 'الحجر', 'Al-Hijr', 'The Rocky Tract', 99, 'Meccan', 14],
  [16, 'النحل', 'An-Nahl', 'The Bee', 128, 'Meccan', 14],
  [17, 'الإسراء', 'Al-Isra', 'The Night Journey', 111, 'Meccan', 15],
  [18, 'الكهف', 'Al-Kahf', 'The Cave', 110, 'Meccan', 15],
  [19, 'مريم', 'Maryam', 'Mary', 98, 'Meccan', 16],
  [20, 'طه', 'Ta-Ha', 'Ta-Ha', 135, 'Meccan', 16],
  [21, 'الأنبياء', 'Al-Anbiya', 'The Prophets', 112, 'Meccan', 17],
  [22, 'الحج', 'Al-Hajj', 'The Pilgrimage', 78, 'Medinan', 17],
  [23, 'المؤمنون', 'Al-Mu’minun', 'The Believers', 118, 'Meccan', 18],
  [24, 'النور', 'An-Nur', 'The Light', 64, 'Medinan', 18],
  [25, 'الفرقان', 'Al-Furqan', 'The Criterion', 77, 'Meccan', 18],
  [26, 'الشعراء', 'Ash-Shu’ara', 'The Poets', 227, 'Meccan', 19],
  [27, 'النمل', 'An-Naml', 'The Ant', 93, 'Meccan', 19],
  [28, 'القصص', 'Al-Qasas', 'The Stories', 88, 'Meccan', 20],
  [29, 'العنكبوت', 'Al-Ankabut', 'The Spider', 69, 'Meccan', 20],
  [30, 'الروم', 'Ar-Rum', 'The Romans', 60, 'Meccan', 21],
  [31, 'لقمان', 'Luqman', 'Luqman', 34, 'Meccan', 21],
  [32, 'السجدة', 'As-Sajdah', 'The Prostration', 30, 'Meccan', 21],
  [33, 'الأحزاب', 'Al-Ahzab', 'The Combined Forces', 73, 'Medinan', 21],
  [34, 'سبأ', 'Saba', 'Sheba', 54, 'Meccan', 22],
  [35, 'فاطر', 'Fatir', 'Originator', 45, 'Meccan', 22],
  [36, 'يس', 'Ya-Sin', 'Ya-Sin', 83, 'Meccan', 22],
  [37, 'الصافات', 'As-Saffat', 'Those Who Set the Ranks', 182, 'Meccan', 23],
  [38, 'ص', 'Sad', 'The Letter Sad', 88, 'Meccan', 23],
  [39, 'الزمر', 'Az-Zumar', 'The Troops', 75, 'Meccan', 23],
  [40, 'غافر', 'Ghafir', 'The Forgiver', 85, 'Meccan', 24],
  [41, 'فصلت', 'Fussilat', 'Explained in Detail', 54, 'Meccan', 24],
  [42, 'الشورى', 'Ash-Shuraa', 'The Consultation', 53, 'Meccan', 25],
  [43, 'الزخرف', 'Az-Zukhruf', 'The Ornaments of Gold', 89, 'Meccan', 25],
  [44, 'الدخان', 'Ad-Dukhan', 'The Smoke', 59, 'Meccan', 25],
  [45, 'الجاثية', 'Al-Jathiyah', 'The Crouching', 37, 'Meccan', 25],
  [46, 'الأحقاف', 'Al-Ahqaf', 'The Wind-Curved Sandhills', 35, 'Meccan', 26],
  [47, 'محمد', 'Muhammad', 'Muhammad', 38, 'Medinan', 26],
  [48, 'الفتح', 'Al-Fath', 'The Victory', 29, 'Medinan', 26],
  [49, 'الحجرات', 'Al-Hujurat', 'The Rooms', 18, 'Medinan', 26],
  [50, 'ق', 'Qaf', 'The Letter Qaf', 45, 'Meccan', 26],
  [51, 'الذاريات', 'Adh-Dhariyat', 'The Winnowing Winds', 60, 'Meccan', 26],
  [52, 'الطور', 'At-Tur', 'The Mount', 49, 'Meccan', 27],
  [53, 'النجم', 'An-Najm', 'The Star', 62, 'Meccan', 27],
  [54, 'القمر', 'Al-Qamar', 'The Moon', 55, 'Meccan', 27],
  [55, 'الرحمن', 'Ar-Rahman', 'The Beneficent', 78, 'Medinan', 27],
  [56, 'الواقعة', 'Al-Waqi’ah', 'The Inevitable', 96, 'Meccan', 27],
  [57, 'الحديد', 'Al-Hadid', 'The Iron', 29, 'Medinan', 27],
  [58, 'المجادلة', 'Al-Mujadila', 'The Pleading Woman', 22, 'Medinan', 28],
  [59, 'الحشر', 'Al-Hashr', 'The Exile', 24, 'Medinan', 28],
  [60, 'الممتحنة', 'Al-Mumtahanah', 'She That Is to Be Examined', 13, 'Medinan', 28],
  [61, 'الصف', 'As-Saf', 'The Ranks', 14, 'Medinan', 28],
  [62, 'الجمعة', 'Al-Jumu’ah', 'The Congregation', 11, 'Medinan', 28],
  [63, 'المنافقون', 'Al-Munafiqun', 'The Hypocrites', 11, 'Medinan', 28],
  [64, 'التغابن', 'At-Taghabun', 'The Mutual Disillusion', 18, 'Medinan', 28],
  [65, 'الطلاق', 'At-Talaq', 'The Divorce', 12, 'Medinan', 28],
  [66, 'التحريم', 'At-Tahrim', 'The Prohibition', 12, 'Medinan', 28],
  [67, 'الملك', 'Al-Mulk', 'The Sovereignty', 30, 'Meccan', 29],
  [68, 'القلم', 'Al-Qalam', 'The Pen', 52, 'Meccan', 29],
  [69, 'الحاقة', 'Al-Haqqah', 'The Reality', 52, 'Meccan', 29],
  [70, 'المعارج', 'Al-Ma’arij', 'The Ascending Stairways', 44, 'Meccan', 29],
  [71, 'نوح', 'Nuh', 'Noah', 28, 'Meccan', 29],
  [72, 'الجن', 'Al-Jinn', 'The Jinn', 28, 'Meccan', 29],
  [73, 'المزمل', 'Al-Muzzammil', 'The Enshrouded One', 20, 'Meccan', 29],
  [74, 'المدثر', 'Al-Muddaththir', 'The Cloaked One', 56, 'Meccan', 29],
  [75, 'القيامة', 'Al-Qiyamah', 'The Resurrection', 40, 'Meccan', 29],
  [76, 'الإنسان', 'Al-Insan', 'The Man', 31, 'Medinan', 29],
  [77, 'المرسلات', 'Al-Mursalat', 'The Emissaries', 50, 'Meccan', 29],
  [78, 'النبأ', 'An-Naba', 'The Tidings', 40, 'Meccan', 30],
  [79, 'النازعات', 'An-Nazi’at', 'Those Who Drag Forth', 46, 'Meccan', 30],
  [80, 'عبس', 'Abasa', 'He Frowned', 42, 'Meccan', 30],
  [81, 'التكوير', 'At-Takwir', 'The Overthrowing', 29, 'Meccan', 30],
  [82, 'الإنفطار', 'Al-Infitar', 'The Cleaving', 19, 'Meccan', 30],
  [83, 'المطففين', 'Al-Mutaffifin', 'The Defrauding', 36, 'Meccan', 30],
  [84, 'الإنشقاق', 'Al-Inshiqaq', 'The Sundering', 25, 'Meccan', 30],
  [85, 'البروج', 'Al-Buruj', 'The Mansions of the Stars', 22, 'Meccan', 30],
  [86, 'الطارق', 'At-Tariq', 'The Nightcomer', 17, 'Meccan', 30],
  [87, 'الأعلى', 'Al-A’la', 'The Most High', 19, 'Meccan', 30],
  [88, 'الغاشية', 'Al-Ghashiyah', 'The Overwhelming', 26, 'Meccan', 30],
  [89, 'الفجر', 'Al-Fajr', 'The Dawn', 30, 'Meccan', 30],
  [90, 'البلد', 'Al-Balad', 'The City', 20, 'Meccan', 30],
  [91, 'الشمس', 'Ash-Shams', 'The Sun', 15, 'Meccan', 30],
  [92, 'الليل', 'Al-Layl', 'The Night', 21, 'Meccan', 30],
  [93, 'الضحى', 'Ad-Duhaa', 'The Morning Hours', 11, 'Meccan', 30],
  [94, 'الشرح', 'Ash-Sharh', 'The Relief', 8, 'Meccan', 30],
  [95, 'التين', 'At-Tin', 'The Fig', 8, 'Meccan', 30],
  [96, 'العلق', 'Al-Alaq', 'The Clot', 19, 'Meccan', 30],
  [97, 'القدر', 'Al-Qadr', 'The Power', 5, 'Meccan', 30],
  [98, 'البينة', 'Al-Bayyinah', 'The Clear Proof', 8, 'Medinan', 30],
  [99, 'الزلزلة', 'Az-Zalzalah', 'The Earthquake', 8, 'Medinan', 30],
  [100, 'العاديات', 'Al-Adiyat', 'The Courser', 11, 'Meccan', 30],
  [101, 'القارعة', 'Al-Qari’ah', 'The Calamity', 11, 'Meccan', 30],
  [102, 'التكاثر', 'At-Takathur', 'The Rivalry in World Increase', 8, 'Meccan', 30],
  [103, 'العصر', 'Al-Asr', 'The Declining Day', 3, 'Meccan', 30],
  [104, 'الهمزة', 'Al-Humazah', 'The Traducer', 9, 'Meccan', 30],
  [105, 'الفيل', 'Al-Fil', 'The Elephant', 5, 'Meccan', 30],
  [106, 'قريش', 'Quraysh', 'Quraysh', 4, 'Meccan', 30],
  [107, 'الماعون', 'Al-Ma’un', 'The Small Kindnesses', 7, 'Meccan', 30],
  [108, 'الكوثر', 'Al-Kawthar', 'The Abundance', 3, 'Meccan', 30],
  [109, 'الكافرون', 'Al-Kafirun', 'The Disbelievers', 6, 'Meccan', 30],
  [110, 'النصر', 'An-Nasr', 'The Divine Support', 3, 'Medinan', 30],
  [111, 'المسد', 'Al-Masad', 'The Palm Fiber', 5, 'Meccan', 30],
  [112, 'الإخلاص', 'Al-Ikhlas', 'The Sincerity', 4, 'Meccan', 30],
  [113, 'الفلق', 'Al-Falaq', 'The Daybreak', 5, 'Meccan', 30],
  [114, 'الناس', 'An-Nas', 'Mankind', 6, 'Meccan', 30],
];

let runningGlobalAyah = 1;
export const QURAN_SURAH_INDEX: SurahMeta[] = RAW_SURAH_INDEX.map(
  ([number, nameArabic, nameEnglish, meaningEnglish, ayahCount, revelationType, startJuz]) => {
    const globalStartAyah = runningGlobalAyah;
    runningGlobalAyah += ayahCount;
    return {
      number,
      nameArabic,
      nameEnglish,
      meaningEnglish,
      ayahCount,
      revelationType,
      globalStartAyah,
      startJuz,
    };
  }
);

export function getGlobalAyahNumber(surahNumber: number, ayahInSurah: number): number {
  const meta = QURAN_SURAH_INDEX.find((s) => s.number === surahNumber);
  if (!meta) return ayahInSurah;
  return meta.globalStartAyah + Math.max(0, ayahInSurah - 1);
}

export const SEEDED_QURAN_CHAPTERS: Record<number, CachedSurahData> = {
  1: {
    surahNumber: 1,
    isPartialSeed: false,
    offlineReady: true,
    cachedAt: '2026-01-01T00:00:00.000Z',
    sourceNote: 'Pre-cached Offline Seed · Complete Surah Al-Fatiha',
    verses: [
      {
        numberInSurah: 1,
        globalNumber: 1,
        juzNumber: 1,
        arabic: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ',
        transliteration: 'Bismillaahir Rahmaanir Raheem',
        translations: {
          en: 'In the name of Allah, the Entirely Merciful, the Especially Merciful.',
          ur: 'اللہ کے نام سے شروع جو نہایت مہربان رحم والا ہے۔',
          hi: 'अल्लाह के नाम से जो बड़ा मेहरबान, निहायत रहम वाला है।',
          te: 'అనంత కరుణామయుడు, అపార కరుణా ప్రదాత అయిన అల్లాహ్ పేరుతో (ప్రారంభిస్తున్నాను).',
        },
      },
      {
        numberInSurah: 2,
        globalNumber: 2,
        juzNumber: 1,
        arabic: 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ',
        transliteration: 'Alhamdu lillaahi Rabbil ‘aalameen',
        translations: {
          en: '[All] praise is [due] to Allah, Lord of the worlds —',
          ur: 'سب تعریفیں اللہ کے لیے ہیں جو تمام جہانوں کا پالنے والا ہے۔',
          hi: 'सब तारीफ़ें अल्लाह ही के लिए हैं जो तमाम जहानों का पालनहार है।',
          te: 'సర్వలోకాలకు ప్రభువైన అల్లాహ్‌కే సమస్త స్తోత్రాలు.',
        },
      },
      {
        numberInSurah: 3,
        globalNumber: 3,
        juzNumber: 1,
        arabic: 'ٱلرَّحْمَٰنِ ٱلرَّحِيمِ',
        transliteration: 'Ar-Rahmaanir-Raheem',
        translations: {
          en: 'The Entirely Merciful, the Especially Merciful,',
          ur: 'بڑا مہربان نہایت رحم کرنے والا ہے۔',
          hi: 'बड़ा मेहरबान, निहायत रहम वाला।',
          te: 'ఆయన అనంత కరుణామయుడు, అపార కరుణా ప్రదాత.',
        },
      },
      {
        numberInSurah: 4,
        globalNumber: 4,
        juzNumber: 1,
        arabic: 'مَٰلِكِ يَوْمِ ٱلدِّينِ',
        transliteration: 'Maaliki Yawmid-Deen',
        translations: {
          en: 'Sovereign of the Day of Recompense.',
          ur: 'انصاف کے دن کا مالک ہے۔',
          hi: 'बदले के दिन का मालिक है।',
          te: 'ప్రతిఫల దినానికి (తీర్పు దినానికి) అధిపతి.',
        },
      },
      {
        numberInSurah: 5,
        globalNumber: 5,
        juzNumber: 1,
        arabic: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ',
        transliteration: 'Iyyaaka na‘budu wa Iyyaaka nasta‘een',
        translations: {
          en: 'It is You we worship and You we ask for help.',
          ur: 'ہم تیری ہی عبادت کرتے ہیں اور تجھ ہی سے مدد چاہتے ہیں۔',
          hi: 'हम तेरी ही इबादत करते हैं और तुझ ही से मदद मांगते हैं।',
          te: 'మేము నిన్నే ఆరాధిస్తాము మరియు సహాయం కోసం నిన్నే వేడుకుంటాము.',
        },
      },
      {
        numberInSurah: 6,
        globalNumber: 6,
        juzNumber: 1,
        arabic: 'ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ',
        transliteration: 'Ihdinas-Siraatal Mustaqeem',
        translations: {
          en: 'Guide us to the straight path —',
          ur: 'ہمیں سیدھا راستہ دکھا۔',
          hi: 'हमें सीधा रास्ता दिखा।',
          te: 'మాకు సన్మార్గం (సరైన మార్గం) చూపించు.',
        },
      },
      {
        numberInSurah: 7,
        globalNumber: 7,
        juzNumber: 1,
        arabic: 'صِرَٰطَ ٱلَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ ٱلْمَغْضُوبِ عَلَيْهِمْ وَلَا ٱلضَّآلِّينَ',
        transliteration: 'Siraatal lazeena an‘amta ‘alaihim ghayril maghdoobi ‘alaihim wa lad-daaalleen',
        translations: {
          en: 'The path of those upon whom You have bestowed favor, not of those who have evoked [Your] anger or of those who are astray.',
          ur: 'ان لوگوں کا راستہ جن پر تو نے انعام کیا، نہ ان کا جن پر تیرا غضب ہوا اور نہ گمراہوں کا۔',
          hi: 'उन लोगों का रास्ता जिन पर तूने इनाम किया, न कि उन लोगों का जिन पर ग़ज़ब हुआ और न भटके हुओं का।',
          te: 'నీవు అనుగ్రహించిన వారి మార్గం, నీ ఆగ్రహానికి గురైన వారి మరియు మార్గభ్రష్టులైన వారి మార్గం కాదు.',
        },
      },
    ],
  },
  2: {
    surahNumber: 2,
    isPartialSeed: true,
    offlineReady: true,
    cachedAt: '2026-01-01T00:00:00.000Z',
    sourceNote: 'Pre-cached Offline Highlights (Ayat 1–2, Ayatul Kursi 2:255 & 2:286) · Sync full Surah or Complete Quran anytime',
    verses: [
      {
        numberInSurah: 1,
        globalNumber: 8,
        juzNumber: 1,
        arabic: 'الٓمٓ',
        transliteration: 'Alif-Laaam-Meeem',
        translations: {
          en: 'Alif, Lam, Meem.',
          ur: 'الم۔',
          hi: 'अलिफ़-लाम-मीम।',
          te: 'అలిఫ్-లామ్-మీమ్.',
        },
      },
      {
        numberInSurah: 2,
        globalNumber: 9,
        juzNumber: 1,
        arabic: 'ذَٰلِكَ ٱلْكِتَٰبُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًى لِّلْمُتَّقِينَ',
        transliteration: 'Zaalikal Kitaabu laa raiba feeh; hudal lilmuttaqeen',
        translations: {
          en: 'This is the Book about which there is no doubt, a guidance for those conscious of Allah.',
          ur: 'یہ وہ کتاب ہے جس میں کوئی شک نہیں، پرہیزگاروں کے لیے ہدایت ہے۔',
          hi: 'यह वह किताब है जिसमें कोई संदेह नहीं, परहेज़गारों के लिए मार्गदर्शन है।',
          te: 'ఇది గ్రంథం; ఇందులో ఏమాత్రం సందేహం లేదు, దైవభీతి గలవారికి ఇది మార్గదర్శకం.',
        },
      },
      {
        numberInSurah: 255,
        globalNumber: 262,
        juzNumber: 3,
        arabic: 'ٱللَّهُ لَآ إِلَٰهَ إِلَّا هُوَ ٱلْحَىُّ ٱلْقَيُّومُ ۚ لَا تَأْخُذُهُۥ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُۥ مَا فِى ٱلسَّمَٰوَٰتِ وَمَا فِى ٱلْأَرْضِ ۗ مَن ذَا ٱلَّذِى يَشْفَعُ عِندَهُۥٓ إِلَّا بِإِذْنِهِۦ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَىْءٍ مِّنْ عِلْمِهِۦٓ إِلَّا بِمَا شَآءَ ۚ وَسِعَ كُرْسِيُّهُ ٱلسَّمَٰوَٰتِ وَٱلْأَرْضَ ۖ وَلَا يَـُٔودُهُۥ حِفْظُهُمَا ۚ وَهُوَ ٱلْعَلِىُّ ٱلْعَظِيمُ',
        transliteration:
          'Allahu laaa ilaaha illaa Huwal Haiyul Qaiyoom; laa ta’khuzuhoo sinatunw wa laa nawm; lahoo maa fissamaawaati wa maa fil ard; man zallazee yashfa‘u ‘indahooo illaa bi-iznih; ya‘lamu maa baina aideehim wa maa khalfahum wa laa yuheetoona bishai’im min ‘ilmiheee illaa bimaa shaaa’; wasi‘a Kursiyyuhus samaawaati wal arda wa laa ya’ooduhoo hifzuhumaa; wa Huwal ‘Aliyyul ‘Azeem',
        translations: {
          en: 'Ayatul Kursi — Allah — there is no deity except Him, the Ever-Living, the Sustainer of [all] existence. Neither drowsiness overtakes Him nor sleep. To Him belongs whatever is in the heavens and whatever is on the earth. Who is it that can intercede with Him except by His permission? He knows what is [presently] before them and what will be after them, and they encompass not a thing of His knowledge except for what He wills. His Kursi extends over the heavens and the earth, and their preservation tires Him not. And He is the Most High, the Most Great.',
          ur: 'آیت الکرسی — اللہ کے سوا کوئی معبود نہیں، وہ زندہ ہے اور سب کا تھامنے والا ہے۔ اسے نہ اونگھ آتی ہے نہ نیند۔ آسمانوں اور زمین میں جو کچھ ہے سب اسی کا ہے۔ کون ہے جو اس کی اجازت کے بغیر اس کے حضور سفارش کر سکے؟ وہ جانتا ہے جو کچھ ان کے آگے ہے اور جو ان کے پیچھے ہے، اور وہ اس کے علم میں سے کسی چیز کا احاطہ نہیں کر سکتے مگر جتنا وہ چاہے۔ اس کی کرسی آسمانوں اور زمین پر حاوی ہے اور ان کی حفاظت اسے تھکاتی نہیں، اور وہ بلند مرتبہ اور عظمت والا ہے۔',
          hi: 'आयतुल कुर्सी — अल्लाह के सिवा कोई माबूद नहीं, वह हमेशा जीवित रहने वाला और सबको थामने वाला है। न उसे ऊंघ आती है और न नींद। आकाशों और धरती में जो कुछ है सब उसी का है। कौन है जो उसकी अनुमति के बिना उसके पास सिफ़ारिश कर सके? वह जानता है जो कुछ उनके सामने है और जो उनके पीछे है, और वे उसके ज्ञान में से किसी चीज़ को नहीं घेर सकते सिवाय उसके जितना वह चाहे। उसकी कुर्सी आकाशों और धरती को घेरे हुए है और उन दोनों की रक्षा उसे थकाती नहीं, और वह सर्वोच्च और महान है।',
          te: 'ఆయతుల్ కుర్సీ — అల్లాహ్ తప్ప వేరే ఆరాధ్యుడు లేడు. ఆయన సజీవుడు, సకల సృష్టిని నిలిపి ఉంచేవాడు. ఆయనకు కునుకు గానీ, నిద్ర గానీ రావు. ఆకాశాలలోనూ భూమిలోనూ ఉన్నదంతా ఆయనదే. ఆయన అనుమతి లేకుండా ఆయన వద్ద సిఫారసు చేయగలవాడు ఎవడు? వారికి ముందున్నదీ వెనుకున్నదీ ఆయనకు తెలుసు. ఆయన కోరినంత తప్ప ఆయన జ్ఞానంలో నుండి దేనినీ వారు గ్రహించలేరు. ఆయన కుర్సీ ఆకాశాలనూ భూమినీ ఆవరించి ఉంది. ఆ రెంటినీ రక్షించడం ఆయనకు అలసట కలిగించదు. ఆయన మహోన్నతుడు, మహాఘనుడు.',
        },
      },
      {
        numberInSurah: 286,
        globalNumber: 293,
        juzNumber: 3,
        arabic: 'لَا يُكَلِّفُ ٱللَّهُ نَفْسًا إِلَّا وُسْعَهَا ۚ لَهَا مَا كَسَبَتْ وَعَلَيْهَا مَا ٱكْتَسَبَتْ ۗ رَبَّنَا لَا تُؤَاخِذْنَآ إِن نَّسِينَآ أَوْ أَخْطَأْنَا',
        transliteration:
          'Laa yukallifullaahu nafsan illaa wus‘ahaa; lahaa maa kasabat wa ‘alaihaa maktasabat; Rabbanaa laa tu’aakhiznaaa in naseenaaa aw akhta’naa',
        translations: {
          en: 'Allah does not charge a soul except [with that within] its capacity. It will have [the consequence of] what [good] it has gained, and it will bear [the consequence of] what [evil] it has earned. "Our Lord, do not impose blame upon us if we have forgotten or erred."',
          ur: 'اللہ کسی جان پر اس کی طاقت سے زیادہ بوجھ نہیں ڈالتا۔ اس نے جو نیکی کمائی اس کا فائدہ اسی کو ہے اور جو برائی کمائی اس کا وبال اسی پر ہے۔ اے ہمارے رب! اگر ہم بھول جائیں یا خطا کر بیٹھیں تو ہماری پکڑ نہ کرنا۔',
          hi: 'अल्लाह किसी जान पर उसकी क्षमता से अधिक बोझ नहीं डालता। उसने जो नेकी कमाई उसका लाभ उसी को है और जो बुराई कमाई उसका भार उसी पर है। ऐ हमारे रब! यदि हम भूल जाएं या गलती कर बैठें तो हमारी पकड़ न करना।',
          te: 'అల్లాహ్ ఏ ప్రాణిపైనా దాని శక్తికి మించిన భారం మోపదు. అది సంపాదించుకున్న మంచి దానికే చెందుతుంది, మరియు అది చేసుకున్న చెడు దానిపైనే పడుతుంది. ఓ మా ప్రభూ! మేము మరచిపోయినా లేదా పొరపాటు చేసినా మమ్మల్ని శిక్షించకు.',
        },
      },
    ],
  },
  94: {
    surahNumber: 94,
    isPartialSeed: false,
    offlineReady: true,
    cachedAt: '2026-01-01T00:00:00.000Z',
    sourceNote: 'Pre-cached Offline Seed · Juz Amma Highlights (Surah Ash-Sharh)',
    verses: [
      {
        numberInSurah: 1,
        globalNumber: 6091,
        juzNumber: 30,
        arabic: 'أَلَمْ نَشْرَحْ لَكَ صَدْرَكَ',
        transliteration: 'Alam nashrah laka sadrak',
        translations: {
          en: 'Did We not expand for you, [O Muhammad], your breast?',
          ur: 'کیا ہم نے آپ کا سینہ نہیں کھول دیا؟',
          hi: 'क्या हमने आपका सीना नहीं खोल दिया?',
          te: 'మేము నీ హృదయాన్ని విశాలపరచలేదా?',
        },
      },
      {
        numberInSurah: 2,
        globalNumber: 6092,
        juzNumber: 30,
        arabic: 'وَوَضَعْنَا عَنكَ وِزْرَكَ',
        transliteration: 'Wa wada‘naa ‘anka wizrak',
        translations: {
          en: 'And We removed from you your burden',
          ur: 'اور ہم نے آپ پر سے آپ کا بوجھ اتار دیا',
          hi: 'और हमने आप पर से आपका बोझ उतार दिया',
          te: 'మరియు నీ పైనుండి నీ భారాన్ని దించివేశాము',
        },
      },
      {
        numberInSurah: 3,
        globalNumber: 6093,
        juzNumber: 30,
        arabic: 'ٱلَّذِىٓ أَنقَضَ ظَهْرَكَ',
        transliteration: 'Allazeee anqada zahrak',
        translations: {
          en: 'Which had weighed upon your back',
          ur: 'جس نے آپ کی کمر توڑ رکھی تھی',
          hi: 'जिसने आपकी कमर तोड़ रखी थी',
          te: 'ఏదైతే నీ వీపును బరువెక్కించిందో',
        },
      },
      {
        numberInSurah: 4,
        globalNumber: 6094,
        juzNumber: 30,
        arabic: 'وَرَفَعْنَا لَكَ ذِكْرَكَ',
        transliteration: 'Wa rafa‘naa laka zikrak',
        translations: {
          en: 'And raised high for you your repute.',
          ur: 'اور ہم نے آپ کا ذکر بلند کر دیا۔',
          hi: 'और हमने आपका ज़िक्र (नाम) बुलंद कर दिया।',
          te: 'మరియు నీ ప్రస్తావనను ఉన్నతపరిచాము.',
        },
      },
      {
        numberInSurah: 5,
        globalNumber: 6095,
        juzNumber: 30,
        arabic: 'فَإِنَّ مَعَ ٱلْعُسْرِ يُسْرًا',
        transliteration: 'Fa inna ma‘al ‘usri yusraa',
        translations: {
          en: 'For indeed, with hardship [will be] ease.',
          ur: 'بے شک مشکل کے ساتھ آسانی ہے۔',
          hi: 'निःसंदेह कठिनाई के साथ आसानी है।',
          te: 'నిశ్చయంగా కష్టంతో పాటే సులభం కూడా ఉంది.',
        },
      },
      {
        numberInSurah: 6,
        globalNumber: 6096,
        juzNumber: 30,
        arabic: 'إِنَّ مَعَ ٱلْعُسْرِ يُسْرًا',
        transliteration: 'Inna ma‘al ‘usri yusraa',
        translations: {
          en: 'Indeed, with hardship [will be] ease.',
          ur: 'یقیناً مشکل کے ساتھ آسانی ہے۔',
          hi: 'निश्चय ही कठिनाई के साथ आसानी है।',
          te: 'నిశ్చయంగా కష్టంతో పాటే సులభం ఉంది.',
        },
      },
      {
        numberInSurah: 7,
        globalNumber: 6097,
        juzNumber: 30,
        arabic: 'فَإِذَا فَرَغْتَ فَٱنصَبْ',
        transliteration: 'Fa izaa faraghta fansab',
        translations: {
          en: 'So when you have finished [your duties], then stand up [for worship].',
          ur: 'پس جب آپ فارغ ہوں تو عبادت میں محنت کریں۔',
          hi: 'तो जब आप फ़ारिग़ हों, तो इबादत में मेहनत करें।',
          te: 'కాబట్టి నీవు పనుల నుండి విరామం పొందినప్పుడు ఆరాధనలో శ్రమించు.',
        },
      },
      {
        numberInSurah: 8,
        globalNumber: 6098,
        juzNumber: 30,
        arabic: 'وَإِلَىٰ رَبِّكَ فَٱرْغَب',
        transliteration: 'Wa ilaa Rabbika farghab',
        translations: {
          en: 'And to your Lord direct [your] longing.',
          ur: 'اور اپنے رب ہی کی طرف رغبت رکھیں۔',
          hi: 'और अपने रब ही की ओर ध्यान लगाएं।',
          te: 'మరియు నీ ప్రభువు వైపే నీ ఆకాంక్షను మళ్లించు.',
        },
      },
    ],
  },
  103: {
    surahNumber: 103,
    isPartialSeed: false,
    offlineReady: true,
    cachedAt: '2026-01-01T00:00:00.000Z',
    sourceNote: 'Pre-cached Offline Seed · Complete Surah Al-Asr',
    verses: [
      {
        numberInSurah: 1,
        globalNumber: 6177,
        juzNumber: 30,
        arabic: 'وَٱلْعَصْرِ',
        transliteration: 'Wal ‘asr',
        translations: {
          en: 'By time,',
          ur: 'زمانے کی قسم!',
          hi: 'समय की क़सम!',
          te: 'కాలం సాక్షిగా,',
        },
      },
      {
        numberInSurah: 2,
        globalNumber: 6178,
        juzNumber: 30,
        arabic: 'إِنَّ ٱلْإِنسَٰنَ لَفِى خُسْرٍ',
        transliteration: 'Innal insaana lafee khusr',
        translations: {
          en: 'Indeed, mankind is in loss,',
          ur: 'بے شک انسان گھاٹے میں ہے۔',
          hi: 'निःसंदेह मनुष्य घाटे में है,',
          te: 'నిశ్చయంగా మానవుడు నష్టంలో ఉన్నాడు,',
        },
      },
      {
        numberInSurah: 3,
        globalNumber: 6179,
        juzNumber: 30,
        arabic: 'إِلَّا ٱلَّذِينَ ءَامَنُوا۟ وَعَمِلُوا۟ ٱلصَّٰلِحَٰتِ وَتَوَاصَوْا۟ بِٱلْحَقِّ وَتَوَاصَوْا۟ بِٱلصَّبْرِ',
        transliteration: 'Illal lazeena aamanoo wa ‘amilus saalihaati wa tawaasaw bilhaqqi wa tawaasaw bissabr',
        translations: {
          en: 'Except for those who have believed and done righteous deeds and advised each other to truth and advised each other to patience.',
          ur: 'سوائے ان لوگوں کے جو ایمان لائے اور نیک عمل کیے اور آپس میں حق اور صبر کی نصیحت کی۔',
          hi: 'सिवाय उन लोगों के जो ईमान लाए और नेक कर्म किए और एक-दूसरे को सत्य और धैर्य की नसीहत की।',
          te: 'విశ్వసించి, సత్కార్యాలు చేసి, ఒకరికొకరు సత్యాన్నీ మరియు సహనాన్నీ ఉపదేశించుకున్న వారు తప్ప.',
        },
      },
    ],
  },
  112: {
    surahNumber: 112,
    isPartialSeed: false,
    offlineReady: true,
    cachedAt: '2026-01-01T00:00:00.000Z',
    sourceNote: 'Pre-cached Offline Seed · Complete Surah Al-Ikhlas',
    verses: [
      {
        numberInSurah: 1,
        globalNumber: 6222,
        juzNumber: 30,
        arabic: 'قُلْ هُوَ ٱللَّهُ أَحَدٌ',
        transliteration: 'Qul Huwallaahu Ahad',
        translations: {
          en: 'Say, "He is Allah, [who is] One,',
          ur: 'کہہ دیجیے کہ وہ اللہ ایک ہے۔',
          hi: 'कह दीजिए, वह अल्लाह एक है,',
          te: 'ప్రవక్తా! చెప్పు: "ఆయన అల్లాహ్, ఏకైకుడు."',
        },
      },
      {
        numberInSurah: 2,
        globalNumber: 6223,
        juzNumber: 30,
        arabic: 'ٱللَّهُ ٱلصَّمَدُ',
        transliteration: 'Allaahus-Samad',
        translations: {
          en: 'Allah, the Eternal Refuge.',
          ur: 'اللہ بے نیاز ہے۔',
          hi: 'अल्लाह बेनियाज़ (सबका सहारा) है।',
          te: 'అల్లాహ్ నిరపేక్షుడు (అందరూ ఆయనపైనే ఆధారపడతారు).',
        },
      },
      {
        numberInSurah: 3,
        globalNumber: 6224,
        juzNumber: 30,
        arabic: 'لَمْ يَلِدْ وَلَمْ يُولَدْ',
        transliteration: 'Lam yalid wa lam yoolad',
        translations: {
          en: 'He neither begets nor is born,',
          ur: 'نہ اس نے کسی کو جنا اور نہ وہ کسی سے جنا گیا۔',
          hi: 'न उसकी कोई संतान है और न वह किसी से जन्मा है,',
          te: 'ఆయన ఎవరినీ కనలేదు, ఎవరికీ జన్మించనూ లేదు.',
        },
      },
      {
        numberInSurah: 4,
        globalNumber: 6225,
        juzNumber: 30,
        arabic: 'وَلَمْ يَكُن لَّهُۥ كُفُوًا أَحَدٌۢ',
        transliteration: 'Wa lam yakul lahoo kufuwan ahad',
        translations: {
          en: 'Nor is there to Him any equivalent."',
          ur: 'اور کوئی اس کے برابر نہیں۔',
          hi: 'और न कोई उसके बराबर है।',
          te: 'మరియు ఆయనకు సమానుడు ఎవరూ లేరు.',
        },
      },
    ],
  },
  113: {
    surahNumber: 113,
    isPartialSeed: false,
    offlineReady: true,
    cachedAt: '2026-01-01T00:00:00.000Z',
    sourceNote: 'Pre-cached Offline Seed · Complete Surah Al-Falaq',
    verses: [
      {
        numberInSurah: 1,
        globalNumber: 6226,
        juzNumber: 30,
        arabic: 'قُلْ أَعُوذُ بِرَبِّ ٱلْفَلَقِ',
        transliteration: 'Qul a‘oozu bi Rabbil-falaq',
        translations: {
          en: 'Say, "I seek refuge in the Lord of daybreak',
          ur: 'کہہ دیجیے میں صبح کے رب کی پناہ مانگتا ہوں',
          hi: 'कह दीजिए, मैं भोर के रब की शरण मांगता हूँ',
          te: 'చెప్పు: "నేను ఉదయపు ప్రభువు శరణు వేడుకుంటున్నాను',
        },
      },
      {
        numberInSurah: 2,
        globalNumber: 6227,
        juzNumber: 30,
        arabic: 'مِن شَرِّ مَا خَلَقَ',
        transliteration: 'Min sharri maa khalaq',
        translations: {
          en: 'From the evil of that which He created',
          ur: 'ہر اس چیز کے شر سے جو اس نے پیدا کی',
          hi: 'हर उस चीज़ की बुराई से जो उसने पैदा की',
          te: 'ఆయన సృష్టించిన వాటి కీడు నుండి',
        },
      },
      {
        numberInSurah: 3,
        globalNumber: 6228,
        juzNumber: 30,
        arabic: 'وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ',
        transliteration: 'Wa min sharri ghaasiqin izaa waqab',
        translations: {
          en: 'And from the evil of darkness when it settles',
          ur: 'اور اندھیری رات کے شر سے جب وہ چھا جائے',
          hi: 'और अंधेरी रात की बुराई से जब वह छा जाए',
          te: 'మరియు అంధకారం కమ్ముకున్నప్పుడు దాని కీడు నుండి',
        },
      },
      {
        numberInSurah: 4,
        globalNumber: 6229,
        juzNumber: 30,
        arabic: 'وَمِن شَرِّ ٱلنَّفَّٰثَٰتِ فِى ٱلْعُقَدِ',
        transliteration: 'Wa min sharrin-naffaathaati fil-‘uqad',
        translations: {
          en: 'And from the evil of the blowers in knots',
          ur: 'اور گرہوں میں پھونکنے والیوں کے شر سے',
          hi: 'और गांठों में फूंकने वालों की बुराई से',
          te: 'మరియు ముడులలో ఊదేవారి కీడు నుండి',
        },
      },
      {
        numberInSurah: 5,
        globalNumber: 6230,
        juzNumber: 30,
        arabic: 'وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ',
        transliteration: 'Wa min sharri haasidin izaa hasad',
        translations: {
          en: 'And from the evil of an envier when he envies."',
          ur: 'اور حسد کرنے والے کے شر سے جب وہ حسد کرے۔',
          hi: 'और ईर्ष्या करने वाले की बुराई से जब वह ईर्ष्या करे।',
          te: 'మరియు అసూయపరుడు అసూయపడినప్పుడు వాని కీడు నుండి."',
        },
      },
    ],
  },
  114: {
    surahNumber: 114,
    isPartialSeed: false,
    offlineReady: true,
    cachedAt: '2026-01-01T00:00:00.000Z',
    sourceNote: 'Pre-cached Offline Seed · Complete Surah An-Nas',
    verses: [
      {
        numberInSurah: 1,
        globalNumber: 6231,
        juzNumber: 30,
        arabic: 'قُلْ أَعُوذُ بِرَبِّ ٱلنَّاسِ',
        transliteration: 'Qul a‘oozu bi Rabbin-naas',
        translations: {
          en: 'Say, "I seek refuge in the Lord of mankind,',
          ur: 'کہہ دیجیے میں انسانوں کے رب کی پناہ مانگتا ہوں',
          hi: 'कह दीजिए, मैं मनुष्यों के रब की शरण मांगता हूँ',
          te: 'చెప్పు: "నేను మానవుల ప్రభువు శరణు వేడుకుంటున్నాను,',
        },
      },
      {
        numberInSurah: 2,
        globalNumber: 6232,
        juzNumber: 30,
        arabic: 'مَلِكِ ٱلنَّاسِ',
        transliteration: 'Malikin-naas',
        translations: {
          en: 'The Sovereign of mankind,',
          ur: 'انسانوں کے بادشاہ کی',
          hi: 'मनुष्यों के बादशाह की',
          te: 'మానవుల చక్రవర్తి,',
        },
      },
      {
        numberInSurah: 3,
        globalNumber: 6233,
        juzNumber: 30,
        arabic: 'إِلَٰهِ ٱلنَّاسِ',
        transliteration: 'Ilaahin-naas',
        translations: {
          en: 'The God of mankind,',
          ur: 'انسانوں کے معبود کی',
          hi: 'मनुष्यों के पूज्य की',
          te: 'మానవుల ఆరాధ్యుని (శరణు వేడుకుంటున్నాను),',
        },
      },
      {
        numberInSurah: 4,
        globalNumber: 6234,
        juzNumber: 30,
        arabic: 'مِن شَرِّ ٱلْوَسْوَاسِ ٱلْخَنَّاسِ',
        transliteration: 'Min sharril-waswaasil-khannaas',
        translations: {
          en: 'From the evil of the retreating whisperer —',
          ur: 'وسوسہ ڈالنے والے پیچھے ہٹنے والے کے شر سے',
          hi: 'बुरा विचार डालने वाले, पीछे हटने वाले (शैतान) के शर से',
          te: 'చెడు ఆలోచనలు వేసి వెనుదిరిగే వాని కీడు నుండి,',
        },
      },
      {
        numberInSurah: 5,
        globalNumber: 6235,
        juzNumber: 30,
        arabic: 'ٱلَّذِى يُوَسْوِسُ فِى صُدُورِ ٱلنَّاسِ',
        transliteration: 'Allazee yuwaswisu fee sudoorin-naas',
        translations: {
          en: 'Who whispers [evil] into the breasts of mankind —',
          ur: 'جو لوگوں کے دلوں میں وسوسہ ڈالتا ہے',
          hi: 'जो लोगों के दिलों में वसवसा डालता है',
          te: 'ఎవడైతే మానవుల హృదయాలలో చెడు ఆలోచనలు కలిగిస్తాడో,',
        },
      },
      {
        numberInSurah: 6,
        globalNumber: 6236,
        juzNumber: 30,
        arabic: 'مِنَ ٱلْجِنَّةِ وَٱلنَّاسِ',
        transliteration: 'Minal-jinnati wan-naas',
        translations: {
          en: 'From among the jinn and mankind."',
          ur: 'خواہ وہ جنات میں سے ہو یا انسانوں میں سے۔',
          hi: 'चाहे वह जिन्नों में से हो या मनुष्यों में से।',
          te: 'జిన్నులలో నుండి అయినా సరే, మానవులలో నుండి అయినా సరే."',
        },
      },
    ],
  },
};

export const SEEDED_HADITH_ENTRIES: HadithEntry[] = [
  {
    id: 'bukhari-1',
    collectionId: 'bukhari',
    collectionName: 'Sahih al-Bukhari',
    hadithNumber: '1',
    sectionNumber: '1',
    bookName: 'Book of Revelation',
    category: 'Good Character',
    narrator: 'Umar ibn al-Khattab (RA)',
    grade: 'Sahih (Agreed Upon)',
    arabic: 'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى',
    translations: {
      en: 'Actions are judged by intentions, and every person shall have only that which they intended.',
      ur: 'تمام اعمال کا دارومدار نیتوں پر ہے اور ہر شخص کو وہی ملے گا جس کی اس نے نیت کی۔',
      hi: 'सभी कर्मों का दारोमदार नीयतों पर है और हर व्यक्ति को वही मिलेगा जिसकी उसने नीयत की।',
      te: 'కర్మలన్నీ సంకల్పాల (నియ్యత్) పైనే ఆధారపడి ఉంటాయి మరియు ప్రతి వ్యక్తికీ తాను సంకల్పించినదే లభిస్తుంది.',
    },
    audioUrl: 'https://raw.githubusercontent.com/uthumany/audio-hosting/main/hadith_01.mp3',
  },
  {
    id: 'bukhari-527',
    collectionId: 'bukhari',
    collectionName: 'Sahih al-Bukhari',
    hadithNumber: '527',
    sectionNumber: '9',
    bookName: 'Book of Times of the Prayers',
    category: 'Salah',
    narrator: 'Abdullah ibn Mas’ud (RA)',
    grade: 'Sahih (Agreed Upon)',
    arabic: 'أَيُّ الْعَمَلِ أَحَبُّ إِلَى اللَّهِ؟ قَالَ: الصَّلاَةُ عَلَى وَقْتِهَا، قُلْتُ ثُمَّ أَيٌّ؟ قَالَ: ثُمَّ بِرُّ الْوَالِدَيْنِ',
    translations: {
      en: 'I asked the Prophet (ﷺ): "Which deed is most beloved to Allah?" He replied: "Prayer offered at its proper time." I asked: "Then what?" He replied: "Kindness and dutifulness to parents."',
      ur: 'میں نے نبی کریم ﷺ سے پوچھا کہ اللہ کو کون سا عمل سب سے زیادہ محبوب ہے؟ فرمایا: وقت پر نماز پڑھنا۔ میں نے پوچھا پھر کون سا؟ فرمایا: والدین کے ساتھ حسن سلوک کرنا۔',
      hi: 'मैंने नबी ﷺ से पूछा कि अल्लाह को कौन-सा कर्म सबसे अधिक प्रिय है? आपने फ़रमाया: समय पर नमाज़ पढ़ना। मैंने पूछा फिर कौन-सा? फ़रमाया: माता-पिता के साथ अच्छा व्यवहार करना।',
      te: 'అల్లాహ్‌కు అత్యంత ప్రియమైన కార్యం ఏది అని నేను ప్రవక్త (స) వారిని అడిగాను. వారు "సరైన సమయానికి నమాజ్ చేయడం" అన్నారు. తర్వాత ఏది అని అడిగితే "తల్లిదండ్రులతో మంచిగా వ్యవహరించడం" అన్నారు.',
    },
  },
  {
    id: 'bukhari-71',
    collectionId: 'bukhari',
    collectionName: 'Sahih al-Bukhari',
    hadithNumber: '71',
    sectionNumber: '3',
    bookName: 'Book of Knowledge',
    category: 'Seeking Knowledge',
    narrator: 'Mu’awiyah (RA)',
    grade: 'Sahih',
    arabic: 'مَنْ يُرِدِ اللَّهُ بِهِ خَيْرًا يُفَقِّهْهُ فِي الدِّينِ',
    translations: {
      en: 'Whoever Allah wishes good for, He grants them deep understanding of the religion.',
      ur: 'اللہ جس کے ساتھ بھلائی کا ارادہ فرماتا ہے اسے دین کی سمجھ عطا فرماتا ہے۔',
      hi: 'अल्लाह जिसके साथ भलाई का इरादा करता है उसे दीन की समझ अता करता है।',
      te: 'అల్లాహ్ ఎవరికి మేలు చేయాలని కోరుకుంటాడో వారికి ధర్మం గురించిన లోతైన జ్ఞానాన్ని ప్రసాదిస్తాడు.',
    },
  },
  {
    id: 'bukhari-5971',
    collectionId: 'bukhari',
    collectionName: 'Sahih al-Bukhari',
    hadithNumber: '5971',
    sectionNumber: '78',
    bookName: 'Book of Good Manners (Al-Adab)',
    category: 'Parents',
    narrator: 'Abu Hurayrah (RA)',
    grade: 'Sahih (Agreed Upon)',
    arabic: 'مَنْ أَحَقُّ النَّاسِ بِحُسْنِ صَحَابَتِي؟ قَالَ: أُمُّكَ، قَالَ ثُمَّ مَنْ؟ قَالَ: ثُمَّ أُمُّكَ، قَالَ ثُمَّ مَنْ؟ قَالَ: ثُمَّ أُمُّكَ، قَالَ ثُمَّ مَنْ؟ قَالَ: ثُمَّ أَبُوكَ',
    translations: {
      en: 'A man asked: "Who is most deserving of my good companionship?" The Prophet (ﷺ) said: "Your mother." He asked: "Then who?" He said: "Your mother." He asked: "Then who?" He said: "Your mother." He asked: "Then who?" He said: "Then your father."',
      ur: 'ایک شخص نے پوچھا: میرے حسن سلوک کا سب سے زیادہ حقدار کون ہے؟ فرمایا: تمہاری ماں۔ پوچھا پھر کون؟ فرمایا: تمہاری ماں۔ پوچھا پھر کون؟ فرمایا: تمہاری ماں۔ پوچھا پھر کون؟ فرمایا: تمہارے والد۔',
      hi: 'एक व्यक्ति ने पूछा: मेरे अच्छे व्यवहार का सबसे अधिक हक़दार कौन है? आपने फ़रमाया: तुम्हारी माँ। फिर पूछा कौन? फ़रमाया: तुम्हारी माँ। फिर पूछा कौन? फ़रमाया: तुम्हारी माँ। फिर पूछा कौन? फ़रमाया: तुम्हारे पिता।',
      te: 'నా మంచి సహవాసానికి అత్యంత అర్హులెవరు అని ఒక వ్యక్తి అడగ్గా, ప్రవక్త (స) "నీ తల్లి" అని మూడు సార్లు చెప్పి, నాలుగోసారి "నీ తండ్రి" అని చెప్పారు.',
    },
  },
  {
    id: 'bukhari-6094',
    collectionId: 'bukhari',
    collectionName: 'Sahih al-Bukhari',
    hadithNumber: '6094',
    sectionNumber: '78',
    bookName: 'Book of Good Manners (Al-Adab)',
    category: 'Honesty',
    narrator: 'Abdullah ibn Mas’ud (RA)',
    grade: 'Sahih (Agreed Upon)',
    arabic: 'عَلَيْكُمْ بِالصِّدْقِ، فَإِنَّ الصِّدْقَ يَهْدِي إِلَى الْبِرِّ، وَإِنَّ الْبِرَّ يَهْدِي إِلَى الْجَنَّةِ',
    translations: {
      en: 'Adhere to truthfulness, for indeed truthfulness leads to righteousness, and righteousness leads to Paradise.',
      ur: 'سچائی کو لازم پکڑو، بے شک سچائی نیکی کی طرف لے جاتی ہے اور نیکی جنت کی طرف لے جاتی ہے۔',
      hi: 'सच्चाई को थामे रखो, निःसंदेह सच्चाई नेकी की ओर ले जाती है और नेकी जन्नत की ओर ले जाती है।',
      te: 'సత్యాన్ని పాటించండి, నిశ్చయంగా సత్యం సత్కార్యం వైపు నడిపిస్తుంది మరియు సత్కార్యం స్వర్గం వైపు నడిపిస్తుంది.',
    },
  },
  {
    id: 'muslim-2699',
    collectionId: 'muslim',
    collectionName: 'Sahih Muslim',
    hadithNumber: '2699',
    sectionNumber: '48',
    bookName: 'Book of Remembrance & Supplication',
    category: 'Seeking Knowledge',
    narrator: 'Abu Hurayrah (RA)',
    grade: 'Sahih',
    arabic: 'وَمَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا سَهَّلَ اللَّهُ لَهُ بِهِ طَرِيقًا إِلَى الْجَنَّةِ',
    translations: {
      en: 'Whoever treads a path seeking knowledge, Allah will make easy for them a path to Paradise.',
      ur: 'جو شخص علم کی تلاش میں کسی راستے پر چلتا ہے، اللہ اس کے لیے جنت کا راستہ آسان کر دیتا ہے۔',
      hi: 'जो व्यक्ति ज्ञान की तलाश में किसी रास्ते पर चलता है, अल्लाह उसके लिए जन्नत का रास्ता आसान कर देता है।',
      te: 'జ్ఞానాన్ని అన్వేషిస్తూ ఎవరైతే ఒక మార్గంలో నడుస్తారో, అల్లాహ్ వారికి స్వర్గ మార్గాన్ని సులభతరం చేస్తాడు.',
    },
  },
  {
    id: 'muslim-2999',
    collectionId: 'muslim',
    collectionName: 'Sahih Muslim',
    hadithNumber: '2999',
    sectionNumber: '55',
    bookName: 'Book of Zuhd & Softening Hearts',
    category: 'Patience',
    narrator: 'Suhayb ar-Rumi (RA)',
    grade: 'Sahih',
    arabic: 'عَجَبًا لِأَمْرِ الْمُؤْمِنِ، إِنَّ أَمْرَهُ كُلَّهُ خَيْرٌ، إِنْ أَصَابَتْهُ سَرَّاءُ شَكَرَ فَكَانَ خَيْرًا لَهُ، وَإِنْ أَصَابَتْهُ ضَرَّاءُ صَبَرَ فَكَانَ خَيْرًا لَهُ',
    translations: {
      en: 'Wondrous is the affair of the believer, for there is good for them in every matter: if ease befalls them they are grateful, and if hardship befalls them they show patience—and that is good for them.',
      ur: 'مومن کا معاملہ بھی عجیب ہے، اس کے ہر حال میں بھلائی ہے: خوشی ملے تو شکر کرتا ہے اور تکلیف پہنچے تو صبر کرتا ہے، اور دونوں اس کے لیے بہتر ہیں۔',
      hi: 'मोमिन का मामला अद्भुत है, उसके हर हाल में भलाई है: खुशी मिले तो शुक्र करता है और तकलीफ़ आए तो सब्र करता है—दोनों उसके लिए बेहतर हैं।',
      te: 'విశ్వాసి వ్యవహారం అద్భుతమైనది! అతనికి ప్రతి స్థితిలోనూ మేలు ఉంది: సంతోషం కలిగితే కృతజ్ఞత చూపుతాడు, కష్టం కలిగితే సహనం వహిస్తాడు.',
    },
  },
  {
    id: 'muslim-667',
    collectionId: 'muslim',
    collectionName: 'Sahih Muslim',
    hadithNumber: '667',
    sectionNumber: '5',
    bookName: 'Book of Mosques & Prayer Places',
    category: 'Salah',
    narrator: 'Abu Hurayrah (RA)',
    grade: 'Sahih (Agreed Upon)',
    arabic: 'أَرَأَيْتُمْ لَوْ أَنَّ نَهْرًا بِبَابِ أَحَدِكُمْ يَغْتَسِلُ فِيهِ كُلَّ يَوْمٍ خَمْسًا مَا تَقُولُ ذَلِكَ يُبْقِي مِنْ دَرَنِهِ؟ فَذَلِكَ مِثْلُ الصَّلَوَاتِ الْخَمْسِ',
    translations: {
      en: 'If there were a river at the door of any one of you in which he bathed five times a day, would any dirt remain on him? That is the likeness of the five daily prayers with which Allah erases sins.',
      ur: 'بتاؤ اگر تم میں سے کسی کے دروازے پر نہر ہو اور وہ اس میں روزانہ پانچ بار غسل کرے تو کیا اس پر کوئی میل باقی رہے گا؟ یہی مثال پانچ وقت کی نمازوں کی ہے جن کے ذریعے اللہ گناہوں کو مٹا دیتا ہے۔',
      hi: 'बताओ यदि तुम में से किसी के दरवाज़े पर नदी हो और वह उसमें रोज़ाना पांच बार स्नान करे, तो क्या उस पर कोई मैल बाकी रहेगा? यही मिसाल पांचों वक्त की नमाज़ों की है जिनसे अल्लाह गुनाहों को मिटा देता है।',
      te: 'మీలో ఒకరి ఇంటి ముందు నది ఉండి అందులో రోజుకు ఐదుసార్లు స్నానం చేస్తే మురికి మిగులుతుందా? రోజుకు ఐదు పూటల నమాజ్ కూడా అదే విధంగా పాపాలను తుడిచివేస్తుంది.',
    },
  },
  {
    id: 'abudawud-3641',
    collectionId: 'abudawud',
    collectionName: 'Sunan Abi Dawud',
    hadithNumber: '3641',
    sectionNumber: '26',
    bookName: 'Book of Knowledge (Kitab al-Ilm)',
    category: 'Seeking Knowledge',
    narrator: 'Abu ad-Darda (RA)',
    grade: 'Sahih',
    arabic: 'إِنَّ الْمَلَائِكَةَ لَتَضَعُ أَجْنِحَتَهَا رِضًا لِطَالِبِ الْعِلْمِ',
    translations: {
      en: 'Verily, the angels lower their wings in approval and pleasure for the seeker of knowledge.',
      ur: 'بے شک فرشتے علم کے طالب کے لیے خوشی سے اپنے پر بچھا دیتے ہیں۔',
      hi: 'निःसंदेह फ़रिश्ते ज्ञान प्राप्त करने वाले की प्रसन्नता के लिए अपने पंख बिछा देते हैं।',
      te: 'నిశ్చయంగా జ్ఞానాన్ని అన్వేషించే విద్యార్థి పట్ల సంతోషంతో దేవదూతలు తమ రెక్కలను పరుస్తారు.',
    },
  },
  {
    id: 'tirmidhi-1987',
    collectionId: 'tirmidhi',
    collectionName: 'Jami` at-Tirmidhi',
    hadithNumber: '1987',
    sectionNumber: '27',
    bookName: 'Chapters on Righteousness & Kinship',
    category: 'Good Character',
    narrator: 'Abu Dharr & Mu’adh ibn Jabal (RA)',
    grade: 'Hasan Sahih',
    arabic: 'اتَّقِ اللَّهَ حَيْثُمَا كُنْتَ، وَأَتْبِعِ السَّيِّئَةَ الْحَسَنَةَ تَمْحُهَا، وَخَالِقِ النَّاسَ بِخُلُقٍ حَسَنٍ',
    translations: {
      en: 'Be mindful of Allah wherever you are, follow up a bad deed with a good deed and it will wipe it out, and treat people with noble character.',
      ur: 'تم جہاں کہیں بھی ہو اللہ سے ڈرتے رہو، برائی کے بعد نیکی کرو وہ اسے مٹا دے گی، اور لوگوں کے ساتھ اچھے اخلاق سے پیش آؤ۔',
      hi: 'तुम जहाँ कहीं भी रहो अल्लाह से डरो, बुराई के बाद नेकी करो वह उसे मिटा देगी, और लोगों के साथ अच्छे आचरण से पेश आओ।',
      te: 'మీరు ఎక్కడ ఉన్నా అల్లాహ్ పట్ల భయభక్తులు కలిగి ఉండండి, చెడు తర్వాత మంచి కార్యం చేయండి అది దానిని తుడిచివేస్తుంది, మరియు ప్రజలతో ఉత్తమ నడవడికతో వ్యవహరించండి.',
    },
    audioUrl: 'https://raw.githubusercontent.com/uthumany/audio-hosting/main/hadith_18.mp3',
  },
  {
    id: 'tirmidhi-1900',
    collectionId: 'tirmidhi',
    collectionName: 'Jami` at-Tirmidhi',
    hadithNumber: '1900',
    sectionNumber: '27',
    bookName: 'Chapters on Righteousness & Kinship',
    category: 'Parents',
    narrator: 'Abdullah ibn Amr (RA)',
    grade: 'Sahih',
    arabic: 'رِضَا الرَّبِّ فِي رِضَا الْوَالِدِ، وَسَخَطُ الرَّبِّ فِي سَخَطِ الْوَالِدِ',
    translations: {
      en: 'The pleasure of the Lord lies in the pleasure of the parent, and the anger of the Lord lies in the anger of the parent.',
      ur: 'رب کی رضا والد کی رضا میں ہے اور رب کی ناراضی والد کی ناراضی میں ہے۔',
      hi: 'रब की खुशी माता-पिता की खुशी में है, और रब की नाराज़गी माता-पिता की नाराज़गी में है।',
      te: 'తల్లిదండ్రుల సంతోషంలోనే ప్రభువు సంతోషం ఉంది, వారి ఆగ్రహంలోనే ప్రభువు ఆగ్రహం ఉంది.',
    },
  },
  {
    id: 'nasai-3104',
    collectionId: 'nasai',
    collectionName: "Sunan an-Nasa'i",
    hadithNumber: '3104',
    sectionNumber: '25',
    bookName: 'Book of Devotion to Parents',
    category: 'Parents',
    narrator: 'Mu’awiyah ibn Jahimah (RA)',
    grade: 'Hasan Sahih',
    arabic: 'الْزَمْهَا فَإِنَّ الْجَنَّةَ تَحْتَ رِجْلَيْهَا',
    translations: {
      en: 'Stay with your mother and serve her, for Paradise lies beneath her feet.',
      ur: 'اپنی ماں کی خدمت کو لازم پکڑو کیونکہ جنت اس کے قدموں کے نیچے ہے۔',
      hi: 'अपनी माँ की सेवा में रहो, क्योंकि जन्नत उनके क़दमों के नीचे है।',
      te: 'నీ తల్లి సేవలో ఉండు, ఎందుకంటే స్వర్గం ఆమె పాదాల చెంతనే ఉంది.',
    },
  },
  {
    id: 'ibnmajah-224',
    collectionId: 'ibnmajah',
    collectionName: 'Sunan Ibn Majah',
    hadithNumber: '224',
    sectionNumber: '1',
    bookName: 'Book of Sunnah',
    category: 'Seeking Knowledge',
    narrator: 'Anas ibn Malik (RA)',
    grade: 'Hasan Sahih',
    arabic: 'طَلَبُ الْعِلْمِ فَرِيضَةٌ عَلَى كُلِّ مُسْلِمٍ',
    translations: {
      en: 'Seeking knowledge is an obligation upon every Muslim.',
      ur: 'علم حاصل کرنا ہر مسلمان پر فرض ہے۔',
      hi: 'ज्ञान प्राप्त करना हर मुसलमान पर फ़र्ज़ है।',
      te: 'జ్ఞానాన్ని ఆర్జించడం ప్రతి ముస్లిం పైన విధిగా నిర్ణయించబడింది.',
    },
  },
  {
    id: 'riyad-25',
    collectionId: 'riyadussalihin',
    collectionName: 'Riyad as-Salihin',
    hadithNumber: '25',
    sectionNumber: '3',
    bookName: 'Book of Patience (Kitab as-Sabr)',
    category: 'Patience',
    narrator: 'Abu Sa’id al-Khudri (RA)',
    grade: 'Sahih (Agreed Upon)',
    arabic: 'وَمَنْ يَتَصَبَّرْ يُصَبِّرْهُ اللَّهُ، وَمَا أُعْطِيَ أَحَدٌ عَطَاءً خَيْرًا وَأَوْسَعَ مِنَ الصَّبْرِ',
    translations: {
      en: 'Whoever strives to be patient, Allah will grant them patience; and no one has ever been given a gift better and more comprehensive than patience.',
      ur: 'جو شخص صبر کی کوشش کرتا ہے اللہ اسے صبر عطا فرماتا ہے، اور کسی کو صبر سے بہتر اور وسیع تر کوئی نعمت نہیں دی گئی۔',
      hi: 'जो व्यक्ति सब्र की कोशिश करता है अल्लाह उसे सब्र प्रदान करता है, और किसी को सब्र से बेहतर और बड़ा कोई तोहफ़ा नहीं दिया गया।',
      te: 'ఎవరు సహనం వహించడానికి ప్రయత్నిస్తారో, అల్లాహ్ వారికి సహనాన్ని ప్రసాదిస్తాడు; సహనం కంటే ఉత్తమమైన మరియు విశాలమైన వరం ఎవరికీ ఇవ్వబడలేదు.',
    },
  },
  {
    id: 'nawawi-15',
    collectionId: 'nawawi',
    collectionName: '40 Hadith Nawawi',
    hadithNumber: '15',
    sectionNumber: '1',
    bookName: 'Foundational Forty',
    category: 'Good Character',
    narrator: 'Abu Hurayrah (RA)',
    grade: 'Sahih (Agreed Upon)',
    arabic: 'مَنْ كَانَ يُؤْمِنُ بِاللَّهِ وَالْيَوْمِ الْآخِرِ فَلْيَقُلْ خَيْرًا أَوْ لِيَصْمُتْ',
    translations: {
      en: 'Whoever believes in Allah and the Last Day, let them speak good or remain silent.',
      ur: 'جو شخص اللہ اور آخرت کے دن پر ایمان رکھتا ہے اسے چاہیے کہ بھلی بات کہے یا خاموش رہے۔',
      hi: 'जो व्यक्ति अल्लाह और आख़िरत के दिन पर ईमान रखता है, उसे चाहिए कि भली बात कहे या चुप रहे।',
      te: 'అల్లాహ్ మరియు అంతిమ దినంపై విశ్వాసం ఉన్నవారు మంచి మాటలు మాట్లాడాలి లేదా మౌనంగా ఉండాలి.',
    },
    audioUrl: 'https://raw.githubusercontent.com/uthumany/audio-hosting/main/hadith_15.mp3',
  },
  {
    id: 'nawawi-19',
    collectionId: 'nawawi',
    collectionName: '40 Hadith Nawawi',
    hadithNumber: '19',
    sectionNumber: '1',
    bookName: 'Foundational Forty',
    category: 'Patience',
    narrator: 'Abdullah ibn Abbas (RA)',
    grade: 'Hasan Sahih',
    arabic: 'يَا غُلَامُ إِنِّي أُعَلِّمُكَ كَلِمَاتٍ: احْفَظِ اللَّهَ يَحْفَظْكَ، احْفَظِ اللَّهَ تَجِدْهُ تُجَاهَكَ',
    translations: {
      en: 'Young man, I shall teach you some words: Be mindful of Allah and He will protect you. Be mindful of Allah and you will find Him in front of you.',
      ur: 'اے نوجوان! میں تمہیں چند باتیں سکھاتا ہوں: اللہ کے احکام کی حفاظت کرو وہ تمہاری حفاظت فرمائے گا، اللہ کو یاد رکھو تو اسے اپنے سامنے پاؤ گے۔',
      hi: 'ऐ नौजवान! मैं तुम्हें कुछ बातें सिखाता हूँ: अल्लाह के हुक्म की हिफ़ाज़त करो वह तुम्हारी हिफ़ाज़त करेगा, अल्लाह का ध्यान रखो तुम उसे अपने सामने पाओगे।',
      te: 'ఓ బాలుడా! నేను నీకు కొన్ని మాటలు నేర్పుతున్నాను: అల్లాహ్ ఆజ్ఞలను కాపాడుకో, ఆయన నిన్ను రక్షిస్తాడు. అల్లాహ్‌ను స్మరిస్తే ఆయన్ను నీ ముందే పొందుతావు.',
    },
    audioUrl: 'https://raw.githubusercontent.com/uthumany/audio-hosting/main/hadith_19.mp3',
  },
  {
    id: 'nawawi-36',
    collectionId: 'nawawi',
    collectionName: '40 Hadith Nawawi',
    hadithNumber: '36',
    sectionNumber: '1',
    bookName: 'Foundational Forty',
    category: 'Seeking Knowledge',
    narrator: 'Abu Hurayrah (RA)',
    grade: 'Sahih',
    arabic: 'مَنْ نَفَّسَ عَنْ مُؤْمِنٍ كُرْبَةً مِنْ كُرَبِ الدُّنْيَا نَفَّسَ اللَّهُ عَنْهُ كُرْبَةً مِنْ كُرَبِ يَوْمِ الْقِيَامَةِ',
    translations: {
      en: 'Whoever relieves a believer’s hardship in this world, Allah will relieve one of their hardships on the Day of Resurrection — and whoever treads a path seeking knowledge, Allah makes easy for them a path to Paradise.',
      ur: 'جو شخص کسی مومن کی دنیاوی تکلیف دور کرے گا، اللہ قیامت کے دن اس کی تکلیف دور فرمائے گا، اور جو علم کی راہ پر چلے اللہ جنت کی راہ آسان کر دیتا ہے۔',
      hi: 'जो किसी मोमिन की दुनिया की तकलीफ़ दूर करेगा, अल्लाह क़ियामत के दिन उसकी तकलीफ़ दूर करेगा, और जो ज्ञान की राह पर चले अल्लाह जन्नत की राह आसान कर देता है।',
      te: 'ఈ లోకంలో ఒక విశ్వాసి కష్టాన్ని ఎవరు దూరం చేస్తారో, ప్రళయ దినాన వారి కష్టాన్ని అల్లాహ్ దూరం చేస్తాడు; జ్ఞానం కోసం నడిచేవారికి స్వర్గ మార్గం సులభమవుతుంది.',
    },
    audioUrl: 'https://raw.githubusercontent.com/uthumany/audio-hosting/main/hadith_36.mp3',
  },
];

export const SEEDED_DUAS: DuaEntry[] = [
  // 1. Morning & Evening Adhkar (with Digital Tasbih repetition targets)
  {
    id: 'dua-tasbih-subhanallah',
    category: 'Morning & Evening Adhkar',
    title: 'Tasbih, Tahmid & Takbir (33x · 33x · 34x)',
    reference: 'Sahih Muslim 597 · Hisn al-Muslim',
    repeatTarget: 33,
    arabic: 'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَاللَّهُ أَكْبَرُ',
    transliteration: 'Subhaanallaah (33x) · Alhamdu lillaah (33x) · Allaahu Akbar (34x)',
    translations: {
      en: 'Glory be to Allah, all praise is due to Allah, and Allah is the Greatest.',
      ur: 'اللہ پاک ہے، تمام تعریفیں اللہ کے لیے ہیں، اور اللہ سب سے بڑا ہے۔',
      hi: 'अल्लाह पवित्र है, सारी प्रशंसा अल्लाह के लिए है, और अल्लाह सबसे महान है।',
      te: 'అల్లాహ్ పవిత్రుడు, సమస్త స్తోత్రాలు అల్లాహ్‌కే చెందుతాయి, అల్లాహ్ అత్యంత గొప్పవాడు.',
    },
    audioUrls: ['https://www.hisnmuslim.com/audio/ar/69.mp3'],
  },
  {
    id: 'dua-istighfar-100',
    category: 'Morning & Evening Adhkar',
    title: 'Daily Dhikr & Seeking Forgiveness (100x)',
    reference: 'Sahih Muslim 2702 · Hisn al-Muslim',
    repeatTarget: 100,
    arabic: 'أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ',
    transliteration: 'Astaghfirullaaha wa atoobu ilayh',
    translations: {
      en: 'I seek the forgiveness of Allah and repent unto Him (100 times daily).',
      ur: 'میں اللہ سے معافی مانگتا ہوں اور اسی کی طرف توبہ کرتا ہوں۔',
      hi: 'मैं अल्लाह से क्षमा मांगता हूँ और उसी की ओर तौबा करता हूँ।',
      te: 'నేను అల్లాహ్ క్షమాపణ కోరుతూ ఆయన వైపు పశ్చాత్తాపంతో మరలుతున్నాను.',
    },
    audioUrls: ['https://www.hisnmuslim.com/audio/ar/96.mp3'],
  },
  {
    id: 'dua-protection-morning-evening',
    category: 'Morning & Evening Adhkar',
    title: 'Daily Protection Shield (3x Morning & Evening)',
    reference: 'Sunan Abi Dawud 5088 · Hisn al-Muslim',
    repeatTarget: 3,
    arabic: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ',
    transliteration:
      'Bismillaahil-ladhee laa yadurru ma‘asmihi shay’un fil-ardi wa laa fis-samaa’i wa Huwas-Samee‘ul-‘Aleem',
    translations: {
      en: 'In the name of Allah, with whose name nothing on earth or in heaven can cause harm, and He is the All-Hearing, All-Knowing.',
      ur: 'اس اللہ کے نام سے جس کے نام کی برکت سے زمین و آسمان کی کوئی چیز نقصان نہیں پہنچا سکتی، اور وہ خوب سننے والا، سب کچھ جاننے والا ہے۔',
      hi: 'उस अल्लाह के नाम से जिसके नाम के साथ धरती और आकाश की कोई चीज़ नुकसान नहीं पहुंचा सकती, और वह सब कुछ सुनने और जानने वाला है।',
      te: 'అల్లాహ్ పేరుతో (రక్షణ కోరుతున్నాను); ఆయన పేరుతో ఉన్నప్పుడు భూమిలో గానీ, ఆకాశంలో గానీ ఏదీ హాని చేయలేదు; మరియు ఆయన సర్వము వినేవాడు, సర్వజ్ఞుడు.',
    },
    audioUrls: ['https://www.hisnmuslim.com/audio/ar/86.mp3'],
  },
  {
    id: 'dua-contentment',
    category: 'Morning & Evening Adhkar',
    title: 'Declaration of Faith & Peace of Heart (3x)',
    reference: 'Sunan Abi Dawud 5072 · Hisn al-Muslim',
    repeatTarget: 3,
    arabic: 'رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ نَبِيًّا',
    transliteration:
      'Radeetu billaahi Rabban, wa bil-Islaami deenan, wa bi Muhammadin (sallallaahu ‘alayhi wa sallama) Nabiyyaa',
    translations: {
      en: 'I am pleased with Allah as my Lord, with Islam as my religion, and with Muhammad (ﷺ) as my Prophet.',
      ur: 'میں اللہ کے رب ہونے، اسلام کے دین ہونے اور محمد ﷺ کے نبی ہونے پر راضی ہوں۔',
      hi: 'मैं अल्लाह के रब होने, इस्लाम के दीन होने और मुहम्मद ﷺ के नबी होने पर राज़ी हूँ।',
      te: 'అల్లాహ్ నా ప్రభువుగా, ఇస్లాం నా ధర్మంగా మరియు ముహమ్మద్ (స) నా ప్రవక్తగా ఉండటంపై నేను సంతోషంతో సంతృప్తి చెందాను.',
    },
    audioUrls: ['https://www.hisnmuslim.com/audio/ar/87.mp3'],
  },

  // 2. Wudu, Adhan & Salah Duas
  {
    id: 'dua-after-wudu',
    category: 'Wudu, Adhan & Salah Duas',
    title: 'Upon Completing Wudu (Ablution)',
    reference: 'Sahih Muslim 234 · Hisn al-Muslim',
    arabic: 'أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ',
    transliteration:
      'Ash-hadu allaa ilaaha illallaahu wahdahoo laa shareeka lah, wa ash-hadu anna Muhammadan ‘abduhoo wa rasooluh',
    translations: {
      en: 'I bear witness that none has the right to be worshipped except Allah alone, without partner, and I bear witness that Muhammad is His servant and Messenger.',
      ur: 'میں گواہی دیتا ہوں کہ اللہ کے سوا کوئی معبود نہیں وہ اکیلا ہے اس کا کوئی شریک نہیں، اور میں گواہی دیتا ہوں کہ محمد ﷺ اس کے بندے اور رسول ہیں۔',
      hi: 'मैं गवाही देता हूँ कि अल्लाह के सिवा कोई माबूद नहीं वह अकेला है उसका कोई साझी नहीं, और मुहम्मद ﷺ उसके बंदे और रसूल हैं।',
      te: 'అల్లాహ్ తప్ప వేరే ఆరాధ్యుడు లేడని, ఆయన ఏకైకుడని మరియు ఆయనకు భాగస్వామి ఎవరూ లేరని, మరియు ముహమ్మద్ (స) ఆయన దాసుడు మరియు ప్రవక్త అని నేను సాక్ష్యం ఇస్తున్నాను.',
    },
    audioUrls: ['https://www.hisnmuslim.com/audio/ar/13.mp3'],
  },
  {
    id: 'dua-after-adhan',
    category: 'Wudu, Adhan & Salah Duas',
    title: 'Upon Hearing the Adhan (Call to Prayer)',
    reference: 'Sahih al-Bukhari 614 · Hisn al-Muslim',
    arabic: 'اللَّهُمَّ رَبَّ هَذِهِ الدَّعْوَةِ التَّامَّةِ وَالصَّلَاةِ الْقَائِمَةِ، آتِ مُحَمَّدًا الْوَسِيلَةَ وَالْفَضِيلَةَ',
    transliteration:
      'Allaahumma Rabba haadhihid-da‘watit-taammati was-salaatil-qaa’imah, aati Muhammadanil-waseelata wal-fadeelah',
    translations: {
      en: 'O Allah, Lord of this perfect call and established prayer, grant Muhammad the station of Wasilah and excellence.',
      ur: 'اے اللہ! اس کامل دعوت اور قائم ہونے والی نماز کے رب، محمد ﷺ کو وسیلہ اور فضیلت عطا فرما۔',
      hi: 'ऐ अल्लाह! इस पूर्ण पुकार और क़ायम होने वाली नमाज़ के रब, मुहम्मद ﷺ को वसीला और श्रेष्ठता प्रदान कर।',
      te: 'ఓ అల్లాహ్! ఈ పరిపూర్ణమైన పిలుపుకు మరియు స్థాపించబడే నమాజ్‌కు ప్రభువైనవాడా, ముహమ్మద్ (స) వారికి వసీలా మరియు శ్రేష్ఠతను ప్రసాదించు.',
    },
    audioUrls: ['https://www.hisnmuslim.com/audio/ar/25.mp3'],
  },
  {
    id: 'dua-ruku-sujood',
    category: 'Wudu, Adhan & Salah Duas',
    title: 'In Ruku & Sujood (Bowing & Prostration)',
    reference: 'Sahih Muslim 772 · Hisn al-Muslim',
    repeatTarget: 3,
    arabic: 'سُبْحَانَ رَبِّيَ الْعَظِيمِ · سُبْحَانَ رَبِّيَ الْأَعْلَى',
    transliteration: 'Subhaana Rabbiyal-‘Adheem (Ruku) · Subhaana Rabbiyal-A‘laa (Sujood)',
    translations: {
      en: 'Glory be to my Lord, the Most Great (in Ruku) · Glory be to my Lord, the Most High (in Sujood).',
      ur: 'پاک ہے میرا رب عظمت والا (رکوع) · پاک ہے میرا رب سب سے بلند (سجدہ)۔',
      hi: 'पवित्र है मेरा रब महानतम (रुकू) · पवित्र है मेरा रब सर्वोच्च (सजदा)।',
      te: 'మహోన్నతుడైన నా ప్రభువు పవిత్రుడు (రుకూ) · సర్వోన్నతుడైన నా ప్రభువు పవిత్రుడు (సజ్దా).',
    },
    audioUrls: [
      'https://www.hisnmuslim.com/audio/ar/33.mp3',
      'https://www.hisnmuslim.com/audio/ar/41.mp3',
    ],
  },
  {
    id: 'dua-tashahhud-qunoot',
    category: 'Wudu, Adhan & Salah Duas',
    title: 'Tashahhud & Dua Qunoot (Guidance & Protection)',
    reference: 'Sunan Abi Dawud 1425 · Hisn al-Muslim',
    arabic: 'اللَّهُمَّ اهْدِنِي فِيمَنْ هَدَيْتَ، وَعَافِنِي فِيمَنْ عَافَيْتَ، وَتَوَلَّنِي فِيمَنْ تَوَلَّيْتَ',
    transliteration:
      'Allaahummah-dinee feeman hadayt, wa ‘aafinee feeman ‘aafayt, wa tawallanee feeman tawallayt',
    translations: {
      en: 'O Allah, guide me among those You have guided, grant me well-being among those You have granted well-being, and take me into Your care among those You have cared for.',
      ur: 'اے اللہ! مجھے ہدایت دے ان لوگوں میں جنہیں تو نے ہدایت دی، مجھے عافیت دے ان میں جنہیں تو نے عافیت دی، اور میرا کارساز بن جا۔',
      hi: 'ऐ अल्लाह! मुझे उन लोगों में हिदायत दे जिन्हें तूने हिदायत दी, मुझे आफ़ियत दे, और मेरा संरक्षक बन जा।',
      te: 'ఓ అల్లాహ్! నీవు సన్మార్గం చూపిన వారిలో నన్ను చేర్చు, నీవు ఆరోగ్యభద్రత ప్రసాదించిన వారిలో నన్ను ఉంచు మరియు నీ సంరక్షణలో నన్ను తీసుకో.',
    },
    audioUrls: ['https://www.hisnmuslim.com/audio/ar/116.mp3'],
  },
  {
    id: 'dua-after-salah',
    category: 'Wudu, Adhan & Salah Duas',
    title: 'After-Prayer Adhkar (Immediately After Salam)',
    reference: 'Sahih Muslim 591 · Hisn al-Muslim',
    repeatTarget: 3,
    arabic: 'أَسْتَغْفِرُ اللَّهَ (ثَلَاثًا) اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ',
    transliteration:
      'Astaghfirullaah (3x). Allaahumma Antas-Salaam wa minkas-salaam, tabaarakta yaa Dhal-Jalaali wal-Ikraam',
    translations: {
      en: 'I seek the forgiveness of Allah (3 times). O Allah, You are Peace and from You comes peace. Blessed are You, O Possessor of Majesty and Honor.',
      ur: 'میں اللہ سے معافی مانگتا ہوں (تین بار)۔ اے اللہ! تو سلامتی والا ہے اور تیری ہی طرف سے سلامتی ہے، تو بابرکت ہے اے عظمت و بزرگی والے۔',
      hi: 'मैं अल्लाह से क्षमा मांगता हूँ (तीन बार)। ऐ अल्लाह! तू शांति वाला है और तुझ ही से शांति है, तू बरकत वाला है ऐ महिमा और सम्मान के स्वामी।',
      te: 'నేను అల్లాహ్ క్షమాపణ కోరుతున్నాను (3 సార్లు). ఓ అల్లాహ్! నీవు శాంతి స్వరూపుడవు, నీ నుండే శాంతి కలుగుతుంది. ఓ ఘనత మరియు గౌరవ అధిపతీ, నీవు శుభప్రదుడవు.',
    },
    audioUrls: ['https://www.hisnmuslim.com/audio/ar/66.mp3'],
  },

  // 3. Student, Knowledge & Exam Duas
  {
    id: 'dua-increase-knowledge',
    category: 'Student, Knowledge & Exam Duas',
    title: 'Before Studying (Increase in Knowledge)',
    reference: 'Quran — Surah Ta-Ha 20:114',
    arabic: 'رَّبِّ زِدْنِي عِلْمًا',
    transliteration: 'Rabbi zidnee ‘ilmaa',
    translations: {
      en: 'My Lord, increase me in knowledge.',
      ur: 'اے میرے رب! میرے علم میں اضافہ فرما۔',
      hi: 'ऐ मेरे रब! मेरे ज्ञान में वृद्धि कर।',
      te: 'ఓ నా ప్రభూ! నా జ్ఞానాన్ని పెంచు.',
    },
    quranAyahs: [{ surah: 20, ayah: 114 }],
  },
  {
    id: 'dua-focus-clarity',
    category: 'Student, Knowledge & Exam Duas',
    title: 'For Clarity, Confidence & Smooth Speech (Exam Prep)',
    reference: 'Quran — Surah Ta-Ha 20:25–28',
    arabic: 'رَبِّ اشْرَحْ لِي صَدْرِي وَيَسِّرْ لِي أَمْرِي وَاحْلُلْ عُقْدَةً مِّن لِّسَانِي يَفْقَهُوا قَوْلِي',
    transliteration:
      'Rabbish-rah lee sadree wa yassir lee amree wahlul ‘uqdatam-mil-lisaanee yafqahoo qawlee',
    translations: {
      en: 'My Lord, expand for me my breast [with assurance], and ease for me my task, and untie the knot from my tongue that they may understand my speech.',
      ur: 'اے میرے رب! میرا سینہ کھول دے، میرا کام آسان فرما دے، اور میری زبان کی گرہ کھول دے تاکہ لوگ میری بات سمجھ سکیں۔',
      hi: 'ऐ मेरे रब! मेरा सीना खोल दे, मेरा काम आसान कर दे, और मेरी ज़बान की गांठ खोल दे ताकि लोग मेरी बात समझ सकें।',
      te: 'ఓ నా ప్రభూ! నా హృదయాన్ని విశాలపరుచు, నా పనిని సులభతరం చేయు, మరియు ప్రజలు నా మాటను అర్థం చేసుకునేలా నా నాలుక ముడిని విప్పు.',
    },
    quranAyahs: [
      { surah: 20, ayah: 25 },
      { surah: 20, ayah: 26 },
      { surah: 20, ayah: 27 },
      { surah: 20, ayah: 28 },
    ],
  },
  {
    id: 'dua-exam-ease',
    category: 'Student, Knowledge & Exam Duas',
    title: 'Overcoming Exam Anxiety & Difficult Questions',
    reference: 'Sahih Ibn Hibban 974 · Hisn al-Muslim',
    arabic: 'اللَّهُمَّ لَا سَهْلَ إِلَّا مَا جَعَلْتَهُ سَهْلًا، وَأَنْتَ تَجْعَلُ الْحَزْنَ إِذَا شِئْتَ سَهْلًا',
    transliteration:
      'Allaahumma laa sahla illaa maa ja‘altahu sahlaa, wa Anta taj‘alul-hazna idhaa shi’ta sahlaa',
    translations: {
      en: 'O Allah, there is no ease except in that which You have made easy, and You make the difficulty, if You wish, easy.',
      ur: 'اے اللہ! کوئی چیز آسان نہیں مگر جسے تو آسان کر دے، اور جب تو چاہے مشکل کو بھی آسان کر دیتا ہے۔',
      hi: 'ऐ अल्लाह! कोई काम आसान नहीं सिवाय उसके जिसे तू आसान कर दे, और जब तू चाहे तो कठिनाई को भी आसान बना देता है।',
      te: 'ఓ అల్లాహ్! నీవు సులభం చేసినదే తప్ప మరేదీ సులభం కాదు; నీవు తలుచుకుంటే కష్టమైనదాన్ని కూడా సులభం చేస్తావు.',
    },
    audioUrls: ['https://www.hisnmuslim.com/audio/ar/139.mp3'],
  },
  {
    id: 'dua-beneficial-knowledge',
    category: 'Student, Knowledge & Exam Duas',
    title: 'Morning Study Intention (Beneficial Knowledge)',
    reference: 'Sunan Ibn Majah 925 · Hisn al-Muslim',
    arabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا طَيِّبًا، وَعَمَلًا مُتَقَبَّلًا',
    transliteration:
      'Allaahumma innee as’aluka ‘ilman naafi‘an, wa rizqan tayyiban, wa ‘amalan mutaqabbalaa',
    translations: {
      en: 'O Allah, indeed I ask You for beneficial knowledge, pure lawful provision, and accepted deeds.',
      ur: 'اے اللہ! میں تجھ سے نفع بخش علم، پاکیزہ رزق اور مقبول عمل کا سوال کرتا ہوں۔',
      hi: 'ऐ अल्लाह! मैं तुझसे लाभदायक ज्ञान, पवित्र रोज़ी और स्वीकार किए जाने वाले कर्म मांगता हूँ।',
      te: 'ఓ అల్లాహ్! ఉపయోగకరమైన జ్ఞానాన్ని, పవిత్రమైన జీవనోపాధిని మరియు నీవు ఆమోదించే సత్కార్యాన్ని ప్రసాదించమని నిన్ను కోరుతున్నాను.',
    },
    audioUrls: ['https://www.hisnmuslim.com/audio/ar/95.mp3'],
  },

  // 4. Home, Sleep, Eating & Travel Duas
  {
    id: 'dua-wake-up',
    category: 'Home, Sleep, Eating & Travel Duas',
    title: 'Upon Waking Up',
    reference: 'Sahih al-Bukhari 6312 · Hisn al-Muslim',
    arabic: 'الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ',
    transliteration: 'Alhamdu lillaahil-lazee ahyaanaa ba‘da maa amaatanaa wa ilayhin-nushoor',
    translations: {
      en: 'All praise is for Allah who gave us life after having taken it from us, and unto Him is the resurrection.',
      ur: 'تمام تعریفیں اللہ کے لیے ہیں جس نے ہمیں موت (نیند) کے بعد زندگی عطا فرمائی اور اسی کی طرف لوٹ کر جانا ہے۔',
      hi: 'सारी तारीफ़ अल्लाह के लिए है जिसने हमें मृत्यु (नींद) के बाद जीवन दिया और उसी की ओर लौटकर जाना है।',
      te: 'మనకు మరణం (నిద్ర) తర్వాత మళ్లీ ప్రాణం పోసిన అల్లాహ్‌కే సమస్త స్తోత్రాలు; ఆయన వైపే మన పునరుత్థానం.',
    },
    audioUrls: ['https://www.hisnmuslim.com/audio/ar/1.mp3'],
  },
  {
    id: 'dua-before-sleep',
    category: 'Home, Sleep, Eating & Travel Duas',
    title: 'Before Going to Sleep',
    reference: 'Sahih al-Bukhari 6314 · Hisn al-Muslim',
    arabic: 'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا',
    transliteration: 'Bismika Allaahumma amootu wa ahyaa',
    translations: {
      en: 'In Your name, O Allah, I die and I live.',
      ur: 'اے اللہ! تیرے ہی نام کے ساتھ میں مرتا (سوتا) ہوں اور زندہ ہوتا ہوں۔',
      hi: 'ऐ अल्लाह! तेरे ही नाम के साथ मैं मरता (सोता) हूँ और जीवित होता हूँ।',
      te: 'ఓ అల్లాహ్! నీ నామంతోనే నేను నిద్రపోతున్నాను (మరణిస్తున్నాను) మరియు మేల్కొంటాను (జీవిస్తాను).',
    },
    audioUrls: ['https://www.hisnmuslim.com/audio/ar/105.mp3'],
  },
  {
    id: 'dua-before-eating',
    category: 'Home, Sleep, Eating & Travel Duas',
    title: 'Before & After Eating',
    reference: 'Sunan Abi Dawud 3767 · Hisn al-Muslim',
    arabic: 'بِسْمِ اللَّهِ · الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنِي هَذَا وَرَزَقَنِيهِ مِنْ غَيْرِ حَوْلٍ مِنِّي وَلَا قُوَّةٍ',
    transliteration: 'Bismillaah · Alhamdu lillaahil-ladhee at‘amanee haadhaa wa razaqaneehi min ghayri hawlin minnee wa laa quwwah',
    translations: {
      en: 'In the name of Allah (before eating) · Praise be to Allah who fed me this and provided it for me without any might or power from myself (after eating).',
      ur: 'اللہ کے نام سے · تمام تعریفیں اللہ کے لیے ہیں جس نے مجھے یہ کھلایا اور میری کسی طاقت و قوت کے بغیر مجھے عطا فرمایا۔',
      hi: 'अल्लाह के नाम से · सारी प्रशंसा अल्लाह के लिए है जिसने मुझे यह खिलाया और बिना मेरी किसी शक्ति के मुझे प्रदान किया।',
      te: 'అల్లాహ్ పేరుతో (తినే ముందు) · నా స్వశక్తి ఏమీ లేకుండానే నాకు ఈ ఆహారాన్ని ప్రసాదించిన అల్లాహ్‌కే సమస్త స్తోత్రాలు (తిన్న తర్వాత).',
    },
    audioUrls: [
      'https://www.hisnmuslim.com/audio/ar/12.mp3',
      'https://www.hisnmuslim.com/audio/ar/180.mp3',
    ],
  },
  {
    id: 'dua-leaving-home',
    category: 'Home, Sleep, Eating & Travel Duas',
    title: 'Leaving Home & Travel Protection',
    reference: 'Sunan Abi Dawud 5095 · Hisn al-Muslim',
    arabic: 'بِسْمِ اللَّهِ، تَوَكَّلْتُ عَلَى اللَّهِ، وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
    transliteration: 'Bismillaahi, tawakkaltu ‘alallaahi, wa laa hawla wa laa quwwata illaa billaah',
    translations: {
      en: 'In the name of Allah, I place my trust in Allah, and there is no might nor power except with Allah.',
      ur: 'اللہ کے نام سے، میں نے اللہ پر بھروسہ کیا، اور نیکی کرنے کی طاقت و قوت اللہ ہی کی توفیق سے ہے۔',
      hi: 'अल्लाह के नाम से, मैंने अल्लाह पर भरोसा किया, और शक्ति व सामर्थ्य केवल अल्लाह ही की ओर से है।',
      te: 'అల్లాహ్ పేరుతో, నేను అల్లాహ్‌పైనే నమ్మకం ఉంచాను; అల్లాహ్ సహాయం లేకుండా ఏ శక్తి గానీ, బలం గానీ లేదు.',
    },
    audioUrls: ['https://www.hisnmuslim.com/audio/ar/16.mp3'],
  },

  // 5. Parents, Family, Forgiveness (Istighfar) & Protection
  {
    id: 'dua-parents-mercy',
    category: 'Parents, Family, Forgiveness & Protection',
    title: 'Dua for Parents (Mercy & Gratitude)',
    reference: 'Quran — Surah Al-Isra 17:24',
    arabic: 'رَّبِّ ارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا',
    transliteration: 'Rabbir-hamhumaa kamaa rabbayaanee sagheeraa',
    translations: {
      en: 'My Lord, have mercy upon them [my parents] as they brought me up [when I was] small.',
      ur: 'اے میرے رب! ان دونوں (والدین) پر رحم فرما جیسا کہ انہوں نے بچپن میں میری پرورش کی۔',
      hi: 'ऐ मेरे रब! उन दोनों (माता-पिता) पर दया कर जैसा कि उन्होंने बचपन में मेरी परवरिश की।',
      te: 'ఓ నా ప్రభూ! నన్ను చిన్నతనంలో వారు (నా తల్లిదండ్రులు) పెంచినట్లుగా వారిపై కరుణ చూపు.',
    },
    quranAyahs: [{ surah: 17, ayah: 24 }],
  },
  {
    id: 'dua-family-joy',
    category: 'Parents, Family, Forgiveness & Protection',
    title: 'Dua for Righteous Family & Comfort of Eyes',
    reference: 'Quran — Surah Al-Furqan 25:74',
    arabic: 'رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ وَاجْعَلْنَا لِلْمُتَّقِينَ إِمَامًا',
    transliteration: 'Rabbanaa hab lanaa min azwaajinaa wa dhurriyyaatinaa qurrata a‘yunin waj‘alnaa lil-muttaqeena imaamaa',
    translations: {
      en: 'Our Lord, grant us from among our spouses and offspring comfort to our eyes and make us a leader [example] for the righteous.',
      ur: 'اے ہمارے رب! ہمیں ہماری بیویوں اور اولاد سے آنکھوں کی ٹھنڈک عطا فرما اور ہمیں پرہیزگاروں کا پیشوا بنا۔',
      hi: 'ऐ हमारे रब! हमें हमारी पत्नियों और संतानों से आँखों की ठंडक प्रदान कर और हमें परहेज़गारों का अगुआ बना।',
      te: 'ఓ మా ప్రభూ! మా జీవిత భాగస్వాముల మరియు సంతానం నుండి మాకు కళ్ళకు చల్లదనాన్ని ప్రసాదించు మరియు మమ్మల్ని దైవభీతి గలవారికి మార్గదర్శకులుగా చేయు.',
    },
    quranAyahs: [{ surah: 25, ayah: 74 }],
  },
  {
    id: 'dua-sayyidul-istighfar',
    category: 'Parents, Family, Forgiveness & Protection',
    title: 'Sayyidul Istighfar (Master Supplication for Forgiveness)',
    reference: 'Sahih al-Bukhari 6306 · Hisn al-Muslim',
    arabic: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي',
    transliteration: 'Allaahumma Anta Rabbee laa ilaaha illaa Anta, khalaqtanee wa ana ‘abduk, aboo’u laka bini‘matika ‘alayya wa aboo’u bidhanbee faghfir lee',
    translations: {
      en: 'O Allah, You are my Lord, none has the right to be worshipped except You. You created me and I am Your servant. I acknowledge Your favor upon me and acknowledge my sin, so forgive me.',
      ur: 'اے اللہ! تو میرا رب ہے تیرے سوا کوئی معبود نہیں، تو نے مجھے پیدا کیا اور میں تیرا بندہ ہوں، میں تیری نعمتوں اور اپنے گناہوں کا اقرار کرتا ہوں، پس مجھے بخش دے۔',
      hi: 'ऐ अल्लाह! तू मेरा रब है तेरे सिवा कोई माबूद नहीं, तूने मुझे पैदा किया और मैं तेरा बंदा हूँ, मैं तेरी नेमतों और अपने गुनाहों को स्वीकार करता हूँ, मुझे माफ़ कर दे।',
      te: 'ఓ అల్లాహ్! నీవే నా ప్రభువువు, నీవు తప్ప వేరే ఆరాధ్యుడు లేడు. నన్ను సృష్టించావు, నేను నీ దాసుడను. నీ అనుగ్రహాలను మరియు నా తప్పులను అంగీకరిస్తున్నాను, నన్ను క్షమించు.',
    },
    audioUrls: ['https://www.hisnmuslim.com/audio/ar/79.mp3'],
  },
  {
    id: 'dua-anxiety-protection',
    category: 'Parents, Family, Forgiveness & Protection',
    title: 'Relief from Worry, Anxiety & Laziness',
    reference: 'Sahih al-Bukhari 6369 · Hisn al-Muslim',
    arabic: 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ',
    transliteration: 'Allaahumma innee a‘oodhu bika minal-hammi wal-hazan, wal-‘ajzi wal-kasal',
    translations: {
      en: 'O Allah, I seek refuge in You from worry and grief, and from helplessness and laziness.',
      ur: 'اے اللہ! میں غم اور فکر سے، اور عاجزی اور سستی سے تیری پناہ مانگتا ہوں۔',
      hi: 'ऐ अल्लाह! मैं चिंता और दुख से, और कमज़ोरी व आलस्य से तेरी शरण मांगता हूँ।',
      te: 'ఓ అల్లాహ్! ఆందోళన మరియు దుఃఖం నుండి, నిస్సహాయత మరియు సోమరితనం నుండి నీ శరణు వేడుకుంటున్నాను.',
    },
    audioUrls: ['https://www.hisnmuslim.com/audio/ar/121.mp3'],
  },
];
