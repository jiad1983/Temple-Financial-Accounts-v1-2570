# Security Specification — Temple Accounting Registration & Approval

## 1. Data Invariants
1. **Default Deny**: No path is readable or writable unless explicitly matched and verified.
2. **Active Identity**:
   - Standard email / Google accounts require `request.auth != null && request.auth.token.email_verified == true`.
   - Phone / username accounts registered without an email inbox use the synthetic format `^[a-z0-9._\-]{3,40}@wat\.local$` and remain gated behind admin approval before accessing any cloud workspace.
3. **Admin Authority**: Admin is either the verified bootstrapped admin email (`jiad_1983@hotmail.com` with `email_verified == true`) OR a document present at `/admins/$(request.auth.uid)` with `email_verified == true`. Synthetic `@wat.local` accounts and unverified emails can **never** gain admin access. Client claims are never trusted.
4. **Public Developer Credit (`/appConfig/developer`)**:
   - Strictly limited to the single document ID `'developer'` (`allow get` only; `allow list: if false`).
   - Contains only public app credit/version metadata (`name`, `organization`, `contact`, `version`, `note`, `updatedBy`, `updatedAt`) with no user PII.
   - Only verified Admin can create, update, or delete it, with `updatedBy == request.auth.uid` and `updatedAt == request.time`.
5. **Registration Integrity**:
   - Doc ID `{uid}` MUST equal `request.auth.uid` on create.
   - `ownerId` MUST equal `request.auth.uid` on create and remain immutable on update.
   - `email` MUST match a valid email format (`^[^\s@]+@[^\s@]+\.[^\s@]+$`, length 3–200), equal `request.auth.token.email` on create, and remain immutable on update.
   - `reviewedBy` MUST be `''` on create, equal `request.auth.uid` on Admin review, and satisfy `isValidId` whenever non-empty.
   - Applicants can only create registrations with `status == 'pending'`, `reviewedBy == ''`, and `reviewNote == ''`.
   - Applicants CANNOT set `status` to `'approved'` or `'suspended'`.
   - Applicants may only edit their own application details while `status` is `'pending'` or `'rejected'` (and transitioning `'rejected' -> 'pending'`).
   - Only Admin can list all registrations, approve, reject, suspend, reactivate, or delete registrations.
6. **PII Isolation**:
   - `email` and `contactPhone` inside `/registrations/{uid}` are readable ONLY by the document owner (`uid == request.auth.uid`) or verified Admin.
7. **Master Gate for Cloud Workspaces**:
   - `/templeWorkspaces/{ownerId}` requires EITHER `isAdmin()` OR `(isOwner(ownerId) && isApprovedUser(ownerId))`.
   - Revoking/suspending a registration status immediately blocks workspace reads and writes.
   - `templeCount` MUST be an integer between `1` and `50` matching `storeData.temples.size()`.
   - Top-level `activeTempleId` MUST match `storeData.activeTempleId`, and optional `storeData.developer` MUST be a map if present.
8. **Temporal & Structural Integrity**:
   - `createdAt` and `updatedAt` are strictly validated against `request.time`.
   - Every string field has a `.size()` bound matching `firebase-blueprint.json`.
   - All document IDs match `^[a-zA-Z0-9_\-]+$` and `<= 128` chars.
   - All `create` checks enforce `hasAll` + `hasOnly`; all `update` branches enforce `affectedKeys().hasOnly(...)`.

## 2. Reference Attack Payloads (All MUST return `PERMISSION_DENIED`)
1. **Unauthenticated read of `/registrations/user1`**: `{ auth: null }` → DENIED.
2. **Self-approval on create**: User creates `/registrations/user1` with `status: "approved"` → DENIED.
3. **Shadow field on create**: User creates `/registrations/user1` with extra `isAdmin: true` → DENIED.
4. **Owner spoofing on create**: `user1` creates `/registrations/user2` with `ownerId: "user2"` → DENIED.
5. **Unverified admin email spoof**: Token has `email: "jiad_1983@hotmail.com", email_verified: false` listing `/registrations` → DENIED.
6. **Synthetic `@wat.local` admin escalation**: Token has `email: "jiad_1983@wat.local", email_verified: false` reading `/admins/spoof1` or writing `/appConfig/developer` → DENIED.
7. **Applicant self-approving on update**: `user1` updates `/registrations/user1` changing `status: "approved"` → DENIED.
8. **Applicant changing `reviewNote` or `reviewedBy` on update**: `user1` modifies `reviewNote` → DENIED.
9. **Cross-user PII read**: `user2` calls `get(/registrations/user1)` → DENIED.
10. **Blanket list scraping**: Non-admin `user2` calls `list(/registrations)` without matching `ownerId` → DENIED.
11. **Pending user accessing cloud workspace**: `user1` with `status: "pending"` writes `/templeWorkspaces/user1` → DENIED.
12. **Suspended user accessing cloud workspace**: `user1` with `status: "suspended"` reads/writes `/templeWorkspaces/user1` → DENIED.
13. **Timestamp / ID / email poisoning**: Create with client-spoofed `createdAt: "2020-01-01"`, invalid email format, 200-char ID, or 1000-char `templeName` → DENIED.
14. **Listing or unauthorized write on `/appConfig`**: Unauthenticated or non-admin calls `list(/appConfig)`, `get(/appConfig/other)`, or `set(/appConfig/developer)` → DENIED.
15. **Workspace metadata mismatch**: Writing `/templeWorkspaces/user1` with mismatched `activeTempleId`, float `templeCount`, or non-map `storeData.developer` → DENIED.
