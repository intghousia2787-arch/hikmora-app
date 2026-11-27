import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'parent' | 'student';
export type SupportedLanguage = 'en' | 'te' | 'ur' | 'hi';
export type SafetyStatus = 'SAFE' | 'RED_ALERT';
export type LocationSource = 'none' | 'checkin' | 'sos';
export type HomeworkStatus =
  | 'NONE'
  | 'LOCKED_PENDING'
  | 'UNLOCKED_PASSED'
  | 'UNLOCKED_MANUAL';

export type StudentClassOption =
  | ''
  | 'Class 6'
  | 'Class 7'
  | 'Class 8'
  | 'Class 9'
  | 'Class 10'
  | 'Class 11'
  | 'Class 12';

export const STUDENT_CLASSES: Exclude<StudentClassOption, ''>[] = [
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
];

export const FAMILY_CODE_REGEX = /^(HIK|ILM)-[A-Z0-9]{3}$/;

export interface UserProfile {
  uid: string;
  displayName: string;
  contactEmail: string;
  contactPhone: string;
  role: UserRole;
  familyCode: string;
  preferredLanguage: SupportedLanguage;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FamilyDoc {
  familyCode: string;
  parentUid: string;
  parentName: string;
  parentLanguage: SupportedLanguage;
  pinHash: string;
  studentUid: string;
  studentName: string;
  studentClass: StudentClassOption;
  studentCity: string;
  studentPhone: string;
  todayDateKey: string;
  studyMinutesToday: number;
  prayersCompletedToday: number;
  prayersLoggedNames: string[];
  safetyStatus: SafetyStatus;
  sosTriggeredAt: string;
  lastLocationLat: number;
  lastLocationLng: number;
  lastLocationUpdatedAt: string;
  lastLocationSource: LocationSource;
  homeworkStatus: HomeworkStatus;
  homeworkSubject: string;
  homeworkTopic: string;
  homeworkConcepts: string[];
  homeworkFreeTimeMinutes: number;
  homeworkAssignedAt: string;
  homeworkUnlockedAt: string;
  homeworkLastScore: number;
  homeworkMissedConcepts: string[];
  homeworkCooldownUntil: string;
  homeworkAttemptCount: number;
  homeworkVoiceNotifPending: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type FamilyEventType =
  | 'prayer_completed'
  | 'study_session'
  | 'sos_triggered'
  | 'sos_resolved'
  | 'location_checkin'
  | 'homework_assigned'
  | 'homework_quiz_passed'
  | 'homework_quiz_failed'
  | 'homework_manual_unlock'
  | 'teachback_recorded'
  | 'schedule_added'
  | 'schedule_revised'
  | 'low_battery_alert'
  | 'safe_arrival'
  | 'bonus_pass_granted';

export interface FamilyEvent {
  id: string;
  parentUid: string;
  studentUid: string;
  actorUid: string;
  type: FamilyEventType;
  title: string;
  detail: string;
  prayerName: string;
  minutesAdded: number;
  lat: number;
  lng: number;
  createdAt?: Timestamp;
}

export interface TutorMessage {
  id: string;
  parentUid: string;
  studentUid: string;
  actorUid: string;
  sender: 'student' | 'tutor';
  text: string;
  subject: string;
  hasImage: boolean;
  createdAt?: Timestamp;
}

export interface TeachBackNote {
  id: string;
  parentUid: string;
  studentUid: string;
  actorUid: string;
  subject: string;
  topic: string;
  durationSeconds: number;
  audioBase64: string;
  audioMimeType: string;
  listenedByParent: boolean;
  createdAt?: Timestamp;
}

export type ScheduleCategory = 'exam' | 'tuition' | 'revision';

export interface ScheduleItem {
  id: string;
  parentUid: string;
  studentUid: string;
  actorUid: string;
  title: string;
  subject: string;
  category: ScheduleCategory;
  scheduledIso: string;
  displayDateTime: string;
  spokenNote: string;
  revisedByStudent: boolean;
  revisedAt: string;
  createdAt?: Timestamp;
}

export type SafePlaceCategory = 'school' | 'tuition' | 'masjid';

export interface SafePlace {
  id: string;
  parentUid: string;
  studentUid: string;
  actorUid: string;
  name: string;
  category: SafePlaceCategory;
  address: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  mapsUri: string;
  createdAt?: Timestamp;
}

export type PingType = 'none' | 'low_battery' | 'safe_arrival';

export interface EngagementState {
  parentUid: string;
  studentUid: string;
  bonusPassExpiresAt: string;
  bonusPassReason: string;
  bonusPassGrantedAt: string;
  bonusPassMinutes: number;
  batteryLevel: number;
  batteryCharging: boolean;
  batteryUpdatedAt: string;
  pingId: string;
  pingType: PingType;
  pingPlaceName: string;
  pingPlaceCategory: 'none' | SafePlaceCategory;
  pingMessage: string;
  pingCreatedAt: string;
  pingAcknowledged: boolean;
  updatedAt?: Timestamp;
}

export const EMPTY_ENGAGEMENT_STATE: Omit<EngagementState, 'parentUid' | 'studentUid'> = {
  bonusPassExpiresAt: '',
  bonusPassReason: '',
  bonusPassGrantedAt: '',
  bonusPassMinutes: 0,
  batteryLevel: -1,
  batteryCharging: false,
  batteryUpdatedAt: '',
  pingId: '',
  pingType: 'none',
  pingPlaceName: '',
  pingPlaceCategory: 'none',
  pingMessage: '',
  pingCreatedAt: '',
  pingAcknowledged: true,
};

export type PrayerName = 'Fajr' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha';

export interface PrayerTimingsData {
  city: string;
  readableDate: string;
  hijriDate: string;
  timezone: string;
  timings: Record<PrayerName, string>;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  concept: string;
  explanation: string;
}
