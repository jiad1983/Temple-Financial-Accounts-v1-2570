import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { AccountingStore, DeveloperInfo, RegistrationStatus, TempleRegistration } from '../types/accounting';
import { estimateUtf8Bytes, WORKSPACE_LIMIT_BYTES } from '../utils/accounting';
import { haveSyncedDataChanges, mergeStoresThreeWay } from '../utils/syncMerge';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
auth.languageCode = 'th';
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const BOOTSTRAPPED_ADMIN_EMAIL = 'jiad_1983@hotmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function isQuotaError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return msg.toLowerCase().includes('quota exceeded');
}

const clampStr = (val: string, max: number): string => val.trim().slice(0, max);

// Remove undefined fields recursively so Firestore native maps never reject payloads
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

export const SYNTHETIC_EMAIL_DOMAIN = '@wat.local';

export function isSyntheticEmail(email: string | null | undefined): boolean {
  return Boolean(email && email.toLowerCase().endsWith(SYNTHETIC_EMAIL_DOMAIN));
}

export function formatAccountIdentifier(email: string | null | undefined): string {
  const raw = String(email || '').trim();
  if (isSyntheticEmail(raw)) {
    return raw.slice(0, raw.length - SYNTHETIC_EMAIL_DOMAIN.length);
  }
  return raw;
}

export function normalizeLoginIdentifier(raw: string): {
  authEmail: string;
  isSynthetic: boolean;
  displayIdentifier: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error('กรุณากรอกเบอร์โทรศัพท์หรือชื่อผู้ใช้');
  }
  if (trimmed.includes('@')) {
    const lower = trimmed.toLowerCase();
    if (lower.endsWith(SYNTHETIC_EMAIL_DOMAIN)) {
      throw new Error('กรุณากรอกเฉพาะเบอร์โทรศัพท์หรือชื่อผู้ใช้โดยไม่ต้องใส่ @wat.local');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lower)) {
      throw new Error('รูปแบบอีเมลไม่ถูกต้อง');
    }
    return { authEmail: lower, isSynthetic: false, displayIdentifier: lower };
  }

  // Phone number (digits, spaces, hyphens, parentheses)
  if (/^[0-9\s\-()+]+$/.test(trimmed)) {
    const digits = trimmed.replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 15) {
      throw new Error('กรุณากรอกเบอร์โทรศัพท์ให้ครบถ้วน (8–15 หลัก)');
    }
    return {
      authEmail: `${digits}${SYNTHETIC_EMAIL_DOMAIN}`,
      isSynthetic: true,
      displayIdentifier: digits,
    };
  }

  // ASCII username (a-z, 0-9, dot, underscore, hyphen)
  const slug = trimmed.toLowerCase();
  if (!/^[a-z0-9._\-]{3,32}$/.test(slug)) {
    throw new Error(
      'ชื่อผู้ใช้ต้องเป็นตัวอักษรภาษาอังกฤษพิมพ์เล็ก ตัวเลข หรือ . _ - ความยาว 3–32 ตัว (หรือใช้เบอร์โทรศัพท์)'
    );
  }
  return {
    authEmail: `${slug}${SYNTHETIC_EMAIL_DOMAIN}`,
    isSynthetic: true,
    displayIdentifier: slug,
  };
}

export function formatAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const msg = error instanceof Error ? error.message : String(error);

  // Pass through our own Thai validation messages
  if (!code && /[ก-๙]/.test(msg)) {
    return msg;
  }

  if (code === 'auth/email-already-in-use' || msg.includes('email-already-in-use')) {
    return 'เบอร์โทรศัพท์ / ชื่อผู้ใช้นี้ถูกใช้สมัครไว้แล้ว กรุณาเข้าสู่ระบบแทน';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found' ||
    msg.includes('invalid-credential')
  ) {
    return 'เบอร์โทรศัพท์ / ชื่อผู้ใช้ หรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง';
  }
  if (code === 'auth/invalid-email' || msg.includes('invalid-email')) {
    return 'รูปแบบเบอร์โทรศัพท์ ชื่อผู้ใช้ หรืออีเมลไม่ถูกต้อง';
  }
  if (code === 'auth/weak-password' || msg.includes('weak-password')) {
    return 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร';
  }
  if (code === 'auth/too-many-requests' || msg.includes('too-many-requests')) {
    return 'ทำรายการบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง';
  }
  if (code === 'auth/operation-not-allowed' || msg.includes('operation-not-allowed')) {
    return 'ยังไม่ได้เปิดใช้งานระบบบัญชี/รหัสผ่านใน Firebase Console (Authentication → Sign-in method → Email/Password)';
  }
  if (code === 'auth/network-request-failed' || msg.includes('network-request-failed')) {
    return 'ไม่สามารถเชื่อมต่ออินเทอร์เน็ตได้ กรุณาตรวจสอบสัญญาณแล้วลองใหม่';
  }
  if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
    return 'เบราว์เซอร์บล็อกหน้าต่างล็อกอิน Google กรุณาอนุญาตป๊อปอัปหรือใช้เบอร์โทร/ชื่อผู้ใช้แทน';
  }
  return 'ไม่สามารถดำเนินการได้ กรุณาลองใหม่อีกครั้ง';
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signUpWithEmail(
  identifier: string,
  password: string,
  displayName: string
): Promise<{ user: User; isSynthetic: boolean; displayIdentifier: string }> {
  const norm = normalizeLoginIdentifier(identifier);
  if (!norm.isSynthetic && norm.authEmail === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
    throw new Error('อีเมลนี้สงวนไว้สำหรับผู้ดูแลระบบ กรุณาเข้าสู่ระบบด้วยบัญชี Google');
  }
  const cred = await createUserWithEmailAndPassword(auth, norm.authEmail, password);
  const cleanName = clampStr(displayName, 120);
  if (cleanName) {
    await updateProfile(cred.user, { displayName: cleanName });
  }
  if (!norm.isSynthetic) {
    await sendEmailVerification(cred.user);
  }
  return { user: cred.user, isSynthetic: norm.isSynthetic, displayIdentifier: norm.displayIdentifier };
}

export async function signInWithEmail(identifier: string, password: string): Promise<User> {
  const norm = normalizeLoginIdentifier(identifier);
  const cred = await signInWithEmailAndPassword(auth, norm.authEmail, password);
  return cred.user;
}

export async function resendVerificationEmail(user: User): Promise<void> {
  await sendEmailVerification(user);
}

export async function resetPasswordEmail(identifier: string): Promise<void> {
  const norm = normalizeLoginIdentifier(identifier);
  if (norm.isSynthetic) {
    throw new Error(
      'บัญชีที่สมัครด้วยเบอร์โทรหรือชื่อผู้ใช้ไม่สามารถส่งลิงก์รีเซ็ตทางอีเมลได้ กรุณาติดต่อผู้ดูแลระบบเพื่อช่วยรีเซ็ตรหัสผ่านครับ'
    );
  }
  await sendPasswordResetEmail(auth, norm.authEmail);
}

export async function refreshUserVerification(user: User): Promise<{
  user: User;
  emailVerified: boolean;
}> {
  await reload(user);
  const refreshed = auth.currentUser || user;
  if (refreshed.emailVerified) {
    await refreshed.getIdToken(true);
  }
  return { user: refreshed, emailVerified: Boolean(refreshed.emailVerified) };
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function checkIsAdmin(user: User): Promise<boolean> {
  if (!user.emailVerified) return false;
  if ((user.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
    return true;
  }
  const path = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch (error) {
    console.warn('Admin check skipped:', error);
    return false;
  }
}

export interface RegistrationFormInput {
  templeName: string;
  templeAddress: string;
  contactName: string;
  contactPhone: string;
  note: string;
}

export async function submitTempleRegistration(
  user: User,
  input: RegistrationFormInput
): Promise<void> {
  const path = `registrations/${user.uid}`;
  const templeName = clampStr(input.templeName, 150);
  const contactName = clampStr(input.contactName, 120);
  if (templeName.length < 2) {
    throw new Error('กรุณากรอกชื่อวัดอย่างน้อย 2 ตัวอักษร');
  }
  if (contactName.length < 2) {
    throw new Error('กรุณากรอกชื่อผู้ติดต่ออย่างน้อย 2 ตัวอักษร');
  }
  try {
    await setDoc(doc(db, 'registrations', user.uid), {
      ownerId: user.uid,
      email: clampStr(user.email || '', 200),
      displayName: clampStr(user.displayName || contactName, 120),
      templeName,
      templeAddress: clampStr(input.templeAddress, 300),
      contactName,
      contactPhone: clampStr(input.contactPhone, 40),
      note: clampStr(input.note, 500),
      status: 'pending',
      reviewNote: '',
      reviewedBy: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateOwnRegistration(
  user: User,
  input: RegistrationFormInput
): Promise<void> {
  const path = `registrations/${user.uid}`;
  const templeName = clampStr(input.templeName, 150);
  const contactName = clampStr(input.contactName, 120);
  if (templeName.length < 2) {
    throw new Error('กรุณากรอกชื่อวัดอย่างน้อย 2 ตัวอักษร');
  }
  if (contactName.length < 2) {
    throw new Error('กรุณากรอกชื่อผู้ติดต่ออย่างน้อย 2 ตัวอักษร');
  }
  try {
    await updateDoc(doc(db, 'registrations', user.uid), {
      displayName: clampStr(user.displayName || contactName, 120),
      templeName,
      templeAddress: clampStr(input.templeAddress, 300),
      contactName,
      contactPhone: clampStr(input.contactPhone, 40),
      note: clampStr(input.note, 500),
      status: 'pending',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function reviewRegistration(
  adminUid: string,
  targetUid: string,
  status: RegistrationStatus,
  reviewNote: string
): Promise<void> {
  const path = `registrations/${targetUid}`;
  try {
    await updateDoc(doc(db, 'registrations', targetUid), {
      status,
      reviewNote: clampStr(reviewNote, 500),
      reviewedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRegistration(targetUid: string): Promise<void> {
  const path = `registrations/${targetUid}`;
  try {
    await deleteDoc(doc(db, 'registrations', targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeOwnRegistration(
  uid: string,
  onData: (reg: TempleRegistration | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `registrations/${uid}`;
  return onSnapshot(
    doc(db, 'registrations', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as TempleRegistration) : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeAllRegistrations(
  onData: (regs: TempleRegistration[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'registrations';
  const q = query(collection(db, path), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as TempleRegistration);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export class CloudConflictError extends Error {
  constructor(message = 'พบการแก้ไขข้อมูลที่ใหม่กว่าจากอุปกรณ์อื่น กรุณาโหลดข้อมูลล่าสุดก่อนบันทึกทับ') {
    super(message);
    this.name = 'CloudConflictError';
  }
}

export class WorkspaceTooLargeError extends Error {
  public readonly sizeBytes: number;
  constructor(sizeBytes: number) {
    super(
      `ขนาดข้อมูล (${Math.ceil(sizeBytes / 1024)} KB) เกินขีดจำกัดของคลาวด์ กรุณาลบ Snapshot เก่าหรือสำรองเป็นไฟล์ .json`
    );
    this.name = 'WorkspaceTooLargeError';
    this.sizeBytes = sizeBytes;
  }
}

export interface LoadedCloudWorkspace {
  store: AccountingStore;
  updatedAtMs: number | null;
}

export interface SaveCloudWorkspaceResult {
  updatedAtMs: number | null;
  sizeBytes: number;
  mergedStore: AccountingStore;
  wasMerged: boolean;
}

function readTimestampMs(val: unknown): number | null {
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return null;
}

function sanitizeStoreForCloud(store: AccountingStore): AccountingStore {
  const safeTemples = store.temples.slice(0, 50);
  const rawActiveId = clampStr(store.activeTempleId || safeTemples[0]?.id || 'temple-1', 100);
  const activeTempleId = safeTemples.some((t) => t.id === rawActiveId)
    ? rawActiveId
    : clampStr(safeTemples[0]?.id || 'temple-1', 100);
  return stripUndefined({
    activeTempleId,
    temples: safeTemples,
    ...(store.developer ? { developer: store.developer } : {}),
  });
}

export async function loadCloudWorkspace(ownerId: string): Promise<LoadedCloudWorkspace | null> {
  const path = `templeWorkspaces/${ownerId}`;
  try {
    const snap = await getDoc(doc(db, 'templeWorkspaces', ownerId));
    if (!snap.exists()) return null;
    const data = snap.data();
    const storeData = data.storeData as AccountingStore | undefined;
    if (storeData && Array.isArray(storeData.temples) && storeData.temples.length > 0) {
      return {
        store: storeData,
        updatedAtMs: readTimestampMs(data.updatedAt),
      };
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeCloudWorkspace(
  ownerId: string,
  onUpdate: (
    remote: LoadedCloudWorkspace | null,
    meta: { hasPendingWrites: boolean; fromCache: boolean }
  ) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `templeWorkspaces/${ownerId}`;
  return onSnapshot(
    doc(db, 'templeWorkspaces', ownerId),
    (snap) => {
      const meta = {
        hasPendingWrites: snap.metadata.hasPendingWrites,
        fromCache: snap.metadata.fromCache,
      };
      if (!snap.exists()) {
        onUpdate(null, meta);
        return;
      }
      const data = snap.data();
      const storeData = data.storeData as AccountingStore | undefined;
      if (storeData && Array.isArray(storeData.temples) && storeData.temples.length > 0) {
        onUpdate(
          {
            store: storeData,
            updatedAtMs: readTimestampMs(data.updatedAt),
          },
          meta
        );
      } else {
        onError(new Error('ข้อมูลบนคลาวด์ไม่สมบูรณ์ ระบบระงับการบันทึกทับเพื่อป้องกันข้อมูลสูญหาย'));
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveCloudWorkspace(
  ownerId: string,
  store: AccountingStore,
  isNewDoc: boolean,
  expectedUpdatedAtMs?: number | null,
  mergeBase?: AccountingStore | null
): Promise<SaveCloudWorkspaceResult> {
  const path = `templeWorkspaces/${ownerId}`;
  const cleanStore = sanitizeStoreForCloud(store);

  const initialSizeBytes = estimateUtf8Bytes(JSON.stringify(cleanStore)) + 2048;
  if (initialSizeBytes > WORKSPACE_LIMIT_BYTES) {
    throw new WorkspaceTooLargeError(initialSizeBytes);
  }

  const docRef = doc(db, 'templeWorkspaces', ownerId);
  let committedStore = cleanStore;
  let committedSizeBytes = initialSizeBytes;
  let wasMerged = false;
  let createdNewDoc = isNewDoc;
  let existingServerMs: number | null = null;
  let skippedWrite = false;

  try {
    await runTransaction(db, async (tx) => {
      // Reset per transaction retry so state stays deterministic
      committedStore = cleanStore;
      committedSizeBytes = initialSizeBytes;
      wasMerged = false;
      createdNewDoc = false;
      existingServerMs = null;
      skippedWrite = false;

      const snap = await tx.get(docRef);
      if (!snap.exists()) {
        createdNewDoc = true;
        tx.set(docRef, {
          ownerId,
          activeTempleId: cleanStore.activeTempleId,
          templeCount: cleanStore.temples.length,
          storeData: cleanStore,
          updatedAt: serverTimestamp(),
        });
        return;
      }

      const data = snap.data();
      const serverMs = readTimestampMs(data.updatedAt);
      const serverStore = data.storeData as AccountingStore | undefined;
      existingServerMs = serverMs;

      if (!serverStore || !Array.isArray(serverStore.temples) || serverStore.temples.length === 0) {
        throw new Error('ข้อมูลเดิมบนคลาวด์ไม่สมบูรณ์ ระบบระงับการบันทึกทับเพื่อป้องกันข้อมูลสูญหาย');
      }

      const exactRevisionMatch =
        typeof expectedUpdatedAtMs === 'number' &&
        typeof serverMs === 'number' &&
        serverMs === expectedUpdatedAtMs;

      if (!exactRevisionMatch) {
        // Server revision is newer, pending, or unknown: NEVER blindly overwrite
        if (!haveSyncedDataChanges(serverStore, cleanStore)) {
          committedStore = sanitizeStoreForCloud(serverStore);
          committedSizeBytes = estimateUtf8Bytes(JSON.stringify(committedStore)) + 2048;
          wasMerged = false;
          skippedWrite = true;
          return;
        }

        // Only trust mergeBase deletions when serverMs is strictly verified newer than expectedUpdatedAtMs
        const trustedMergeBase =
          typeof expectedUpdatedAtMs === 'number' &&
          typeof serverMs === 'number' &&
          serverMs > expectedUpdatedAtMs
            ? mergeBase
            : null;

        const merged = sanitizeStoreForCloud(
          mergeStoresThreeWay(trustedMergeBase, cleanStore, serverStore)
        );
        const mergedSizeBytes = estimateUtf8Bytes(JSON.stringify(merged)) + 2048;
        if (mergedSizeBytes > WORKSPACE_LIMIT_BYTES) {
          throw new WorkspaceTooLargeError(mergedSizeBytes);
        }
        committedStore = merged;
        committedSizeBytes = mergedSizeBytes;
        wasMerged = haveSyncedDataChanges(cleanStore, merged);
      }

      tx.update(docRef, {
        activeTempleId: committedStore.activeTempleId,
        templeCount: committedStore.temples.length,
        storeData: committedStore,
        updatedAt: serverTimestamp(),
      });
    });

    if (skippedWrite) {
      return {
        updatedAtMs: existingServerMs ?? expectedUpdatedAtMs ?? null,
        sizeBytes: committedSizeBytes,
        mergedStore: committedStore,
        wasMerged: false,
      };
    }

    // Read committed server timestamp once so subsequent saves start from the exact server revision
    const fresh = await getDoc(docRef);
    return {
      updatedAtMs: fresh.exists() ? readTimestampMs(fresh.data().updatedAt) : expectedUpdatedAtMs ?? null,
      sizeBytes: committedSizeBytes,
      mergedStore: committedStore,
      wasMerged,
    };
  } catch (error) {
    if (error instanceof CloudConflictError || error instanceof WorkspaceTooLargeError) {
      throw error;
    }
    handleFirestoreError(error, createdNewDoc ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function loadGlobalDeveloperInfo(): Promise<DeveloperInfo | null> {
  const path = 'appConfig/developer';
  try {
    const snap = await getDoc(doc(db, 'appConfig', 'developer'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      name: typeof data.name === 'string' ? data.name : '',
      organization: typeof data.organization === 'string' ? data.organization : '',
      contact: typeof data.contact === 'string' ? data.contact : '',
      version: typeof data.version === 'string' ? data.version : '',
      note: typeof data.note === 'string' ? data.note : '',
    };
  } catch {
    // Public credit info falls back gracefully to defaults if offline or not yet readable
    return null;
  }
}

export async function saveGlobalDeveloperInfo(
  adminUid: string,
  info: DeveloperInfo
): Promise<void> {
  const path = 'appConfig/developer';
  try {
    await setDoc(doc(db, 'appConfig', 'developer'), {
      name: clampStr(info.name || '', 120),
      organization: clampStr(info.organization || '', 200),
      contact: clampStr(info.contact || '', 120),
      version: clampStr(info.version || '', 40),
      note: clampStr(info.note || '', 500),
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
