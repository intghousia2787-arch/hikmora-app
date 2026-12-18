import {
  DUA_CATEGORIES,
  getGlobalAyahNumber,
  HADITH_COLLECTION_IDS,
  HADITH_COLLECTION_META,
  QARI_RECITERS,
  QURAN_JUZ_INDEX,
  QURAN_SURAH_INDEX,
  resolveNawawiHadithAudioUrl,
  SEEDED_DUAS,
  SEEDED_HADITH_ENTRIES,
  SEEDED_QURAN_CHAPTERS,
  type CachedHadithCollection,
  type CachedSurahData,
  type DuaCategory,
  type DuaEntry,
  type HadithCategory,
  type HadithCollectionId,
  type HadithEntry,
  type HadithSectionMeta,
  type LibraryFontSize,
  type LibraryLanguage,
  type QuranVerse,
} from '../data/islamicLibrarySeed';

const DB_NAME = 'hikmora_offline_library_v1';
const DB_VERSION = 2;
const STORE_QURAN = 'quranChapters';
const STORE_HADITH = 'hadithCollections';
const STORE_DUAS = 'duasPacks';
const STORE_META = 'libraryMeta';
const AUDIO_CACHE_NAME = 'hikmora-quran-audio-v1';

const LS_PREFIX = 'hikmora_lib_';

export type MuftiVoiceId = 'Charon' | 'Fenrir' | 'Puck' | 'Kore' | 'Zephyr';

export interface LibraryPreferences {
  language: LibraryLanguage;
  showArabic: boolean;
  showTransliteration: boolean;
  showTranslation: boolean;
  fontSize: LibraryFontSize;
  selectedQari: string;
  muftiVoice?: MuftiVoiceId;
}

export interface LibraryBookmarksState {
  bookmarkedAyahs: string[]; // format: "surah:ayah" e.g. "2:255"
  favoriteDuas: string[];
}

export interface LastReadState {
  surahNumber: number;
  ayahNumber: number;
  juzNumber?: number;
  updatedAt: string;
}

export interface AudioCacheIndex {
  // qariId -> array of cached surah numbers
  byQari: Record<string, number[]>;
}

export interface LibraryStorageStats {
  cachedSurahCount: number;
  fullQuranReadyCount: number;
  cachedHadithIds: HadithCollectionId[];
  hadithTotalNarrations: number;
  extendedDuasCount: number;
  cachedAudioSurahsCount: number;
  estimatedUsageBytes: number | null;
  estimatedQuotaBytes: number | null;
}

export const DEFAULT_LIBRARY_PREFS: LibraryPreferences = {
  language: 'en',
  showArabic: true,
  showTransliteration: true,
  showTranslation: true,
  fontSize: 'md',
  selectedQari: QARI_RECITERS[0].id,
  muftiVoice: 'Charon',
};

const DEFAULT_BOOKMARKS: LibraryBookmarksState = {
  bookmarkedAyahs: ['1:1', '2:255', '94:5'],
  favoriteDuas: ['dua-increase-knowledge', 'dua-focus-clarity', 'dua-parents-mercy'],
};

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openLibraryDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_QURAN)) {
            db.createObjectStore(STORE_QURAN, { keyPath: 'surahNumber' });
          }
          if (!db.objectStoreNames.contains(STORE_HADITH)) {
            db.createObjectStore(STORE_HADITH, { keyPath: 'collectionId' });
          }
          if (!db.objectStoreNames.contains(STORE_DUAS)) {
            db.createObjectStore(STORE_DUAS, { keyPath: 'packId' });
          }
          if (!db.objectStoreNames.contains(STORE_META)) {
            db.createObjectStore(STORE_META, { keyPath: 'key' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return dbPromise;
}

async function idbGet<T>(storeName: string, key: IDBValidKey): Promise<T | null> {
  const db = await openLibraryDb();
  if (!db) {
    if (storeName === STORE_META) {
      try {
        const raw = localStorage.getItem(`${LS_PREFIX}${storeName}_${String(key)}`);
        return raw ? (JSON.parse(raw) as T) : null;
      } catch {
        return null;
      }
    }
    return null;
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut<T>(
  storeName: string,
  value: T,
  lsKey?: string
): Promise<void> {
  // Only mirror small metadata keys to localStorage to stay well below the 5MB quota
  if (lsKey && storeName === STORE_META) {
    try {
      localStorage.setItem(
        `${LS_PREFIX}${storeName}_${lsKey}`,
        JSON.stringify(value)
      );
    } catch {
      // Ignore quota errors in localStorage mirror
    }
  }
  const db = await openLibraryDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(value);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbGetAll<T>(storeName: string): Promise<T[]> {
  const db = await openLibraryDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve((req.result as T[]) || []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

async function idbGetAllKeys(storeName: string): Promise<string[]> {
  const db = await openLibraryDb();
  if (!db) {
    if (storeName === STORE_META) {
      const keys: string[] = [];
      const prefix = `${LS_PREFIX}${storeName}_`;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(prefix)) keys.push(k.slice(prefix.length));
      }
      return keys;
    }
    return [];
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAllKeys();
      req.onsuccess = () => resolve((req.result || []).map((k) => String(k)));
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

async function idbClearStore(storeName: string): Promise<void> {
  const db = await openLibraryDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function deriveHadithSections(entries: HadithEntry[]): HadithSectionMeta[] {
  const sectionMap = new Map<string, HadithSectionMeta>();
  for (const h of entries) {
    if (!h) continue;
    const secNum = h.sectionNumber || '1';
    const title = h.bookName || h.category || `Book ${secNum}`;
    const prev = sectionMap.get(secNum);
    if (prev) prev.count += 1;
    else sectionMap.set(secNum, { sectionNumber: secNum, title, count: 1 });
  }
  return Array.from(sectionMap.values());
}

function buildSeededHadithCollection(
  cid: HadithCollectionId
): CachedHadithCollection {
  const entries = SEEDED_HADITH_ENTRIES.filter((h) => h.collectionId === cid);
  return {
    collectionId: cid,
    isFullDownload: false,
    offlineReady: true,
    cachedAt: '2026-01-01T00:00:00.000Z',
    sourceNote: `Pre-cached Offline Seed · ${HADITH_COLLECTION_META[cid].name}`,
    hasRegionalTranslation: true,
    sections: deriveHadithSections(entries),
    entries,
  };
}

/**
 * Ensures seeded Surahs and all 8 Hadith collections have instant offline starter content.
 */
export async function initializeOfflineLibrarySeeds(): Promise<void> {
  const existingSurahs = new Set(await idbGetAllKeys(STORE_QURAN));
  for (const surahNumStr of Object.keys(SEEDED_QURAN_CHAPTERS)) {
    const num = Number(surahNumStr);
    if (!existingSurahs.has(String(num))) {
      await idbPut(STORE_QURAN, SEEDED_QURAN_CHAPTERS[num]);
    } else if (num === 114) {
      const cached114 = await idbGet<CachedSurahData>(STORE_QURAN, 114);
      const hasTypo = cached114?.verses?.some(
        (v) => v.numberInSurah === 4 && v.translations?.hi?.includes('شر')
      );
      if (cached114 && hasTypo) {
        const fixed: CachedSurahData = {
          ...cached114,
          verses: cached114.verses.map((v) =>
            v.numberInSurah === 4
              ? {
                  ...v,
                  translations: {
                    ...v.translations,
                    hi: v.translations.hi.replace(/شر/g, 'शर'),
                  },
                }
              : v
          ),
        };
        await idbPut(STORE_QURAN, fixed);
      }
    }
  }

  const existingHadith = new Set(await idbGetAllKeys(STORE_HADITH));
  for (const cid of HADITH_COLLECTION_IDS) {
    if (!existingHadith.has(cid)) {
      await idbPut(STORE_HADITH, buildSeededHadithCollection(cid));
    }
  }
}

export async function getCachedSurah(
  surahNumber: number
): Promise<CachedSurahData | null> {
  const cached = await idbGet<CachedSurahData>(STORE_QURAN, surahNumber);
  if (cached) {
    return {
      ...cached,
      verses: Array.isArray(cached.verses) ? cached.verses : [],
    };
  }
  return SEEDED_QURAN_CHAPTERS[surahNumber] ?? null;
}

export async function getOfflineSurahNumbers(): Promise<number[]> {
  const all = await idbGetAll<CachedSurahData>(STORE_QURAN);
  const nums = new Set<number>();
  for (const item of all) {
    if (!item.isPartialSeed && item.surahNumber >= 1 && item.surahNumber <= 114) {
      nums.add(item.surahNumber);
    }
  }
  for (const [k, v] of Object.entries(SEEDED_QURAN_CHAPTERS)) {
    if (!v.isPartialSeed) nums.add(Number(k));
  }
  return Array.from(nums).sort((a, b) => a - b);
}

/**
 * Downloads a single full Surah (Arabic + Transliteration + EN + UR + HI + TE)
 */
export async function downloadSurahForOffline(
  surahNumber: number,
  signal?: AbortSignal
): Promise<{ data: CachedSurahData; syncedOnline: boolean; message: string }> {
  const existing = await getCachedSurah(surahNumber);

  try {
    const [alquranRes, teluguRes] = await Promise.all([
      fetch(
        `https://api.alquran.cloud/v1/surah/${surahNumber}/editions/quran-uthmani,en.transliteration,en.sahih,ur.jalandhry,hi.hindi`,
        { signal }
      ),
      fetch(
        `https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/tel-abdulraheemmoha/${surahNumber}.json`,
        { signal }
      ).catch(() => null),
    ]);

    if (!alquranRes.ok) {
      throw new Error(`Quran sync returned status ${alquranRes.status}`);
    }

    const alquranJson = (await alquranRes.json()) as {
      data?: Array<{
        edition?: { identifier?: string };
        ayahs?: Array<{
          number?: number;
          numberInSurah: number;
          juz?: number;
          text: string;
        }>;
      }>;
    };

    const editions = alquranJson.data || [];
    const arEdition =
      editions.find((e) => e.edition?.identifier === 'quran-uthmani') ||
      editions[0];
    const trEdition =
      editions.find((e) => e.edition?.identifier === 'en.transliteration') ||
      editions[1];
    const enEdition =
      editions.find((e) => e.edition?.identifier === 'en.sahih') || editions[2];
    const urEdition =
      editions.find((e) => e.edition?.identifier === 'ur.jalandhry') ||
      editions[3];
    const hiEdition =
      editions.find((e) => e.edition?.identifier === 'hi.hindi') || editions[4];

    const teluguMap = new Map<number, string>();
    if (teluguRes && teluguRes.ok) {
      const teJson = (await teluguRes.json()) as {
        chapter?: Array<{ verse: number; text: string }>;
      };
      for (const item of teJson.chapter || []) {
        teluguMap.set(item.verse, item.text);
      }
    }

    const arAyahs = arEdition?.ayahs || [];
    if (arAyahs.length === 0) {
      throw new Error('No verses returned for this Surah.');
    }

    const existingVerseMap = new Map<number, QuranVerse>();
    for (const v of existing?.verses || []) {
      existingVerseMap.set(v.numberInSurah, v);
    }

    const verses: QuranVerse[] = arAyahs.map((a, idx) => {
      const num = a.numberInSurah;
      const seededV = existingVerseMap.get(num);
      return {
        numberInSurah: num,
        globalNumber: a.number || getGlobalAyahNumber(surahNumber, num),
        juzNumber: a.juz,
        arabic: a.text.replace(/^\uFEFF/, '').trim(),
        transliteration:
          trEdition?.ayahs?.[idx]?.text?.trim() || seededV?.transliteration || '',
        translations: {
          en: enEdition?.ayahs?.[idx]?.text?.trim() || seededV?.translations.en || '',
          ur: urEdition?.ayahs?.[idx]?.text?.trim() || seededV?.translations.ur || '',
          hi: hiEdition?.ayahs?.[idx]?.text?.trim() || seededV?.translations.hi || '',
          te:
            teluguMap.get(num)?.trim() ||
            seededV?.translations.te ||
            enEdition?.ayahs?.[idx]?.text?.trim() ||
            '',
        },
      };
    });

    const cached: CachedSurahData = {
      surahNumber,
      isPartialSeed: false,
      offlineReady: true,
      cachedAt: new Date().toISOString(),
      sourceNote:
        teluguMap.size > 0
          ? 'Offline Ready · Arabic, Transliteration, EN, UR, HI & TE'
          : 'Offline Ready · Arabic, Transliteration, EN, UR & HI',
      verses,
    };

    await idbPut(STORE_QURAN, cached);
    return {
      data: cached,
      syncedOnline: true,
      message: `Surah #${surahNumber} cached for offline reading (${verses.length} ayahs).`,
    };
  } catch (err) {
    if (signal?.aborted) throw err;
    if (existing) {
      return {
        data: existing,
        syncedOnline: false,
        message: 'Offline or network busy — showing cached offline version.',
      };
    }
    throw new Error(
      'Unable to download this Surah right now. Check your internet connection or read pre-cached Surahs.'
    );
  }
}

interface AlQuranFullEditionSurah {
  number: number;
  ayahs: Array<{
    number: number;
    numberInSurah: number;
    juz?: number;
    text: string;
  }>;
}

/**
 * Downloads ALL 114 Surahs (6,236 Ayahs) in parallel edition batches into IndexedDB
 * for 100% offline Quran browsing by Surah or Juz.
 */
export async function downloadCompleteQuranForOffline(
  onProgress?: (completed: number, total: number, label: string) => void,
  signal?: AbortSignal
): Promise<{ totalSurahs: number; message: string }> {
  onProgress?.(2, 114, 'Fetching Arabic, Transliteration & English editions...');

  const fetchEdition = async (edition: string): Promise<AlQuranFullEditionSurah[]> => {
    const res = await fetch(`https://api.alquran.cloud/v1/quran/${edition}`, {
      signal,
    });
    if (!res.ok) throw new Error(`Failed loading Quran edition ${edition}`);
    const json = (await res.json()) as {
      data?: { surahs?: AlQuranFullEditionSurah[] };
    };
    return json.data?.surahs || [];
  };

  try {
    const [arSurahs, trSurahs, enSurahs] = await Promise.all([
      fetchEdition('quran-uthmani'),
      fetchEdition('en.transliteration'),
      fetchEdition('en.sahih'),
    ]);

    onProgress?.(25, 114, 'Fetching Urdu, Hindi & Telugu editions...');

    const [urSurahs, hiSurahs, teluguRes] = await Promise.all([
      fetchEdition('ur.jalandhry').catch(() => [] as AlQuranFullEditionSurah[]),
      fetchEdition('hi.hindi').catch(() => [] as AlQuranFullEditionSurah[]),
      fetch(
        'https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/tel-abdulraheemmoha.min.json',
        { signal }
      ).catch(() => null),
    ]);

    const teluguLookup = new Map<string, string>();
    if (teluguRes && teluguRes.ok) {
      const teJson = (await teluguRes.json()) as {
        quran?: Array<{ chapter: number; verse: number; text: string }>;
      };
      for (const item of teJson.quran || []) {
        teluguLookup.set(`${item.chapter}:${item.verse}`, item.text);
      }
    }

    const total = Math.min(114, arSurahs.length);
    for (let i = 0; i < total; i++) {
      if (signal?.aborted) throw new Error('Download cancelled');
      const arS = arSurahs[i];
      const surahNumber = arS.number;
      const trS = trSurahs[i];
      const enS = enSurahs[i];
      const urS = urSurahs[i];
      const hiS = hiSurahs[i];
      const seeded = SEEDED_QURAN_CHAPTERS[surahNumber];

      const verses: QuranVerse[] = arS.ayahs.map((a, idx) => {
        const num = a.numberInSurah;
        const seededV = seeded?.verses.find((v) => v.numberInSurah === num);
        const teText = teluguLookup.get(`${surahNumber}:${num}`);
        return {
          numberInSurah: num,
          globalNumber: a.number || getGlobalAyahNumber(surahNumber, num),
          juzNumber: a.juz,
          arabic: a.text.replace(/^\uFEFF/, '').trim(),
          transliteration:
            trS?.ayahs?.[idx]?.text?.trim() || seededV?.transliteration || '',
          translations: {
            en: enS?.ayahs?.[idx]?.text?.trim() || seededV?.translations.en || '',
            ur: urS?.ayahs?.[idx]?.text?.trim() || seededV?.translations.ur || '',
            hi: hiS?.ayahs?.[idx]?.text?.trim() || seededV?.translations.hi || '',
            te:
              teText?.trim() ||
              seededV?.translations.te ||
              enS?.ayahs?.[idx]?.text?.trim() ||
              '',
          },
        };
      });

      const cached: CachedSurahData = {
        surahNumber,
        isPartialSeed: false,
        offlineReady: true,
        cachedAt: new Date().toISOString(),
        sourceNote: 'Complete Quran Offline Pack · Arabic, Translit, EN, UR, HI, TE',
        verses,
      };
      await idbPut(STORE_QURAN, cached);

      if (i % 6 === 0 || i === total - 1) {
        onProgress?.(
          i + 1,
          114,
          `Saved Surah ${surahNumber}/114 (${QURAN_SURAH_INDEX[surahNumber - 1]?.nameEnglish || ''})`
        );
      }
    }

    return {
      totalSurahs: total,
      message: `All ${total} Surahs saved to IndexedDB for 100% offline reading.`,
    };
  } catch (err) {
    if (signal?.aborted) throw new Error('Download cancelled by user.');
    throw err instanceof Error
      ? err
      : new Error('Unable to download Complete Quran right now.');
  }
}

/**
 * Gathers all verses within a Juz (1–30) from cached IndexedDB Surahs,
 * downloading any missing Surahs in that Juz if online.
 */
export async function getJuzVerses(
  juzNumber: number,
  autoFetchMissing = false
): Promise<{
  verses: Array<QuranVerse & { surahNumber: number; surahNameEnglish: string; surahNameArabic: string }>;
  missingSurahs: number[];
}> {
  const juz = QURAN_JUZ_INDEX.find((j) => j.number === juzNumber);
  if (!juz) return { verses: [], missingSurahs: [] };

  const out: Array<
    QuranVerse & {
      surahNumber: number;
      surahNameEnglish: string;
      surahNameArabic: string;
    }
  > = [];
  const missingSurahs: number[] = [];

  for (let s = juz.startSurah; s <= juz.endSurah; s++) {
    let surahData = await getCachedSurah(s);
    if ((!surahData || surahData.isPartialSeed) && autoFetchMissing) {
      try {
        const res = await downloadSurahForOffline(s);
        surahData = res.data;
      } catch {
        // Keep whatever cached/partial data exists
      }
    }
    if (!surahData || surahData.isPartialSeed) {
      missingSurahs.push(s);
    }
    if (!surahData) continue;

    const meta = QURAN_SURAH_INDEX[s - 1];
    for (const v of surahData.verses) {
      if (s === juz.startSurah && v.numberInSurah < juz.startAyah) continue;
      if (s === juz.endSurah && v.numberInSurah > juz.endAyah) continue;
      out.push({
        ...v,
        surahNumber: s,
        surahNameEnglish: meta?.nameEnglish || `Surah ${s}`,
        surahNameArabic: meta?.nameArabic || '',
      });
    }
  }

  return { verses: out, missingSurahs };
}

function classifyHadithTopic(text: string): HadithCategory {
  const lower = text.toLowerCase();
  if (
    lower.includes('prayer') ||
    lower.includes('salah') ||
    lower.includes('salat') ||
    lower.includes('ablution') ||
    lower.includes('wudu') ||
    lower.includes('mosque') ||
    lower.includes('masjid')
  ) {
    return 'Salah';
  }
  if (
    lower.includes('knowledge') ||
    lower.includes('learn') ||
    lower.includes('scholar') ||
    lower.includes('quran') ||
    lower.includes('wisdom') ||
    lower.includes('teach')
  ) {
    return 'Seeking Knowledge';
  }
  if (
    lower.includes('mother') ||
    lower.includes('father') ||
    lower.includes('parent') ||
    lower.includes('elder') ||
    lower.includes('kinship')
  ) {
    return 'Parents';
  }
  if (
    lower.includes('truth') ||
    lower.includes('honest') ||
    lower.includes('trust') ||
    lower.includes('promise') ||
    lower.includes('lie')
  ) {
    return 'Honesty';
  }
  if (
    lower.includes('patient') ||
    lower.includes('patience') ||
    lower.includes('sabr') ||
    lower.includes('anger') ||
    lower.includes('trial') ||
    lower.includes('hardship')
  ) {
    return 'Patience';
  }
  return 'Good Character';
}

export async function getCachedHadithCollection(
  collectionId: HadithCollectionId
): Promise<CachedHadithCollection> {
  const cached = await idbGet<CachedHadithCollection>(
    STORE_HADITH,
    collectionId
  );
  const rawEntries = Array.isArray(cached?.entries) ? cached.entries : [];
  if (cached && rawEntries.length > 0) {
    const seededAudioById = new Map<string, string>();
    for (const s of SEEDED_HADITH_ENTRIES) {
      if (s.audioUrl) seededAudioById.set(s.id, s.audioUrl);
    }

    let audioUpdated = false;
    const entries = rawEntries.map((entry) => {
      if (!entry || entry.audioUrl) return entry;
      const seededUrl = seededAudioById.get(entry.id);
      const nawawiUrl =
        collectionId === 'nawawi'
          ? resolveNawawiHadithAudioUrl(entry.hadithNumber)
          : undefined;
      const resolved = seededUrl || nawawiUrl;
      if (resolved) {
        audioUpdated = true;
        return { ...entry, audioUrl: resolved };
      }
      return entry;
    });

    const hasValidSections = Array.isArray(cached.sections);
    const sections = hasValidSections
      ? cached.sections
      : deriveHadithSections(entries);
    const normalized: CachedHadithCollection = {
      ...cached,
      entries,
      sections,
    };
    if (!hasValidSections || audioUpdated) {
      void idbPut(STORE_HADITH, normalized);
    }
    return normalized;
  }
  return buildSeededHadithCollection(collectionId);
}

export async function getOfflineHadithCollectionIds(): Promise<
  HadithCollectionId[]
> {
  const all = await idbGetAll<CachedHadithCollection>(STORE_HADITH);
  const fullSet = new Set<HadithCollectionId>();
  for (const item of all) {
    if (item.isFullDownload && HADITH_COLLECTION_IDS.includes(item.collectionId)) {
      fullSet.add(item.collectionId);
    }
  }
  return Array.from(fullSet);
}

interface FawazHadithBookJson {
  metadata?: {
    name?: string;
    sections?: Record<string, string>;
  };
  hadiths?: Array<{
    hadithnumber: number;
    arabicnumber?: number;
    text: string;
    grades?: Array<{ grade?: string }>;
    reference?: { book?: number; hadith?: number };
  }>;
}

let editionsRegistryCache: Record<string, unknown> | null = null;

async function resolveHadithEditionUrls(
  collectionId: HadithCollectionId
): Promise<{ engUrl: string; araUrl: string; urdUrl: string | null }> {
  const base = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions';
  if (!editionsRegistryCache) {
    try {
      const res = await fetch(
        'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions.json'
      );
      if (res.ok) {
        editionsRegistryCache = (await res.json()) as Record<string, unknown>;
      }
    } catch {
      // Fallback to direct conventions
    }
  }

  const bookData = editionsRegistryCache?.[collectionId] as
    | { collection?: Array<{ name?: string; linkmin?: string; link?: string }> }
    | undefined;

  const findUrl = (langPrefix: string, fallbackName: string): string => {
    const found = bookData?.collection?.find((c) =>
      c.name?.startsWith(`${langPrefix}-`)
    );
    if (found?.linkmin) return found.linkmin;
    if (found?.link) return found.link;
    return `${base}/${fallbackName}.min.json`;
  };

  const engUrl = findUrl('eng', `eng-${collectionId}`);
  const araUrl = findUrl('ara', `ara-${collectionId}`);
  const hasUrd = bookData?.collection?.some((c) => c.name?.startsWith('urd-'));
  const urdUrl =
    hasUrd || collectionId !== 'nawawi'
      ? findUrl('urd', `urd-${collectionId}`)
      : null;

  return { engUrl, araUrl, urdUrl };
}

/**
 * Downloads a complete Hadith book (all narrations + Kitab/chapter metadata)
 * into IndexedDB from fawazahmed0/hadith-api CDN.
 */
export async function downloadHadithCollectionForOffline(
  collectionId: HadithCollectionId,
  onProgress?: (pct: number, label: string) => void
): Promise<{
  data: CachedHadithCollection;
  syncedOnline: boolean;
  message: string;
}> {
  const existing = await getCachedHadithCollection(collectionId);
  const seededForCol = SEEDED_HADITH_ENTRIES.filter(
    (h) => h.collectionId === collectionId
  );

  try {
    onProgress?.(10, `Resolving ${HADITH_COLLECTION_META[collectionId].name} editions...`);
    const { engUrl, araUrl, urdUrl } =
      await resolveHadithEditionUrls(collectionId);

    onProgress?.(35, 'Downloading Arabic, English & Urdu narrations...');
    const [engRes, araRes, urdRes] = await Promise.all([
      fetch(engUrl),
      fetch(araUrl).catch(() => null),
      urdUrl ? fetch(urdUrl).catch(() => null) : Promise.resolve(null),
    ]);

    if (!engRes.ok) {
      throw new Error(`Hadith sync returned status ${engRes.status}`);
    }

    onProgress?.(65, 'Indexing chapters (Kitab) & saving to IndexedDB...');
    const engJson = (await engRes.json()) as FawazHadithBookJson;
    const araJson =
      araRes && araRes.ok
        ? ((await araRes.json()) as FawazHadithBookJson)
        : null;
    const urdJson =
      urdRes && urdRes.ok
        ? ((await urdRes.json()) as FawazHadithBookJson)
        : null;

    const araByNum = new Map<number, string>();
    for (const h of araJson?.hadiths || []) {
      if (h.text) araByNum.set(h.hadithnumber, h.text);
    }
    const urdByNum = new Map<number, string>();
    for (const h of urdJson?.hadiths || []) {
      if (h.text) urdByNum.set(h.hadithnumber, h.text);
    }

    const sectionsRecord = engJson.metadata?.sections || {};
    const sectionCounts = new Map<string, number>();

    const seededIds = new Set(
      seededForCol.map((s) => `${s.collectionId}-${s.hadithNumber}`)
    );
    const remoteEntries: HadithEntry[] = [];

    for (const item of engJson.hadiths || []) {
      const cleanText = item.text?.trim();
      if (!cleanText) continue;

      const numStr = String(item.hadithnumber);
      const id = `${collectionId}-${numStr}`;
      const secNum = String(item.reference?.book ?? 1);
      const bookName =
        sectionsRecord[secNum] ||
        (collectionId === 'nawawi' ? '40 Hadith Nawawi' : `Book ${secNum}`);

      sectionCounts.set(secNum, (sectionCounts.get(secNum) || 0) + 1);

      if (seededIds.has(id)) continue;

      const urText = urdByNum.get(item.hadithnumber);
      const nawawiAudio =
        collectionId === 'nawawi'
          ? resolveNawawiHadithAudioUrl(item.hadithnumber)
          : undefined;
      remoteEntries.push({
        id,
        collectionId,
        collectionName: HADITH_COLLECTION_META[collectionId].name,
        hadithNumber: numStr,
        sectionNumber: secNum,
        bookName,
        category: classifyHadithTopic(`${bookName} ${cleanText}`),
        narrator: HADITH_COLLECTION_META[collectionId].name,
        grade: item.grades?.[0]?.grade || 'Sahih / Authenticated',
        arabic: araByNum.get(item.hadithnumber) || '',
        translations: {
          en: cleanText,
          ...(urText ? { ur: urText.trim() } : {}),
        },
        ...(nawawiAudio ? { audioUrl: nawawiAudio } : {}),
      });
    }

    const mergedEntries = [...seededForCol, ...remoteEntries];
    const parsedSections: HadithSectionMeta[] = Object.entries(sectionsRecord)
      .filter(([secNum, title]) => Boolean(title) && secNum !== '0')
      .map(([secNum, title]) => ({
        sectionNumber: secNum,
        title,
        count: sectionCounts.get(secNum) || 0,
      }))
      .filter((s) => s.count > 0);
    const sections =
      parsedSections.length > 0
        ? parsedSections
        : deriveHadithSections(mergedEntries);

    const merged: CachedHadithCollection = {
      collectionId,
      isFullDownload: true,
      offlineReady: true,
      cachedAt: new Date().toISOString(),
      hasRegionalTranslation: urdByNum.size > 0,
      sourceNote: `Complete Offline Book · ${mergedEntries.length.toLocaleString()} narrations (${sections.length || 1} Books)`,
      sections,
      entries: mergedEntries,
    };

    await idbPut(STORE_HADITH, merged);
    onProgress?.(100, 'Complete!');
    return {
      data: merged,
      syncedOnline: true,
      message: `${HADITH_COLLECTION_META[collectionId].name} downloaded (${merged.entries.length.toLocaleString()} narrations cached offline).`,
    };
  } catch {
    return {
      data: existing,
      syncedOnline: false,
      message: 'Offline or network busy — showing cached offline narrations.',
    };
  }
}

function mapHisnCategoryToBucket(rawTitle: string): DuaCategory {
  const t = rawTitle.toLowerCase();
  if (
    t.includes('morning') ||
    t.includes('evening') ||
    t.includes('remembrance')
  ) {
    return 'Morning & Evening Adhkar';
  }
  if (
    t.includes('prayer') ||
    t.includes('ablution') ||
    t.includes('adhan') ||
    t.includes('mosque') ||
    t.includes('tasleem') ||
    t.includes('rukoo') ||
    t.includes('prostration') ||
    t.includes('qunoot')
  ) {
    return 'Wudu, Adhan & Salah Duas';
  }
  if (
    t.includes('knowledge') ||
    t.includes('difficulty') ||
    t.includes('study') ||
    t.includes('anxiety') ||
    t.includes('distress')
  ) {
    return 'Student, Knowledge & Exam Duas';
  }
  if (
    t.includes('sleep') ||
    t.includes('waking') ||
    t.includes('eat') ||
    t.includes('drink') ||
    t.includes('home') ||
    t.includes('travel') ||
    t.includes('garment')
  ) {
    return 'Home, Sleep, Eating & Travel Duas';
  }
  return 'Parents, Family, Forgiveness & Protection';
}

function detectRepeatTarget(text: string): number | undefined {
  const lower = text.toLowerCase();
  if (lower.includes('hundred times') || lower.includes('100 times')) return 100;
  if (lower.includes('thirty-three') || lower.includes('33 times')) return 33;
  if (lower.includes('three times') || lower.includes('3 times')) return 3;
  return undefined;
}

interface StoredDuasPack {
  packId: string;
  version?: number;
  cachedAt: string;
  entries: DuaEntry[];
}

function normalizeHttpsAudioUrl(raw?: string): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('https://')) return trimmed;
  if (trimmed.startsWith('http://')) return `https://${trimmed.slice(7)}`;
  return null;
}

export async function getExtendedDuas(): Promise<DuaEntry[]> {
  const pack = await idbGet<StoredDuasPack>(STORE_DUAS, 'hisn_extended');
  return pack?.entries || [];
}

/**
 * Returns true if a cached Hisn pack exists from before Qari audio URLs were persisted.
 */
export async function extendedDuasNeedAudioUpgrade(): Promise<boolean> {
  const pack = await idbGet<StoredDuasPack>(STORE_DUAS, 'hisn_extended');
  if (!pack || !Array.isArray(pack.entries) || pack.entries.length === 0) {
    return false;
  }
  return (pack.version ?? 1) < 2 || !pack.entries.some((e) => e.audioUrls && e.audioUrls.length > 0);
}

/**
 * Downloads the complete Hisn al-Muslim supplications pack (with server proxy fallback)
 * including authentic Arabic Qari MP3 URLs, and persists it into IndexedDB for offline access.
 */
export async function downloadExtendedDuasForOffline(): Promise<{
  entries: DuaEntry[];
  syncedOnline: boolean;
  message: string;
}> {
  const existing = await getExtendedDuas();
  try {
    let rawJson: unknown = null;
    try {
      const cdnRes = await fetch(
        'https://cdn.jsdelivr.net/gh/wafaaelmaandy/Hisn-Muslim-Json@master/husn_en.json'
      );
      if (cdnRes.ok) {
        const rawText = (await cdnRes.text()).replace(/^\uFEFF/, '');
        rawJson = JSON.parse(rawText);
      }
    } catch {
      // Fall back to server proxy
    }

    if (!rawJson) {
      const proxyRes = await fetch('/api/library/hisn-duas');
      if (proxyRes.ok) {
        const rawText = (await proxyRes.text()).replace(/^\uFEFF/, '');
        rawJson = JSON.parse(rawText);
      }
    }

    if (!rawJson || typeof rawJson !== 'object') {
      throw new Error('Could not parse Hisn al-Muslim data');
    }

    const seededTitles = new Set(
      SEEDED_DUAS.map((d) => d.title.toLowerCase().slice(0, 18))
    );
    const parsed: DuaEntry[] = [];
    const root = rawJson as {
      English?: Array<{
        TITLE?: string;
        AUDIO_URL?: string;
        TEXT?: Array<{
          ARABIC_TEXT?: string;
          LANGUAGE_ARABIC_TRANSLATED_TEXT?: string;
          TRANSLATED_TEXT?: string;
          REPEAT?: number;
          AUDIO?: string;
        }>;
      }>;
    };

    const chapters = Array.isArray(root.English) ? root.English : [];
    for (let cIdx = 0; cIdx < chapters.length; cIdx++) {
      const ch = chapters[cIdx];
      const title = (ch.TITLE || '').trim();
      if (!title) continue;
      const bucket = mapHisnCategoryToBucket(title);
      const chapterAudio = normalizeHttpsAudioUrl(ch.AUDIO_URL);
      const items = Array.isArray(ch.TEXT) ? ch.TEXT : [];

      for (let dIdx = 0; dIdx < items.length; dIdx++) {
        const item = items[dIdx];
        const arabic = (item.ARABIC_TEXT || '').trim();
        const en = (item.TRANSLATED_TEXT || '').trim();
        const translit = (item.LANGUAGE_ARABIC_TRANSLATED_TEXT || '').trim();
        if (!arabic && !en) continue;
        if (seededTitles.has(title.toLowerCase().slice(0, 18))) continue;

        const itemAudio = normalizeHttpsAudioUrl(item.AUDIO) || chapterAudio;

        parsed.push({
          id: `hisn-${cIdx}-${dIdx}`,
          category: bucket,
          title: items.length > 1 ? `${title} (${dIdx + 1})` : title,
          reference: 'Hisn al-Muslim (Fortress of the Muslim)',
          repeatTarget:
            typeof item.REPEAT === 'number' && item.REPEAT > 1
              ? item.REPEAT
              : detectRepeatTarget(en),
          arabic,
          transliteration: translit,
          translations: { en: en || translit },
          ...(itemAudio ? { audioUrls: [itemAudio] } : {}),
        });
      }
    }

    if (parsed.length === 0) {
      throw new Error('No additional Hisn entries found');
    }

    await idbPut<StoredDuasPack>(STORE_DUAS, {
      packId: 'hisn_extended',
      version: 2,
      cachedAt: new Date().toISOString(),
      entries: parsed,
    });

    return {
      entries: parsed,
      syncedOnline: true,
      message: `Hisn al-Muslim pack cached (${parsed.length} supplications with Arabic Qari audio).`,
    };
  } catch {
    return {
      entries: existing,
      syncedOnline: false,
      message:
        existing.length > 0
          ? 'Offline — showing cached Hisn al-Muslim pack.'
          : 'Could not sync extended Duas while offline. Core 20+ multilingual Duas remain ready.',
    };
  }
}

// ================= MULTI-QARI AUDIO & OFFLINE AUDIO CACHE =================

export function resolveAyahAudioUrl(
  qariId: string,
  globalAyahNumber: number
): string {
  const qari = QARI_RECITERS.find((q) => q.id === qariId) || QARI_RECITERS[0];
  return `https://cdn.islamic.network/quran/audio/${qari.bitrate}/${qari.id}/${globalAyahNumber}.mp3`;
}

export async function getPlayableMediaUrl(
  rawUrl: string
): Promise<{ src: string; isObjectUrl: boolean; cachedOffline: boolean }> {
  const url = normalizeHttpsAudioUrl(rawUrl) || rawUrl;
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(AUDIO_CACHE_NAME);
      const match = await cache.match(url);
      if (match) {
        const blob = await match.blob();
        return {
          src: URL.createObjectURL(blob),
          isObjectUrl: true,
          cachedOffline: true,
        };
      }
      // Best-effort background cache so repeat listens work offline without delaying start
      if (typeof navigator === 'undefined' || navigator.onLine) {
        void fetch(url, { mode: 'cors' })
          .then((res) => {
            if (res.ok) return cache.put(url, res);
            return undefined;
          })
          .catch(() => undefined);
      }
    } catch {
      // Fallback to direct streaming URL
    }
  }
  return { src: url, isObjectUrl: false, cachedOffline: false };
}

export async function getPlayableAudioSrc(
  qariId: string,
  globalAyahNumber: number
): Promise<{ src: string; isObjectUrl: boolean; cachedOffline: boolean }> {
  const url = resolveAyahAudioUrl(qariId, globalAyahNumber);
  return getPlayableMediaUrl(url);
}

export async function getAudioCacheIndex(): Promise<AudioCacheIndex> {
  const saved = await idbGet<{ key: string } & AudioCacheIndex>(
    STORE_META,
    'audioCacheIndex'
  );
  if (!saved || !saved.byQari) return { byQari: {} };
  return { byQari: saved.byQari };
}

export async function getCachedAudioSurahs(qariId: string): Promise<number[]> {
  const idx = await getAudioCacheIndex();
  return idx.byQari[qariId] || [];
}

/**
 * Caches every Ayah MP3 of a Surah for the chosen Qari into Browser Cache Storage (`hikmora-quran-audio-v1`).
 */
export async function downloadSurahAudioForOffline(
  surahNumber: number,
  qariId: string,
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal
): Promise<{ cachedCount: number; message: string }> {
  if (typeof caches === 'undefined') {
    throw new Error('Offline audio cache is not supported in this browser.');
  }
  const surah = QURAN_SURAH_INDEX.find((s) => s.number === surahNumber);
  if (!surah) throw new Error('Invalid Surah number.');

  const cache = await caches.open(AUDIO_CACHE_NAME);
  const total = surah.ayahCount;
  let cachedCount = 0;

  // Fetch 4 ayahs concurrently for fast caching
  const concurrency = 4;
  for (let start = 1; start <= total; start += concurrency) {
    if (signal?.aborted) throw new Error('Audio download cancelled.');
    const batch: number[] = [];
    for (let a = start; a < start + concurrency && a <= total; a++) {
      batch.push(a);
    }
    await Promise.all(
      batch.map(async (ayahNum) => {
        const globalNum = getGlobalAyahNumber(surahNumber, ayahNum);
        const url = resolveAyahAudioUrl(qariId, globalNum);
        const existing = await cache.match(url);
        if (!existing) {
          const res = await fetch(url, { signal, mode: 'cors' });
          if (res.ok) {
            await cache.put(url, res.clone());
          }
        }
        cachedCount += 1;
      })
    );
    onProgress?.(Math.min(total, cachedCount), total);
  }

  const idx = await getAudioCacheIndex();
  const prevList = new Set(idx.byQari[qariId] || []);
  prevList.add(surahNumber);
  idx.byQari[qariId] = Array.from(prevList).sort((a, b) => a - b);
  await idbPut(STORE_META, { key: 'audioCacheIndex', ...idx }, 'audioCacheIndex');

  const qariName =
    QARI_RECITERS.find((q) => q.id === qariId)?.name || 'Selected Qari';
  return {
    cachedCount,
    message: `Surah ${surah.nameEnglish} audio (${total} ayahs · ${qariName}) saved offline.`,
  };
}

// ================= PREFERENCES, BOOKMARKS, LAST READ & TASBIH =================

export async function getLibraryBookmarks(): Promise<LibraryBookmarksState> {
  const saved = await idbGet<{ key: string } & LibraryBookmarksState>(
    STORE_META,
    'bookmarks'
  );
  if (!saved) return DEFAULT_BOOKMARKS;
  return {
    bookmarkedAyahs: Array.isArray(saved.bookmarkedAyahs)
      ? saved.bookmarkedAyahs
      : DEFAULT_BOOKMARKS.bookmarkedAyahs,
    favoriteDuas: Array.isArray(saved.favoriteDuas)
      ? saved.favoriteDuas
      : DEFAULT_BOOKMARKS.favoriteDuas,
  };
}

export async function saveLibraryBookmarks(
  state: LibraryBookmarksState
): Promise<void> {
  await idbPut(STORE_META, { key: 'bookmarks', ...state }, 'bookmarks');
}

export async function getLibraryPreferences(): Promise<LibraryPreferences> {
  const saved = await idbGet<{ key: string } & LibraryPreferences>(
    STORE_META,
    'preferences'
  );
  if (!saved) return DEFAULT_LIBRARY_PREFS;
  return {
    language: saved.language || 'en',
    showArabic: typeof saved.showArabic === 'boolean' ? saved.showArabic : true,
    showTransliteration:
      typeof saved.showTransliteration === 'boolean'
        ? saved.showTransliteration
        : true,
    showTranslation:
      typeof saved.showTranslation === 'boolean' ? saved.showTranslation : true,
    fontSize: saved.fontSize || 'md',
    selectedQari: QARI_RECITERS.some((q) => q.id === saved.selectedQari)
      ? saved.selectedQari
      : QARI_RECITERS[0].id,
    muftiVoice:
      saved.muftiVoice === 'Fenrir' ||
      saved.muftiVoice === 'Puck' ||
      saved.muftiVoice === 'Kore' ||
      saved.muftiVoice === 'Zephyr'
        ? saved.muftiVoice
        : (saved.muftiVoice as string) === 'Achernar'
          ? 'Zephyr'
          : 'Charon',
  };
}

export async function saveLibraryPreferences(
  prefs: LibraryPreferences
): Promise<void> {
  await idbPut(STORE_META, { key: 'preferences', ...prefs }, 'preferences');
}

export async function getLastRead(): Promise<LastReadState | null> {
  const saved = await idbGet<{ key: string } & LastReadState>(
    STORE_META,
    'lastRead'
  );
  if (!saved || !saved.surahNumber) return null;
  return {
    surahNumber: saved.surahNumber,
    ayahNumber: saved.ayahNumber || 1,
    juzNumber: saved.juzNumber,
    updatedAt: saved.updatedAt,
  };
}

export async function saveLastRead(state: LastReadState): Promise<void> {
  await idbPut(STORE_META, { key: 'lastRead', ...state }, 'lastRead');
}

export async function getTasbihCounts(): Promise<Record<string, number>> {
  const saved = await idbGet<{ key: string; counts?: Record<string, number> }>(
    STORE_META,
    'tasbihCounts'
  );
  return saved?.counts || {};
}

export async function saveTasbihCounts(
  counts: Record<string, number>
): Promise<void> {
  await idbPut(
    STORE_META,
    { key: 'tasbihCounts', counts },
    'tasbihCounts'
  );
}

export async function getLibraryStorageStats(): Promise<LibraryStorageStats> {
  const [surahs, hadiths, extendedDuas, audioIdx] = await Promise.all([
    idbGetAll<CachedSurahData>(STORE_QURAN),
    idbGetAll<CachedHadithCollection>(STORE_HADITH),
    getExtendedDuas(),
    getAudioCacheIndex(),
  ]);

  const safeSurahs = Array.isArray(surahs) ? surahs : [];
  const safeHadiths = Array.isArray(hadiths) ? hadiths : [];
  const fullQuranReadyCount = safeSurahs.filter((s) => !s?.isPartialSeed).length;
  const cachedHadithIds = safeHadiths
    .filter((h) => Boolean(h?.isFullDownload))
    .map((h) => h.collectionId);
  const hadithTotalNarrations = safeHadiths.reduce(
    (sum, h) => sum + (Array.isArray(h?.entries) ? h.entries.length : 0),
    0
  );
  const cachedAudioSurahsCount = Object.values(audioIdx?.byQari || {}).reduce(
    (sum, list) => sum + (Array.isArray(list) ? list.length : 0),
    0
  );

  let estimatedUsageBytes: number | null = null;
  let estimatedQuotaBytes: number | null = null;
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      estimatedUsageBytes = est.usage ?? null;
      estimatedQuotaBytes = est.quota ?? null;
    } catch {
      // Ignore estimate errors
    }
  }

  return {
    cachedSurahCount: safeSurahs.length,
    fullQuranReadyCount,
    cachedHadithIds,
    hadithTotalNarrations,
    extendedDuasCount: SEEDED_DUAS.length + (Array.isArray(extendedDuas) ? extendedDuas.length : 0),
    cachedAudioSurahsCount,
    estimatedUsageBytes,
    estimatedQuotaBytes,
  };
}

export async function clearOfflineLibraryCache(
  scope: 'all' | 'audio' | 'hadith' | 'quran'
): Promise<void> {
  if (scope === 'audio' || scope === 'all') {
    if (typeof caches !== 'undefined') {
      await caches.delete(AUDIO_CACHE_NAME).catch(() => false);
    }
    await idbPut(
      STORE_META,
      { key: 'audioCacheIndex', byQari: {} },
      'audioCacheIndex'
    );
  }
  if (scope === 'quran' || scope === 'all') {
    await idbClearStore(STORE_QURAN);
  }
  if (scope === 'hadith' || scope === 'all') {
    await idbClearStore(STORE_HADITH);
  }
  if (scope === 'all') {
    await idbClearStore(STORE_DUAS);
  }
  await initializeOfflineLibrarySeeds();
}

export { DUA_CATEGORIES };
