import type { AccountingStore, DeveloperInfo } from '../types/accounting';

const OFFLINE_WORKSPACE_PREFIX = 'temple_accounting_offline_v1:';
const AUTH_PROFILE_PREFIX = 'temple_accounting_auth_profile_v1:';
const DEVELOPER_CACHE_KEY = 'temple_accounting_developer_v1';

export interface OfflineWorkspaceRecord {
  uid: string;
  store: AccountingStore;
  baseStore: AccountingStore | null;
  updatedAtMs: number | null;
  dirty: boolean;
  savedAt: number;
}

export interface CachedAuthProfile {
  uid: string;
  email: string;
  isAdmin: boolean;
  approved: boolean;
  templeName?: string;
  templeAddress?: string;
  savedAt: number;
}

function isValidStoreShape(val: unknown): val is AccountingStore {
  if (!val || typeof val !== 'object') return false;
  const candidate = val as Partial<AccountingStore>;
  return (
    typeof candidate.activeTempleId === 'string' &&
    Array.isArray(candidate.temples) &&
    candidate.temples.length > 0
  );
}

export function loadOfflineWorkspace(uid: string): OfflineWorkspaceRecord | null {
  if (!uid) return null;
  try {
    const raw = window.localStorage.getItem(`${OFFLINE_WORKSPACE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OfflineWorkspaceRecord>;
    if (!parsed || parsed.uid !== uid || !isValidStoreShape(parsed.store)) {
      return null;
    }
    return {
      uid,
      store: parsed.store,
      baseStore: isValidStoreShape(parsed.baseStore) ? parsed.baseStore : null,
      updatedAtMs: typeof parsed.updatedAtMs === 'number' ? parsed.updatedAtMs : null,
      dirty: Boolean(parsed.dirty),
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveOfflineWorkspace(record: OfflineWorkspaceRecord): boolean {
  if (!record.uid) return false;
  try {
    window.localStorage.setItem(
      `${OFFLINE_WORKSPACE_PREFIX}${record.uid}`,
      JSON.stringify(record)
    );
    return true;
  } catch {
    return false;
  }
}

export function clearOfflineWorkspace(uid: string): void {
  if (!uid) return;
  try {
    window.localStorage.removeItem(`${OFFLINE_WORKSPACE_PREFIX}${uid}`);
  } catch {
    // Ignore storage error
  }
}

export function loadCachedAuthProfile(uid: string): CachedAuthProfile | null {
  if (!uid) return null;
  try {
    const raw = window.localStorage.getItem(`${AUTH_PROFILE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedAuthProfile>;
    if (!parsed || parsed.uid !== uid || typeof parsed.email !== 'string') {
      return null;
    }
    return {
      uid,
      email: parsed.email,
      isAdmin: Boolean(parsed.isAdmin),
      approved: Boolean(parsed.approved),
      templeName: typeof parsed.templeName === 'string' ? parsed.templeName : undefined,
      templeAddress: typeof parsed.templeAddress === 'string' ? parsed.templeAddress : undefined,
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveCachedAuthProfile(profile: CachedAuthProfile): void {
  if (!profile.uid) return;
  try {
    window.localStorage.setItem(`${AUTH_PROFILE_PREFIX}${profile.uid}`, JSON.stringify(profile));
  } catch {
    // Ignore storage error
  }
}

export function clearCachedAuthProfile(uid: string): void {
  if (!uid) return;
  try {
    window.localStorage.removeItem(`${AUTH_PROFILE_PREFIX}${uid}`);
  } catch {
    // Ignore storage error
  }
}

export function loadCachedDeveloperInfo(): DeveloperInfo | null {
  try {
    const raw = window.localStorage.getItem(DEVELOPER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DeveloperInfo>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      name: typeof parsed.name === 'string' ? parsed.name : '',
      organization: typeof parsed.organization === 'string' ? parsed.organization : '',
      contact: typeof parsed.contact === 'string' ? parsed.contact : '',
      version: typeof parsed.version === 'string' ? parsed.version : '',
      note: typeof parsed.note === 'string' ? parsed.note : '',
    };
  } catch {
    return null;
  }
}

export function saveCachedDeveloperInfo(info: DeveloperInfo): void {
  try {
    window.localStorage.setItem(DEVELOPER_CACHE_KEY, JSON.stringify(info));
  } catch {
    // Ignore storage error
  }
}
