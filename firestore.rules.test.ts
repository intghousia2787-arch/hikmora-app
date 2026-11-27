/**
 * Security Rules Specification Verification Tests (Dirty Dozen)
 * Run against Firebase Firestore Emulator with @firebase/rules-unit-testing.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
  reason: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection on User Create',
    collectionPath: 'users/parent_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: {
      uid: 'parent_1',
      displayName: 'Amina',
      contactEmail: 'amina@example.com',
      contactPhone: '+919000000000',
      role: 'parent',
      familyCode: 'ILM-492',
      preferredLanguage: 'en',
      isAdmin: true,
    },
    reason: 'Blocked by isValidUserProfile().keys().hasOnly(...)',
  },
  {
    id: 2,
    name: 'Identity Spoofing on Family Create',
    collectionPath: 'families/ILM-492',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { parentUid: 'victim_uid' },
    reason: 'Blocked by incoming().parentUid == request.auth.uid',
  },
  {
    id: 3,
    name: 'Unverified Email Write',
    collectionPath: 'families/ILM-492',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by isVerified() checking request.auth.token.email_verified == true',
  },
  {
    id: 4,
    name: 'ID Poisoning on Family Code',
    collectionPath: 'families/INVALID_LONG_CODE_9999999999999',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by isValidFamilyCode(familyCode)',
  },
  {
    id: 5,
    name: 'Non-Atomic Family Creation',
    collectionPath: 'families/ILM-999',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by existsAfter(/databases/$(database)/documents/pairingCodes/ILM-999)',
  },
  {
    id: 6,
    name: 'Cross-Family PII Read',
    collectionPath: 'families/ILM-492',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked because caller is neither parentUid nor studentUid',
  },
  {
    id: 7,
    name: 'Blanket Collection Scraping',
    collectionPath: 'users',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by allow list: if false on /users, /families, and /pairingCodes',
  },
  {
    id: 8,
    name: 'PIN Tampering by Student',
    collectionPath: 'families/ILM-492',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { pinHash: '0'.repeat(64) },
    reason: 'Blocked by incoming().pinHash == existing().pinHash',
  },
  {
    id: 9,
    name: 'Double Claim Hijack',
    collectionPath: 'families/ILM-492',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { studentUid: 'attacker_uid' },
    reason: 'Blocked because existing().studentUid == "" fails when already claimed',
  },
  {
    id: 10,
    name: 'Array Overflow & Value Poisoning',
    collectionPath: 'families/ILM-492',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: {
      prayersLoggedNames: ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha', 'Extra'],
      studyMinutesToday: 99999,
    },
    reason: 'Blocked by isValidFamily() array size <= 5 and studyMinutesToday <= 1440',
  },
  {
    id: 11,
    name: 'Timestamp Forgery on Event Create',
    collectionPath: 'families/ILM-492/events/evt_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    reason: 'Blocked by incoming().createdAt == request.time',
  },
  {
    id: 12,
    name: 'Audit Log Tampering',
    collectionPath: 'families/ILM-492/events/evt_1',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by allow update: if false; allow delete: if false;',
  },
];
