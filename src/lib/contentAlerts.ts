import { extractYouTubeVideoId } from '../data/safeVideos';
import type {
  FamilyDoc,
  ParentAlertSource,
  ParentAlertType,
  ParentContentAlert,
  SupportedLanguage,
} from './types';

export const BLOCKED_VIDEO_CALM_MESSAGE =
  'This video is outside your approved study list. Your parent has been notified.';

export const CONTENT_ALERTS_UPDATED_EVENT = 'hikmora-content-alerts-updated';

const ALERT_STORAGE_PREFIX = 'hikmora_content_alerts_';

const REEL_OR_SHORT_PATTERNS = [
  /youtube\.com\/shorts\b/i,
  /instagram\.com\/(?:reel|reels|p|tv)\b/i,
  /tiktok\.com\b/i,
  /fb\.watch\b/i,
  /facebook\.com\/reel\b/i,
  /snapchat\.com\/spotlight\b/i,
  /twitch\.tv\b/i,
  /dailymotion\.com\b/i,
  /vimeo\.com\b/i,
  /reddit\.com\/r\//i,
];

const UNSAFE_OR_DISTRACTION_KEYWORDS = [
  'tiktok',
  'instagram reel',
  'insta reel',
  'yt shorts',
  'youtube shorts',
  'prank video',
  'roast video',
  'gaming stream',
  'pubg',
  'bgmi',
  'free fire',
  'fortnite',
  'gta 5',
  'gta v',
  'minecraft trolling',
  'cheat code',
  'gambling',
  'betting',
  'casino',
  'porn',
  'nsfw',
  'nude',
  'xxx',
  '18+',
  'explicit',
  'dating',
  'drugs',
  'weed',
  'vape',
  'alcohol',
  'netflix series',
  'web series',
  'movie trailer',
  'celebrity gossip',
];

export interface ContentGuardVerdict {
  approved: boolean;
  alertType: ParentAlertType | 'safe';
  reason: string;
}

export function fastLocalContentCheck(params: {
  queryOrUrl: string;
  approvedYoutubeIds: string[];
}): ContentGuardVerdict {
  const trimmed = params.queryOrUrl.trim();
  if (!trimmed) {
    return { approved: true, alertType: 'safe', reason: '' };
  }

  const lower = trimmed.toLowerCase();
  const approvedSet = new Set(params.approvedYoutubeIds.filter(Boolean));

  if (REEL_OR_SHORT_PATTERNS.some((re) => re.test(trimmed))) {
    return {
      approved: false,
      alertType: 'Unapproved Video / Reels Attempt',
      reason:
        'Short-form reels, shorts, or external social video links are outside approved study material.',
    };
  }

  const looksLikeUrl =
    /https?:\/\/|www\.|youtube\.com|youtu\.be|\.mp4\b|\.webm\b/i.test(trimmed);
  if (looksLikeUrl) {
    const ytId = extractYouTubeVideoId(trimmed);
    if (ytId && approvedSet.has(ytId)) {
      return { approved: true, alertType: 'safe', reason: '' };
    }
    return {
      approved: false,
      alertType: 'Unapproved Video / Reels Attempt',
      reason: ytId
        ? 'YouTube link is not on the parent-approved Safe Video Vault whitelist.'
        : 'External web or video link is outside the parent-approved study list.',
    };
  }

  const matchedKeyword = UNSAFE_OR_DISTRACTION_KEYWORDS.find((kw) =>
    lower.includes(kw)
  );
  if (matchedKeyword) {
    const isVideoAttempt =
      lower.includes('reel') ||
      lower.includes('short') ||
      lower.includes('video') ||
      lower.includes('tiktok') ||
      lower.includes('movie') ||
      lower.includes('netflix');
    return {
      approved: false,
      alertType: isVideoAttempt
        ? 'Unapproved Video / Reels Attempt'
        : 'Unsafe Search',
      reason: `Blocked distraction or unsafe keyword ("${matchedKeyword}").`,
    };
  }

  return { approved: true, alertType: 'safe', reason: '' };
}

export async function evaluateContentGuard(params: {
  queryOrUrl: string;
  context: 'Safe Video Vault' | 'AI Tutor';
  approvedYoutubeIds: string[];
  studentClass?: string;
}): Promise<ContentGuardVerdict> {
  const localVerdict = fastLocalContentCheck({
    queryOrUrl: params.queryOrUrl,
    approvedYoutubeIds: params.approvedYoutubeIds,
  });
  if (!localVerdict.approved) {
    return localVerdict;
  }

  try {
    const res = await fetch('/api/safety/check-content', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        queryOrUrl: params.queryOrUrl,
        context: params.context,
        approvedYoutubeIds: params.approvedYoutubeIds,
        studentClass: params.studentClass || 'Class 8',
      }),
    });
    if (!res.ok) {
      return { approved: true, alertType: 'safe', reason: '' };
    }
    const data = (await res.json()) as {
      approved?: boolean;
      alertType?: string;
      reason?: string;
    };
    if (data.approved === false) {
      return {
        approved: false,
        alertType:
          data.alertType === 'Unapproved Video / Reels Attempt'
            ? 'Unapproved Video / Reels Attempt'
            : 'Unsafe Search',
        reason:
          data.reason || 'Flagged outside approved educational study topics.',
      };
    }
  } catch {
    // Graceful offline fallback — local deterministic guard already checked
  }

  return { approved: true, alertType: 'safe', reason: '' };
}

function getStorageKey(familyCode: string): string {
  return `${ALERT_STORAGE_PREFIX}${familyCode}`;
}

function emitAlertsUpdated(familyCode: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(CONTENT_ALERTS_UPDATED_EVENT, { detail: { familyCode } })
  );
}

export function loadLocalContentAlerts(
  familyCode: string
): ParentContentAlert[] {
  if (!familyCode || typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(getStorageKey(familyCode));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is ParentContentAlert =>
          Boolean(item && typeof item === 'object' && 'id' in item)
      )
      .sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
  } catch {
    return [];
  }
}

export function saveLocalContentAlert(
  familyCode: string,
  alert: ParentContentAlert
): ParentContentAlert[] {
  const existing = loadLocalContentAlerts(familyCode);
  const filtered = existing.filter((item) => item.id !== alert.id);
  const next = [alert, ...filtered].slice(0, 60);
  try {
    localStorage.setItem(getStorageKey(familyCode), JSON.stringify(next));
    emitAlertsUpdated(familyCode);
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function markLocalAlertReviewed(
  familyCode: string,
  alertId: string
): ParentContentAlert[] {
  const existing = loadLocalContentAlerts(familyCode);
  const next = existing.map((item) =>
    item.id === alertId ? { ...item, status: 'reviewed' as const } : item
  );
  try {
    localStorage.setItem(getStorageKey(familyCode), JSON.stringify(next));
    emitAlertsUpdated(familyCode);
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function markAllLocalAlertsReviewed(
  familyCode: string
): ParentContentAlert[] {
  const existing = loadLocalContentAlerts(familyCode);
  const next = existing.map((item) => ({
    ...item,
    status: 'reviewed' as const,
  }));
  try {
    localStorage.setItem(getStorageKey(familyCode), JSON.stringify(next));
    emitAlertsUpdated(familyCode);
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function mergeContentAlerts(
  localAlerts: ParentContentAlert[],
  remoteAlerts: ParentContentAlert[]
): ParentContentAlert[] {
  const map = new Map<string, ParentContentAlert>();
  for (const item of localAlerts) {
    map.set(item.id, item);
  }
  for (const item of remoteAlerts) {
    const prev = map.get(item.id);
    if (!prev) {
      map.set(item.id, item);
    } else {
      // Preserve reviewed state if either source marked reviewed
      const status =
        prev.status === 'reviewed' || item.status === 'reviewed'
          ? 'reviewed'
          : 'unread';
      map.set(item.id, { ...prev, ...item, status });
    }
  }
  return Array.from(map.values()).sort((a, b) => {
    const tA = new Date(a.timestamp).getTime() || a.createdAt?.toMillis?.() || 0;
    const tB = new Date(b.timestamp).getTime() || b.createdAt?.toMillis?.() || 0;
    return tB - tA;
  });
}

export function createContentAlertObject(params: {
  family: FamilyDoc;
  actorUid: string;
  alertType: ParentAlertType;
  queryOrTitle: string;
  source: ParentAlertSource;
  reason?: string;
}): ParentContentAlert {
  const rand = Math.random().toString(36).slice(2, 7);
  return {
    id: `alert_${Date.now()}_${rand}`,
    familyCode: params.family.familyCode,
    parentUid: params.family.parentUid,
    studentUid: params.family.studentUid,
    actorUid: params.actorUid,
    studentName: (params.family.studentName || 'Student').trim().slice(0, 80),
    alertType: params.alertType,
    queryOrTitle: (params.queryOrTitle || params.alertType).trim().slice(0, 200),
    source: params.source,
    reason: (params.reason || '').trim().slice(0, 240),
    timestamp: new Date().toISOString(),
    status: 'unread',
  };
}

export function getAlertNotificationPermission():
  | NotificationPermission
  | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestAlertNotifications(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export interface AlertLanguageCopy {
  sectionEyebrow: string;
  sectionTitle: string;
  sectionSubtitle: string;
  unreadLabel: string;
  allClearTitle: string;
  allClearBody: string;
  enableNotifications: string;
  notificationsEnabled: string;
  notificationsBlocked: string;
  simulateTestAlert: string;
  markReviewed: string;
  markAllReviewed: string;
  reviewedBadge: string;
  unreadBadge: string;
  sendWhatsApp: string;
  sourceLabel: string;
  typeLabels: Record<ParentAlertType, string>;
}

export const ALERT_TRANSLATIONS: Record<SupportedLanguage, AlertLanguageCopy> = {
  en: {
    sectionEyebrow: 'Content & Distraction Alert Center',
    sectionTitle: 'Parent Activity & Content Alerts',
    sectionSubtitle:
      'Instant notifications when unapproved videos/reels, unsafe searches, or study-tab exits occur.',
    unreadLabel: 'Unread Alerts',
    allClearTitle: 'No Content or Distraction Alerts Yet',
    allClearBody:
      'Safe Video Vault, AI Tutor, and Study Lock are keeping learning focused and Halal.',
    enableNotifications: 'Enable Browser Alerts',
    notificationsEnabled: 'Browser Alerts Active',
    notificationsBlocked: 'Browser Alerts Blocked',
    simulateTestAlert: 'Simulate Test Alert',
    markReviewed: 'Mark Reviewed',
    markAllReviewed: 'Mark All Reviewed',
    reviewedBadge: 'Reviewed',
    unreadBadge: 'Unread',
    sendWhatsApp: 'Send Alert via WhatsApp',
    sourceLabel: 'Source',
    typeLabels: {
      'Unapproved Video / Reels Attempt': 'Unapproved Video / Reels Attempt',
      'Unsafe Search': 'Unsafe Search',
      'Left Study Tab': 'Distraction / Left Study Screen',
    },
  },
  te: {
    sectionEyebrow: 'కంటెంట్ & ఏకాగ్రత హెచ్చరిక కేంద్రం',
    sectionTitle: 'తల్లిదండ్రుల కార్యాచరణ & కంటెంట్ అలర్ట్‌లు',
    sectionSubtitle:
      'అనుమతి లేని వీడియోలు/రీల్స్, అసੁਰక్షిత శోధనలు లేదా స్టడీ ట్యాబ్ విడిచినప్పుడు తక్షణ సమాచారం.',
    unreadLabel: 'చదవని అలర్ట్‌లు',
    allClearTitle: 'కంటెంట్ లేదా డిస్ట్రాక్షన్ అలర్ట్‌లు లేవు',
    allClearBody:
      'సేఫ్ వీడియో వాల్ట్, AI ట్యూటర్ మరియు స్టడీ లాక్ చదువును సురక్షితంగా ఉంచుతున్నాయి.',
    enableNotifications: 'బ్రౌజర్ అలర్ట్‌లు ఆన్ చేయండి',
    notificationsEnabled: 'బ్రౌజర్ అలర్ట్‌లు ఆన్ ఉన్నాయి',
    notificationsBlocked: 'బ్రౌజర్ అలర్ట్‌లు నిరోధించబడ్డాయి',
    simulateTestAlert: 'టెస్ట్ అలర్ట్ పంపండి',
    markReviewed: 'సమీక్షించబడింది',
    markAllReviewed: 'అన్నీ సమీక్షించబడినవిగా గుర్తించండి',
    reviewedBadge: 'సమీక్షించబడింది',
    unreadBadge: 'కొత్తది',
    sendWhatsApp: 'WhatsApp లో అలర్ట్ పంపండి',
    sourceLabel: 'మూలం',
    typeLabels: {
      'Unapproved Video / Reels Attempt': 'అనుమతి లేని వీడియో / రీల్స్ ప్రయత్నం',
      'Unsafe Search': 'అసురక్షిత శోధన',
      'Left Study Tab': 'స్టడీ స్క్రీన్ విడిచి వెళ్లారు',
    },
  },
  ur: {
    sectionEyebrow: 'مواد اور توجہ ہٹنے کا الرٹ سینٹر',
    sectionTitle: 'والدین کے لیے سرگرمی اور مواد کے الرٹس',
    sectionSubtitle:
      'غیر منظور شدہ ویڈیوز/ریلز، غیر محفوظ تلاش، یا اسٹڈی ٹیب چھوڑنے پر فوری اطلاع۔',
    unreadLabel: 'نئے الرٹس',
    allClearTitle: 'ابھی تک کوئی مواد یا توجہ ہٹنے کا الرٹ نہیں',
    allClearBody:
      'سیف ویڈیو والٹ، اے آئی ٹیوٹر اور اسٹڈی لاک پڑھائی کو محفوظ اور مرکوز رکھے ہوئے ہیں۔',
    enableNotifications: 'براؤزر الرٹس آن کریں',
    notificationsEnabled: 'براؤزر الرٹس فعال ہیں',
    notificationsBlocked: 'براؤزر الرٹس بلاک ہیں',
    simulateTestAlert: 'ٹیسٹ الرٹ بھیجیں',
    markReviewed: 'جائزہ مکمل',
    markAllReviewed: 'سب کا جائزہ مکمل کریں',
    reviewedBadge: 'جائزہ شدہ',
    unreadBadge: 'نیا',
    sendWhatsApp: 'واٹس ایپ پر الرٹ بھیجیں',
    sourceLabel: 'ذریعہ',
    typeLabels: {
      'Unapproved Video / Reels Attempt': 'غیر منظور شدہ ویڈیو / ریلز کی کوشش',
      'Unsafe Search': 'غیر محفوظ تلاش',
      'Left Study Tab': 'توجہ بھٹکنا / اسٹڈی ٹیب چھوڑنا',
    },
  },
  hi: {
    sectionEyebrow: 'सामग्री और ध्यान भटकाव अलर्ट केंद्र',
    sectionTitle: 'अभिभावक गतिविधि और सामग्री अलर्ट',
    sectionSubtitle:
      'अनअनुमोदित वीडियो/रील्स, असुरक्षित खोज, या स्टडी टैब छोड़ने पर तुरंत सूचना।',
    unreadLabel: 'अपठित अलर्ट',
    allClearTitle: 'अभी कोई सामग्री या भटकाव अलर्ट नहीं है',
    allClearBody:
      'सेफ़ वीडियो वॉल्ट, AI ट्यूटर और स्टडी लॉक पढ़ाई को सुरक्षित और केंद्रित रखे हुए हैं।',
    enableNotifications: 'ब्राउज़र अलर्ट चालू करें',
    notificationsEnabled: 'ब्राउज़र अलर्ट सक्रिय हैं',
    notificationsBlocked: 'ब्राउज़र अलर्ट अवरुद्ध हैं',
    simulateTestAlert: 'टेस्ट अलर्ट भेजें',
    markReviewed: 'समीक्षित चिह्नित करें',
    markAllReviewed: 'सभी समीक्षित चिह्नित करें',
    reviewedBadge: 'समीक्षित',
    unreadBadge: 'नया',
    sendWhatsApp: 'WhatsApp पर अलर्ट भेजें',
    sourceLabel: 'स्रोत',
    typeLabels: {
      'Unapproved Video / Reels Attempt': 'अनअनुमोदित वीडियो / रील्स प्रयास',
      'Unsafe Search': 'असुरक्षित खोज',
      'Left Study Tab': 'ध्यान भटकाव / स्टडी स्क्रीन छोड़ी',
    },
  },
};

export function triggerBrowserAlertNotification(
  alert: ParentContentAlert,
  language: SupportedLanguage = 'en'
): void {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    Notification.permission !== 'granted'
  ) {
    return;
  }
  const copy = ALERT_TRANSLATIONS[language] || ALERT_TRANSLATIONS.en;
  const typeTitle = copy.typeLabels[alert.alertType] || alert.alertType;
  try {
    new Notification(`Qalbi OS Alert · ${typeTitle}`, {
      body: `${alert.studentName}: ${alert.queryOrTitle} (${alert.source})`,
      tag: alert.id,
    });
  } catch {
    // Some mobile contexts disallow direct Notification constructor outside SW
  }
}

export function buildWhatsAppAlertHref(
  alert: ParentContentAlert,
  language: SupportedLanguage = 'en'
): string {
  const copy = ALERT_TRANSLATIONS[language] || ALERT_TRANSLATIONS.en;
  const localizedType = copy.typeLabels[alert.alertType] || alert.alertType;
  const timeText = new Date(alert.timestamp).toLocaleString();
  const text = [
    `*Qalbi OS Parent Alert*`,
    `Student: ${alert.studentName}`,
    `Alert: ${localizedType}`,
    `Detail: ${alert.queryOrTitle}`,
    `Source: ${alert.source}`,
    `Time: ${timeText}`,
  ].join('\n');
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
