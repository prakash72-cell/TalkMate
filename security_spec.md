# TalkMate Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. A user profile (`users/{uid}`) cannot self-assign `suspended`, `banned`, or admin privileges; `accountStatus` defaults strictly to `'active'` on create and can only be modified by verified admins.
2. PII (`privateUserData/{uid}`) and preferences (`userPreferences/{uid}`) are strictly readable only by `uid` or a verified admin (`isAdmin()`).
3. Age verification (`ageVerifications/{uid}`) cannot be self-marked `'verified'` by the client SDK; client creates are strictly limited to `'self_declared_unverified'` or `'pending_provider'`.
4. Matchmaking queue (`matchQueue/{uid}`) cannot be dumped via `list` by non-admin users.
5. Messages (`conversations/{conversationId}/messages/{messageId}`) can only be read or created by current participants of the parent `conversations/{conversationId}` document (Master Gate via `get()`).
6. Block relationships (`blockedUsers/{blockId}`) can only be created or removed by `blockerUid == request.auth.uid`.
7. Reports (`reports/{reportId}`) are append-only for reporters (`reportStatus == 'pending'`); only admins can transition status or list all reports.
8. Admin audit logs (`adminAuditLogs/{actionId}`) are strictly append-only by verified admins (updates and deletes denied).
9. Terminal conversation states (`ended`, `blocked`) lock further participant mutations except via admin override.
10. All timestamps (`createdAt`, `updatedAt`, `lastActiveAt`, `queuedAt`, `declaredAt`, `startedAt`, `lastHeartbeat`) must equal `request.time`.

## 2. The Dirty Dozen Attack Payloads
1. **Privilege Escalation**: Create `users/{uid}` with `accountStatus: "active", role: "admin"` -> DENIED (extra key rejected by `hasOnly`).
2. **Self-Verify Age**: Create `ageVerifications/{uid}` with `status: "verified"` -> DENIED (client enum gate).
3. **Spoofed Sender Message**: Create message in `conversations/{c}/messages/{m}` with `senderUid: "other-user"` -> DENIED (`senderUid == request.auth.uid`).
4. **Unauthorized Room Eavesdrop**: Read `conversations/{c}/messages/{m}` as a non-participant -> DENIED (Master Gate `get()`).
5. **Queue Scraping**: Query `list` on `matchQueue` as a non-admin -> DENIED (`resource.data.uid == request.auth.uid`).
6. **PII Leak**: Read `privateUserData/{otherUid}` as another signed-in user -> DENIED (`isOwner` / `isAdmin`).
7. **Self-Unblock Bypass**: Delete `blockedUsers/{blockId}` where `blockedUid == request.auth.uid` (not `blockerUid`) -> DENIED.
8. **Report Tampering**: Update `reports/{reportId}` `reportStatus: "dismissed"` as a regular user -> DENIED.
9. **Timestamp Forgery**: Create message with client-supplied `createdAt` in the past -> DENIED (`createdAt == request.time`).
10. **ID Poisoning**: Create `users/{2000-char-junk-id}` -> DENIED (`isValidId`).
11. **Value Poisoning**: Create message with `messageText` > 1000 chars or boolean -> DENIED (`isValidMessage`).
12. **Audit Log Deletion**: Delete `adminAuditLogs/{actionId}` even as admin -> DENIED (`allow delete: if false`).
