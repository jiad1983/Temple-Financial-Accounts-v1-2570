import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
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

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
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
