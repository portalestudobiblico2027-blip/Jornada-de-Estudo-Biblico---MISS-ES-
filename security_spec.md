# Security Spec — 1ª Jornada de Estudo Bíblico 2027

## 1. Data Invariants
1. **Role Isolation**: Users can never create or update their own document in `/roles/{userId}` or attach a `role` shadow field to `/users/{userId}`. Only a verified administrator (`email_verified == true` and bootstrapped admin email or `/roles/{uid}.role == 'administrador'`) can assign roles.
2. **PII Isolation**: `/users/{userId}` and `/registrations/{registrationId}` contain PII (`email`, `phone`, `church`) and are strictly restricted to the owning user (`userId == request.auth.uid`) or verified staff (`administrador` / `instrutor`).
3. **LGPD Consent**: Every registration requires `lgpdAccepted == true` and must reference an existing course document in `/courses/{courseId}`.
4. **Immutable Ownership & Timestamps**: `userId`, `ownerId`, `authorId`, `createdAt` are validated against `request.auth.uid` and `request.time` on creation and locked immutable on updates.
5. **Material & Announcement Counters**: Students may increment `downloadsCount` on `/materials/{id}` or `viewsCount` on `/announcements/{id}` strictly by `+1` via `affectedKeys().hasOnly(...)`, preventing arbitrary manipulation or content editing.
6. **Student Q&A Lifecycle**: Students can create doubts only with `status == 'Pendente'` and `userId == request.auth.uid`. Only verified staff can answer doubts or transition `status`.
7. **Immutable Assessment Trail**: Quiz attempts (`/quizAttempts/{attemptId}`) are immutable once created for students; only administrators can adjust or delete records.
8. **Query Enforcement**: Every `allow list` on private collections (`/registrations`, `/doubts`, `/quizAttempts`) explicitly checks `resource.data.userId == request.auth.uid || isStaff()`.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Self-Role Escalation**: Student writes `{ "uid": "u1", "role": "administrador" }` to `/roles/u1`.
2. **Shadow Field on User Profile**: Student writes `{ "uid": "u1", "displayName": "A", "email": "a@b.com", "isAdmin": true, "createdAt": t, "updatedAt": t }` to `/users/u1`.
3. **Unverified Admin Email Spoof**: Caller with `email: "portal.estudobiblico2027@gmail.com"` and `email_verified: false` reads `/registrations`.
4. **Cross-User PII Read**: Student `u1` calls `get` or `list` on `/registrations` belonging to `u2`.
5. **Registration Without LGPD**: Student writes registration with `lgpdAccepted: false`.
6. **Orphan Registration**: Student writes registration referencing non-existent `courseId: "ghost-999"`.
7. **Forged Doubt Answer**: Student creates doubt with `status: "Respondida"` and `answer: "Fake"`.
8. **Student Edits Material Body**: Student updates `title` or `pdfUrl` on `/materials/m1`.
9. **Counter Inflation**: Student updates `downloadsCount` on `/materials/m1` from `5` to `9999`.
10. **ID Poisoning**: Caller writes `/courses/` with document ID longer than 128 chars or containing spaces/`$`.
11. **Value Poisoning on Doubt Update**: Staff updates `question` with a 5000-character string exceeding `maxLength: 2000`.
12. **Client-Side Timestamp Forgery**: Student creates `/quizAttempts/a1` with `createdAt` set to a past year instead of `request.time`.
