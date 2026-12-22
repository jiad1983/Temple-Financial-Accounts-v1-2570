# Security Specification — Temple Accounting Registration & Approval

## 1. Data Invariants
1. **Default Deny**: No path is readable or writable unless explicitly matched and verified.
2. **Verified Identity**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Admin Authority**: Admin is either the verified bootstrapped admin email (`jiad_1983@hotmail.com` with `email_verified == true`) OR a document present at `/admins/$(request.auth.uid)`. Client claims are never trusted.
4. **Registration Integrity**:
   - Doc ID `{uid}` MUST equal `request.auth.uid` on create.
   - `ownerId` MUST equal `request.auth.uid` on create and remain immutable on update.
   - Applicants can only create registrations with `status == 'pending'`, `reviewedBy == ''`, and `reviewNote == ''`.
   - Applicants CANNOT set `status` to `'approved'` or `'suspended'`.
   - Applicants may only edit their own application details while `status` is `'pending'` or `'rejected'` (and transitioning `'rejected' -> 'pending'`).
   - Only Admin can list all registrations, approve, reject, suspend, reactivate, or delete registrations.
5. **PII Isolation**:
   - `email` and `contactPhone` inside `/registrations/{uid}` are readable ONLY by the document owner (`uid == request.auth.uid`) or Admin.
6. **Master Gate for Cloud Workspaces**:
   - `/templeWorkspaces/{ownerId}` requires EITHER `isAdmin()` OR `(isOwner(ownerId) && isApprovedUser(ownerId))`.
   - Revoking/suspending a registration status immediately blocks workspace reads and writes.
7. **Temporal & Structural Integrity**:
   - `createdAt` and `updatedAt` are strictly validated against `request.time`.
   - Every string field has a `.size()` bound matching `firebase-blueprint.json`.
   - All document IDs match `^[a-zA-Z0-9_\\-]+$` and `<= 128` chars.
   - All `create` checks enforce `hasAll` + `hasOnly`; all `update` branches enforce `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Attack Payloads (All MUST return `PERMISSION_DENIED`)
1. **Unauthenticated read of `/registrations/user1`**: `{ auth: null }` → DENIED.
2. **Self-approval on create**: User creates `/registrations/user1` with `status: "approved"` → DENIED.
3. **Shadow field on create**: User creates `/registrations/user1` with extra `isAdmin: true` → DENIED.
4. **Owner spoofing on create**: `user1` creates `/registrations/user2` with `ownerId: "user2"` → DENIED.
5. **Unverified admin email spoof**: Token has `email: "jiad_1983@hotmail.com", email_verified: false` listing `/registrations` → DENIED.
6. **Applicant self-approving on update**: `user1` updates `/registrations/user1` changing `status: "approved"` → DENIED.
7. **Applicant changing `reviewNote` or `reviewedBy` on update**: `user1` modifies `reviewNote` → DENIED.
8. **Cross-user PII read**: `user2` calls `get(/registrations/user1)` → DENIED.
9. **Blanket list scraping**: Non-admin `user2` calls `list(/registrations)` without matching ownerId → DENIED.
10. **Pending user accessing cloud workspace**: `user1` with `status: "pending"` writes `/templeWorkspaces/user1` → DENIED.
11. **Suspended user accessing cloud workspace**: `user1` with `status: "suspended"` reads/writes `/templeWorkspaces/user1` → DENIED.
12. **Timestamp / ID poisoning**: Create with client-spoofed `createdAt: "2020-01-01"` or 200-char ID or 1000-char `templeName` → DENIED.
