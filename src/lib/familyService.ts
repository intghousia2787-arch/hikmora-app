import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { generatePairingCode, hashPin } from './crypto';
import { getTodayDateKey } from './prayerUtils';
import {
  EMPTY_COMPANION_PROFILE,
  EMPTY_ENGAGEMENT_STATE,
  EMPTY_TOOLKIT_STATE,
  FAMILY_CODE_REGEX,
  type ApprovedVideo,
  type BarakahChallengeType,
  type CompanionProfileDoc,
  type EngagementState,
  type ExamPlan,
  type FamilyDoc,
  type FamilyEvent,
  type ParentContentAlert,
  type PingType,
  type SafePlace,
  type SafePlaceCategory,
  type ScheduleCategory,
  type ScheduleItem,
  type SupportedLanguage,
  type StudentClassOption,
  type TeachBackNote,
  type ToolkitState,
  type TutorMessage,
  type UserProfile,
  type UserRole,
  type VideoCategory,
} from './types';

function clampString(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

function clampStringArray(arr: string[], maxItems: number, maxLen: number): string[] {
  return arr
    .map((s) => clampString(String(s), maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as UserProfile) : null);
    },
    (err) => handleFirestoreError(err, OperationType.GET, path)
  );
}

export function subscribeFamily(
  familyCode: string,
  onData: (family: FamilyDoc | null) => void
): Unsubscribe {
  const path = `families/${familyCode}`;
  return onSnapshot(
    doc(db, 'families', familyCode),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const raw = snap.data() as Partial<FamilyDoc>;
      const merged: FamilyDoc = {
        homeworkStatus: 'NONE',
        homeworkSubject: '',
        homeworkTopic: '',
        homeworkConcepts: [],
        homeworkFreeTimeMinutes: 120,
        homeworkAssignedAt: '',
        homeworkUnlockedAt: '',
        homeworkLastScore: -1,
        homeworkMissedConcepts: [],
        homeworkCooldownUntil: '',
        homeworkAttemptCount: 0,
        homeworkVoiceNotifPending: false,
        ...raw,
      } as FamilyDoc;
      onData(merged);
    },
    (err) => handleFirestoreError(err, OperationType.GET, path)
  );
}

export function subscribeFamilyEvents(
  familyCode: string,
  authUid: string,
  isParentMember: boolean,
  onData: (events: FamilyEvent[]) => void
): Unsubscribe {
  const path = `families/${familyCode}/events`;
  const field = isParentMember ? 'parentUid' : 'studentUid';
  const q = query(
    collection(db, 'families', familyCode, 'events'),
    where(field, '==', authUid),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: FamilyEvent[] = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FamilyEvent, 'id'>),
        }))
        .sort(
          (a, b) =>
            (b.createdAt?.toMillis?.() ?? Date.now()) -
            (a.createdAt?.toMillis?.() ?? Date.now())
        );
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribeTutorMessages(
  familyCode: string,
  authUid: string,
  isParentMember: boolean,
  onData: (messages: TutorMessage[]) => void
): Unsubscribe {
  const path = `families/${familyCode}/tutorMessages`;
  const field = isParentMember ? 'parentUid' : 'studentUid';
  const q = query(
    collection(db, 'families', familyCode, 'tutorMessages'),
    where(field, '==', authUid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: TutorMessage[] = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TutorMessage, 'id'>),
        }))
        .sort(
          (a, b) =>
            (a.createdAt?.toMillis?.() ?? Date.now()) -
            (b.createdAt?.toMillis?.() ?? Date.now())
        );
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function createParentFamily(params: {
  uid: string;
  parentName: string;
  contactEmail: string;
  contactPhone: string;
  preferredLanguage: SupportedLanguage;
  pin: string;
}): Promise<string> {
  const parentName = clampString(params.parentName, 80) || 'Parent';
  const contactEmail = clampString(params.contactEmail, 120);
  const contactPhone = clampString(params.contactPhone, 24);

  let code = generatePairingCode();
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const existingSnap = await getDoc(doc(db, 'pairingCodes', code));
      if (!existingSnap.exists()) break;
      code = generatePairingCode();
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `pairingCodes/${code}`);
    }
  }

  const pinHash = await hashPin(params.pin, code);
  const todayDateKey = getTodayDateKey();

  const existingUserSnap = await getDoc(doc(db, 'users', params.uid)).catch((err) =>
    handleFirestoreError(err, OperationType.GET, `users/${params.uid}`)
  );

  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  batch.set(doc(db, 'families', code), {
    familyCode: code,
    parentUid: params.uid,
    parentName,
    parentLanguage: params.preferredLanguage,
    pinHash,
    studentUid: '',
    studentName: '',
    studentClass: '',
    studentCity: '',
    studentPhone: '',
    todayDateKey,
    studyMinutesToday: 0,
    prayersCompletedToday: 0,
    prayersLoggedNames: [],
    safetyStatus: 'SAFE',
    sosTriggeredAt: '',
    lastLocationLat: 0,
    lastLocationLng: 0,
    lastLocationUpdatedAt: '',
    lastLocationSource: 'none',
    homeworkStatus: 'NONE',
    homeworkSubject: '',
    homeworkTopic: '',
    homeworkConcepts: [],
    homeworkFreeTimeMinutes: 120,
    homeworkAssignedAt: '',
    homeworkUnlockedAt: '',
    homeworkLastScore: -1,
    homeworkMissedConcepts: [],
    homeworkCooldownUntil: '',
    homeworkAttemptCount: 0,
    homeworkVoiceNotifPending: false,
    createdAt: nowTs,
    updatedAt: nowTs,
  });

  batch.set(doc(db, 'pairingCodes', code), {
    familyCode: code,
    parentUid: params.uid,
    isClaimed: false,
    createdAt: nowTs,
    updatedAt: nowTs,
  });

  if (existingUserSnap.exists()) {
    batch.update(doc(db, 'users', params.uid), {
      displayName: parentName,
      contactEmail,
      contactPhone,
      role: 'parent' as UserRole,
      familyCode: code,
      preferredLanguage: params.preferredLanguage,
      updatedAt: nowTs,
    });
  } else {
    batch.set(doc(db, 'users', params.uid), {
      uid: params.uid,
      displayName: parentName,
      contactEmail,
      contactPhone,
      role: 'parent' as UserRole,
      familyCode: code,
      preferredLanguage: params.preferredLanguage,
      createdAt: nowTs,
      updatedAt: nowTs,
    });
  }

  try {
    await batch.commit();
    return code;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `families/${code}`);
  }
}

export async function linkStudentToFamily(params: {
  uid: string;
  studentName: string;
  studentClass: Exclude<StudentClassOption, ''>;
  studentCity: string;
  studentPhone: string;
  contactEmail: string;
  pairingCode: string;
}): Promise<string> {
  const code = params.pairingCode.trim().toUpperCase();
  if (!FAMILY_CODE_REGEX.test(code)) {
    throw new Error('Please enter a valid Pairing Code in format HIK-492.');
  }

  let pairingSnap;
  try {
    pairingSnap = await getDoc(doc(db, 'pairingCodes', code));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `pairingCodes/${code}`);
  }

  if (!pairingSnap.exists()) {
    throw new Error(
      `No family found for pairing code ${code}. Please double-check with your parent.`
    );
  }

  const pairingData = pairingSnap.data() as {
    familyCode: string;
    parentUid: string;
    isClaimed: boolean;
  };

  const isSameAccountAsParent = pairingData.parentUid === params.uid;
  if (pairingData.isClaimed && !isSameAccountAsParent) {
    try {
      const famSnap = await getDoc(doc(db, 'families', code));
      if (!famSnap.exists() || famSnap.data().studentUid !== params.uid) {
        throw new Error(
          'This pairing code has already been linked to another student account.'
        );
      }
    } catch {
      throw new Error(
        'This pairing code has already been linked to another student account.'
      );
    }
  }

  const existingUserSnap = await getDoc(doc(db, 'users', params.uid)).catch((err) =>
    handleFirestoreError(err, OperationType.GET, `users/${params.uid}`)
  );

  const studentName = clampString(params.studentName, 80) || 'Student';
  const studentCity = clampString(params.studentCity, 80) || 'Hyderabad';
  const studentPhone = clampString(params.studentPhone, 24);
  const contactEmail = clampString(params.contactEmail, 120);

  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  if (!pairingData.isClaimed) {
    batch.update(doc(db, 'families', code), {
      studentUid: params.uid,
      studentName,
      studentClass: params.studentClass,
      studentCity,
      studentPhone,
      updatedAt: nowTs,
    });
    batch.update(doc(db, 'pairingCodes', code), {
      isClaimed: true,
      updatedAt: nowTs,
    });
  } else if (isSameAccountAsParent) {
    batch.update(doc(db, 'families', code), {
      studentName,
      studentClass: params.studentClass,
      studentCity,
      studentPhone,
      updatedAt: nowTs,
    });
  }

  if (existingUserSnap.exists()) {
    batch.update(doc(db, 'users', params.uid), {
      displayName: studentName,
      contactEmail,
      contactPhone: studentPhone,
      role: 'student' as UserRole,
      familyCode: code,
      preferredLanguage: 'en',
      updatedAt: nowTs,
    });
  } else {
    batch.set(doc(db, 'users', params.uid), {
      uid: params.uid,
      displayName: studentName,
      contactEmail,
      contactPhone: studentPhone,
      role: 'student' as UserRole,
      familyCode: code,
      preferredLanguage: 'en',
      createdAt: nowTs,
      updatedAt: nowTs,
    });
  }

  try {
    await batch.commit();
    return code;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `families/${code}`);
  }
}

export async function updateUserRoleMode(uid: string, role: UserRole): Promise<void> {
  const path = `users/${uid}`;
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid), {
    role,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateParentLanguage(
  familyCode: string,
  uid: string,
  language: SupportedLanguage
): Promise<void> {
  const batch = writeBatch(db);
  const nowTs = serverTimestamp();
  batch.update(doc(db, 'families', familyCode), {
    parentLanguage: language,
    updatedAt: nowTs,
  });
  batch.update(doc(db, 'users', uid), {
    preferredLanguage: language,
    updatedAt: nowTs,
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `families/${familyCode}`);
  }
}

export async function updateParentStudentDetails(
  familyCode: string,
  updates: {
    studentName: string;
    studentClass: StudentClassOption;
    studentCity: string;
    studentPhone: string;
  }
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'families', familyCode), {
    studentName: clampString(updates.studentName, 80),
    studentClass: updates.studentClass,
    studentCity: clampString(updates.studentCity, 80),
    studentPhone: clampString(updates.studentPhone, 24),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `families/${familyCode}`);
  }
}

export async function assignDailyHomework(
  family: FamilyDoc,
  actorUid: string,
  params: {
    subject: string;
    topic: string;
    concepts: string[];
    freeTimeMinutes: number;
  }
): Promise<void> {
  const subject = clampString(params.subject, 80) || 'Daily Homework';
  const topic = clampString(params.topic, 240);
  const concepts = clampStringArray(params.concepts, 8, 120);
  const freeTimeMinutes = Math.max(0, Math.min(1440, Math.round(params.freeTimeMinutes)));
  const isoNow = new Date().toISOString();

  const safeConcepts = concepts.length > 0 ? concepts : [clampString(topic || subject, 110)];

  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  batch.update(doc(db, 'families', family.familyCode), {
    homeworkStatus: 'LOCKED_PENDING',
    homeworkSubject: subject,
    homeworkTopic: topic || subject,
    homeworkConcepts: safeConcepts,
    homeworkFreeTimeMinutes: freeTimeMinutes,
    homeworkAssignedAt: isoNow,
    homeworkUnlockedAt: '',
    homeworkLastScore: -1,
    homeworkMissedConcepts: [],
    homeworkCooldownUntil: '',
    homeworkAttemptCount: 0,
    homeworkVoiceNotifPending: false,
    updatedAt: nowTs,
  });

  const eventRef = doc(collection(db, 'families', family.familyCode, 'events'));
  batch.set(eventRef, {
    parentUid: family.parentUid,
    studentUid: family.studentUid,
    actorUid,
    type: 'homework_assigned',
    title: clampString(`Homework Lock Active · ${subject}`, 120),
    detail: clampString(`Assigned: ${topic || subject}`, 300),
    prayerName: '',
    minutesAdded: 0,
    lat: family.lastLocationLat || 0,
    lng: family.lastLocationLng || 0,
    createdAt: nowTs,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `families/${family.familyCode}`);
  }
}

export async function recordHomeworkQuizAttempt(
  family: FamilyDoc,
  actorUid: string,
  params: {
    scorePercent: number;
    passed: boolean;
    missedConcepts: string[];
  }
): Promise<void> {
  const score = Math.max(0, Math.min(100, Math.round(params.scorePercent)));
  const missed = clampStringArray(params.missedConcepts, 8, 120);
  const nextAttempts = Math.min(100, (family.homeworkAttemptCount || 0) + 1);
  const isoNow = new Date().toISOString();
  const cooldownUntil = params.passed
    ? ''
    : new Date(Date.now() + 5 * 60 * 1000).toISOString();

  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  batch.update(doc(db, 'families', family.familyCode), {
    homeworkStatus: params.passed ? 'UNLOCKED_PASSED' : 'LOCKED_PENDING',
    homeworkLastScore: score,
    homeworkMissedConcepts: missed,
    homeworkUnlockedAt: params.passed ? isoNow : '',
    homeworkCooldownUntil: cooldownUntil,
    homeworkAttemptCount: nextAttempts,
    homeworkVoiceNotifPending: params.passed,
    updatedAt: nowTs,
  });

  const eventRef = doc(collection(db, 'families', family.familyCode, 'events'));
  batch.set(eventRef, {
    parentUid: family.parentUid,
    studentUid: family.studentUid,
    actorUid,
    type: params.passed ? 'homework_quiz_passed' : 'homework_quiz_failed',
    title: params.passed
      ? `Homework Verified (${score}%) — Unlocked!`
      : `Quiz Attempt #${nextAttempts} (${score}%) — Review Needed`,
    detail: params.passed
      ? `${family.studentName || 'Student'} passed today's homework quiz with ${score}% and unlocked free time.`
      : `Scored ${score}% (50% needed). 5-minute AI Tutor review cooldown started.`,
    prayerName: '',
    minutesAdded: 0,
    lat: family.lastLocationLat || 0,
    lng: family.lastLocationLng || 0,
    createdAt: nowTs,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `families/${family.familyCode}`);
  }
}

export async function manualUnlockHomework(
  family: FamilyDoc,
  actorUid: string
): Promise<void> {
  const isoNow = new Date().toISOString();
  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  batch.update(doc(db, 'families', family.familyCode), {
    homeworkStatus: 'UNLOCKED_MANUAL',
    homeworkUnlockedAt: isoNow,
    homeworkCooldownUntil: '',
    homeworkVoiceNotifPending: false,
    updatedAt: nowTs,
  });

  const eventRef = doc(collection(db, 'families', family.familyCode, 'events'));
  batch.set(eventRef, {
    parentUid: family.parentUid,
    studentUid: family.studentUid,
    actorUid,
    type: 'homework_manual_unlock',
    title: 'Parent PIN Manual Unlock Granted',
    detail: 'Entertainment & Play Store apps unlocked manually via 4-digit Parent PIN.',
    prayerName: '',
    minutesAdded: 0,
    lat: family.lastLocationLat || 0,
    lng: family.lastLocationLng || 0,
    createdAt: nowTs,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `families/${family.familyCode}`);
  }
}

export async function acknowledgeHomeworkVoiceNotif(
  family: FamilyDoc
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'families', family.familyCode), {
    homeworkStatus: family.homeworkStatus,
    homeworkUnlockedAt: family.homeworkUnlockedAt,
    homeworkCooldownUntil: family.homeworkCooldownUntil,
    homeworkVoiceNotifPending: false,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `families/${family.familyCode}`);
  }
}

export async function logPrayerCompleted(
  family: FamilyDoc,
  actorUid: string,
  prayerName: string
): Promise<void> {
  const todayKey = getTodayDateKey();
  const isNewDay = family.todayDateKey !== todayKey;
  const currentNames = isNewDay ? [] : [...(family.prayersLoggedNames || [])];
  const currentStudy = isNewDay ? 0 : family.studyMinutesToday;
  const cleanPrayer = clampString(prayerName, 20) || 'Salah';

  const alreadyLogged = currentNames.includes(cleanPrayer);
  const nextNames = alreadyLogged
    ? currentNames
    : [...currentNames, cleanPrayer].slice(0, 5);
  const nextCount = Math.min(
    5,
    alreadyLogged
      ? Math.max(family.prayersCompletedToday, nextNames.length)
      : nextNames.length
  );

  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  batch.update(doc(db, 'families', family.familyCode), {
    todayDateKey: todayKey,
    studyMinutesToday: currentStudy,
    prayersCompletedToday: nextCount,
    prayersLoggedNames: nextNames,
    updatedAt: nowTs,
  });

  const eventRef = doc(collection(db, 'families', family.familyCode, 'events'));
  batch.set(eventRef, {
    parentUid: family.parentUid,
    studentUid: family.studentUid,
    actorUid,
    type: 'prayer_completed',
    title: `${cleanPrayer} Prayer Completed`,
    detail: `${family.studentName || 'Student'} tapped "I Have Prayed" (${nextCount}/5 today).`,
    prayerName: cleanPrayer,
    minutesAdded: 0,
    lat: family.lastLocationLat || 0,
    lng: family.lastLocationLng || 0,
    createdAt: nowTs,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `families/${family.familyCode}`);
  }
}

export async function addStudyMinutes(
  family: FamilyDoc,
  actorUid: string,
  minutes: number,
  subjectLabel: string
): Promise<void> {
  const delta = Math.max(1, Math.min(240, Math.round(minutes)));
  const todayKey = getTodayDateKey();
  const isNewDay = family.todayDateKey !== todayKey;
  const nextStudy = Math.min(
    1440,
    (isNewDay ? 0 : family.studyMinutesToday) + delta
  );
  const nextPrayers = isNewDay ? 0 : family.prayersCompletedToday;
  const nextNames = isNewDay ? [] : family.prayersLoggedNames || [];

  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  batch.update(doc(db, 'families', family.familyCode), {
    todayDateKey: todayKey,
    studyMinutesToday: nextStudy,
    prayersCompletedToday: nextPrayers,
    prayersLoggedNames: nextNames,
    updatedAt: nowTs,
  });

  const eventRef = doc(collection(db, 'families', family.familyCode, 'events'));
  batch.set(eventRef, {
    parentUid: family.parentUid,
    studentUid: family.studentUid,
    actorUid,
    type: 'study_session',
    title: `Studied ${delta} min (${clampString(subjectLabel, 40) || 'AI Tutor'})`,
    detail: `Total study time today reached ${nextStudy} minutes.`,
    prayerName: '',
    minutesAdded: delta,
    lat: family.lastLocationLat || 0,
    lng: family.lastLocationLng || 0,
    createdAt: nowTs,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `families/${family.familyCode}`);
  }
}

export async function shareCheckInLocation(
  family: FamilyDoc,
  actorUid: string,
  lat: number,
  lng: number
): Promise<void> {
  const safeLat = Math.max(-90, Math.min(90, Number(lat) || 0));
  const safeLng = Math.max(-180, Math.min(180, Number(lng) || 0));
  const isoNow = new Date().toISOString();

  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  batch.update(doc(db, 'families', family.familyCode), {
    lastLocationLat: safeLat,
    lastLocationLng: safeLng,
    lastLocationUpdatedAt: isoNow,
    lastLocationSource: 'checkin',
    updatedAt: nowTs,
  });

  const eventRef = doc(collection(db, 'families', family.familyCode, 'events'));
  batch.set(eventRef, {
    parentUid: family.parentUid,
    studentUid: family.studentUid,
    actorUid,
    type: 'location_checkin',
    title: 'Safe Location Check-In',
    detail: `Shared GPS coordinates (${safeLat.toFixed(4)}, ${safeLng.toFixed(4)}).`,
    prayerName: '',
    minutesAdded: 0,
    lat: safeLat,
    lng: safeLng,
    createdAt: nowTs,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `families/${family.familyCode}`);
  }
}

export async function triggerSosEmergency(
  family: FamilyDoc,
  actorUid: string,
  lat: number,
  lng: number
): Promise<void> {
  const safeLat = Math.max(-90, Math.min(90, Number(lat) || 0));
  const safeLng = Math.max(-180, Math.min(180, Number(lng) || 0));
  const isoNow = new Date().toISOString();

  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  batch.update(doc(db, 'families', family.familyCode), {
    safetyStatus: 'RED_ALERT',
    sosTriggeredAt: isoNow,
    lastLocationLat: safeLat,
    lastLocationLng: safeLng,
    lastLocationUpdatedAt: isoNow,
    lastLocationSource: 'sos',
    updatedAt: nowTs,
  });

  const eventRef = doc(collection(db, 'families', family.familyCode, 'events'));
  batch.set(eventRef, {
    parentUid: family.parentUid,
    studentUid: family.studentUid,
    actorUid,
    type: 'sos_triggered',
    title: 'SOS EMERGENCY TRIGGERED',
    detail: `Live GPS sent: ${safeLat.toFixed(5)}, ${safeLng.toFixed(5)}. Parent PIN required to dismiss.`,
    prayerName: '',
    minutesAdded: 0,
    lat: safeLat,
    lng: safeLng,
    createdAt: nowTs,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `families/${family.familyCode}`);
  }
}

export async function resolveSosEmergency(
  family: FamilyDoc,
  actorUid: string
): Promise<void> {
  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  batch.update(doc(db, 'families', family.familyCode), {
    safetyStatus: 'SAFE',
    updatedAt: nowTs,
  });

  const eventRef = doc(collection(db, 'families', family.familyCode, 'events'));
  batch.set(eventRef, {
    parentUid: family.parentUid,
    studentUid: family.studentUid,
    actorUid,
    type: 'sos_resolved',
    title: 'Emergency Cleared by Parent PIN',
    detail: 'Family safety shield restored to All Safe & Halal Today.',
    prayerName: '',
    minutesAdded: 0,
    lat: family.lastLocationLat || 0,
    lng: family.lastLocationLng || 0,
    createdAt: nowTs,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `families/${family.familyCode}`);
  }
}

export async function saveTutorExchange(
  family: FamilyDoc,
  actorUid: string,
  subject: string,
  studentText: string,
  hasImage: boolean,
  tutorReply: string
): Promise<void> {
  const batch = writeBatch(db);
  const nowTs = serverTimestamp();
  const safeSubject = clampString(subject, 60) || 'General';

  const studentMsgRef = doc(
    collection(db, 'families', family.familyCode, 'tutorMessages')
  );
  batch.set(studentMsgRef, {
    parentUid: family.parentUid,
    studentUid: family.studentUid,
    actorUid,
    sender: 'student',
    text: clampString(studentText || 'Uploaded homework photo', 5900),
    subject: safeSubject,
    hasImage,
    createdAt: nowTs,
  });

  const tutorMsgRef = doc(
    collection(db, 'families', family.familyCode, 'tutorMessages')
  );
  batch.set(tutorMsgRef, {
    parentUid: family.parentUid,
    studentUid: family.studentUid,
    actorUid,
    sender: 'tutor',
    text: clampString(tutorReply, 5900),
    subject: safeSubject,
    hasImage: false,
    createdAt: nowTs,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.CREATE,
      `families/${family.familyCode}/tutorMessages`
    );
  }
}

// --- Haversine Distance Utility (meters) for Safe-Arrival Geofencing ---
export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// --- 1. Teach-Me-Back 30-Second Voice Notes ---
export function subscribeTeachBackNotes(
  familyCode: string,
  authUid: string,
  isParentMember: boolean,
  onData: (notes: TeachBackNote[]) => void
): Unsubscribe {
  const path = `families/${familyCode}/teachBackNotes`;
  const field = isParentMember ? 'parentUid' : 'studentUid';
  const q = query(
    collection(db, 'families', familyCode, 'teachBackNotes'),
    where(field, '==', authUid),
    limit(15)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: TeachBackNote[] = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TeachBackNote, 'id'>),
        }))
        .sort(
          (a, b) =>
            (b.createdAt?.toMillis?.() ?? Date.now()) -
            (a.createdAt?.toMillis?.() ?? Date.now())
        );
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function saveTeachBackNote(
  family: FamilyDoc,
  actorUid: string,
  params: {
    subject: string;
    topic: string;
    durationSeconds: number;
    audioBase64: string;
    audioMimeType: string;
  }
): Promise<void> {
  const subject = clampString(params.subject, 80) || 'Study Topic';
  const topic = clampString(params.topic, 200) || 'Today’s Lesson Summary';
  const durationSeconds = Math.max(1, Math.min(35, Math.round(params.durationSeconds)));
  const audioBase64 = params.audioBase64.slice(0, 449000);
  const audioMimeType = clampString(params.audioMimeType, 60) || 'audio/webm';

  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  const noteRef = doc(collection(db, 'families', family.familyCode, 'teachBackNotes'));
  batch.set(noteRef, {
    parentUid: family.parentUid,
    studentUid: family.studentUid,
    actorUid,
    subject,
    topic,
    durationSeconds,
    audioBase64,
    audioMimeType,
    listenedByParent: false,
    createdAt: nowTs,
  });

  const eventRef = doc(collection(db, 'families', family.familyCode, 'events'));
  batch.set(eventRef, {
    parentUid: family.parentUid,
    studentUid: family.studentUid,
    actorUid,
    type: 'teachback_recorded',
    title: `Teach-Me-Back Voice Note (${durationSeconds}s)`,
    detail: clampString(`${family.studentName || 'Student'} explained ${subject}: ${topic}`, 300),
    prayerName: '',
    minutesAdded: 0,
    lat: family.lastLocationLat || 0,
    lng: family.lastLocationLng || 0,
    createdAt: nowTs,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.CREATE,
      `families/${family.familyCode}/teachBackNotes`
    );
  }
}

export async function markTeachBackListened(
  familyCode: string,
  noteId: string
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'families', familyCode, 'teachBackNotes', noteId), {
    listenedByParent: true,
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `families/${familyCode}/teachBackNotes/${noteId}`
    );
  }
}

// --- 2. Exam & Tuition Timetable Voice Alerts ---
export function subscribeSchedules(
  familyCode: string,
  authUid: string,
  isParentMember: boolean,
  onData: (items: ScheduleItem[]) => void
): Unsubscribe {
  const path = `families/${familyCode}/schedules`;
  const field = isParentMember ? 'parentUid' : 'studentUid';
  const q = query(
    collection(db, 'families', familyCode, 'schedules'),
    where(field, '==', authUid),
    limit(25)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: ScheduleItem[] = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ScheduleItem, 'id'>),
        }))
        .sort((a, b) => {
          const tA = a.scheduledIso ? new Date(a.scheduledIso).getTime() : Number.MAX_SAFE_INTEGER;
          const tB = b.scheduledIso ? new Date(b.scheduledIso).getTime() : Number.MAX_SAFE_INTEGER;
          return tA - tB;
        });
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function addScheduleItem(
  family: FamilyDoc,
  actorUid: string,
  params: {
    title: string;
    subject: string;
    category: ScheduleCategory;
    scheduledIso: string;
    displayDateTime: string;
    spokenNote: string;
  }
): Promise<void> {
  const title = clampString(params.title, 140) || 'Upcoming Exam';
  const subject = clampString(params.subject, 60) || 'General';
  const displayDateTime = clampString(params.displayDateTime, 80) || 'Upcoming';
  const scheduledIso = clampString(params.scheduledIso, 40);
  const spokenNote = clampString(params.spokenNote, 240);

  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  const schedRef = doc(collection(db, 'families', family.familyCode, 'schedules'));
  batch.set(schedRef, {
    parentUid: family.parentUid,
    studentUid: family.studentUid,
    actorUid,
    title,
    subject,
    category: params.category,
    scheduledIso,
    displayDateTime,
    spokenNote,
    revisedByStudent: false,
    revisedAt: '',
    createdAt: nowTs,
  });

  const eventRef = doc(collection(db, 'families', family.familyCode, 'events'));
  batch.set(eventRef, {
    parentUid: family.parentUid,
    studentUid: family.studentUid,
    actorUid,
    type: 'schedule_added',
    title: `${params.category === 'exam' ? 'Exam' : params.category === 'tuition' ? 'Tuition' : 'Revision'} Scheduled · ${subject}`,
    detail: clampString(`${title} (${displayDateTime})`, 300),
    prayerName: '',
    minutesAdded: 0,
    lat: family.lastLocationLat || 0,
    lng: family.lastLocationLng || 0,
    createdAt: nowTs,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.CREATE,
      `families/${family.familyCode}/schedules`
    );
  }
}

export async function markScheduleRevised(
  family: FamilyDoc,
  actorUid: string,
  item: ScheduleItem,
  revised: boolean
): Promise<void> {
  const isoNow = revised ? new Date().toISOString() : '';
  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  batch.update(doc(db, 'families', family.familyCode, 'schedules', item.id), {
    revisedByStudent: revised,
    revisedAt: isoNow,
  });

  if (revised) {
    const eventRef = doc(collection(db, 'families', family.familyCode, 'events'));
    batch.set(eventRef, {
      parentUid: family.parentUid,
      studentUid: family.studentUid,
      actorUid,
      type: 'schedule_revised',
      title: `Revised for ${item.subject}`,
      detail: clampString(`${family.studentName || 'Student'} marked "${item.title}" as revised.`, 300),
      prayerName: '',
      minutesAdded: 0,
      lat: family.lastLocationLat || 0,
      lng: family.lastLocationLng || 0,
      createdAt: nowTs,
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `families/${family.familyCode}/schedules/${item.id}`
    );
  }
}

export async function deleteScheduleItem(
  familyCode: string,
  scheduleId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'families', familyCode, 'schedules', scheduleId));
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.DELETE,
      `families/${familyCode}/schedules/${scheduleId}`
    );
  }
}

// --- 3. Safe Places (School, Tuition, Masjid) for Safe-Arrival Geofencing ---
export function subscribeSafePlaces(
  familyCode: string,
  authUid: string,
  isParentMember: boolean,
  onData: (places: SafePlace[]) => void
): Unsubscribe {
  const path = `families/${familyCode}/safePlaces`;
  const field = isParentMember ? 'parentUid' : 'studentUid';
  const q = query(
    collection(db, 'families', familyCode, 'safePlaces'),
    where(field, '==', authUid),
    limit(12)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: SafePlace[] = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SafePlace, 'id'>),
        }))
        .sort(
          (a, b) =>
            (b.createdAt?.toMillis?.() ?? Date.now()) -
            (a.createdAt?.toMillis?.() ?? Date.now())
        );
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function addSafePlace(
  family: FamilyDoc,
  actorUid: string,
  params: {
    name: string;
    category: SafePlaceCategory;
    address: string;
    lat: number;
    lng: number;
    radiusMeters?: number;
    mapsUri?: string;
  }
): Promise<void> {
  const batch = writeBatch(db);
  const placeRef = doc(collection(db, 'families', family.familyCode, 'safePlaces'));
  batch.set(placeRef, {
    parentUid: family.parentUid,
    studentUid: family.studentUid,
    actorUid,
    name: clampString(params.name, 100) || 'Safe Zone',
    category: params.category,
    address: clampString(params.address, 200),
    lat: Math.max(-90, Math.min(90, Number(params.lat) || 0)),
    lng: Math.max(-180, Math.min(180, Number(params.lng) || 0)),
    radiusMeters: Math.max(50, Math.min(1000, Math.round(params.radiusMeters ?? 250))),
    mapsUri: clampString(params.mapsUri || '', 300),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.CREATE,
      `families/${family.familyCode}/safePlaces`
    );
  }
}

export async function deleteSafePlace(
  familyCode: string,
  placeId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'families', familyCode, 'safePlaces', placeId));
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.DELETE,
      `families/${familyCode}/safePlaces/${placeId}`
    );
  }
}

// --- 4. Engagement State (Bonus Play Pass + Battery & Safe-Arrival Pings) ---
export function subscribeEngagementState(
  familyCode: string,
  onData: (state: EngagementState | null) => void
): Unsubscribe {
  const path = `families/${familyCode}/engagement/current`;
  return onSnapshot(
    doc(db, 'families', familyCode, 'engagement', 'current'),
    (snap) => {
      onData(snap.exists() ? (snap.data() as EngagementState) : null);
    },
    (err) => handleFirestoreError(err, OperationType.GET, path)
  );
}

async function getCurrentEngagementOrDefault(
  family: FamilyDoc
): Promise<{ exists: boolean; data: Omit<EngagementState, 'updatedAt'> }> {
  const ref = doc(db, 'families', family.familyCode, 'engagement', 'current');
  const snap = await getDoc(ref);
  if (snap.exists()) {
    const raw = snap.data() as EngagementState;
    return {
      exists: true,
      data: {
        parentUid: family.parentUid,
        studentUid: family.studentUid,
        bonusPassExpiresAt: raw.bonusPassExpiresAt || '',
        bonusPassReason: raw.bonusPassReason || '',
        bonusPassGrantedAt: raw.bonusPassGrantedAt || '',
        bonusPassMinutes: typeof raw.bonusPassMinutes === 'number' ? raw.bonusPassMinutes : 0,
        batteryLevel: typeof raw.batteryLevel === 'number' ? raw.batteryLevel : -1,
        batteryCharging: Boolean(raw.batteryCharging),
        batteryUpdatedAt: raw.batteryUpdatedAt || '',
        pingId: raw.pingId || '',
        pingType: raw.pingType || 'none',
        pingPlaceName: raw.pingPlaceName || '',
        pingPlaceCategory: raw.pingPlaceCategory || 'none',
        pingMessage: raw.pingMessage || '',
        pingCreatedAt: raw.pingCreatedAt || '',
        pingAcknowledged: Boolean(raw.pingAcknowledged),
      },
    };
  }
  return {
    exists: false,
    data: {
      parentUid: family.parentUid,
      studentUid: family.studentUid,
      ...EMPTY_ENGAGEMENT_STATE,
    },
  };
}

export async function grantBonusPlayPass(
  family: FamilyDoc,
  actorUid: string,
  minutes: number,
  reason: string
): Promise<void> {
  const safeMins = Math.max(5, Math.min(120, Math.round(minutes)));
  const safeReason = clampString(reason, 120) || 'Good Deeds & Discipline';
  const isoNow = new Date().toISOString();
  const expiresAt = new Date(Date.now() + safeMins * 60 * 1000).toISOString();

  const current = await getCurrentEngagementOrDefault(family);
  const batch = writeBatch(db);
  const nowTs = serverTimestamp();
  const engRef = doc(db, 'families', family.familyCode, 'engagement', 'current');

  if (current.exists) {
    batch.update(engRef, {
      bonusPassExpiresAt: expiresAt,
      bonusPassReason: safeReason,
      bonusPassGrantedAt: isoNow,
      bonusPassMinutes: safeMins,
      updatedAt: nowTs,
    });
  } else {
    batch.set(engRef, {
      ...current.data,
      bonusPassExpiresAt: expiresAt,
      bonusPassReason: safeReason,
      bonusPassGrantedAt: isoNow,
      bonusPassMinutes: safeMins,
      updatedAt: nowTs,
    });
  }

  const eventRef = doc(collection(db, 'families', family.familyCode, 'events'));
  batch.set(eventRef, {
    parentUid: family.parentUid,
    studentUid: family.studentUid,
    actorUid,
    type: 'bonus_pass_granted',
    title: `Sent ${safeMins}-Min Good Deed Bonus Play Pass`,
    detail: clampString(`Reward for: ${safeReason}. Entertainment unlocked for ${safeMins} minutes.`, 300),
    prayerName: '',
    minutesAdded: 0,
    lat: family.lastLocationLat || 0,
    lng: family.lastLocationLng || 0,
    createdAt: nowTs,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `families/${family.familyCode}/engagement/current`
    );
  }
}

export async function reportBatteryAndArrivalPing(
  family: FamilyDoc,
  actorUid: string,
  params: {
    batteryLevel: number;
    batteryCharging: boolean;
    pingType?: PingType;
    pingPlaceName?: string;
    pingPlaceCategory?: 'none' | SafePlaceCategory;
    pingMessage?: string;
    updateCoords?: { lat: number; lng: number };
  }
): Promise<void> {
  const safeLevel = Math.max(-1, Math.min(100, Math.round(params.batteryLevel)));
  const isoNow = new Date().toISOString();
  const hasPing = params.pingType && params.pingType !== 'none';
  const pingId = hasPing ? `ping_${Date.now()}` : '';

  const current = await getCurrentEngagementOrDefault(family);
  const batch = writeBatch(db);
  const nowTs = serverTimestamp();
  const engRef = doc(db, 'families', family.familyCode, 'engagement', 'current');

  const updates = {
    batteryLevel: safeLevel,
    batteryCharging: Boolean(params.batteryCharging),
    batteryUpdatedAt: isoNow,
    ...(hasPing
      ? {
          pingId,
          pingType: params.pingType!,
          pingPlaceName: clampString(params.pingPlaceName || '', 100),
          pingPlaceCategory: params.pingPlaceCategory || 'none',
          pingMessage: clampString(params.pingMessage || '', 260),
          pingCreatedAt: isoNow,
          pingAcknowledged: false,
        }
      : {}),
    updatedAt: nowTs,
  };

  if (current.exists) {
    batch.update(engRef, updates);
  } else {
    batch.set(engRef, {
      ...current.data,
      ...updates,
    });
  }

  if (params.updateCoords) {
    batch.update(doc(db, 'families', family.familyCode), {
      lastLocationLat: Math.max(-90, Math.min(90, params.updateCoords.lat)),
      lastLocationLng: Math.max(-180, Math.min(180, params.updateCoords.lng)),
      lastLocationUpdatedAt: isoNow,
      lastLocationSource: 'checkin',
      updatedAt: nowTs,
    });
  }

  if (hasPing) {
    const eventRef = doc(collection(db, 'families', family.familyCode, 'events'));
    batch.set(eventRef, {
      parentUid: family.parentUid,
      studentUid: family.studentUid,
      actorUid,
      type: params.pingType === 'low_battery' ? 'low_battery_alert' : 'safe_arrival',
      title:
        params.pingType === 'low_battery'
          ? `Low Battery Alert (${safeLevel}%)`
          : `Safe Arrival · ${clampString(params.pingPlaceName || 'Safe Zone', 60)}`,
      detail: clampString(params.pingMessage || 'Device update received.', 300),
      prayerName: '',
      minutesAdded: 0,
      lat: params.updateCoords?.lat ?? family.lastLocationLat ?? 0,
      lng: params.updateCoords?.lng ?? family.lastLocationLng ?? 0,
      createdAt: nowTs,
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `families/${family.familyCode}/engagement/current`
    );
  }
}

export async function acknowledgeEngagementPing(
  familyCode: string
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'families', familyCode, 'engagement', 'current'), {
    pingAcknowledged: true,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `families/${familyCode}/engagement/current`
    );
  }
}

// --- 5. Screen-Time Wallet, Module Locks & Family Barakah Streaks (/toolkit/state) ---
export function normalizeToolkitForToday(
  raw: ToolkitState | null,
  family: FamilyDoc
): ToolkitState {
  const todayKey = getTodayDateKey();
  const base: ToolkitState = {
    parentUid: family.parentUid,
    studentUid: family.studentUid,
    ...EMPTY_TOOLKIT_STATE,
    walletDateKey: todayKey,
  };
  if (!raw) return base;

  const isSameDay = raw.walletDateKey === todayKey;
  return {
    ...base,
    ...raw,
    walletDateKey: todayKey,
    walletBalanceMinutes: isSameDay ? Math.max(0, raw.walletBalanceMinutes || 0) : 0,
    walletEarnedToday: isSameDay ? Math.max(0, raw.walletEarnedToday || 0) : 0,
    walletSpentToday: isSameDay ? Math.max(0, raw.walletSpentToday || 0) : 0,
    dailyQuizCompleted: isSameDay ? Boolean(raw.dailyQuizCompleted) : false,
    dailyAdhkarCompleted: isSameDay ? Boolean(raw.dailyAdhkarCompleted) : false,
    manualUnlockOverride: isSameDay ? Boolean(raw.manualUnlockOverride) : false,
    lockVideoVault: raw.lockVideoVault ?? true,
    lockRewardGames: raw.lockRewardGames ?? true,
    lockParentSettings: raw.lockParentSettings ?? true,
    barakahGoalTitle:
      raw.barakahGoalTitle || '7 Days of Fajr + 30 Mins Math Revision Together',
    barakahChallengeType: raw.barakahChallengeType || 'fajr_math',
    barakahCustomReward: raw.barakahCustomReward ?? 'Friday ice cream outing',
    barakahDaysCompleted: Array.isArray(raw.barakahDaysCompleted)
      ? raw.barakahDaysCompleted.slice(-7)
      : [],
    barakahBadges: Array.isArray(raw.barakahBadges)
      ? raw.barakahBadges.slice(0, 10)
      : [],
    barakahSadaqahCount: Math.max(0, raw.barakahSadaqahCount || 0),
  };
}

export function subscribeToolkitState(
  familyCode: string,
  onData: (state: ToolkitState | null) => void
): Unsubscribe {
  const path = `families/${familyCode}/toolkit/state`;
  return onSnapshot(
    doc(db, 'families', familyCode, 'toolkit', 'state'),
    (snap) => {
      onData(snap.exists() ? (snap.data() as ToolkitState) : null);
    },
    (err) => handleFirestoreError(err, OperationType.GET, path)
  );
}

async function getCurrentToolkitOrDefault(
  family: FamilyDoc
): Promise<{ exists: boolean; normalized: ToolkitState }> {
  const ref = doc(db, 'families', family.familyCode, 'toolkit', 'state');
  const snap = await getDoc(ref);
  const raw = snap.exists() ? (snap.data() as ToolkitState) : null;
  return {
    exists: snap.exists(),
    normalized: normalizeToolkitForToday(raw, family),
  };
}

function buildToolkitPayload(
  family: FamilyDoc,
  state: ToolkitState
): Omit<ToolkitState, 'updatedAt'> {
  return {
    parentUid: family.parentUid,
    studentUid: family.studentUid,
    walletDateKey: getTodayDateKey(),
    walletBalanceMinutes: Math.max(0, Math.min(600, Math.round(state.walletBalanceMinutes))),
    walletEarnedToday: Math.max(0, Math.min(600, Math.round(state.walletEarnedToday))),
    walletSpentToday: Math.max(0, Math.min(600, Math.round(state.walletSpentToday))),
    dailyQuizCompleted: Boolean(state.dailyQuizCompleted),
    dailyAdhkarCompleted: Boolean(state.dailyAdhkarCompleted),
    manualUnlockOverride: Boolean(state.manualUnlockOverride),
    lockVideoVault: Boolean(state.lockVideoVault),
    lockRewardGames: Boolean(state.lockRewardGames),
    lockParentSettings: Boolean(state.lockParentSettings),
    barakahGoalTitle:
      clampString(state.barakahGoalTitle, 120) ||
      '7 Days of Fajr + 30 Mins Math Revision Together',
    barakahChallengeType: state.barakahChallengeType || 'fajr_math',
    barakahCustomReward: clampString(state.barakahCustomReward || '', 120),
    barakahDaysCompleted: (state.barakahDaysCompleted || [])
      .filter((d) => /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(d))
      .slice(-7),
    barakahBadges: clampStringArray(state.barakahBadges || [], 10, 40),
    barakahSadaqahCount: Math.max(0, Math.min(500, Math.round(state.barakahSadaqahCount))),
  };
}

export async function creditWalletMinutes(
  family: FamilyDoc,
  actorUid: string,
  source: 'quiz' | 'adhkar' | 'exam_quiz' | 'parent',
  minutes: number,
  label: string
): Promise<void> {
  const safeAdd = Math.max(1, Math.min(180, Math.round(minutes)));
  const current = await getCurrentToolkitOrDefault(family);
  const next = buildToolkitPayload(family, current.normalized);

  next.walletBalanceMinutes = Math.min(600, next.walletBalanceMinutes + safeAdd);
  next.walletEarnedToday = Math.min(600, next.walletEarnedToday + safeAdd);
  if (source === 'quiz') next.dailyQuizCompleted = true;
  if (source === 'adhkar') next.dailyAdhkarCompleted = true;

  const isParentActor = actorUid === family.parentUid;
  const toolkitRef = doc(db, 'families', family.familyCode, 'toolkit', 'state');
  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  if (current.exists) {
    if (isParentActor) {
      batch.update(toolkitRef, {
        ...next,
        updatedAt: nowTs,
      });
    } else {
      batch.update(toolkitRef, {
        walletDateKey: next.walletDateKey,
        walletBalanceMinutes: next.walletBalanceMinutes,
        walletEarnedToday: next.walletEarnedToday,
        walletSpentToday: next.walletSpentToday,
        dailyQuizCompleted: next.dailyQuizCompleted,
        dailyAdhkarCompleted: next.dailyAdhkarCompleted,
        updatedAt: nowTs,
      });
    }
  } else {
    batch.set(toolkitRef, {
      ...next,
      ...(isParentActor
        ? {}
        : {
            manualUnlockOverride: false,
            lockVideoVault: true,
            lockRewardGames: true,
            lockParentSettings: true,
          }),
      updatedAt: nowTs,
    });
  }

  const eventRef = doc(collection(db, 'families', family.familyCode, 'events'));
  batch.set(eventRef, {
    parentUid: family.parentUid,
    studentUid: family.studentUid,
    actorUid,
    type: 'wallet_credited',
    title: clampString(`+${safeAdd}m Screen-Time Reward Earned`, 120),
    detail: clampString(`${label} (${next.walletBalanceMinutes} min in Reward Bank).`, 300),
    prayerName: '',
    minutesAdded: Math.min(240, safeAdd),
    lat: family.lastLocationLat || 0,
    lng: family.lastLocationLng || 0,
    createdAt: nowTs,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `families/${family.familyCode}/toolkit/state`
    );
  }
}

export async function spendWalletMinutes(
  family: FamilyDoc,
  actorUid: string,
  minutesToSpend = 1,
  activityLabel = 'Safe Video Vault'
): Promise<number> {
  const current = await getCurrentToolkitOrDefault(family);
  const next = buildToolkitPayload(family, current.normalized);
  if (next.walletBalanceMinutes <= 0) return 0;

  const actualSpent = Math.min(next.walletBalanceMinutes, Math.max(1, Math.round(minutesToSpend)));
  next.walletBalanceMinutes = Math.max(0, next.walletBalanceMinutes - actualSpent);
  next.walletSpentToday = Math.min(600, next.walletSpentToday + actualSpent);

  const isParentActor = actorUid === family.parentUid;
  const toolkitRef = doc(db, 'families', family.familyCode, 'toolkit', 'state');
  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  if (current.exists) {
    if (isParentActor) {
      batch.update(toolkitRef, {
        ...next,
        updatedAt: nowTs,
      });
    } else {
      batch.update(toolkitRef, {
        walletDateKey: next.walletDateKey,
        walletBalanceMinutes: next.walletBalanceMinutes,
        walletEarnedToday: next.walletEarnedToday,
        walletSpentToday: next.walletSpentToday,
        dailyQuizCompleted: next.dailyQuizCompleted,
        dailyAdhkarCompleted: next.dailyAdhkarCompleted,
        updatedAt: nowTs,
      });
    }
  } else {
    batch.set(toolkitRef, {
      ...next,
      ...(isParentActor
        ? {}
        : {
            manualUnlockOverride: false,
            lockVideoVault: true,
            lockRewardGames: true,
            lockParentSettings: true,
          }),
      updatedAt: nowTs,
    });
  }

  if (actualSpent >= 5 || next.walletBalanceMinutes === 0) {
    const eventRef = doc(collection(db, 'families', family.familyCode, 'events'));
    batch.set(eventRef, {
      parentUid: family.parentUid,
      studentUid: family.studentUid,
      actorUid,
      type: 'wallet_spent',
      title: clampString(`Used ${actualSpent}m on ${activityLabel}`, 120),
      detail: clampString(`Remaining Reward Bank balance: ${next.walletBalanceMinutes} min.`, 300),
      prayerName: '',
      minutesAdded: 0,
      lat: family.lastLocationLat || 0,
      lng: family.lastLocationLng || 0,
      createdAt: nowTs,
    });
  }

  try {
    await batch.commit();
    return next.walletBalanceMinutes;
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `families/${family.familyCode}/toolkit/state`
    );
  }
}

export async function resetWalletByParent(
  family: FamilyDoc,
  actorUid: string
): Promise<void> {
  if (actorUid !== family.parentUid) return;
  const current = await getCurrentToolkitOrDefault(family);
  const next = buildToolkitPayload(family, current.normalized);
  next.walletBalanceMinutes = 0;

  const toolkitRef = doc(db, 'families', family.familyCode, 'toolkit', 'state');
  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  if (current.exists) {
    batch.update(toolkitRef, {
      walletDateKey: next.walletDateKey,
      walletBalanceMinutes: 0,
      updatedAt: nowTs,
    });
  } else {
    batch.set(toolkitRef, { ...next, updatedAt: nowTs });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `families/${family.familyCode}/toolkit/state`
    );
  }
}

export async function updateLockSettings(
  family: FamilyDoc,
  updates: Partial<{
    lockVideoVault: boolean;
    lockRewardGames: boolean;
    lockParentSettings: boolean;
    manualUnlockOverride: boolean;
  }>
): Promise<void> {
  const current = await getCurrentToolkitOrDefault(family);
  const next = buildToolkitPayload(family, current.normalized);
  if (typeof updates.lockVideoVault === 'boolean') {
    next.lockVideoVault = updates.lockVideoVault;
  }
  if (typeof updates.lockRewardGames === 'boolean') {
    next.lockRewardGames = updates.lockRewardGames;
  }
  if (typeof updates.lockParentSettings === 'boolean') {
    next.lockParentSettings = updates.lockParentSettings;
  }
  if (typeof updates.manualUnlockOverride === 'boolean') {
    next.manualUnlockOverride = updates.manualUnlockOverride;
  }

  const toolkitRef = doc(db, 'families', family.familyCode, 'toolkit', 'state');
  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  if (current.exists) {
    batch.update(toolkitRef, {
      walletDateKey: next.walletDateKey,
      lockVideoVault: next.lockVideoVault,
      lockRewardGames: next.lockRewardGames,
      lockParentSettings: next.lockParentSettings,
      manualUnlockOverride: next.manualUnlockOverride,
      updatedAt: nowTs,
    });
  } else {
    batch.set(toolkitRef, { ...next, updatedAt: nowTs });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `families/${family.familyCode}/toolkit/state`
    );
  }
}

export async function updateBarakahConfig(
  family: FamilyDoc,
  updates: {
    barakahGoalTitle: string;
    barakahChallengeType: BarakahChallengeType;
    barakahCustomReward: string;
  }
): Promise<void> {
  const current = await getCurrentToolkitOrDefault(family);
  const next = buildToolkitPayload(family, current.normalized);
  next.barakahGoalTitle =
    clampString(updates.barakahGoalTitle, 120) ||
    '7 Days of Fajr + 30 Mins Math Revision Together';
  next.barakahChallengeType = updates.barakahChallengeType;
  next.barakahCustomReward = clampString(updates.barakahCustomReward, 120);

  const toolkitRef = doc(db, 'families', family.familyCode, 'toolkit', 'state');
  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  if (current.exists) {
    batch.update(toolkitRef, {
      barakahGoalTitle: next.barakahGoalTitle,
      barakahChallengeType: next.barakahChallengeType,
      barakahCustomReward: next.barakahCustomReward,
      updatedAt: nowTs,
    });
  } else {
    batch.set(toolkitRef, { ...next, updatedAt: nowTs });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `families/${family.familyCode}/toolkit/state`
    );
  }
}

export async function toggleBarakahToday(
  family: FamilyDoc,
  actorUid: string
): Promise<void> {
  const todayKey = getTodayDateKey();
  const current = await getCurrentToolkitOrDefault(family);
  const next = buildToolkitPayload(family, current.normalized);

  const alreadyChecked = next.barakahDaysCompleted.includes(todayKey);
  const updatedDays = alreadyChecked
    ? next.barakahDaysCompleted.filter((d) => d !== todayKey)
    : [...next.barakahDaysCompleted, todayKey].slice(-7);

  const badges = new Set(next.barakahBadges);
  let unlockedNewBadge = '';
  if (updatedDays.length >= 1 && !badges.has('First Barakah Step')) {
    badges.add('First Barakah Step');
    unlockedNewBadge = 'First Barakah Step';
  }
  if (updatedDays.length >= 3 && !badges.has('3-Day Istiqamah Star')) {
    badges.add('3-Day Istiqamah Star');
    unlockedNewBadge = '3-Day Istiqamah Star';
  }
  if (updatedDays.length >= 5 && !badges.has('5-Day Noor Crescent')) {
    badges.add('5-Day Noor Crescent');
    unlockedNewBadge = '5-Day Noor Crescent';
  }
  if (updatedDays.length >= 7 && !badges.has('7-Day Family Khilafah Crown')) {
    badges.add('7-Day Family Khilafah Crown');
    unlockedNewBadge = '7-Day Family Khilafah Crown';
  }

  const nextBadges = Array.from(badges).slice(0, 10);
  const isParentActor = actorUid === family.parentUid;
  const toolkitRef = doc(db, 'families', family.familyCode, 'toolkit', 'state');
  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  if (current.exists) {
    batch.update(toolkitRef, {
      barakahDaysCompleted: updatedDays,
      barakahBadges: nextBadges,
      updatedAt: nowTs,
    });
  } else {
    batch.set(toolkitRef, {
      ...next,
      barakahDaysCompleted: updatedDays,
      barakahBadges: nextBadges,
      ...(isParentActor
        ? {}
        : {
            manualUnlockOverride: false,
            lockVideoVault: true,
            lockRewardGames: true,
            lockParentSettings: true,
          }),
      updatedAt: nowTs,
    });
  }

  if (!alreadyChecked) {
    const eventRef = doc(collection(db, 'families', family.familyCode, 'events'));
    batch.set(eventRef, {
      parentUid: family.parentUid,
      studentUid: family.studentUid,
      actorUid,
      type: 'barakah_milestone',
      title: unlockedNewBadge
        ? `Barakah Badge Unlocked: ${unlockedNewBadge}`
        : `Family Barakah Day Checked (${updatedDays.length}/7)`,
      detail: clampString(
        `Goal: ${next.barakahGoalTitle}${next.barakahCustomReward ? ` · Family Reward: ${next.barakahCustomReward}` : ''}`,
        300
      ),
      prayerName: '',
      minutesAdded: 0,
      lat: family.lastLocationLat || 0,
      lng: family.lastLocationLng || 0,
      createdAt: nowTs,
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `families/${family.familyCode}/toolkit/state`
    );
  }
}

export async function incrementBarakahSadaqah(
  family: FamilyDoc,
  actorUid: string
): Promise<void> {
  const current = await getCurrentToolkitOrDefault(family);
  const next = buildToolkitPayload(family, current.normalized);
  const nextCount = Math.min(500, next.barakahSadaqahCount + 1);
  const badges = new Set(next.barakahBadges);
  if (nextCount >= 3 && !badges.has('Sadaqah & Kindness Jar')) {
    badges.add('Sadaqah & Kindness Jar');
  }
  const nextBadges = Array.from(badges).slice(0, 10);

  const isParentActor = actorUid === family.parentUid;
  const toolkitRef = doc(db, 'families', family.familyCode, 'toolkit', 'state');
  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  if (current.exists) {
    batch.update(toolkitRef, {
      barakahSadaqahCount: nextCount,
      barakahBadges: nextBadges,
      updatedAt: nowTs,
    });
  } else {
    batch.set(toolkitRef, {
      ...next,
      barakahSadaqahCount: nextCount,
      barakahBadges: nextBadges,
      ...(isParentActor
        ? {}
        : {
            manualUnlockOverride: false,
            lockVideoVault: true,
            lockRewardGames: true,
            lockParentSettings: true,
          }),
      updatedAt: nowTs,
    });
  }

  const eventRef = doc(collection(db, 'families', family.familyCode, 'events'));
  batch.set(eventRef, {
    parentUid: family.parentUid,
    studentUid: family.studentUid,
    actorUid,
    type: 'barakah_milestone',
    title: `Kindness & Sadaqah Jar #${nextCount}`,
    detail: clampString(
      `${family.studentName || 'Family'} added a good deed or charity token to the Family Kindness Jar.`,
      300
    ),
    prayerName: '',
    minutesAdded: 0,
    lat: family.lastLocationLat || 0,
    lng: family.lastLocationLng || 0,
    createdAt: nowTs,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `families/${family.familyCode}/toolkit/state`
    );
  }
}

// --- 6. Safe Video Vault (/approvedVideos) ---
export function subscribeApprovedVideos(
  familyCode: string,
  authUid: string,
  isParentMember: boolean,
  onData: (videos: ApprovedVideo[]) => void
): Unsubscribe {
  const path = `families/${familyCode}/approvedVideos`;
  const field = isParentMember ? 'parentUid' : 'studentUid';
  const q = query(
    collection(db, 'families', familyCode, 'approvedVideos'),
    where(field, '==', authUid),
    limit(25)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: ApprovedVideo[] = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ApprovedVideo, 'id'>),
        }))
        .sort(
          (a, b) =>
            (b.createdAt?.toMillis?.() ?? Date.now()) -
            (a.createdAt?.toMillis?.() ?? Date.now())
        );
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function addApprovedVideo(
  family: FamilyDoc,
  actorUid: string,
  params: {
    youtubeId: string;
    title: string;
    category: VideoCategory;
    durationLabel?: string;
  }
): Promise<void> {
  const batch = writeBatch(db);
  const ref = doc(collection(db, 'families', family.familyCode, 'approvedVideos'));
  batch.set(ref, {
    parentUid: family.parentUid,
    studentUid: family.studentUid,
    actorUid,
    youtubeId: clampString(params.youtubeId, 11),
    title: clampString(params.title, 120) || 'Parent-Approved Video',
    category: params.category,
    durationLabel: clampString(params.durationLabel || 'Educational', 24),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.CREATE,
      `families/${family.familyCode}/approvedVideos`
    );
  }
}

export async function deleteApprovedVideo(
  familyCode: string,
  videoId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'families', familyCode, 'approvedVideos', videoId));
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.DELETE,
      `families/${familyCode}/approvedVideos/${videoId}`
    );
  }
}

// --- 7. Guided Focus Timer Events ---
export async function logTabSwitchDistraction(
  family: FamilyDoc,
  actorUid: string,
  sessionMinutes: number,
  subject: string
): Promise<void> {
  const nowLabel = new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
  const batch = writeBatch(db);
  const eventRef = doc(collection(db, 'families', family.familyCode, 'events'));
  batch.set(eventRef, {
    parentUid: family.parentUid,
    studentUid: family.studentUid,
    actorUid,
    type: 'focus_distraction_alert',
    title: clampString(`Tab-Switch Distraction Alert (${nowLabel})`, 120),
    detail: clampString(
      `${family.studentName || 'Student'} left or minimized the study tab during a ${sessionMinutes}-min ${subject} Focus session.`,
      300
    ),
    prayerName: '',
    minutesAdded: 0,
    lat: family.lastLocationLat || 0,
    lng: family.lastLocationLng || 0,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.CREATE,
      `families/${family.familyCode}/events`
    );
  }
}

export async function logFocusSessionCompleted(
  family: FamilyDoc,
  actorUid: string,
  sessionMinutes: number,
  subject: string
): Promise<void> {
  const delta = Math.max(1, Math.min(240, Math.round(sessionMinutes)));
  const todayKey = getTodayDateKey();
  const isNewDay = family.todayDateKey !== todayKey;
  const nextStudy = Math.min(1440, (isNewDay ? 0 : family.studyMinutesToday) + delta);
  const nextPrayers = isNewDay ? 0 : family.prayersCompletedToday;
  const nextNames = isNewDay ? [] : family.prayersLoggedNames || [];

  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  batch.update(doc(db, 'families', family.familyCode), {
    todayDateKey: todayKey,
    studyMinutesToday: nextStudy,
    prayersCompletedToday: nextPrayers,
    prayersLoggedNames: nextNames,
    updatedAt: nowTs,
  });

  const eventRef = doc(collection(db, 'families', family.familyCode, 'events'));
  batch.set(eventRef, {
    parentUid: family.parentUid,
    studentUid: family.studentUid,
    actorUid,
    type: 'focus_session_completed',
    title: clampString(`Completed ${delta}-Min Guided Focus Session`, 120),
    detail: clampString(
      `${family.studentName || 'Student'} stayed focused on ${subject} without distractions.`,
      300
    ),
    prayerName: '',
    minutesAdded: delta,
    lat: family.lastLocationLat || 0,
    lng: family.lastLocationLng || 0,
    createdAt: nowTs,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `families/${family.familyCode}`
    );
  }
}

// --- 8. Exam Countdown & Photo Syllabus Plans (/examPlans) ---
export function subscribeExamPlans(
  familyCode: string,
  authUid: string,
  isParentMember: boolean,
  onData: (plans: ExamPlan[]) => void
): Unsubscribe {
  const path = `families/${familyCode}/examPlans`;
  const field = isParentMember ? 'parentUid' : 'studentUid';
  const q = query(
    collection(db, 'families', familyCode, 'examPlans'),
    where(field, '==', authUid),
    limit(15)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: ExamPlan[] = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ExamPlan, 'id'>),
        }))
        .sort((a, b) => a.examDateKey.localeCompare(b.examDateKey));
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function saveExamPlan(
  family: FamilyDoc,
  actorUid: string,
  params: {
    subject: string;
    examTitle: string;
    examDateKey: string;
    topics: string[];
    revisionDays: string[];
  }
): Promise<string> {
  const subject = clampString(params.subject, 80) || 'General';
  const examTitle = clampString(params.examTitle, 140) || `${subject} Exam`;
  const examDateKey = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(params.examDateKey)
    ? params.examDateKey
    : getTodayDateKey();
  const topics = clampStringArray(params.topics, 10, 120);
  const revisionDays = clampStringArray(params.revisionDays, 7, 260);

  const batch = writeBatch(db);
  const nowTs = serverTimestamp();
  const planRef = doc(collection(db, 'families', family.familyCode, 'examPlans'));

  batch.set(planRef, {
    parentUid: family.parentUid,
    studentUid: family.studentUid,
    actorUid,
    subject,
    examTitle,
    examDateKey,
    topics: topics.length > 0 ? topics : [examTitle],
    revisionDays:
      revisionDays.length > 0 ? revisionDays : [`Day 1: Review ${examTitle}`],
    quizScore: -1,
    quizPassed: false,
    walletCredited: false,
    createdAt: nowTs,
    updatedAt: nowTs,
  });

  const eventRef = doc(collection(db, 'families', family.familyCode, 'events'));
  batch.set(eventRef, {
    parentUid: family.parentUid,
    studentUid: family.studentUid,
    actorUid,
    type: 'exam_plan_added',
    title: clampString(`Exam Plan Created · ${subject}`, 120),
    detail: clampString(`${examTitle} on ${examDateKey} (${topics.length} topics extracted).`, 300),
    prayerName: '',
    minutesAdded: 0,
    lat: family.lastLocationLat || 0,
    lng: family.lastLocationLng || 0,
    createdAt: nowTs,
  });

  try {
    await batch.commit();
    return planRef.id;
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.CREATE,
      `families/${family.familyCode}/examPlans`
    );
  }
}

export async function recordExamQuizResult(
  family: FamilyDoc,
  actorUid: string,
  plan: ExamPlan,
  scorePercent: number,
  rewardMinutes = 30
): Promise<boolean> {
  const safeScore = Math.max(0, Math.min(100, Math.round(scorePercent)));
  const passed = safeScore >= 70;
  const shouldCreditWallet = passed && !plan.walletCredited;

  const batch = writeBatch(db);
  const nowTs = serverTimestamp();
  batch.update(doc(db, 'families', family.familyCode, 'examPlans', plan.id), {
    quizScore: safeScore,
    quizPassed: passed || plan.quizPassed,
    walletCredited: plan.walletCredited || shouldCreditWallet,
    updatedAt: nowTs,
  });

  try {
    await batch.commit();
    if (shouldCreditWallet) {
      await creditWalletMinutes(
        family,
        actorUid,
        'exam_quiz',
        rewardMinutes,
        `Passed ${plan.subject} Exam Practice Quiz (${safeScore}%)`
      );
    }
    return shouldCreditWallet;
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `families/${family.familyCode}/examPlans/${plan.id}`
    );
  }
}

export async function deleteExamPlan(
  familyCode: string,
  planId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'families', familyCode, 'examPlans', planId));
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.DELETE,
      `families/${familyCode}/examPlans/${planId}`
    );
  }
}

// --- 9. Parent Content & Distraction Alerts (/contentAlerts) ---
export function subscribeContentAlerts(
  familyCode: string,
  authUid: string,
  isParentMember: boolean,
  onData: (alerts: ParentContentAlert[]) => void
): Unsubscribe {
  const field = isParentMember ? 'parentUid' : 'studentUid';
  const q = query(
    collection(db, 'families', familyCode, 'contentAlerts'),
    where(field, '==', authUid),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: ParentContentAlert[] = snap.docs
        .map((d) => ({
          id: d.id,
          familyCode,
          ...(d.data() as Omit<ParentContentAlert, 'id' | 'familyCode'>),
        }))
        .sort((a, b) => {
          const tA =
            b.createdAt?.toMillis?.() ?? (new Date(b.timestamp).getTime() || 0);
          const tB =
            a.createdAt?.toMillis?.() ?? (new Date(a.timestamp).getTime() || 0);
          return tA - tB;
        });
      onData(list);
    },
    () => {
      // Graceful fallback to localStorage if rules/network reject
      onData([]);
    }
  );
}

export async function saveContentAlertToFirestore(
  family: FamilyDoc,
  actorUid: string,
  alert: ParentContentAlert
): Promise<void> {
  const safeId = /^[a-zA-Z0-9_-]{1,128}$/.test(alert.id)
    ? alert.id
    : `alert_${Date.now()}`;
  const batch = writeBatch(db);
  const nowTs = serverTimestamp();

  const alertRef = doc(db, 'families', family.familyCode, 'contentAlerts', safeId);
  batch.set(alertRef, {
    parentUid: family.parentUid,
    studentUid: family.studentUid,
    actorUid,
    studentName: clampString(alert.studentName || family.studentName || 'Student', 80),
    alertType: alert.alertType,
    queryOrTitle: clampString(alert.queryOrTitle || alert.alertType, 200),
    source: alert.source,
    reason: clampString(alert.reason || '', 240),
    timestamp: clampString(alert.timestamp || new Date().toISOString(), 40),
    status: alert.status === 'reviewed' ? 'reviewed' : 'unread',
    createdAt: nowTs,
    updatedAt: nowTs,
  });

  const eventRef = doc(collection(db, 'families', family.familyCode, 'events'));
  batch.set(eventRef, {
    parentUid: family.parentUid,
    studentUid: family.studentUid,
    actorUid,
    type: 'focus_distraction_alert',
    title: clampString(`${alert.alertType}`, 120),
    detail: clampString(
      `${alert.studentName || 'Student'} (${alert.source}): ${alert.queryOrTitle}`,
      300
    ),
    prayerName: '',
    minutesAdded: 0,
    lat: family.lastLocationLat || 0,
    lng: family.lastLocationLng || 0,
    createdAt: nowTs,
  });

  try {
    await batch.commit();
  } catch {
    // Graceful fallback: localStorage persistence always captures the alert
  }
}

export async function markFirestoreContentAlertReviewed(
  familyCode: string,
  alertId: string
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'families', familyCode, 'contentAlerts', alertId), {
      status: 'reviewed',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch {
    // Local storage update handles immediate offline UI feedback
  }
}

export async function markAllFirestoreContentAlertsReviewed(
  familyCode: string,
  unreadIds: string[]
): Promise<void> {
  if (unreadIds.length === 0) return;
  try {
    const batch = writeBatch(db);
    const nowTs = serverTimestamp();
    for (const id of unreadIds.slice(0, 30)) {
      batch.update(doc(db, 'families', familyCode, 'contentAlerts', id), {
        status: 'reviewed',
        updatedAt: nowTs,
      });
    }
    await batch.commit();
  } catch {
    // Local storage update handles immediate offline UI feedback
  }
}

export function subscribeCompanionProfile(
  familyCode: string,
  onChange: (profile: CompanionProfileDoc | null) => void,
): Unsubscribe {
  const ref = doc(db, 'families', familyCode, 'companion', 'profile');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onChange(null);
        return;
      }
      const data = snap.data() as Partial<CompanionProfileDoc>;
      const todayKey = getTodayDateKey();
      const dhikrDateKey = typeof data.dhikrDateKey === 'string' && data.dhikrDateKey.length === 10
        ? data.dhikrDateKey
        : todayKey;
      onChange({
        parentUid: typeof data.parentUid === 'string' ? data.parentUid : '',
        studentUid: typeof data.studentUid === 'string' ? data.studentUid : '',
        name: clampString(typeof data.name === 'string' ? data.name : EMPTY_COMPANION_PROFILE.name, 28) || 'Habibi',
        barakahPoints: typeof data.barakahPoints === 'number' && Number.isFinite(data.barakahPoints)
          ? Math.max(0, Math.min(1000000, Math.floor(data.barakahPoints)))
          : 0,
        dhikrDateKey,
        dhikrToday: dhikrDateKey === todayKey && typeof data.dhikrToday === 'number' && Number.isFinite(data.dhikrToday)
          ? Math.max(0, Math.min(10000, Math.floor(data.dhikrToday)))
          : 0,
        presetSalahFocus: typeof data.presetSalahFocus === 'boolean' ? data.presetSalahFocus : true,
        presetJummahMode: typeof data.presetJummahMode === 'boolean' ? data.presetJummahMode : true,
        presetTahajjudCalm: typeof data.presetTahajjudCalm === 'boolean' ? data.presetTahajjudCalm : false,
        presetStudyLock: typeof data.presetStudyLock === 'boolean' ? data.presetStudyLock : false,
        updatedAt: data.updatedAt,
      });
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, `families/${familyCode}/companion/profile`);
    },
  );
}

export async function saveCompanionProfile(
  family: FamilyDoc,
  input: {
    name: string;
    barakahPoints: number;
    dhikrDateKey: string;
    dhikrToday: number;
    presetSalahFocus: boolean;
    presetJummahMode: boolean;
    presetTahajjudCalm: boolean;
    presetStudyLock: boolean;
  },
): Promise<void> {
  if (!family.familyCode || !family.parentUid) return;
  const ref = doc(db, 'families', family.familyCode, 'companion', 'profile');
  const safeName = clampString(input.name, 28) || 'Habibi';
  const safeDateKey = /^\d{4}-\d{2}-\d{2}$/.test(input.dhikrDateKey)
    ? input.dhikrDateKey
    : getTodayDateKey();
  try {
    await setDoc(ref, {
      parentUid: family.parentUid,
      studentUid: clampString(family.studentUid || '', 128),
      name: safeName,
      barakahPoints: Math.max(0, Math.min(1000000, Math.floor(input.barakahPoints))),
      dhikrDateKey: safeDateKey,
      dhikrToday: Math.max(0, Math.min(10000, Math.floor(input.dhikrToday))),
      presetSalahFocus: Boolean(input.presetSalahFocus),
      presetJummahMode: Boolean(input.presetJummahMode),
      presetTahajjudCalm: Boolean(input.presetTahajjudCalm),
      presetStudyLock: Boolean(input.presetStudyLock),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `families/${family.familyCode}/companion/profile`);
  }
}

