# CEPCOM Firestore Security Specification

## 1. Data Invariants
- Every document in `users/{userId}` must belong to `request.auth.uid` on creation, start with `role: 'user'` and `plan: 'free'`, and verify `createdAt == request.time`.
- Users can only update their own `displayName`, `premiumRequested`, `visitCount`, `totalSecondsSpent`, and `lastActiveAt`; only verified admins (`cepcom00@gmail.com` with `email_verified == true` or doc in `admins/{uid}`) may modify `plan`, `role`, or `adminNotes`.
- `user_sessions/{sessionId}` documents require `uid == request.auth.uid`, valid `YYYY-MM-DD` `dateISO`, bounded `durationSeconds` (`0 <= durationSeconds <= 86400`), and `startedAt == request.time`.
- `admins/{adminUid}`, `ai_knowledge/{entryId}`, `custom_opportunities/{oppId}`, and `app_config/{configId}` can only be created, updated, or deleted by verified admins.
- Non-admins cannot list `users` or `admins` (PII isolation), and can only list their own `user_sessions` (`resource.data.uid == request.auth.uid`) and active `ai_knowledge` (`resource.data.active == true`).

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. Self-escalation on `users/{uid}` create (`plan: 'premium'`, `role: 'admin'`) -> `PERMISSION_DENIED`.
2. Self-upgrade on `users/{uid}` update (`affectedKeys: ['plan']`) -> `PERMISSION_DENIED`.
3. Shadow ghost field injection on `users/{uid}` create (`isVerified: true`) -> `PERMISSION_DENIED`.
4. Unverified email spoofing admin email (`email: 'cepcom00@gmail.com'`, `email_verified: false`) -> `PERMISSION_DENIED`.
5. Non-admin reading another user's `users/{otherUid}` or listing `users` -> `PERMISSION_DENIED`.
6. Oversized document ID (`1500` chars) on `users/{badId}` -> `PERMISSION_DENIED`.
7. Client-forged past/future `createdAt` timestamp on `users/{uid}` create -> `PERMISSION_DENIED`.
8. Non-admin creating/updating `ai_knowledge/{entryId}` -> `PERMISSION_DENIED`.
9. Non-admin toggling `app_config/premium` mode to `promo_free_all` -> `PERMISSION_DENIED`.
10. Non-admin reading inactive `ai_knowledge` (`active: false`) -> `PERMISSION_DENIED`.
11. Creating `user_sessions/{id}` with another user's `uid` -> `PERMISSION_DENIED`.
12. Negative or unbounded `durationSeconds` (`-5` or `9999999`) in `user_sessions/{id}` -> `PERMISSION_DENIED`.
