# IlmSafe Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **PII Isolation**: `/users/{userId}` contains `contactEmail` and `contactPhone`. Only `request.auth.uid == userId` may read or write it; `list` and `delete` are denied.
2. **Pairing Code Zero-PII Gate**: `/pairingCodes/{familyCode}` exposes zero PII and forbids `list`. Creating a family requires atomically creating both `/families/{familyCode}` and `/pairingCodes/{familyCode}`.
3. **Family Membership Master Gate**: Only `parentUid` or `studentUid` may read `/families/{familyCode}` or create/read documents in `/families/{familyCode}/events` and `/families/{familyCode}/tutorMessages`.
4. **Immutable Ownership & PIN Protection**: `parentUid`, `familyCode`, `pinHash`, and `createdAt` cannot be altered after creation by any client write.
5. **Action-Scoped Mutations**: Every `update` on `/families/{familyCode}` must pass `isValidFamily(incoming())` and match a strictly allowlisted `affectedKeys().hasOnly(...)` action branch.
6. **Temporal Integrity**: All `createdAt` fields must equal `request.time` on creation and remain immutable; all `updatedAt` fields must equal `request.time` on updates.
7. **Query Enforcement Without O(n) Reads**: Subcollection `list` rules check `resource.data.parentUid == request.auth.uid || resource.data.studentUid == request.auth.uid` directly without calling `get()` or `exists()`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Shadow Field Injection on User Create**: Creating `/users/{uid}` with extra field `isAdmin: true`.
2. **Identity Spoofing on Family Create**: Creating `/families/ILM-123` where `parentUid` is another user's UID.
3. **Unverified Email Write**: Creating `/families/ILM-123` when `request.auth.token.email_verified == false`.
4. **ID Poisoning**: Creating `/families/ILM-123` with a 200-character invalid document ID or invalid format.
5. **Non-Atomic Family Creation**: Creating `/families/ILM-999` without creating `/pairingCodes/ILM-999` in the same batch.
6. **Cross-Family PII Read**: Authenticated non-member calling `get` on `/families/ILM-492` or `/users/otherUid`.
7. **Blanket Collection Scraping**: Calling `list` on `/users`, `/families`, or `/pairingCodes`.
8. **PIN Tampering / Hijack**: Student attempting to overwrite `pinHash` or `parentUid` on `/families/ILM-492`.
9. **Double Claim Hijack**: Outsider trying to overwrite `studentUid` on an already-claimed family where `existing().studentUid != ''`.
10. **Value Poisoning / Array Overflow**: Setting `prayersLoggedNames` to 6 items or `studyMinutesToday` to `-50` or `99999`.
11. **Timestamp Forgery**: Creating a `FamilyEvent` with a client-forged `createdAt` instead of `request.time`.
12. **Audit Log Tampering**: Attempting to `update` or `delete` a document in `/families/ILM-492/events/{eventId}`.
