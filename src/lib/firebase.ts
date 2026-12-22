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
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { AccountingStore, RegistrationStatus, TempleRegistration } from '../types/accounting';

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

export function formatAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const msg = error instanceof Error ? error.message : String(error);

  if (code === 'auth/email-already-in-use' || msg.includes('email-already-in-use')) {
    return 'อีเมลนี้ถูกใช้สมัครไว้แล้ว กรุณาเข้าสู่ระบบหรือกดลืมรหัสผ่าน';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found' ||
    msg.includes('invalid-credential')
  ) {
    return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง';
  }
  if (code === 'auth/invalid-email' || msg.includes('invalid-email')) {
    return 'รูปแบบอีเมลไม่ถูกต้อง';
  }
  if (code === 'auth/weak-password' || msg.includes('weak-password')) {
    return 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร';
  }
  if (code === 'auth/too-many-requests' || msg.includes('too-many-requests')) {
    return 'ทำรายการบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง';
  }
  if (code === 'auth/operation-not-allowed' || msg.includes('operation-not-allowed')) {
    return 'ยังไม่ได้เปิดใช้งานระบบอีเมล/รหัสผ่านใน Firebase Console (Authentication → Sign-in method → Email/Password)';
  }
  if (code === 'auth/network-request-failed' || msg.includes('network-request-failed')) {
    return 'ไม่สามารถเชื่อมต่ออินเทอร์เน็ตได้ กรุณาตรวจสอบสัญญาณแล้วลองใหม่';
  }
  if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
    return 'เบราว์เซอร์บล็อกหน้าต่างล็อกอิน Google กรุณาอนุญาตป๊อปอัปหรือใช้อีเมล/รหัสผ่านแทน';
  }
  return 'ไม่สามารถดำเนินการได้ กรุณาลองใหม่อีกครั้ง';
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName: string
): Promise<User> {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const cleanName = clampStr(displayName, 120);
  if (cleanName) {
    await updateProfile(cred.user, { displayName: cleanName });
  }
  await sendEmailVerification(cred.user);
  return cred.user;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function resendVerificationEmail(user: User): Promise<void> {
  await sendEmailVerification(user);
}

export async function resetPasswordEmail(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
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

export async function loadCloudWorkspace(ownerId: string): Promise<AccountingStore | null> {
  const path = `templeWorkspaces/${ownerId}`;
  try {
    const snap = await getDoc(doc(db, 'templeWorkspaces', ownerId));
    if (!snap.exists()) return null;
    const data = snap.data();
    const storeData = data.storeData as AccountingStore | undefined;
    if (storeData && Array.isArray(storeData.temples) && storeData.temples.length > 0) {
      return storeData;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudWorkspace(
  ownerId: string,
  store: AccountingStore,
  isNewDoc: boolean
): Promise<void> {
  const path = `templeWorkspaces/${ownerId}`;
  const cleanStore = stripUndefined({
    activeTempleId: clampStr(store.activeTempleId || store.temples[0]?.id || 'temple-1', 100),
    temples: store.temples.slice(0, 50),
    ...(store.developer ? { developer: store.developer } : {}),
  });
  const payload = {
    ownerId,
    activeTempleId: cleanStore.activeTempleId,
    templeCount: cleanStore.temples.length,
    storeData: cleanStore,
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNewDoc) {
      await setDoc(doc(db, 'templeWorkspaces', ownerId), payload);
    } else {
      await updateDoc(doc(db, 'templeWorkspaces', ownerId), {
        activeTempleId: payload.activeTempleId,
        templeCount: payload.templeCount,
        storeData: payload.storeData,
        updatedAt: payload.updatedAt,
      });
    }
  } catch (error) {
    // Fallback to setDoc if doc didn't exist yet (e.g., first cloud save after approval)
    if (!isNewDoc && error instanceof Error && error.message.toLowerCase().includes('no document to update')) {
      try {
        await setDoc(doc(db, 'templeWorkspaces', ownerId), payload);
        return;
      } catch (retryErr) {
        handleFirestoreError(retryErr, OperationType.CREATE, path);
      }
    }
    handleFirestoreError(error, isNewDoc ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}
