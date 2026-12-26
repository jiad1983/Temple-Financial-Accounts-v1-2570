import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Code2,
  Database,
  FileText,
  LayoutDashboard,
  List,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Plus,
  Settings,
  ShieldCheck,
  Sun,
  SunMoon,
  Unlock,
  Wallet,
  X,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AdminView } from './components/AdminView';
import {
  PendingStatusView,
  TempleRegistrationFormView,
  VerifyEmailView,
  WelcomeLoginView,
} from './components/AuthGateViews';
import { BackupView } from './components/BackupView';
import { DashboardView } from './components/DashboardView';
import { EntriesView } from './components/EntriesView';
import { BankModal, ConfirmModal, DeveloperModal, TempleModal } from './components/Modals';
import { OfficialLedgerSheet, OfficialReportSheet } from './components/OfficialForms';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallControls';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { SettingsView } from './components/SettingsView';
import { TransactionModal, type TxSubmitPayload } from './components/TransactionModal';
import {
  auth,
  checkIsAdmin,
  deleteRegistration,
  formatAccountIdentifier,
  CloudConflictError,
  formatAuthError,
  isQuotaError,
  isSyntheticEmail,
  loadGlobalDeveloperInfo,
  refreshUserVerification,
  resendVerificationEmail,
  resetPasswordEmail,
  reviewRegistration,
  saveCloudWorkspace,
  saveGlobalDeveloperInfo,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
  signUpWithEmail,
  submitTempleRegistration,
  subscribeAllRegistrations,
  subscribeCloudWorkspace,
  subscribeOwnRegistration,
  updateOwnRegistration,
  WorkspaceTooLargeError,
  type RegistrationFormInput,
} from './lib/firebase';
import {
  clearCachedAuthProfile,
  clearOfflineWorkspace,
  loadCachedAuthProfile,
  loadCachedDeveloperInfo,
  loadOfflineWorkspace,
  saveCachedAuthProfile,
  saveCachedDeveloperInfo,
  saveOfflineWorkspace,
} from './utils/offlineQueue';
import {
  haveSyncedDataChanges,
  mergeStoresThreeWay,
  preserveLocalView,
} from './utils/syncMerge';
import type {
  AccountingStore,
  BackupSnapshot,
  BankAccount,
  ConfirmState,
  DeveloperInfo,
  EditingTxRef,
  FlattenedTransaction,
  QuickPreset,
  RegistrationStatus,
  TabId,
  TempleData,
  TempleRegistration,
  TempleSettings,
  ThemeMode,
  TransactionCategory,
  TransactionItem,
} from './types/accounting';
import {
  buildTransferPairItems,
  calculateLedger,
  cascadeCarryForwardFromPeriod,
  computeSnapshotHash,
  createPeriodRecord,
  createTempleData,
  DEFAULT_DEVELOPER_INFO,
  findLinkedTransferPair,
  formatMoney,
  getDefaultStore,
  getNextPeriodMeta,
  getPeriodKey,
  getPrevPeriodMeta,
  loadStore,
  MAX_SNAPSHOTS_PER_TEMPLE,
  normalizeTemplePeriods,
  saveStore,
  STORAGE_KEY,
  THAI_MONTHS,
  THEME_KEY,
  WORKSPACE_WARN_BYTES,
} from './utils/accounting';

const NAV_ITEMS: Array<{ id: TabId; label: string; shortLabel: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'หน้าหลัก', shortLabel: 'หน้าหลัก', icon: LayoutDashboard },
  { id: 'entry', label: 'รายการบัญชี', shortLabel: 'รายการ', icon: List },
  { id: 'cash', label: 'แบบที่ 1 เงินสด', shortLabel: 'แบบที่ 1', icon: Wallet },
  { id: 'bank', label: 'แบบที่ 2 ธนาคาร', shortLabel: 'แบบที่ 2', icon: Building2 },
  { id: 'report', label: 'แบบที่ 3 รายงาน', shortLabel: 'แบบที่ 3', icon: FileText },
  { id: 'backup', label: 'สำรองและส่งออก', shortLabel: 'สำรอง', icon: Database },
  { id: 'settings', label: 'ตั้งค่า & หลายวัด', shortLabel: 'ตั้งค่า', icon: Settings },
  { id: 'admin', label: 'จัดการคำขอ (Admin)', shortLabel: 'แอดมิน', icon: ShieldCheck },
];

const NAV_GROUPS: Array<{ title: string; ids: TabId[] }> = [
  { title: 'ภาพรวม', ids: ['dashboard', 'entry'] },
  { title: 'แบบฟอร์มราชการ', ids: ['cash', 'bank', 'report'] },
  { title: 'จัดการระบบ', ids: ['backup', 'settings'] },
];

const NAV_ITEMS_BY_ID = Object.fromEntries(NAV_ITEMS.map((item) => [item.id, item])) as Record<
  TabId,
  (typeof NAV_ITEMS)[number]
>;

const PAGE_TITLES: Record<TabId, string> = {
  dashboard: 'ภาพรวมบัญชีวัด',
  entry: 'รายการบัญชีทั้งหมด',
  cash: 'แบบที่ 1 เงินสด',
  bank: 'แบบที่ 2 เงินฝากธนาคาร',
  report: 'แบบที่ 3 รายงานเงินคงเหลือ',
  backup: 'สำรองและส่งออกข้อมูล',
  settings: 'ตั้งค่าและจัดการหลายวัด',
  admin: 'จัดการคำขอใช้งานวัด',
};

const isNightHour = (date = new Date()): boolean => {
  const hour = date.getHours();
  return hour >= 18 || hour < 6;
};

const readStoredThemeMode = (): ThemeMode => {
  try {
    const raw = window.localStorage.getItem(THEME_KEY);
    if (raw === 'dark' || raw === '1') return 'dark';
    if (raw === 'light' || raw === '0') return 'light';
    return 'auto';
  } catch {
    return 'auto';
  }
};

export default function App() {
  const [store, setStore] = useState<AccountingStore>(() => loadStore());
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => readStoredThemeMode());
  const [autoNight, setAutoNight] = useState<boolean>(() => isNightHour());
  const darkMode = themeMode === 'dark' || (themeMode === 'auto' && autoNight);
  const [toast, setToast] = useState('');
  const toastTimerRef = useRef<number | null>(null);

  // Firebase Auth & multi-temple approval workflow
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [emailVerified, setEmailVerified] = useState(false);
  const [verifyChecking, setVerifyChecking] = useState(false);
  const [verifyResending, setVerifyResending] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const [verifyNotice, setVerifyNotice] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [myRegistration, setMyRegistration] = useState<TempleRegistration | null | undefined>(
    undefined
  );
  const [editingReg, setEditingReg] = useState(false);
  const [regSubmitting, setRegSubmitting] = useState(false);
  const [regError, setRegError] = useState('');
  const [allRegistrations, setAllRegistrations] = useState<TempleRegistration[]>([]);
  const [regsLoading, setRegsLoading] = useState(false);
  const isOnline = useOnlineStatus();
  const [cloudReady, setCloudReady] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<
    'idle' | 'saving' | 'saved' | 'error' | 'conflict' | 'offline'
  >('idle');
  const [hasPendingSync, setHasPendingSync] = useState(false);
  const cloudExistsRef = useRef(false);
  const skipNextCloudSaveRef = useRef(false);
  const cloudSaveTimerRef = useRef<number | null>(null);
  const pendingSaveRef = useRef(false);
  const isFlushingCloudRef = useRef(false);
  const storeRef = useRef<AccountingStore>(store);
  const lastRemoteUpdatedAtMsRef = useRef<number | null>(null);
  const lastSyncedStoreRef = useRef<AccountingStore | null>(null);
  const isSeedingCloudRef = useRef(false);
  const syncNoticeAtRef = useRef(0);
  const myRegistrationRef = useRef<TempleRegistration | null | undefined>(myRegistration);
  const showToastRef = useRef<(msg: string, duration?: number) => void>(() => {});
  const sizeWarnedRef = useRef(false);
  const loadedCloudUidRef = useRef<string | null>(null);
  const offlineHydratedUidRef = useRef<string | null>(null);
  const offlineDirtyAtHydrationRef = useRef(false);
  const initialSyncErrorRef = useRef<string | null>(null);
  const storageFullWarnedRef = useRef(false);
  const [globalDeveloper, setGlobalDeveloper] = useState<DeveloperInfo | null>(() => {
    const cached = loadCachedDeveloperInfo();
    return cached ? { ...DEFAULT_DEVELOPER_INFO, ...cached } : null;
  });
  const globalDevLoadedRef = useRef(false);
  const globalDevExistsRef = useRef(false);
  const globalDevSeededRef = useRef(false);
  const globalDevSaveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    storeRef.current = store;
  }, [store]);

  useEffect(() => {
    myRegistrationRef.current = myRegistration;
  }, [myRegistration]);

  // Mobile drawers
  const [mobileFormsOpen, setMobileFormsOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  // Modals
  const [txOpen, setTxOpen] = useState(false);
  const [txCategory, setTxCategory] = useState<TransactionCategory>('cash_income');
  const [txBankId, setTxBankId] = useState('');
  const [txEditing, setTxEditing] = useState<EditingTxRef | null>(null);
  const [txInitialData, setTxInitialData] = useState<{
    day: number;
    month: string;
    year: string;
    desc: string;
    receipt: string;
    amount: number;
  } | null>(null);

  const [bankOpen, setBankOpen] = useState(false);
  const [editingBank, setEditingBank] = useState<BankAccount | null>(null);
  const [templeOpen, setTempleOpen] = useState(false);
  const [developerOpen, setDeveloperOpen] = useState(false);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [printingAllBanks, setPrintingAllBanks] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(THEME_KEY, themeMode);
    } catch {
      // Ignore storage error
    }
  }, [themeMode]);

  useEffect(() => {
    if (themeMode !== 'auto') return;
    const syncTimeTheme = () => setAutoNight(isNightHour());
    syncTimeTheme();
    const timer = window.setInterval(syncTimeTheme, 60_000);
    window.addEventListener('focus', syncTimeTheme);
    document.addEventListener('visibilitychange', syncTimeTheme);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', syncTimeTheme);
      document.removeEventListener('visibilitychange', syncTimeTheme);
    };
  }, [themeMode]);

  // Load shared global developer info (readable on login screen and by every temple account)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const remoteDev = await loadGlobalDeveloperInfo();
      if (cancelled) return;
      globalDevLoadedRef.current = true;
      if (remoteDev) {
        globalDevExistsRef.current = true;
        const mergedDev = { ...DEFAULT_DEVELOPER_INFO, ...remoteDev };
        setGlobalDeveloper(mergedDev);
        saveCachedDeveloperInfo(mergedDev);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // One-time automatic migration: if verified Admin opens the app before /appConfig/developer exists,
  // publish Admin's existing developer info (including บทบาท/หน่วยงาน/สังกัด) to the shared doc.
  useEffect(() => {
    if (!isAdmin || !user || !cloudReady) return;
    if (!globalDevLoadedRef.current || globalDevExistsRef.current || globalDevSeededRef.current) return;
    const localDev: DeveloperInfo = { ...DEFAULT_DEVELOPER_INFO, ...(storeRef.current.developer || {}) };
    if (!localDev.organization.trim() && !localDev.note.trim() && localDev.name === DEFAULT_DEVELOPER_INFO.name) {
      return;
    }
    globalDevSeededRef.current = true;
    setGlobalDeveloper(localDev);
    void saveGlobalDeveloperInfo(user.uid, localDev)
      .then(() => {
        globalDevExistsRef.current = true;
      })
      .catch(() => {
        globalDevSeededRef.current = false;
      });
  }, [isAdmin, user, cloudReady, store.developer]);

  // Listen to Firebase Auth state (with offline cached profile fallback so approved users can reopen offline)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError('');
      setAuthNotice('');
      setVerifyError('');
      setVerifyNotice('');
      setEditingReg(false);
      setRegError('');
      loadedCloudUidRef.current = null;
      offlineHydratedUidRef.current = null;
      offlineDirtyAtHydrationRef.current = false;
      initialSyncErrorRef.current = null;
      storageFullWarnedRef.current = false;
      cloudExistsRef.current = false;
      lastRemoteUpdatedAtMsRef.current = null;
      lastSyncedStoreRef.current = null;
      pendingSaveRef.current = false;
      isFlushingCloudRef.current = false;
      isSeedingCloudRef.current = false;
      setHasPendingSync(false);
      setCloudReady(false);
      setCloudStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'idle');
      if (nextUser) {
        const verified = Boolean(nextUser.emailVerified);
        setEmailVerified(verified);
        const cachedProfile = loadCachedAuthProfile(nextUser.uid);
        let adminFlag = false;
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          adminFlag = Boolean(verified && cachedProfile?.isAdmin);
        } else {
          adminFlag = await checkIsAdmin(nextUser);
          if (!adminFlag && typeof navigator !== 'undefined' && !navigator.onLine) {
            adminFlag = Boolean(verified && cachedProfile?.isAdmin);
          }
        }
        setIsAdmin(adminFlag);
        if (adminFlag) {
          saveCachedAuthProfile({
            uid: nextUser.uid,
            email: nextUser.email || '',
            isAdmin: true,
            approved: true,
            savedAt: Date.now(),
          });
          setMyRegistration(null);
        } else if (cachedProfile?.approved && typeof navigator !== 'undefined' && !navigator.onLine) {
          setMyRegistration({
            ownerId: nextUser.uid,
            email: nextUser.email || cachedProfile.email || '',
            displayName: nextUser.displayName || '',
            templeName: cachedProfile.templeName || '',
            templeAddress: cachedProfile.templeAddress || '',
            contactName: '',
            contactPhone: '',
            note: '',
            status: 'approved',
            reviewNote: '',
            reviewedBy: '',
          });
        } else {
          setMyRegistration(undefined);
        }
      } else {
        setEmailVerified(false);
        setIsAdmin(false);
        setMyRegistration(undefined);
        setAllRegistrations([]);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const isEligibleIdentity = Boolean(user && (emailVerified || isSyntheticEmail(user.email)));

  // Subscribe to own registration record for eligible non-admin signed-in users
  useEffect(() => {
    if (!authReady || !user || isAdmin || !isEligibleIdentity) return;
    const cachedProfile = loadCachedAuthProfile(user.uid);
    const makeOfflineApprovedReg = (): TempleRegistration => ({
      ownerId: user.uid,
      email: user.email || cachedProfile?.email || '',
      displayName: user.displayName || '',
      templeName: cachedProfile?.templeName || '',
      templeAddress: cachedProfile?.templeAddress || '',
      contactName: '',
      contactPhone: '',
      note: '',
      status: 'approved',
      reviewNote: '',
      reviewedBy: '',
    });

    if (cachedProfile?.approved && typeof navigator !== 'undefined' && !navigator.onLine) {
      setMyRegistration(makeOfflineApprovedReg());
    } else {
      setMyRegistration(undefined);
    }

    const unsub = subscribeOwnRegistration(
      user.uid,
      (reg) => {
        setMyRegistration(reg);
        if (reg && reg.status === 'approved') {
          saveCachedAuthProfile({
            uid: user.uid,
            email: user.email || reg.email || '',
            isAdmin: false,
            approved: true,
            templeName: reg.templeName,
            templeAddress: reg.templeAddress,
            savedAt: Date.now(),
          });
        } else if (typeof navigator === 'undefined' || navigator.onLine) {
          clearCachedAuthProfile(user.uid);
        }
      },
      (err) => {
        if (cachedProfile?.approved && typeof navigator !== 'undefined' && !navigator.onLine) {
          setMyRegistration(makeOfflineApprovedReg());
          return;
        }
        setRegError(isQuotaError(err) ? 'โควตาการใช้งานวันนี้เต็มชั่วคราว กรุณาลองใหม่พรุ่งนี้' : 'ไม่สามารถตรวจสอบสถานะคำขอได้');
        setMyRegistration(null);
      }
    );
    return unsub;
  }, [authReady, user, isAdmin, isEligibleIdentity]);

  // Subscribe to all registrations for Admin
  useEffect(() => {
    if (!authReady || !user || !isAdmin) {
      setAllRegistrations([]);
      return;
    }
    setRegsLoading(true);
    const unsub = subscribeAllRegistrations(
      (list) => {
        setAllRegistrations(list);
        setRegsLoading(false);
      },
      (err) => {
        setRegsLoading(false);
        console.error(err);
      }
    );
    return unsub;
  }, [authReady, user, isAdmin]);

  const isApprovedAccount = !!(user && (isAdmin || myRegistration?.status === 'approved'));

  const showToast = useCallback((msg: string, duration = 3000) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToast('');
      toastTimerRef.current = null;
    }, duration);
  }, []);

  useEffect(() => {
    showToastRef.current = showToast;
  }, [showToast]);

  // Shared transaction-backed cloud flush with 3-way conflict-free merge & durable offline queue
  const flushCloudWorkspace = useCallback(
    async (opts?: { announceSynced?: boolean }): Promise<'saved' | 'offline' | 'busy' | 'error' | 'conflict'> => {
      if (!user || !isApprovedAccount || !cloudReady) return 'offline';
      const offlineOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
      const localSnapshot = storeRef.current;
      const baseSnapshot = lastSyncedStoreRef.current;

      if (!offlineOnline) {
        pendingSaveRef.current = true;
        setHasPendingSync(true);
        const savedLocal = saveOfflineWorkspace({
          uid: user.uid,
          store: localSnapshot,
          baseStore: baseSnapshot,
          updatedAtMs: lastRemoteUpdatedAtMsRef.current,
          dirty: true,
          savedAt: Date.now(),
        });
        if (!savedLocal && !storageFullWarnedRef.current) {
          storageFullWarnedRef.current = true;
          showToast(
            'พื้นที่จัดเก็บในเบราว์เซอร์เต็ม ไม่สามารถเก็บรายการออฟไลน์ได้ กรุณาสำรองไฟล์ .json และลบ Snapshot เก่าครับ',
            7000
          );
        }
        setCloudStatus('offline');
        return 'offline';
      }

      // Wait for initial server snapshot before flushing automatically so cloud data is merged first
      if (loadedCloudUidRef.current !== user.uid && initialSyncErrorRef.current !== user.uid) {
        pendingSaveRef.current = true;
        setHasPendingSync(true);
        saveOfflineWorkspace({
          uid: user.uid,
          store: localSnapshot,
          baseStore: baseSnapshot,
          updatedAtMs: lastRemoteUpdatedAtMsRef.current,
          dirty: true,
          savedAt: Date.now(),
        });
        setCloudStatus('saving');
        return 'busy';
      }

      if (isFlushingCloudRef.current) return 'busy';
      isFlushingCloudRef.current = true;
      setCloudStatus('saving');

      try {
        const result = await saveCloudWorkspace(
          user.uid,
          localSnapshot,
          !cloudExistsRef.current,
          lastRemoteUpdatedAtMsRef.current,
          baseSnapshot
        );
        cloudExistsRef.current = true;
        lastRemoteUpdatedAtMsRef.current = result.updatedAtMs;
        lastSyncedStoreRef.current = result.mergedStore;

        const hasNewerLocalEdits = haveSyncedDataChanges(localSnapshot, storeRef.current);
        let storeToCache = result.mergedStore;
        if (result.wasMerged) {
          const nextMergedView = hasNewerLocalEdits
            ? preserveLocalView(
                mergeStoresThreeWay(localSnapshot, storeRef.current, result.mergedStore),
                storeRef.current
              )
            : preserveLocalView(result.mergedStore, storeRef.current);
          storeToCache = nextMergedView;
          if (!hasNewerLocalEdits) {
            skipNextCloudSaveRef.current = true;
          }
          setStore(nextMergedView);
          const now = Date.now();
          if (now - syncNoticeAtRef.current > 4000) {
            syncNoticeAtRef.current = now;
            showToast('รวมรายการจากอีกเครื่องอัตโนมัติแล้ว', 2800);
          }
        } else if (hasNewerLocalEdits) {
          storeToCache = storeRef.current;
        } else {
          storeToCache = preserveLocalView(result.mergedStore, storeRef.current);
        }

        pendingSaveRef.current = hasNewerLocalEdits;
        setHasPendingSync(hasNewerLocalEdits);
        saveOfflineWorkspace({
          uid: user.uid,
          store: storeToCache,
          baseStore: result.mergedStore,
          updatedAtMs: result.updatedAtMs,
          dirty: hasNewerLocalEdits,
          savedAt: Date.now(),
        });
        setCloudStatus(hasNewerLocalEdits ? 'saving' : 'saved');
        if (!hasNewerLocalEdits && opts?.announceSynced) {
          showToast('ซิงก์ข้อมูลที่บันทึกตอนออฟไลน์ขึ้นคลาวด์เรียบร้อยแล้ว', 3200);
        }
        if (result.sizeBytes >= WORKSPACE_WARN_BYTES && !sizeWarnedRef.current) {
          sizeWarnedRef.current = true;
          showToast(
            `พื้นที่ข้อมูลคลาวด์ใกล้เต็ม (${Math.round(result.sizeBytes / 1024)} KB) แนะนำสำรองไฟล์ .json และลบ Snapshot เก่าครับ`,
            6000
          );
        }
        return 'saved';
      } catch (err) {
        pendingSaveRef.current = true;
        setHasPendingSync(true);
        saveOfflineWorkspace({
          uid: user.uid,
          store: storeRef.current,
          baseStore: lastSyncedStoreRef.current,
          updatedAtMs: lastRemoteUpdatedAtMsRef.current,
          dirty: true,
          savedAt: Date.now(),
        });
        if (err instanceof CloudConflictError) {
          setCloudStatus('conflict');
          return 'conflict';
        }
        if (err instanceof WorkspaceTooLargeError) {
          setCloudStatus('error');
          showToast(err.message, 7000);
          return 'error';
        }
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setCloudStatus('offline');
          return 'offline';
        }
        setCloudStatus('error');
        return 'error';
      } finally {
        isFlushingCloudRef.current = false;
      }
    },
    [user, isApprovedAccount, cloudReady, showToast]
  );

  const flushCloudWorkspaceRef = useRef(flushCloudWorkspace);
  useEffect(() => {
    flushCloudWorkspaceRef.current = flushCloudWorkspace;
  }, [flushCloudWorkspace]);

  // Immediately hydrate local offline snapshot for approved accounts & admin, then subscribe live
  useEffect(() => {
    if (!authReady || !user || !isApprovedAccount) return;

    let cancelled = false;
    const notifySynced = (msg: string) => {
      const now = Date.now();
      if (now - syncNoticeAtRef.current > 4000) {
        syncNoticeAtRef.current = now;
        showToastRef.current(msg, 2800);
      }
    };

    // Hydrate from per-UID durable offline queue immediately so closing/reopening offline never loses data
    if (offlineHydratedUidRef.current !== user.uid) {
      offlineHydratedUidRef.current = user.uid;
      const offline = loadOfflineWorkspace(user.uid);
      if (offline) {
        const normalizedOffline: AccountingStore = {
          activeTempleId: offline.store.activeTempleId,
          temples: offline.store.temples.map((t) => normalizeTemplePeriods(t)),
          developer: { ...DEFAULT_DEVELOPER_INFO, ...(offline.store.developer || {}) },
        };
        const normalizedBase: AccountingStore | null = offline.baseStore
          ? {
              activeTempleId: offline.baseStore.activeTempleId,
              temples: offline.baseStore.temples.map((t) => normalizeTemplePeriods(t)),
              developer: { ...DEFAULT_DEVELOPER_INFO, ...(offline.baseStore.developer || {}) },
            }
          : null;
        lastSyncedStoreRef.current = normalizedBase;
        lastRemoteUpdatedAtMsRef.current = offline.updatedAtMs;
        offlineDirtyAtHydrationRef.current = offline.dirty;
        pendingSaveRef.current = offline.dirty;
        setHasPendingSync(offline.dirty);
        skipNextCloudSaveRef.current = !offline.dirty;
        storeRef.current = normalizedOffline;
        setStore(normalizedOffline);
        setCloudReady(true);
        const onlineNow = typeof navigator === 'undefined' || navigator.onLine;
        setCloudStatus(offline.dirty ? (onlineNow ? 'saving' : 'offline') : onlineNow ? 'idle' : 'offline');
      }
    }

    const unsub = subscribeCloudWorkspace(
      user.uid,
      (remote, meta) => {
        if (cancelled) return;
        // Ignore optimistic echoes from this device's own in-flight writes
        if (meta.hasPendingWrites) return;

        if (!remote) {
          // Never seed an empty cloud workspace from an offline/cached miss
          if (meta.fromCache) return;
          if (cloudExistsRef.current || isSeedingCloudRef.current) return;
          isSeedingCloudRef.current = true;
          const reg = myRegistrationRef.current;
          const offlineExisting = loadOfflineWorkspace(user.uid);
          const seedStore: AccountingStore = offlineExisting?.store
            ? {
                activeTempleId: offlineExisting.store.activeTempleId,
                temples: offlineExisting.store.temples.map((t) => normalizeTemplePeriods(t)),
                developer: { ...DEFAULT_DEVELOPER_INFO, ...(offlineExisting.store.developer || {}) },
              }
            : !isAdmin && reg
              ? {
                  activeTempleId: 'temple-1',
                  temples: [
                    createTempleData(
                      'temple-1',
                      reg.templeName,
                      reg.templeAddress || ''
                    ),
                  ],
                  developer: { ...DEFAULT_DEVELOPER_INFO },
                }
              : loadStore();
          loadedCloudUidRef.current = user.uid;
          lastSyncedStoreRef.current = seedStore;
          offlineDirtyAtHydrationRef.current = false;
          skipNextCloudSaveRef.current = true;
          setStore(seedStore);
          void saveCloudWorkspace(user.uid, seedStore, true, null, null)
            .then((savedMeta) => {
              if (cancelled) return;
              cloudExistsRef.current = true;
              lastRemoteUpdatedAtMsRef.current = savedMeta.updatedAtMs;
              lastSyncedStoreRef.current = savedMeta.mergedStore;
              pendingSaveRef.current = false;
              setHasPendingSync(false);
              saveOfflineWorkspace({
                uid: user.uid,
                store: savedMeta.mergedStore,
                baseStore: savedMeta.mergedStore,
                updatedAtMs: savedMeta.updatedAtMs,
                dirty: false,
                savedAt: Date.now(),
              });
              setCloudReady(true);
              setCloudStatus('saved');
            })
            .catch((err) => {
              if (cancelled) return;
              setCloudReady(true);
              setCloudStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error');
              if (isQuotaError(err)) {
                console.warn('Firestore quota exceeded on workspace seed');
              }
            })
            .finally(() => {
              isSeedingCloudRef.current = false;
            });
          return;
        }

        initialSyncErrorRef.current = null;
        const isInitialLoad = loadedCloudUidRef.current !== user.uid;
        if (isInitialLoad) {
          loadedCloudUidRef.current = user.uid;
          cloudExistsRef.current = true;
          const normalized = remote.store.temples.map((t) => normalizeTemplePeriods(t));
          const activeId = normalized.some((t) => t.id === remote.store.activeTempleId)
            ? remote.store.activeTempleId
            : normalized[0].id;
          const normalizedRemote: AccountingStore = {
            activeTempleId: activeId,
            temples: normalized,
            developer: { ...DEFAULT_DEVELOPER_INFO, ...(remote.store.developer || {}) },
          };

          const offlineRecord = loadOfflineWorkspace(user.uid);
          const hasDirtyOffline =
            offlineDirtyAtHydrationRef.current ||
            pendingSaveRef.current ||
            Boolean(offlineRecord?.dirty);

          if (hasDirtyOffline) {
            // Preserve unsynced offline edits across app close/reopen by 3-way merging with cloud
            // Pass null when no real baseline exists so mergeStoresThreeWay performs a safe 2-way union
            const localCandidate = storeRef.current;
            const mergeBase = lastSyncedStoreRef.current || offlineRecord?.baseStore || null;
            const merged = mergeStoresThreeWay(mergeBase, localCandidate, normalizedRemote);
            const nextView = preserveLocalView(merged, localCandidate);
            const stillHasLocalDiff = haveSyncedDataChanges(normalizedRemote, merged);
            lastRemoteUpdatedAtMsRef.current = remote.updatedAtMs;
            lastSyncedStoreRef.current = normalizedRemote;
            offlineDirtyAtHydrationRef.current = false;
            storeRef.current = nextView;
            setStore(nextView);
            setCloudReady(true);

            if (stillHasLocalDiff) {
              pendingSaveRef.current = true;
              setHasPendingSync(true);
              saveOfflineWorkspace({
                uid: user.uid,
                store: nextView,
                baseStore: normalizedRemote,
                updatedAtMs: remote.updatedAtMs,
                dirty: true,
                savedAt: Date.now(),
              });
              if (typeof navigator === 'undefined' || navigator.onLine) {
                setCloudStatus('saving');
                notifySynced('พบรายการออฟไลน์ กำลังรวมและส่งขึ้นคลาวด์อัตโนมัติ...');
                window.setTimeout(() => {
                  if (!cancelled) {
                    void flushCloudWorkspaceRef.current({ announceSynced: true });
                  }
                }, 250);
              } else {
                setCloudStatus('offline');
              }
            } else {
              pendingSaveRef.current = false;
              setHasPendingSync(false);
              skipNextCloudSaveRef.current = true;
              saveOfflineWorkspace({
                uid: user.uid,
                store: nextView,
                baseStore: normalizedRemote,
                updatedAtMs: remote.updatedAtMs,
                dirty: false,
                savedAt: Date.now(),
              });
              setCloudStatus('saved');
            }
            return;
          }

          lastRemoteUpdatedAtMsRef.current = remote.updatedAtMs;
          lastSyncedStoreRef.current = normalizedRemote;
          pendingSaveRef.current = false;
          setHasPendingSync(false);
          skipNextCloudSaveRef.current = true;
          saveOfflineWorkspace({
            uid: user.uid,
            store: normalizedRemote,
            baseStore: normalizedRemote,
            updatedAtMs: remote.updatedAtMs,
            dirty: false,
            savedAt: Date.now(),
          });
          setStore(normalizedRemote);
          setCloudReady(true);
          setCloudStatus('saved');
          return;
        }

        // Ignore older/duplicate snapshots already reflected locally
        if (
          typeof remote.updatedAtMs === 'number' &&
          typeof lastRemoteUpdatedAtMsRef.current === 'number' &&
          remote.updatedAtMs <= lastRemoteUpdatedAtMsRef.current
        ) {
          return;
        }

        const normalizedRemote: AccountingStore = {
          activeTempleId: remote.store.activeTempleId,
          temples: remote.store.temples.map((t) => normalizeTemplePeriods(t)),
          developer: { ...DEFAULT_DEVELOPER_INFO, ...(remote.store.developer || {}) },
        };

        // Ignore if shared accounting data is identical to our last synced state
        if (!haveSyncedDataChanges(lastSyncedStoreRef.current, normalizedRemote)) {
          lastRemoteUpdatedAtMsRef.current = remote.updatedAtMs;
          return;
        }

        const hasUnsavedLocal =
          pendingSaveRef.current ||
          haveSyncedDataChanges(lastSyncedStoreRef.current, storeRef.current);

        if (!hasUnsavedLocal) {
          // Clean remote update from another device: apply live while keeping local month/bank view
          const nextView = preserveLocalView(normalizedRemote, storeRef.current);
          lastRemoteUpdatedAtMsRef.current = remote.updatedAtMs;
          lastSyncedStoreRef.current = normalizedRemote;
          skipNextCloudSaveRef.current = true;
          saveOfflineWorkspace({
            uid: user.uid,
            store: nextView,
            baseStore: normalizedRemote,
            updatedAtMs: remote.updatedAtMs,
            dirty: false,
            savedAt: Date.now(),
          });
          setStore(nextView);
          setCloudStatus('saved');
          notifySynced('ซิงค์ข้อมูลล่าสุดจากอีกเครื่องแล้ว');
        } else {
          // Simultaneous edit on this device and another device: merge cleanly right away
          const merged = mergeStoresThreeWay(
            lastSyncedStoreRef.current,
            storeRef.current,
            normalizedRemote
          );
          const nextView = preserveLocalView(merged, storeRef.current);
          lastRemoteUpdatedAtMsRef.current = remote.updatedAtMs;
          lastSyncedStoreRef.current = normalizedRemote;
          pendingSaveRef.current = true;
          setHasPendingSync(true);
          saveOfflineWorkspace({
            uid: user.uid,
            store: nextView,
            baseStore: normalizedRemote,
            updatedAtMs: remote.updatedAtMs,
            dirty: true,
            savedAt: Date.now(),
          });
          // Do not skip next cloud save so the merged local edit commits to Firestore
          setStore(nextView);
          notifySynced('รวมรายการจากอีกเครื่องอัตโนมัติแล้ว');
        }
      },
      (err) => {
        if (cancelled) return;
        if (loadedCloudUidRef.current !== user.uid) {
          initialSyncErrorRef.current = user.uid;
        }
        setCloudReady(true);
        setCloudStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error');
        if (isQuotaError(err)) {
          console.warn('Firestore quota exceeded on workspace subscribe');
        } else if (err.message.includes('ไม่สมบูรณ์')) {
          showToastRef.current(err.message, 7000);
        }
      }
    );

    return () => {
      cancelled = true;
      unsub();
    };
  }, [authReady, user, isApprovedAccount, isAdmin]);

  // Persist local offline cache (both legacy cache and per-UID durable offline queue)
  useEffect(() => {
    if (!authReady || !user || !isApprovedAccount || !cloudReady) return;
    saveStore(store);
    const hasDiff =
      pendingSaveRef.current || haveSyncedDataChanges(lastSyncedStoreRef.current, store);
    const savedLocal = saveOfflineWorkspace({
      uid: user.uid,
      store,
      baseStore: lastSyncedStoreRef.current,
      updatedAtMs: lastRemoteUpdatedAtMsRef.current,
      dirty: hasDiff,
      savedAt: Date.now(),
    });
    if (!savedLocal && !storageFullWarnedRef.current) {
      storageFullWarnedRef.current = true;
      showToast(
        'พื้นที่จัดเก็บในเบราว์เซอร์เต็ม แนะนำสำรองไฟล์ .json และลบ Snapshot เก่า พร้อมรอให้ขึ้นคลาวด์สำเร็จก่อนปิดหน้าครับ',
        7000
      );
    }
  }, [store, authReady, user, isApprovedAccount, cloudReady, showToast]);

  // Auto-flush queued offline edits when internet returns or tab regains focus
  useEffect(() => {
    if (!authReady || !user || !isApprovedAccount || !cloudReady) return;
    const tryFlushOnReconnect = (announce: boolean) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        if (pendingSaveRef.current) setCloudStatus('offline');
        return;
      }
      const needsSync =
        pendingSaveRef.current || haveSyncedDataChanges(lastSyncedStoreRef.current, storeRef.current);
      if (needsSync) {
        if (cloudSaveTimerRef.current) {
          window.clearTimeout(cloudSaveTimerRef.current);
          cloudSaveTimerRef.current = null;
        }
        void flushCloudWorkspace({ announceSynced: announce });
      }
    };

    const onOnline = () => {
      if (pendingSaveRef.current || haveSyncedDataChanges(lastSyncedStoreRef.current, storeRef.current)) {
        showToast('เชื่อมต่ออินเทอร์เน็ตแล้ว · กำลังซิงก์ข้อมูลขึ้นคลาวด์อัตโนมัติ...', 2600);
        tryFlushOnReconnect(true);
      } else {
        setCloudStatus((prev) => (prev === 'offline' ? 'saved' : prev));
      }
    };
    const onOffline = () => {
      setCloudStatus('offline');
    };
    const onFocus = () => tryFlushOnReconnect(false);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        tryFlushOnReconnect(false);
      }
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [authReady, user, isApprovedAccount, cloudReady, flushCloudWorkspace, showToast]);

  // Warn before closing tab only if online and a cloud save is actively in progress (offline edits are persisted safely)
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      const isOnlineNow = typeof navigator !== 'undefined' ? navigator.onLine : true;
      if (isOnlineNow && isFlushingCloudRef.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  // Debounced cloud save with automatic 3-way conflict-free merge (1s)
  useEffect(() => {
    if (!authReady || !user || !isApprovedAccount || !cloudReady) return;
    if (skipNextCloudSaveRef.current) {
      skipNextCloudSaveRef.current = false;
      return;
    }
    // Skip writes when only local view state changed (switching month/year/bank/temple)
    if (!haveSyncedDataChanges(lastSyncedStoreRef.current, store)) {
      return;
    }
    if (cloudSaveTimerRef.current) {
      window.clearTimeout(cloudSaveTimerRef.current);
      cloudSaveTimerRef.current = null;
    }
    pendingSaveRef.current = true;
    setHasPendingSync(true);

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setCloudStatus('offline');
      return;
    }

    setCloudStatus('saving');
    cloudSaveTimerRef.current = window.setTimeout(() => {
      cloudSaveTimerRef.current = null;
      void flushCloudWorkspace();
    }, 1000);
    return () => {
      if (cloudSaveTimerRef.current) {
        window.clearTimeout(cloudSaveTimerRef.current);
      }
    };
  }, [store, authReady, user, isApprovedAccount, cloudReady, flushCloudWorkspace]);

  const applyThemeMode = useCallback(
    (next: ThemeMode) => {
      setThemeMode(next);
      if (next === 'auto') {
        const night = isNightHour();
        setAutoNight(night);
        showToast(
          night
            ? 'โหมดอัตโนมัติตามเวลา (ขณะนี้โหมดมืด · 18:00–05:59 น.)'
            : 'โหมดอัตโนมัติตามเวลา (ขณะนี้โหมดสว่าง · 06:00–17:59 น.)'
        );
      } else if (next === 'light') {
        showToast('เปลี่ยนเป็นโหมดสว่างตลอดเวลา');
      } else {
        showToast('เปลี่ยนเป็นโหมดมืดตลอดเวลา');
      }
    },
    [showToast]
  );

  const cycleThemeMode = useCallback(() => {
    const next: ThemeMode = themeMode === 'auto' ? 'light' : themeMode === 'light' ? 'dark' : 'auto';
    applyThemeMode(next);
  }, [applyThemeMode, themeMode]);

  const themeLabel =
    themeMode === 'auto'
      ? `อัตโนมัติตามเวลา (${darkMode ? 'กลางคืน' : 'กลางวัน'})`
      : themeMode === 'light'
        ? 'โหมดสว่าง'
        : 'โหมดมืด';

  const temple = useMemo<TempleData>(() => {
    const found = store.temples.find((t) => t.id === store.activeTempleId) || store.temples[0];
    return normalizeTemplePeriods(found);
  }, [store]);

  const activePeriodKey = getPeriodKey(temple.settings.month, temple.settings.year);
  const periodClosed = Boolean(temple.periods?.[activePeriodKey]?.closed);
  const nextMeta = getNextPeriodMeta(temple.settings.month, temple.settings.year);
  const prevMeta = getPrevPeriodMeta(temple.settings.month, temple.settings.year);

  const years = useMemo(
    () =>
      Array.from(new Set([...(temple.years || ['2567', '2568', '2569', '2570']), String(temple.settings.year)])).sort(
        (a, b) => Number(a) - Number(b)
      ),
    [temple.years, temple.settings.year]
  );

  const updateActiveTemple = useCallback((updater: (current: TempleData) => TempleData) => {
    setStore((prev) => {
      const idx = prev.temples.findIndex((t) => t.id === prev.activeTempleId);
      const tIdx = idx >= 0 ? idx : 0;
      const current = normalizeTemplePeriods(prev.temples[tIdx]);
      const rawUpdated = updater(current);
      const currentKey = getPeriodKey(current.settings.month, current.settings.year);
      const key = getPeriodKey(rawUpdated.settings.month, rawUpdated.settings.year);
      const nextCash = {
        carryForward: Number(rawUpdated.cash?.carryForward || 0),
        items: Array.isArray(rawUpdated.cash?.items) ? [...rawUpdated.cash.items] : [],
      };
      const nextBanks = Array.isArray(rawUpdated.banks)
        ? rawUpdated.banks.map((b) => ({
            ...b,
            carryForward: Number(b.carryForward || 0),
            items: Array.isArray(b.items) ? [...b.items] : [],
          }))
        : [];
      const bankIds = nextBanks.map((b) => b.id);
      const bankOpenings = nextBanks.map((b) => ({ id: b.id, opening: b.carryForward }));
      const bankItemsMap = Object.fromEntries(nextBanks.map((b) => [b.id, [...b.items]]));
      let nextPeriods = { ...(rawUpdated.periods || {}) };
      const existingPeriod =
        nextPeriods[key] || createPeriodRecord(rawUpdated.settings.month, rawUpdated.settings.year);

      nextPeriods[key] = {
        ...existingPeriod,
        key,
        month: rawUpdated.settings.month,
        year: String(rawUpdated.settings.year),
        openingCash: nextCash.carryForward,
        openingBanks: Object.fromEntries(bankOpenings.map((x) => [x.id, x.opening])),
        cashItems: [...nextCash.items],
        bankItems: bankItemsMap,
      };

      // Automatically propagate closing balances forward to later existing periods
      // when staying on the same period and any balance changed.
      if (currentKey === key) {
        const prevCashClosing = calculateLedger(current.cash.carryForward, current.cash.items).balance;
        const nextCashClosing = calculateLedger(nextCash.carryForward, nextCash.items).balance;
        const cashChanged = Math.abs(prevCashClosing - nextCashClosing) > 0.001;
        const bankChanged = nextBanks.some((nb) => {
          const ob = current.banks.find((b) => b.id === nb.id);
          if (!ob) return false;
          const prevBal = calculateLedger(ob.carryForward, ob.items).balance;
          const nextBal = calculateLedger(nb.carryForward, nb.items).balance;
          return Math.abs(prevBal - nextBal) > 0.001;
        });
        if (cashChanged || bankChanged) {
          nextPeriods = cascadeCarryForwardFromPeriod(nextPeriods, key, bankIds).periods;
        }
      }

      const selectedBankId = nextBanks.some((b) => b.id === rawUpdated.selectedBankId)
        ? rawUpdated.selectedBankId
        : nextBanks[0]?.id || '';

      const updated: TempleData = {
        ...rawUpdated,
        settings: { ...rawUpdated.settings },
        cash: nextCash,
        banks: nextBanks,
        selectedBankId,
        periods: nextPeriods,
        backups: Array.isArray(rawUpdated.backups) ? [...rawUpdated.backups] : [],
        years:
          Array.isArray(rawUpdated.years) && rawUpdated.years.length > 0
            ? [...rawUpdated.years]
            : ['2567', '2568', '2569', '2570'],
      };

      const nextTemples = [...prev.temples];
      nextTemples[tIdx] = updated;
      return { ...prev, temples: nextTemples };
    });
  }, []);

  const selectActiveBank = useCallback((bankId: string) => {
    setStore((prev) => {
      const idx = prev.temples.findIndex((t) => t.id === prev.activeTempleId);
      const tIdx = idx >= 0 ? idx : 0;
      const target = prev.temples[tIdx];
      if (!target || target.selectedBankId === bankId) return prev;
      if (!target.banks.some((b) => b.id === bankId)) return prev;
      const nextTemples = [...prev.temples];
      nextTemples[tIdx] = { ...target, selectedBankId: bankId };
      return { ...prev, temples: nextTemples };
    });
  }, []);

  const switchPeriod = useCallback(
    (nextMonth: string, nextYear: string) => {
      updateActiveTemple((p) => {
        const targetKey = getPeriodKey(nextMonth, nextYear);
        const nextPeriods = { ...p.periods };
        if (!nextPeriods[targetKey]) {
          // Seed a brand-new future month from the latest earlier period's closing balances
          const earlierKeys = Object.keys(nextPeriods)
            .filter((k) => k < targetKey)
            .sort();
          const prevRec = earlierKeys.length > 0 ? nextPeriods[earlierKeys[earlierKeys.length - 1]] : null;
          const seedCash = prevRec
            ? Math.round(calculateLedger(prevRec.openingCash, prevRec.cashItems).balance * 100) / 100
            : 0;
          const bankOpenings = p.banks.map((b) => ({
            id: b.id,
            opening: prevRec
              ? Math.round(
                  calculateLedger(
                    prevRec.openingBanks?.[b.id] ?? 0,
                    prevRec.bankItems?.[b.id] || []
                  ).balance * 100
                ) / 100
              : 0,
          }));
          nextPeriods[targetKey] = createPeriodRecord(
            nextMonth,
            nextYear,
            seedCash,
            bankOpenings,
            [],
            {},
            false
          );
        }
        const targetRecord = nextPeriods[targetKey];
        const nextBanks = p.banks.map((b) => ({
          ...b,
          carryForward: Number(targetRecord.openingBanks?.[b.id] ?? 0),
          items: Array.isArray(targetRecord.bankItems?.[b.id]) ? [...targetRecord.bankItems[b.id]] : [],
        }));
        const nextYears = Array.from(new Set([...(p.years || []), String(nextYear)]));
        return {
          ...p,
          years: nextYears,
          settings: { ...p.settings, month: nextMonth, year: String(nextYear) },
          cash: {
            carryForward: Number(targetRecord.openingCash ?? 0),
            items: Array.isArray(targetRecord.cashItems) ? [...targetRecord.cashItems] : [],
          },
          banks: nextBanks,
          periods: nextPeriods,
        };
      });
    },
    [updateActiveTemple]
  );

  const openNewTx = useCallback(
    (category: TransactionCategory = 'cash_income', bankId = '') => {
      if (periodClosed) {
        showToast('เดือนนี้ปิดเดือนแล้ว กรุณาปลดล็อกเดือนก่อนบันทึกรายการ');
        return;
      }
      setTxEditing(null);
      setTxInitialData(null);
      setTxCategory(category);
      setTxBankId(bankId || temple.selectedBankId || temple.banks[0]?.id || '');
      setTxOpen(true);
    },
    [periodClosed, showToast, temple.selectedBankId, temple.banks]
  );

  const openEditTx = useCallback(
    (src: 'cash' | 'bank', bankId: string, item: TransactionItem) => {
      if (periodClosed) {
        showToast('เดือนนี้ปิดเดือนแล้ว กรุณาปลดล็อกเดือนก่อนแก้ไขรายการ');
        return;
      }
      const linked = findLinkedTransferPair(temple, src, bankId, item);
      if (linked) {
        setTxEditing({
          id: item.id,
          source: src,
          bankId: linked.bankId,
          linkedTransfer: {
            baseId: linked.baseId,
            cashItemId: linked.cashItemId,
            bankItemId: linked.bankItemId,
            bankId: linked.bankId,
            category: linked.category,
          },
        });
        setTxCategory(linked.category);
        setTxBankId(linked.bankId);
        setTxInitialData({
          day: Number(item.day) || 1,
          month: item.month || temple.settings.month,
          year: String(item.year || temple.settings.year),
          desc: linked.rawDesc,
          receipt: item.receipt || '',
          amount: Number(item.amount || 0),
        });
        setTxOpen(true);
        return;
      }
      const cat: TransactionCategory =
        src === 'cash'
          ? item.type === 'expense'
            ? 'cash_expense'
            : 'cash_income'
          : item.type === 'expense'
            ? 'bank_expense'
            : 'bank_income';
      setTxEditing({ id: item.id, source: src, bankId });
      setTxCategory(cat);
      setTxBankId(bankId || temple.selectedBankId || temple.banks[0]?.id || '');
      setTxInitialData({
        day: Number(item.day) || 1,
        month: item.month || temple.settings.month,
        year: String(item.year || temple.settings.year),
        desc: item.desc || '',
        receipt: item.receipt || '',
        amount: Number(item.amount || 0),
      });
      setTxOpen(true);
    },
    [periodClosed, showToast, temple]
  );

  const openDuplicateTx = useCallback(
    (tx: FlattenedTransaction) => {
      if (periodClosed) {
        showToast('เดือนนี้ปิดเดือนแล้ว กรุณาปลดล็อกเดือนก่อนบันทึกรายการ');
        return;
      }
      const cat: TransactionCategory =
        tx.source === 'cash'
          ? tx.type === 'expense'
            ? 'cash_expense'
            : 'cash_income'
          : tx.type === 'expense'
            ? 'bank_expense'
            : 'bank_income';
      setTxEditing(null);
      setTxCategory(cat);
      setTxBankId(tx.bankId || temple.selectedBankId || temple.banks[0]?.id || '');
      setTxInitialData({
        day: Number(tx.day) || 1,
        month: tx.month || temple.settings.month,
        year: String(tx.year || temple.settings.year),
        desc: tx.desc || '',
        receipt: '',
        amount: Number(tx.amount || 0),
      });
      setTxOpen(true);
    },
    [periodClosed, showToast, temple.selectedBankId, temple.banks, temple.settings.month, temple.settings.year]
  );

  const handleDeleteTx = useCallback(
    (src: 'cash' | 'bank', bankId: string, item: TransactionItem) => {
      if (periodClosed) {
        showToast('เดือนนี้ปิดเดือนแล้ว กรุณาปลดล็อกเดือนก่อนลบรายการ');
        return;
      }
      const linked = findLinkedTransferPair(temple, src, bankId, item);
      const bankName = linked
        ? temple.banks.find((b) => b.id === linked.bankId)?.name || 'ธนาคาร'
        : '';
      const pairLabel =
        linked?.category === 'deposit_to_bank' ? 'นำเงินสดฝากธนาคาร' : 'ถอนเงินจากธนาคาร';

      setConfirmState({
        title: linked ? 'ยืนยันการลบรายการโอนคู่กัน' : 'ยืนยันการลบรายการบัญชี',
        message: linked
          ? `รายการนี้เชื่อมโยงกันระหว่างแบบที่ 1 และแบบที่ 2 (${pairLabel}: "${linked.rawDesc}" จำนวน ${formatMoney(item.amount)} บาท) ระบบจะลบทั้งฝั่งเงินสดและฝั่ง ธ.${bankName} พร้อมกันเพื่อให้ยอดตรงกัน ใช่หรือไม่?`
          : `ต้องการลบรายการ "${item.desc}" จำนวน ${formatMoney(item.amount)} บาท ใช่หรือไม่?`,
        confirmLabel: linked ? 'ลบทั้งสองฝั่งพร้อมกัน' : 'ยืนยันลบรายการ',
        tone: 'danger',
        onConfirm: () => {
          updateActiveTemple((p) => {
            if (linked) {
              return {
                ...p,
                cash: {
                  ...p.cash,
                  items: p.cash.items.filter((x) => x.id !== linked.cashItemId),
                },
                banks: p.banks.map((b) =>
                  b.id === linked.bankId
                    ? { ...b, items: b.items.filter((x) => x.id !== linked.bankItemId) }
                    : b
                ),
              };
            }
            return {
              ...p,
              cash:
                src === 'cash'
                  ? { ...p.cash, items: p.cash.items.filter((x) => x.id !== item.id) }
                  : p.cash,
              banks:
                src === 'bank'
                  ? p.banks.map((b) =>
                      b.id === bankId
                        ? { ...b, items: b.items.filter((x) => x.id !== item.id) }
                        : b
                    )
                  : p.banks,
            };
          });
          const hasLaterPeriod = Object.keys(temple.periods || {}).some((k) => k > activePeriodKey);
          const suffix = hasLaterPeriod ? ' (อัปเดตยอดยกมาเดือนถัดไปแล้ว)' : '';
          showToast(
            (linked
              ? 'ลบรายการโอนคู่กันทั้งแบบที่ 1 และแบบที่ 2 เรียบร้อยแล้ว'
              : 'ลบรายการเรียบร้อยแล้ว') + suffix
          );
        },
      });
    },
    [periodClosed, showToast, updateActiveTemple, temple, activePeriodKey]
  );

  const handleSubmitTx = useCallback(
    (payload: TxSubmitPayload) => {
      const editing = txEditing;
      updateActiveTemple((p) => {
        let nextCash = [...p.cash.items];
        let nextBanks = p.banks.map((b) => ({ ...b, items: [...b.items] }));
        const targetBankId = payload.bankId || p.selectedBankId || nextBanks[0]?.id || '';
        const bankIdx = nextBanks.findIndex((b) => b.id === targetBankId);

        if (editing) {
          const samePeriod =
            payload.month === p.settings.month && String(payload.year) === String(p.settings.year);
          const linked = editing.linkedTransfer;

          if (linked) {
            // Remove both old counterpart items cleanly before re-inserting updated pair
            nextCash = nextCash.filter((x) => x.id !== linked.cashItemId);
            nextBanks = nextBanks.map((b) =>
              b.id === linked.bankId
                ? { ...b, items: b.items.filter((x) => x.id !== linked.bankItemId) }
                : b
            );

            const pairCategory: 'deposit_to_bank' | 'withdraw_from_bank' =
              payload.category === 'withdraw_from_bank' ? 'withdraw_from_bank' : 'deposit_to_bank';
            const { cashItem, bankItem } = buildTransferPairItems({
              baseId: linked.baseId,
              category: pairCategory,
              day: payload.day,
              month: payload.month,
              year: payload.year,
              rawDesc: payload.desc,
              receipt: payload.receipt,
              amount: payload.amount,
            });

            if (samePeriod) {
              nextCash.push(cashItem);
              if (bankIdx >= 0) {
                nextBanks[bankIdx].items.push(bankItem);
              }
              return { ...p, cash: { ...p.cash, items: nextCash }, banks: nextBanks };
            }

            // Cross-month edit for linked transfer pair: move both sides atomically and cascade
            const currentKey = getPeriodKey(p.settings.month, p.settings.year);
            const targetKey = getPeriodKey(payload.month, payload.year);
            const nextPeriods = { ...p.periods };
            nextPeriods[currentKey] = {
              ...(nextPeriods[currentKey] || createPeriodRecord(p.settings.month, p.settings.year)),
              key: currentKey,
              month: p.settings.month,
              year: String(p.settings.year),
              openingCash: Number(p.cash.carryForward || 0),
              openingBanks: Object.fromEntries(nextBanks.map((b) => [b.id, Number(b.carryForward || 0)])),
              cashItems: nextCash,
              bankItems: Object.fromEntries(nextBanks.map((b) => [b.id, [...b.items]])),
            };

            const targetRec =
              nextPeriods[targetKey] ||
              createPeriodRecord(
                payload.month,
                payload.year,
                0,
                nextBanks.map((b) => ({ id: b.id, opening: 0 })),
                [],
                {},
                false
              );
            const targetCashItems = Array.isArray(targetRec.cashItems) ? [...targetRec.cashItems] : [];
            const targetBanks = nextBanks.map((b) => ({
              ...b,
              carryForward: Number(targetRec.openingBanks?.[b.id] ?? 0),
              items: Array.isArray(targetRec.bankItems?.[b.id]) ? [...targetRec.bankItems[b.id]] : [],
            }));

            targetCashItems.push(cashItem);
            const tbIdx = targetBanks.findIndex((b) => b.id === targetBankId);
            if (tbIdx >= 0) {
              targetBanks[tbIdx].items.push(bankItem);
            }

            nextPeriods[targetKey] = {
              ...targetRec,
              key: targetKey,
              month: payload.month,
              year: String(payload.year),
              openingCash: Number(targetRec.openingCash ?? 0),
              openingBanks: Object.fromEntries(targetBanks.map((b) => [b.id, Number(b.carryForward || 0)])),
              cashItems: targetCashItems,
              bankItems: Object.fromEntries(targetBanks.map((b) => [b.id, [...b.items]])),
            };

            const earliestKey = currentKey < targetKey ? currentKey : targetKey;
            const cascadedPeriods = cascadeCarryForwardFromPeriod(
              nextPeriods,
              earliestKey,
              targetBanks.map((b) => b.id)
            ).periods;
            const finalTarget = cascadedPeriods[targetKey] || nextPeriods[targetKey];

            return {
              ...p,
              years: Array.from(new Set([...(p.years || []), String(payload.year)])),
              settings: { ...p.settings, month: payload.month, year: String(payload.year) },
              cash: { carryForward: Number(finalTarget.openingCash ?? 0), items: [...(finalTarget.cashItems || [])] },
              banks: targetBanks.map((b) => ({
                ...b,
                carryForward: Number(finalTarget.openingBanks?.[b.id] ?? 0),
                items: Array.isArray(finalTarget.bankItems?.[b.id]) ? [...finalTarget.bankItems[b.id]] : [],
              })),
              periods: cascadedPeriods,
            };
          }

          if (editing.source === 'cash') {
            nextCash = nextCash.filter((x) => x.id !== editing.id);
          } else {
            nextBanks = nextBanks.map((b) =>
              b.id === editing.bankId ? { ...b, items: b.items.filter((x) => x.id !== editing.id) } : b
            );
          }
          const updatedItem: TransactionItem = {
            id: editing.id,
            type: payload.category.endsWith('expense') ? 'expense' : 'income',
            day: payload.day,
            month: payload.month,
            year: payload.year,
            desc: payload.desc,
            receipt: payload.receipt,
            amount: payload.amount,
          };

          if (samePeriod) {
            if (payload.category.startsWith('cash_')) {
              nextCash.push(updatedItem);
            } else if (bankIdx >= 0) {
              nextBanks[bankIdx].items.push(updatedItem);
            }
            return { ...p, cash: { ...p.cash, items: nextCash }, banks: nextBanks };
          }

          // Cross-month edit: remove old item from current period, move updated item into target period,
          // and cascade balances from whichever period is earlier.
          const currentKey = getPeriodKey(p.settings.month, p.settings.year);
          const targetKey = getPeriodKey(payload.month, payload.year);
          const nextPeriods = { ...p.periods };
          nextPeriods[currentKey] = {
            ...(nextPeriods[currentKey] || createPeriodRecord(p.settings.month, p.settings.year)),
            key: currentKey,
            month: p.settings.month,
            year: String(p.settings.year),
            openingCash: Number(p.cash.carryForward || 0),
            openingBanks: Object.fromEntries(nextBanks.map((b) => [b.id, Number(b.carryForward || 0)])),
            cashItems: nextCash,
            bankItems: Object.fromEntries(nextBanks.map((b) => [b.id, [...b.items]])),
          };

          const targetRec =
            nextPeriods[targetKey] ||
            createPeriodRecord(
              payload.month,
              payload.year,
              0,
              nextBanks.map((b) => ({ id: b.id, opening: 0 })),
              [],
              {},
              false
            );
          const targetCashItems = Array.isArray(targetRec.cashItems) ? [...targetRec.cashItems] : [];
          const targetBanks = nextBanks.map((b) => ({
            ...b,
            carryForward: Number(targetRec.openingBanks?.[b.id] ?? 0),
            items: Array.isArray(targetRec.bankItems?.[b.id]) ? [...targetRec.bankItems[b.id]] : [],
          }));

          if (payload.category.startsWith('cash_')) {
            targetCashItems.push(updatedItem);
          } else {
            const tbIdx = targetBanks.findIndex((b) => b.id === targetBankId);
            if (tbIdx >= 0) {
              targetBanks[tbIdx].items.push(updatedItem);
            }
          }

          nextPeriods[targetKey] = {
            ...targetRec,
            key: targetKey,
            month: payload.month,
            year: String(payload.year),
            openingCash: Number(targetRec.openingCash ?? 0),
            openingBanks: Object.fromEntries(targetBanks.map((b) => [b.id, Number(b.carryForward || 0)])),
            cashItems: targetCashItems,
            bankItems: Object.fromEntries(targetBanks.map((b) => [b.id, [...b.items]])),
          };

          const earliestKey = currentKey < targetKey ? currentKey : targetKey;
          const cascadedPeriods = cascadeCarryForwardFromPeriod(
            nextPeriods,
            earliestKey,
            targetBanks.map((b) => b.id)
          ).periods;
          const finalTarget = cascadedPeriods[targetKey] || nextPeriods[targetKey];

          return {
            ...p,
            years: Array.from(new Set([...(p.years || []), String(payload.year)])),
            settings: { ...p.settings, month: payload.month, year: String(payload.year) },
            cash: { carryForward: Number(finalTarget.openingCash ?? 0), items: [...(finalTarget.cashItems || [])] },
            banks: targetBanks.map((b) => ({
              ...b,
              carryForward: Number(finalTarget.openingBanks?.[b.id] ?? 0),
              items: Array.isArray(finalTarget.bankItems?.[b.id]) ? [...finalTarget.bankItems[b.id]] : [],
            })),
            periods: cascadedPeriods,
          };
        }

        const id = `tx-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const samePeriod = payload.month === p.settings.month && String(payload.year) === String(p.settings.year);

        const pushNewItems = (cashList: TransactionItem[], bankList: BankAccount[]) => {
          const bIdx = bankList.findIndex((b) => b.id === targetBankId);
          if (payload.category === 'cash_income') {
            cashList.push({
              id,
              type: 'income',
              day: payload.day,
              month: payload.month,
              year: payload.year,
              desc: payload.desc,
              receipt: payload.receipt,
              amount: payload.amount,
            });
          } else if (payload.category === 'cash_expense') {
            cashList.push({
              id,
              type: 'expense',
              day: payload.day,
              month: payload.month,
              year: payload.year,
              desc: payload.desc,
              receipt: payload.receipt,
              amount: payload.amount,
            });
          } else if (payload.category === 'bank_income' && bIdx >= 0) {
            bankList[bIdx].items.push({
              id,
              type: 'income',
              day: payload.day,
              month: payload.month,
              year: payload.year,
              desc: payload.desc,
              receipt: payload.receipt,
              amount: payload.amount,
            });
          } else if (payload.category === 'bank_expense' && bIdx >= 0) {
            bankList[bIdx].items.push({
              id,
              type: 'expense',
              day: payload.day,
              month: payload.month,
              year: payload.year,
              desc: payload.desc,
              receipt: payload.receipt,
              amount: payload.amount,
            });
          } else if (payload.category === 'deposit_to_bank' || payload.category === 'withdraw_from_bank') {
            const { cashItem, bankItem } = buildTransferPairItems({
              baseId: id,
              category: payload.category,
              day: payload.day,
              month: payload.month,
              year: payload.year,
              rawDesc: payload.desc,
              receipt: payload.receipt,
              amount: payload.amount,
            });
            cashList.push(cashItem);
            if (bIdx >= 0) {
              bankList[bIdx].items.push(bankItem);
            }
          }
        };

        if (samePeriod) {
          pushNewItems(nextCash, nextBanks);
          return { ...p, cash: { ...p.cash, items: nextCash }, banks: nextBanks };
        }

        // Cross-month entry: persist current period first, then add entry into target period
        const currentKey = getPeriodKey(p.settings.month, p.settings.year);
        const targetKey = getPeriodKey(payload.month, payload.year);
        const nextPeriods = { ...p.periods };
        nextPeriods[currentKey] = {
          ...(nextPeriods[currentKey] || createPeriodRecord(p.settings.month, p.settings.year)),
          key: currentKey,
          month: p.settings.month,
          year: String(p.settings.year),
          openingCash: Number(p.cash.carryForward || 0),
          openingBanks: Object.fromEntries(p.banks.map((b) => [b.id, Number(b.carryForward || 0)])),
          cashItems: [...p.cash.items],
          bankItems: Object.fromEntries(p.banks.map((b) => [b.id, [...b.items]])),
        };

        const targetRec =
          nextPeriods[targetKey] ||
          createPeriodRecord(
            payload.month,
            payload.year,
            0,
            p.banks.map((b) => ({ id: b.id, opening: 0 })),
            [],
            {},
            false
          );

        const targetCashItems = Array.isArray(targetRec.cashItems) ? [...targetRec.cashItems] : [];
        const targetBanks = p.banks.map((b) => ({
          ...b,
          carryForward: Number(targetRec.openingBanks?.[b.id] ?? 0),
          items: Array.isArray(targetRec.bankItems?.[b.id]) ? [...targetRec.bankItems[b.id]] : [],
        }));

        pushNewItems(targetCashItems, targetBanks);

        nextPeriods[targetKey] = {
          ...targetRec,
          key: targetKey,
          month: payload.month,
          year: String(payload.year),
          openingCash: Number(targetRec.openingCash ?? 0),
          openingBanks: Object.fromEntries(targetBanks.map((b) => [b.id, Number(b.carryForward || 0)])),
          cashItems: targetCashItems,
          bankItems: Object.fromEntries(targetBanks.map((b) => [b.id, [...b.items]])),
        };

        const cascadedPeriods = cascadeCarryForwardFromPeriod(
          nextPeriods,
          targetKey,
          targetBanks.map((b) => b.id)
        ).periods;

        return {
          ...p,
          years: Array.from(new Set([...(p.years || []), String(payload.year)])),
          settings: { ...p.settings, month: payload.month, year: String(payload.year) },
          cash: { carryForward: Number(targetRec.openingCash ?? 0), items: targetCashItems },
          banks: targetBanks,
          periods: cascadedPeriods,
        };
      });

      if (!payload.keepOpen) {
        setTxOpen(false);
        setTxEditing(null);
      }
      const targetPeriodKey = getPeriodKey(payload.month, payload.year);
      const hasLaterPeriod = Object.keys(temple.periods || {}).some((k) => k > targetPeriodKey);
      const suffix = hasLaterPeriod ? ' (อัปเดตยอดยกมาเดือนถัดไปแล้ว)' : '';
      showToast(
        (editing?.linkedTransfer
          ? 'แก้ไขรายการโอนคู่กันทั้งแบบที่ 1 และแบบที่ 2 เรียบร้อยแล้ว'
          : editing
            ? 'แก้ไขรายการเรียบร้อยแล้ว'
            : `บันทึก "${payload.desc}" ${formatMoney(payload.amount)} บาทแล้ว`) + suffix
      );
    },
    [txEditing, temple.periods, updateActiveTemple, showToast]
  );

  const handleCloseAndCarryForward = useCallback(() => {
    const cashLedger = calculateLedger(temple.cash.carryForward, temple.cash.items);
    const totalBankBalance = temple.banks.reduce(
      (s, b) => s + calculateLedger(b.carryForward, b.items).balance,
      0
    );
    const grandTotal = cashLedger.balance + totalBankBalance;
    const alreadyExists = Boolean(temple.periods?.[nextMeta.key]);

    setConfirmState({
      title: 'ปิดเดือนและยกยอดไปเดือนถัดไป',
      message: alreadyExists
        ? `เดือน ${nextMeta.month} พ.ศ. ${nextMeta.year} มีอยู่แล้ว ระบบจะเก็บรายการเดิมไว้ อัปเดตยอดยกมาให้ตรงกับยอดคงเหลือ ${formatMoney(grandTotal)} บาท และทำเครื่องหมายปิดเดือน ${temple.settings.month} พ.ศ. ${temple.settings.year} ใช่หรือไม่?`
        : `ยืนยันปิดเดือน ${temple.settings.month} พ.ศ. ${temple.settings.year} และยกยอดคงเหลือ (เงินสด ${formatMoney(cashLedger.balance)} บาท + ธนาคาร ${formatMoney(totalBankBalance)} บาท = ${formatMoney(grandTotal)} บาท) ไปเป็นยอดยกมาของ ${nextMeta.month} พ.ศ. ${nextMeta.year} ใช่หรือไม่?`,
      confirmLabel: 'ยืนยันปิดเดือนและยกยอด',
      tone: 'primary',
      onConfirm: () => {
        updateActiveTemple((p) => {
          const cKey = getPeriodKey(p.settings.month, p.settings.year);
          const nMeta = getNextPeriodMeta(p.settings.month, p.settings.year);
          const cCashLedger = calculateLedger(p.cash.carryForward, p.cash.items);
          const cBankOpenings = p.banks.map((b) => ({
            id: b.id,
            opening: calculateLedger(b.carryForward, b.items).balance,
          }));

          const nextPeriods = { ...p.periods };
          const prevRecord = nextPeriods[cKey] || createPeriodRecord(p.settings.month, p.settings.year);
          nextPeriods[cKey] = {
            ...prevRecord,
            closed: true,
            closedAt: new Date().toLocaleString('th-TH'),
          };

          let updatedPeriods = nextPeriods;
          if (!updatedPeriods[nMeta.key]) {
            updatedPeriods[nMeta.key] = createPeriodRecord(
              nMeta.month,
              nMeta.year,
              cCashLedger.balance,
              cBankOpenings,
              [],
              {},
              false
            );
          } else {
            updatedPeriods = cascadeCarryForwardFromPeriod(
              updatedPeriods,
              cKey,
              p.banks.map((b) => b.id)
            ).periods;
          }

          const targetRecord = updatedPeriods[nMeta.key];
          const nextBanks = p.banks.map((b) => ({
            ...b,
            carryForward: Number(targetRecord.openingBanks?.[b.id] ?? 0),
            items: Array.isArray(targetRecord.bankItems?.[b.id]) ? [...targetRecord.bankItems[b.id]] : [],
          }));

          return {
            ...p,
            years: Array.from(new Set([...(p.years || []), String(nMeta.year)])),
            settings: { ...p.settings, month: nMeta.month, year: nMeta.year },
            cash: {
              carryForward: Number(targetRecord.openingCash ?? 0),
              items: Array.isArray(targetRecord.cashItems) ? [...targetRecord.cashItems] : [],
            },
            banks: nextBanks,
            periods: updatedPeriods,
          };
        });
        showToast(`ปิดเดือนและยกยอดไป ${nextMeta.month} พ.ศ. ${nextMeta.year} เรียบร้อยแล้ว`);
      },
    });
  }, [temple, nextMeta, updateActiveTemple, showToast]);

  const handleToggleLock = useCallback(() => {
    updateActiveTemple((p) => {
      const key = getPeriodKey(p.settings.month, p.settings.year);
      const nextPeriods = { ...p.periods };
      const rec = nextPeriods[key] || createPeriodRecord(p.settings.month, p.settings.year);
      const nextClosed = !rec.closed;
      nextPeriods[key] = {
        ...rec,
        closed: nextClosed,
        closedAt: nextClosed ? new Date().toLocaleString('th-TH') : '',
      };
      return { ...p, periods: nextPeriods };
    });
    showToast(
      periodClosed
        ? `ปลดล็อกเดือน ${temple.settings.month} พ.ศ. ${temple.settings.year} แล้ว`
        : `ล็อกเดือน ${temple.settings.month} พ.ศ. ${temple.settings.year} แล้ว`
    );
  }, [periodClosed, showToast, temple.settings.month, temple.settings.year, updateActiveTemple]);

  const handleSaveBank = useCallback(
    (data: { name: string; accountName: string; branch: string; accountNo: string; carryForward: number }) => {
      if (editingBank) {
        updateActiveTemple((p) => ({
          ...p,
          banks: p.banks.map((b) => (b.id === editingBank.id ? { ...b, ...data } : b)),
        }));
        showToast('แก้ไขบัญชีธนาคารเรียบร้อยแล้ว');
      } else {
        const newId = `bank-${Date.now()}`;
        updateActiveTemple((p) => ({
          ...p,
          selectedBankId: newId,
          banks: [...p.banks, { id: newId, ...data, items: [] }],
        }));
        showToast('เพิ่มบัญชีธนาคารเรียบร้อยแล้ว');
      }
      setBankOpen(false);
      setEditingBank(null);
    },
    [editingBank, showToast, updateActiveTemple]
  );

  const handleDeleteBank = useCallback(
    (bankId: string) => {
      if (temple.banks.length <= 1) {
        showToast('ต้องมีบัญชีธนาคารอย่างน้อย 1 บัญชี');
        return;
      }
      const b = temple.banks.find((x) => x.id === bankId);
      setConfirmState({
        title: 'ยืนยันการลบบัญชีธนาคาร',
        message: `ต้องการลบบัญชี ธ.${b?.name || ''} (${b?.accountNo || ''}) และรายการทั้งหมดของบัญชีนี้ในทุกเดือนใช่หรือไม่?`,
        confirmLabel: 'ยืนยันลบบัญชี',
        tone: 'danger',
        onConfirm: () => {
          updateActiveTemple((p) => {
            if (p.banks.length <= 1) return p;
            const nextBanks = p.banks.filter((x) => x.id !== bankId);
            // Clean up orphaned bank entries from all historical periods to save cloud space
            const cleanedPeriods = Object.fromEntries(
              Object.entries(p.periods || {}).map(([k, rec]) => {
                const nextOpeningBanks = { ...(rec.openingBanks || {}) };
                const nextBankItems = { ...(rec.bankItems || {}) };
                delete nextOpeningBanks[bankId];
                delete nextBankItems[bankId];
                return [k, { ...rec, openingBanks: nextOpeningBanks, bankItems: nextBankItems }];
              })
            );
            return {
              ...p,
              banks: nextBanks,
              periods: cleanedPeriods,
              selectedBankId: p.selectedBankId === bankId ? nextBanks[0].id : p.selectedBankId,
            };
          });
          showToast('ลบบัญชีธนาคารเรียบร้อยแล้ว');
        },
      });
    },
    [temple.banks, showToast, updateActiveTemple]
  );

  const handleCreateSnapshot = useCallback(async () => {
    const cashLedger = calculateLedger(temple.cash.carryForward, temple.cash.items);
    const bankBalance = temple.banks.reduce(
      (sum, b) => sum + calculateLedger(b.carryForward, b.items).balance,
      0
    );
    const txCount =
      temple.cash.items.length + temple.banks.reduce((sum, b) => sum + b.items.length, 0);
    const snapshotBody = {
      settings: { ...temple.settings },
      cash: JSON.parse(JSON.stringify(temple.cash)),
      banks: JSON.parse(JSON.stringify(temple.banks)),
      selectedBankId: temple.selectedBankId,
    };
    const checksum = await computeSnapshotHash(JSON.stringify(snapshotBody));
    const newSnapshot: BackupSnapshot = {
      id: `snap-${Date.now()}`,
      month: temple.settings.month,
      year: temple.settings.year,
      backupType: periodClosed ? 'ปิดเดือนแล้ว' : 'สำรองระหว่างเดือน',
      createdAt: new Date().toLocaleString('th-TH'),
      checksum,
      summary: {
        cashBalance: cashLedger.balance,
        bankBalance,
        grandTotal: cashLedger.balance + bankBalance,
        txCount,
      },
      snapshot: snapshotBody,
    };

    const existingBackups = temple.backups || [];
    const prunedCount = Math.max(0, existingBackups.length + 1 - MAX_SNAPSHOTS_PER_TEMPLE);
    updateActiveTemple((p) => ({
      ...p,
      backups: [newSnapshot, ...(p.backups || [])].slice(0, MAX_SNAPSHOTS_PER_TEMPLE),
    }));
    showToast(
      prunedCount > 0
        ? `สร้าง Snapshot เดือน ${temple.settings.month} พ.ศ. ${temple.settings.year} แล้ว (ลบจุดเก่าสุด ${prunedCount} จุด เพื่อไม่ให้ไฟล์เต็ม)`
        : `สร้าง Snapshot เดือน ${temple.settings.month} พ.ศ. ${temple.settings.year} เรียบร้อยแล้ว`
    );
  }, [temple, periodClosed, updateActiveTemple, showToast]);

  const handleRestoreSnapshot = useCallback(
    (bk: BackupSnapshot) => {
      const targetMonth = bk.snapshot.settings?.month || bk.month;
      const targetYear = String(bk.snapshot.settings?.year || bk.year);
      setConfirmState({
        title: 'ยืนยันการกู้คืนข้อมูลรายเดือน',
        message: `ต้องการกู้คืนข้อมูล ${targetMonth} พ.ศ. ${targetYear} (ยอดรวม ${formatMoney(bk.summary?.grandTotal || 0)} บาท) ทับเฉพาะเดือนดังกล่าว และปรับยอดยกมาเดือนถัดไปอัตโนมัติใช่หรือไม่?`,
        confirmLabel: 'ยืนยันกู้คืน',
        tone: 'danger',
        onConfirm: () => {
          updateActiveTemple((p) => {
            const currentKey = getPeriodKey(p.settings.month, p.settings.year);
            const targetKey = getPeriodKey(targetMonth, targetYear);
            const nextPeriods = { ...p.periods };

            // Preserve currently open period untouched before restoring a different month
            if (currentKey !== targetKey) {
              nextPeriods[currentKey] = {
                ...(nextPeriods[currentKey] || createPeriodRecord(p.settings.month, p.settings.year)),
                key: currentKey,
                month: p.settings.month,
                year: String(p.settings.year),
                openingCash: Number(p.cash.carryForward || 0),
                openingBanks: Object.fromEntries(p.banks.map((b) => [b.id, Number(b.carryForward || 0)])),
                cashItems: [...p.cash.items],
                bankItems: Object.fromEntries(p.banks.map((b) => [b.id, [...b.items]])),
              };
            }

            const restoredCash = JSON.parse(JSON.stringify(bk.snapshot.cash || p.cash));
            const restoredBanks: BankAccount[] = JSON.parse(JSON.stringify(bk.snapshot.banks || p.banks));
            const prevTargetRec = nextPeriods[targetKey];

            nextPeriods[targetKey] = {
              ...(prevTargetRec || createPeriodRecord(targetMonth, targetYear)),
              key: targetKey,
              month: targetMonth,
              year: targetYear,
              openingCash: Number(restoredCash.carryForward || 0),
              openingBanks: Object.fromEntries(restoredBanks.map((b) => [b.id, Number(b.carryForward || 0)])),
              cashItems: Array.isArray(restoredCash.items) ? [...restoredCash.items] : [],
              bankItems: Object.fromEntries(
                restoredBanks.map((b) => [b.id, Array.isArray(b.items) ? [...b.items] : []])
              ),
            };

            const bankIds = restoredBanks.map((b) => b.id);
            const cascadedPeriods = cascadeCarryForwardFromPeriod(nextPeriods, targetKey, bankIds).periods;

            return {
              ...p,
              years: Array.from(new Set([...(p.years || []), targetYear])),
              settings: {
                ...p.settings,
                month: targetMonth,
                year: targetYear,
              },
              cash: restoredCash,
              banks: restoredBanks,
              periods: cascadedPeriods,
              selectedBankId: bk.snapshot.selectedBankId || p.selectedBankId,
            };
          });
          showToast(`กู้คืนข้อมูล ${targetMonth} พ.ศ. ${targetYear} เรียบร้อยแล้ว`);
        },
      });
    },
    [showToast, updateActiveTemple]
  );

  const handleImportJson = useCallback(
    (rawText: string) => {
      const isPlainTemple = (val: unknown): val is TempleData =>
        Boolean(
          val &&
            typeof val === 'object' &&
            !Array.isArray(val) &&
            'settings' in val &&
            (val as { settings?: unknown }).settings &&
            typeof (val as { settings?: unknown }).settings === 'object' &&
            !Array.isArray((val as { settings?: unknown }).settings)
        );

      try {
        const parsed = JSON.parse(rawText || '{}');
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          showToast('ไฟล์สำรอง JSON ไม่ถูกต้อง');
          return;
        }
        if (parsed.store && Array.isArray(parsed.store.temples) && parsed.store.temples.length > 0) {
          const validTemples = parsed.store.temples.filter(isPlainTemple).slice(0, 50);
          if (validTemples.length === 0) {
            showToast('ไฟล์สำรอง JSON ไม่มีข้อมูลวัดที่ถูกต้อง');
            return;
          }
          if (!isAdmin) {
            const first = normalizeTemplePeriods({ ...validTemples[0], id: temple.id });
            setConfirmState({
              title: 'ยืนยันการนำเข้าไฟล์สำรอง (.json)',
              message: `ต้องการนำเข้าข้อมูลจากไฟล์สำรองทับข้อมูลบัญชีวัดของคุณหรือไม่?`,
              confirmLabel: 'ยืนยันนำเข้า',
              tone: 'danger',
              onConfirm: () => {
                setStore((prev) => ({
                  ...prev,
                  temples: prev.temples.map((t) => (t.id === temple.id ? first : t)),
                }));
                showToast('นำเข้าข้อมูลสำรองเรียบร้อยแล้ว');
              },
            });
            return;
          }
          const importedTemples = validTemples.map((t: TempleData) => normalizeTemplePeriods(t));
          const requestedActiveId =
            typeof parsed.store.activeTempleId === 'string' ? parsed.store.activeTempleId.trim() : '';
          const nextActiveId = importedTemples.some((t: TempleData) => t.id === requestedActiveId)
            ? requestedActiveId
            : importedTemples[0].id;
          const truncatedNotice =
            parsed.store.temples.length > 50 ? ' (จำกัดนำเข้าสูงสุด 50 วัดแรกตามขีดจำกัดระบบ)' : '';
          setConfirmState({
            title: 'ยืนยันการนำเข้าข้อมูลทั้งหมด',
            message: `พบข้อมูลจำนวน ${importedTemples.length} วัด${truncatedNotice} ต้องการนำเข้าทับข้อมูลทั้งหมดในเครื่องนี้หรือไม่?`,
            confirmLabel: 'ยืนยันนำเข้า',
            tone: 'danger',
            onConfirm: () => {
              setStore({
                activeTempleId: nextActiveId,
                temples: importedTemples,
              });
              showToast(`นำเข้าข้อมูลทั้งหมด ${importedTemples.length} วัดเรียบร้อยแล้ว`);
            },
          });
          return;
        }
        const incomingTemple = parsed.temple || parsed;
        if (!isPlainTemple(incomingTemple)) {
          showToast('ไฟล์สำรอง JSON ไม่ถูกต้อง');
          return;
        }
        const normalized = normalizeTemplePeriods({ ...incomingTemple, id: temple.id });
        setConfirmState({
          title: 'ยืนยันการนำเข้าไฟล์สำรอง (.json)',
          message: `ต้องการนำเข้าข้อมูลของ ${normalized.settings.templeName} (รวมทุกเดือนที่อยู่ในไฟล์) ทับข้อมูลปัจจุบันของวัดนี้หรือไม่?`,
          confirmLabel: 'ยืนยันนำเข้า',
          tone: 'danger',
          onConfirm: () => {
            setStore((prev) => ({
              ...prev,
              temples: prev.temples.map((t) => (t.id === temple.id ? normalized : t)),
            }));
            showToast('นำเข้าข้อมูลสำรองเรียบร้อยแล้ว');
          },
        });
      } catch {
        showToast('ไม่สามารถอ่านไฟล์สำรอง JSON ได้');
      }
    },
    [isAdmin, temple.id, showToast]
  );

  const isEmbeddedFrame = useCallback(() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  }, []);

  const triggerPrint = useCallback(() => {
    const isIOSDevice =
      typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);
    try {
      window.print();
    } catch {
      // Blocked by sandboxed iframe
    }
    if (isEmbeddedFrame()) {
      showToast(
        'หน้าต่างตัวอย่างอาจบล็อกระบบพิมพ์ กรุณากด "บันทึก PDF" หรือกด Publish แล้วเปิดใช้งานจากลิงก์จริงครับ',
        6000
      );
    } else if (isIOSDevice) {
      showToast(
        'บน iPhone/iPad แนะนำกด "บันทึก PDF" แล้วค่อยพิมพ์ครับ จะไม่มีชื่อแอป/ลิงก์ติดขอบ และจัดหน้า 1 แผ่นได้ตรงเป๊ะ',
        6000
      );
    }
  }, [isEmbeddedFrame, showToast]);

  const handlePrintAllBanks = useCallback(() => {
    if (temple.banks.length === 0) {
      showToast('ยังไม่มีบัญชีธนาคารในระบบ');
      return;
    }
    setPrintingAllBanks(true);
    let fallbackTimer = 0;
    const cleanup = () => {
      if (fallbackTimer) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = 0;
      }
      setPrintingAllBanks(false);
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.setTimeout(() => {
      try {
        window.print();
      } catch {
        // Blocked by sandboxed iframe
      }
      if (isEmbeddedFrame()) {
        showToast(
          'หน้าต่างตัวอย่างอาจบล็อกระบบพิมพ์ กรุณากด "PDF ทุกบัญชี" หรือกด Publish แล้วพิมพ์จากลิงก์จริงครับ',
          6000
        );
      }
      fallbackTimer = window.setTimeout(cleanup, 15000);
    }, 120);
  }, [temple.banks.length, isEmbeddedFrame, showToast]);

  // Keyboard shortcuts for desktop speed
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);

      if (e.key === 'Escape') {
        if (confirmState) setConfirmState(null);
        else if (txOpen) setTxOpen(false);
        else if (bankOpen) setBankOpen(false);
        else if (templeOpen) setTempleOpen(false);
        else if (developerOpen) setDeveloperOpen(false);
        else if (mobileFormsOpen) setMobileFormsOpen(false);
        else if (mobileMoreOpen) setMobileMoreOpen(false);
        return;
      }

      if (inField || txOpen || bankOpen || templeOpen || developerOpen || confirmState) return;

      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        openNewTx(activeTab === 'bank' ? 'bank_income' : 'cash_income');
      } else if (e.key === '/') {
        e.preventDefault();
        setActiveTab('entry');
        window.setTimeout(() => {
          document.getElementById('entries-search-input')?.focus();
        }, 50);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, txOpen, bankOpen, templeOpen, developerOpen, confirmState, mobileFormsOpen, mobileMoreOpen, openNewTx]);

  const developerInfo: DeveloperInfo = useMemo(
    () =>
      globalDeveloper
        ? { ...DEFAULT_DEVELOPER_INFO, ...globalDeveloper }
        : isAdmin
          ? { ...DEFAULT_DEVELOPER_INFO, ...(store.developer || {}) }
          : { ...DEFAULT_DEVELOPER_INFO },
    [globalDeveloper, isAdmin, store.developer]
  );

  const pendingRegCount = useMemo(
    () => allRegistrations.filter((r) => r.status === 'pending').length,
    [allRegistrations]
  );

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setAuthError('');
    setAuthNotice('');
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(formatAuthError(err));
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEmailSignIn = async (email: string, password: string) => {
    setAuthLoading(true);
    setAuthError('');
    setAuthNotice('');
    try {
      await signInWithEmail(email, password);
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEmailSignUp = async (identifier: string, password: string, displayName: string) => {
    setAuthLoading(true);
    setAuthError('');
    setAuthNotice('');
    try {
      const created = await signUpWithEmail(identifier, password, displayName);
      if (!created.isSynthetic) {
        setVerifyNotice(`ส่งลิงก์ยืนยันไปยัง ${created.displayIdentifier} เรียบร้อยแล้ว`);
      } else {
        showToast('สร้างบัญชีเรียบร้อยแล้ว กรุณากรอกข้อมูลสมัครวัด');
      }
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleResetPassword = async (email: string) => {
    setAuthLoading(true);
    setAuthError('');
    setAuthNotice('');
    try {
      await resetPasswordEmail(email);
      setAuthNotice(`ส่งลิงก์สำหรับตั้งรหัสผ่านใหม่ไปที่ ${email} แล้ว (ตรวจในโฟลเดอร์ Spam ด้วยครับ)`);
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleCheckEmailVerified = async () => {
    if (!user) return;
    setVerifyChecking(true);
    setVerifyError('');
    setVerifyNotice('');
    try {
      const result = await refreshUserVerification(user);
      if (result.emailVerified) {
        setUser(result.user);
        setEmailVerified(true);
        const adminFlag = await checkIsAdmin(result.user);
        setIsAdmin(adminFlag);
        setMyRegistration(adminFlag ? null : undefined);
        showToast('ยืนยันอีเมลเรียบร้อยแล้ว');
      } else {
        setVerifyError('ยังไม่พบการยืนยันอีเมล กรุณาเปิดอีเมลแล้วกดลิงก์ยืนยันก่อนกดปุ่มนี้อีกครั้ง');
      }
    } catch (err) {
      setVerifyError(formatAuthError(err));
    } finally {
      setVerifyChecking(false);
    }
  };

  const handleResendVerificationEmail = async () => {
    if (!user) return;
    setVerifyResending(true);
    setVerifyError('');
    setVerifyNotice('');
    try {
      await resendVerificationEmail(user);
      setVerifyNotice('ส่งลิงก์ยืนยันอีเมลใหม่เรียบร้อยแล้ว กรุณาตรวจสอบกล่องจดหมายและ Spam');
    } catch (err) {
      setVerifyError(formatAuthError(err));
    } finally {
      setVerifyResending(false);
    }
  };

  const performSignOut = async () => {
    try {
      const wasAdmin = isAdmin;
      const signingOutUid = user?.uid || '';
      pendingSaveRef.current = false;
      setHasPendingSync(false);
      if (cloudSaveTimerRef.current) {
        window.clearTimeout(cloudSaveTimerRef.current);
        cloudSaveTimerRef.current = null;
      }
      await signOutUser();
      if (signingOutUid) {
        clearCachedAuthProfile(signingOutUid);
      }
      if (!wasAdmin) {
        if (signingOutUid) {
          clearOfflineWorkspace(signingOutUid);
        }
        try {
          window.localStorage.removeItem(STORAGE_KEY);
        } catch {
          // Ignore storage error
        }
        setStore(getDefaultStore());
      }
      setActiveTab('dashboard');
      showToast('ออกจากระบบเรียบร้อยแล้ว');
    } catch {
      showToast('ออกจากระบบไม่สำเร็จ กรุณาลองใหม่');
    }
  };

  const handleSignOut = async () => {
    // Flush any pending cloud save before signing out so recent edits are never lost
    if (user && isApprovedAccount && cloudReady && (pendingSaveRef.current || cloudStatus === 'saving')) {
      if (cloudSaveTimerRef.current) {
        window.clearTimeout(cloudSaveTimerRef.current);
        cloudSaveTimerRef.current = null;
      }
      const outcome = await flushCloudWorkspace();
      if (outcome !== 'saved') {
        setConfirmState({
          title: 'มีข้อมูลที่ยังบันทึกขึ้นคลาวด์ไม่สำเร็จ',
          message:
            'ข้อมูลที่คุณบันทึกตอนออฟไลน์ยังไม่ได้ส่งขึ้นระบบคลาวด์ หากออกจากระบบตอนนี้รายการที่รอซิงก์อาจหายไป แนะนำให้ต่ออินเทอร์เน็ตแล้วรอซิงก์ให้เสร็จก่อนออกจากระบบครับ',
          confirmLabel: 'ออกจากระบบเลย',
          tone: 'danger',
          onConfirm: () => {
            void performSignOut();
          },
        });
        return;
      }
    }
    await performSignOut();
  };

  const handleSubmitRegistration = async (data: RegistrationFormInput) => {
    if (!user) return;
    setRegSubmitting(true);
    setRegError('');
    try {
      if (myRegistration) {
        await updateOwnRegistration(user, data);
        showToast('แก้ไขและส่งคำขอใหม่เรียบร้อยแล้ว');
      } else {
        await submitTempleRegistration(user, data);
        showToast('ส่งคำขอสมัครเรียบร้อยแล้ว กรุณารอผู้ดูแลอนุมัติ');
      }
      setEditingReg(false);
    } catch (err) {
      setRegError(
        isQuotaError(err)
          ? 'โควตาการใช้งานวันนี้เต็มชั่วคราว กรุณาลองใหม่วันพรุ่งนี้'
          : err instanceof Error
            ? err.message
            : 'ส่งคำขอไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'
      );
    } finally {
      setRegSubmitting(false);
    }
  };

  const handleReviewRegistration = async (
    targetUid: string,
    status: RegistrationStatus,
    reviewNote: string
  ) => {
    if (!user) return;
    try {
      await reviewRegistration(user.uid, targetUid, status, reviewNote);
      const label =
        status === 'approved'
          ? 'อนุมัติคำขอเรียบร้อยแล้ว'
          : status === 'rejected'
            ? 'บันทึกสถานะไม่อนุมัติแล้ว'
            : 'ระงับการใช้งานชั่วคราวแล้ว';
      showToast(label);
    } catch {
      showToast('ไม่สามารถอัปเดตสถานะได้ กรุณาลองใหม่');
    }
  };

  const handleDeleteRegistration = (targetUid: string, templeName: string) => {
    setConfirmState({
      title: 'ยืนยันลบคำขอใช้งาน',
      message: `ต้องการลบคำขอของ "${templeName}" ออกจากระบบใช่หรือไม่?`,
      confirmLabel: 'ยืนยันลบ',
      tone: 'danger',
      onConfirm: () => {
        void (async () => {
          try {
            await deleteRegistration(targetUid);
            showToast('ลบคำขอเรียบร้อยแล้ว');
          } catch {
            showToast('ไม่สามารถลบคำขอได้');
          }
        })();
      },
    });
  };

  const isFormTabActive = activeTab === 'cash' || activeTab === 'bank' || activeTab === 'report';

  // ---------- Auth & Approval Gates ----------
  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf7f8] text-[#7d2e4c] dark:bg-[#140f12] dark:text-[#f6b8cd]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin" />
          <p className="text-sm font-medium">กำลังเตรียมระบบ...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <WelcomeLoginView
        loading={authLoading}
        error={authError}
        notice={authNotice}
        onClearMessages={() => {
          setAuthError('');
          setAuthNotice('');
        }}
        onGoogleSignIn={() => void handleGoogleSignIn()}
        onEmailSignIn={(email, password) => void handleEmailSignIn(email, password)}
        onEmailSignUp={(email, password, displayName) =>
          void handleEmailSignUp(email, password, displayName)
        }
        onResetPassword={(email) => void handleResetPassword(email)}
        developer={developerInfo}
      />
    );
  }

  if (user && !isAdmin) {
    if (!isEligibleIdentity) {
      return (
        <VerifyEmailView
          user={user}
          checking={verifyChecking}
          resending={verifyResending}
          error={verifyError}
          notice={verifyNotice}
          onCheckVerified={() => void handleCheckEmailVerified()}
          onResendEmail={() => void handleResendVerificationEmail()}
          onSignOut={() => void handleSignOut()}
        />
      );
    }
    if (myRegistration === undefined) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#faf7f8] text-[#7d2e4c] dark:bg-[#140f12] dark:text-[#f6b8cd]">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin" />
            <p className="text-sm font-medium">กำลังตรวจสอบสิทธิ์การใช้งาน...</p>
          </div>
        </div>
      );
    }
    if (myRegistration === null || editingReg) {
      return (
        <TempleRegistrationFormView
          user={user}
          existing={myRegistration}
          submitting={regSubmitting}
          error={regError}
          onSubmit={(data) => void handleSubmitRegistration(data)}
          onCancel={myRegistration ? () => setEditingReg(false) : undefined}
          onSignOut={() => void handleSignOut()}
        />
      );
    }
    if (myRegistration.status !== 'approved') {
      return (
        <PendingStatusView
          registration={myRegistration}
          developer={developerInfo}
          onEdit={() => setEditingReg(true)}
          onSignOut={() => void handleSignOut()}
        />
      );
    }
  }

  return (
    <div className="print-root flex min-h-screen flex-col bg-[#faf7f8] text-[#2f1c24] dark:bg-[#140f12] dark:text-[#f9eff2] print:min-h-0 print:bg-white print:text-black lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[264px] lg:shrink-0 lg:flex-col lg:border-r lg:border-[#eae0e4] lg:bg-white lg:dark:border-[#2e2228] lg:dark:bg-[#191317]">
        {/* Brand Header */}
        <div className="flex h-16 items-center gap-3 px-5">
          <div className="h-9 w-9 shrink-0 overflow-hidden rounded-xl shadow-sm shadow-[#8e3b5b]/25 ring-1 ring-[#8e3b5b]/15 dark:ring-white/15">
            <img src="/pwa-192x192.png" alt="ตราสัญลักษณ์บัญชีวัด" className="h-full w-full object-cover" />
          </div>
          <div className="min-w-0 leading-tight">
            <span className="block truncate text-[15px] font-bold tracking-tight text-[#2f1c24] dark:text-[#faf1f4]">
              บัญชีรายรับ-รายจ่ายวัด
            </span>
            <span className="block truncate text-[11px] font-medium text-[#826370] dark:text-[#b496a2]">
              ระบบการเงินและแบบฟอร์มราชการ
            </span>
          </div>
        </div>

        {/* Temple & Period Switcher (soft tonal block) */}
        <div className="mx-3.5 mt-1 space-y-3 rounded-2xl bg-[#f7f2f4] p-3.5 dark:bg-[#22191e]">
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold tracking-wide text-[#7a5b68] dark:text-[#bfa3ae]">
              {isAdmin ? 'วัดที่กำลังจัดการ' : 'บัญชีวัดของคุณ'}
            </label>
            {isAdmin ? (
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="เลือกวัด"
                  value={temple.id}
                  onChange={(e) => setStore((prev) => ({ ...prev, activeTempleId: e.target.value }))}
                  className="min-h-[38px] min-w-0 flex-1 cursor-pointer rounded-xl border border-[#e3d7dc] bg-white px-2.5 text-xs font-semibold text-[#2f1c24] transition-colors hover:border-[#cfb9c2] focus:border-[#8e3b5b] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8e3b5b]/25 dark:border-[#3a2b32] dark:bg-[#191317] dark:text-white dark:hover:border-[#553e48]"
                >
                  {store.temples.map((tm) => (
                    <option key={tm.id} value={tm.id}>
                      {tm.settings.templeName}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  title="เพิ่มวัดใหม่"
                  aria-label="เพิ่มวัดใหม่"
                  onClick={() => setTempleOpen(true)}
                  className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl border border-[#e3d7dc] bg-white text-[#7d2e4c] transition-colors hover:border-[#cfb9c2] hover:bg-[#fcf3f6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8e3b5b]/30 dark:border-[#3a2b32] dark:bg-[#191317] dark:text-[#f6b8cd] dark:hover:bg-[#2a1f25]"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="flex min-h-[38px] items-center rounded-xl border border-[#e3d7dc] bg-white px-3 text-xs font-semibold text-[#2f1c24] dark:border-[#3a2b32] dark:bg-[#191317] dark:text-white">
                <span className="truncate">{temple.settings.templeName}</span>
              </div>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-[11px]">
              <span className="font-semibold tracking-wide text-[#7a5b68] dark:text-[#bfa3ae]">เดือนบัญชี</span>
              <span
                className={`inline-flex items-center gap-1 font-semibold ${
                  periodClosed ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {periodClosed ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                {periodClosed ? 'ปิดเดือนแล้ว' : 'เปิดเดือน'}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="เดือนก่อนหน้า"
                onClick={() => switchPeriod(prevMeta.month, prevMeta.year)}
                className="flex h-[36px] w-[30px] shrink-0 items-center justify-center rounded-xl border border-[#e3d7dc] bg-white text-[#5c3e4a] transition-colors hover:border-[#cfb9c2] hover:bg-[#f6edf1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8e3b5b]/30 dark:border-[#3a2b32] dark:bg-[#191317] dark:text-[#e5ccd6] dark:hover:bg-[#2a1f25]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <select
                aria-label="เลือกเดือน"
                value={temple.settings.month}
                onChange={(e) => switchPeriod(e.target.value, temple.settings.year)}
                className="min-h-[36px] min-w-0 flex-1 cursor-pointer rounded-xl border border-[#e3d7dc] bg-white px-2 text-xs font-semibold text-[#2f1c24] transition-colors hover:border-[#cfb9c2] focus:border-[#8e3b5b] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8e3b5b]/25 dark:border-[#3a2b32] dark:bg-[#191317] dark:text-white"
              >
                {THAI_MONTHS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                aria-label="เลือกปี พ.ศ."
                value={temple.settings.year}
                onChange={(e) => switchPeriod(temple.settings.month, e.target.value)}
                className="min-h-[36px] w-[62px] shrink-0 cursor-pointer rounded-xl border border-[#e3d7dc] bg-white px-1 text-center text-xs font-semibold tabular-nums text-[#2f1c24] transition-colors hover:border-[#cfb9c2] focus:border-[#8e3b5b] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8e3b5b]/25 dark:border-[#3a2b32] dark:bg-[#191317] dark:text-white"
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <button
                type="button"
                aria-label="เดือนถัดไป"
                onClick={() => switchPeriod(nextMeta.month, nextMeta.year)}
                className="flex h-[36px] w-[30px] shrink-0 items-center justify-center rounded-xl border border-[#e3d7dc] bg-white text-[#5c3e4a] transition-colors hover:border-[#cfb9c2] hover:bg-[#f6edf1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8e3b5b]/30 dark:border-[#3a2b32] dark:bg-[#191317] dark:text-[#e5ccd6] dark:hover:bg-[#2a1f25]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Grouped Navigation Links */}
        <nav className="flex-1 space-y-5 overflow-y-auto px-3.5 py-5" aria-label="เมนูหลัก">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1">
              <p className="px-3 pb-1 text-[11px] font-semibold tracking-wide text-[#8c6e7a] dark:text-[#9f828f]">
                {group.title}
              </p>
              {group.ids.map((id) => {
                const item = NAV_ITEMS_BY_ID[id];
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setActiveTab(item.id)}
                    className={`group flex min-h-[42px] w-full items-center gap-3 whitespace-nowrap rounded-xl px-3 text-[13.5px] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8e3b5b]/35 ${
                      active
                        ? 'bg-gradient-to-r from-[#8e3b5b] to-[#772c49] font-semibold text-white shadow-sm shadow-[#8e3b5b]/25 dark:from-[#ab4e72] dark:to-[#8e3b5b]'
                        : 'font-medium text-[#523943] hover:bg-[#f6eef1] hover:text-[#2f1c24] dark:text-[#d5bdc7] dark:hover:bg-[#241b20] dark:hover:text-white'
                    }`}
                  >
                    <Icon
                      className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                        active
                          ? 'text-white'
                          : 'text-[#876574] group-hover:text-[#7d2e4c] dark:text-[#b496a2] dark:group-hover:text-[#f6b8cd]'
                      }`}
                    />
                    <span>{item.id === 'settings' && !isAdmin ? 'ตั้งค่าบัญชีวัด' : item.label}</span>
                  </button>
                );
              })}
              {group.title === 'จัดการระบบ' && isAdmin && (
                <button
                  type="button"
                  aria-current={activeTab === 'admin' ? 'page' : undefined}
                  onClick={() => setActiveTab('admin')}
                  className={`group flex min-h-[42px] w-full items-center justify-between gap-2 whitespace-nowrap rounded-xl px-3 text-[13.5px] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8e3b5b]/35 ${
                    activeTab === 'admin'
                      ? 'bg-gradient-to-r from-[#8e3b5b] to-[#772c49] font-semibold text-white shadow-sm shadow-[#8e3b5b]/25 dark:from-[#ab4e72] dark:to-[#8e3b5b]'
                      : 'font-medium text-[#523943] hover:bg-[#f6eef1] hover:text-[#2f1c24] dark:text-[#d5bdc7] dark:hover:bg-[#241b20] dark:hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <ShieldCheck
                      className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                        activeTab === 'admin'
                          ? 'text-white'
                          : 'text-[#876574] group-hover:text-[#7d2e4c] dark:text-[#b496a2] dark:group-hover:text-[#f6b8cd]'
                      }`}
                    />
                    <span>จัดการคำขอ (Admin)</span>
                  </span>
                  {pendingRegCount > 0 && (
                    <span
                      className={`text-xs font-bold tabular-nums ${
                        activeTab === 'admin'
                          ? 'text-amber-100'
                          : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      ({pendingRegCount})
                    </span>
                  )}
                </button>
              )}
            </div>
          ))}
        </nav>

        {/* Bottom sidebar period tools & theme */}
        <div className="space-y-2 border-t border-[#f0e7ea] p-3.5 dark:border-[#2a1f25]">
          <button
            type="button"
            onClick={handleCloseAndCarryForward}
            className="flex min-h-[40px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-amber-200/90 bg-amber-50/90 px-3 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/30 dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-200 dark:hover:bg-amber-950/65"
          >
            <Calendar className="h-3.5 w-3.5 shrink-0" />
            ปิดเดือนและยกยอด
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleLock}
              className="flex min-h-[38px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#f7f2f4] px-3 text-xs font-medium text-[#4f3440] transition-colors hover:bg-[#eee5e9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8e3b5b]/30 dark:bg-[#241b20] dark:text-[#e5ccd6] dark:hover:bg-[#30242a]"
            >
              {periodClosed ? <Unlock className="h-3.5 w-3.5 shrink-0" /> : <Lock className="h-3.5 w-3.5 shrink-0" />}
              {periodClosed ? 'ปลดล็อกเดือน' : 'ล็อกเดือน'}
            </button>
            <button
              type="button"
              aria-label={`โหมดแสดงผล: ${themeLabel} (กดเพื่อสลับ)`}
              title={`${themeLabel} · กดเพื่อสลับ อัตโนมัติ / สว่าง / มืด`}
              onClick={cycleThemeMode}
              className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl bg-[#f7f2f4] text-[#4f3440] transition-colors hover:bg-[#eee5e9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8e3b5b]/30 dark:bg-[#241b20] dark:text-[#f6b8cd] dark:hover:bg-[#30242a]"
            >
              {themeMode === 'auto' ? (
                <SunMoon className="h-4 w-4" />
              ) : themeMode === 'light' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
          <PWAInstallButton variant="sidebar" />
          {user ? (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[#f7f2f4] px-2.5 py-2 text-[11px] dark:bg-[#241b20]">
              <div className="min-w-0">
                <div
                  className="truncate font-semibold text-[#2f1c24] dark:text-white"
                  title={formatAccountIdentifier(user.email)}
                >
                  {(temple.settings.templeName || myRegistration?.templeName || formatAccountIdentifier(user.email)).trim()}
                </div>
                {(temple.settings.templeName || myRegistration?.templeName)?.trim() && (
                  <div className="truncate text-[10px] text-[#8a6a77] dark:text-[#bda2ad]">
                    {formatAccountIdentifier(user.email)}
                  </div>
                )}
                <div className="flex items-center gap-1 text-[#7a5b68] dark:text-[#b496a2]">
                  <Cloud className="h-3 w-3 shrink-0" />
                  <span>
                    {isAdmin ? 'ผู้ดูแล' : 'สมาชิก'}
                    {cloudStatus === 'saving'
                      ? ' · กำลังบันทึก'
                      : cloudStatus === 'conflict'
                        ? ' · ข้อมูลชนกัน'
                        : cloudStatus === 'offline' || !isOnline
                          ? hasPendingSync
                            ? ' · ออฟไลน์ (รอซิงก์)'
                            : ' · โหมดออฟไลน์'
                          : cloudStatus === 'error'
                            ? hasPendingSync
                              ? ' · รอส่งขึ้นคลาวด์'
                              : ' · บันทึกคลาวด์ไม่สำเร็จ'
                            : ' · ซิงก์สดออนไลน์'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                title="ออกจากระบบ"
                aria-label="ออกจากระบบ"
                onClick={() => void handleSignOut()}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#7a5b68] hover:bg-white hover:text-rose-700 dark:text-[#b496a2] dark:hover:bg-[#30242a] dark:hover:text-rose-300"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              className="flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#f7f2f4] px-2.5 text-xs font-medium text-[#5e444f] transition-colors hover:bg-[#eee5e9] dark:bg-[#241b20] dark:text-[#d5bdc7]"
            >
              <LogIn className="h-3.5 w-3.5 shrink-0" />
              <span>เข้าสู่ระบบ / ซิงก์ออนไลน์</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setDeveloperOpen(true)}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-medium text-[#826370] transition-colors hover:bg-[#f7f2f4] hover:text-[#7d2e4c] dark:text-[#a88a96] dark:hover:bg-[#241b20] dark:hover:text-[#f6b8cd]"
          >
            <Code2 className="h-3 w-3 shrink-0" />
            <span className="truncate">
              {developerInfo.name.trim()
                ? `พัฒนาโดย ${developerInfo.name.trim()}`
                : 'ข้อมูลผู้พัฒนา'}
            </span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className={`print-shell flex min-w-0 flex-1 flex-col ${printingAllBanks ? 'no-print' : ''}`}>
        {/* Compact Sticky Header (56px mobile, 64px desktop) */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#eae0e4]/90 bg-white/88 px-4 shadow-[0_1px_12px_-6px_rgba(47,28,36,0.12)] backdrop-blur-xl dark:border-[#2e2228] dark:bg-[#191317]/88 dark:shadow-[0_1px_12px_-6px_rgba(0,0,0,0.45)] lg:h-16 lg:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMoreOpen(true)}
              className="h-10 w-10 shrink-0 overflow-hidden rounded-xl shadow-sm shadow-[#8e3b5b]/25 ring-1 ring-[#8e3b5b]/15 transition-transform active:scale-95 lg:hidden dark:ring-white/15"
              aria-label="เปิดเมนูเลือกวัดและเดือน"
            >
              <img src="/pwa-192x192.png" alt="ตราสัญลักษณ์บัญชีวัด" className="h-full w-full object-cover" />
            </button>
            <div className="min-w-0">
              {/* Mobile Title */}
              <h1 className="truncate text-[15px] font-bold tracking-tight text-[#2f1c24] dark:text-white lg:hidden">
                {temple.settings.templeName}
              </h1>
              <p className="truncate text-[11px] font-medium text-[#7a5b68] dark:text-[#cbb3bd] lg:hidden">
                {temple.settings.month} พ.ศ. {temple.settings.year}
                {periodClosed ? ' · ปิดเดือนแล้ว' : ''}
              </p>

              {/* Desktop Contextual Breadcrumb */}
              <div className="hidden min-w-0 items-center gap-2 lg:flex">
                <span className="truncate text-xs font-medium text-[#7a5b68] dark:text-[#b496a2]">
                  {temple.settings.templeName} · {temple.settings.month} {temple.settings.year}
                </span>
                <span className="text-xs text-[#cbb8c0] dark:text-[#4e3942]" aria-hidden="true">
                  /
                </span>
                <h1 className="shrink-0 whitespace-nowrap text-[17px] font-bold tracking-tight text-[#2f1c24] dark:text-white">
                  {activeTab === 'settings' && !isAdmin ? 'ตั้งค่าบัญชีวัด' : PAGE_TITLES[activeTab]}
                </h1>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              aria-label={`โหมดแสดงผล: ${themeLabel} (กดเพื่อสลับ)`}
              title={themeLabel}
              onClick={cycleThemeMode}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f7f2f4] text-[#4f3440] transition-colors hover:bg-[#eee5e9] active:scale-95 lg:hidden dark:bg-[#241b20] dark:text-[#f6b8cd] dark:hover:bg-[#30242a]"
            >
              {themeMode === 'auto' ? (
                <SunMoon className="h-[18px] w-[18px]" />
              ) : themeMode === 'light' ? (
                <Sun className="h-[18px] w-[18px]" />
              ) : (
                <Moon className="h-[18px] w-[18px]" />
              )}
            </button>
            <button
              type="button"
              disabled={periodClosed}
              onClick={() => openNewTx(activeTab === 'bank' ? 'bank_income' : 'cash_income')}
              className="hidden min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#9e4568] to-[#742845] px-4 text-sm font-semibold text-white shadow-sm shadow-[#8e3b5b]/25 transition-all hover:from-[#8e3b5b] hover:to-[#65203b] hover:shadow-md hover:shadow-[#8e3b5b]/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8e3b5b]/40 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 lg:inline-flex dark:from-[#b4587a] dark:to-[#8e3b5b]"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>บันทึกด่วน</span>
              <span className="ml-0.5 text-[11px] font-medium text-white/75" aria-hidden="true">
                N
              </span>
            </button>
          </div>
        </header>

        {/* Closed period inline notice */}
        {periodClosed && (
          <div className="no-print border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200 lg:px-7">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-medium">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                เดือน {temple.settings.month} พ.ศ. {temple.settings.year} ปิดเดือนแล้ว (อ่านและพิมพ์ได้อย่างเดียว)
              </span>
              <button
                type="button"
                onClick={handleToggleLock}
                className="shrink-0 font-bold underline"
              >
                ปลดล็อก
              </button>
            </div>
          </div>
        )}

        {/* Active View Content */}
        <main
          className={`mx-auto w-full max-w-6xl flex-1 px-4 pb-4 pt-4 print:max-w-none print:bg-white print:p-0 print:text-black sm:pt-6 lg:px-7 lg:pb-4 ${
            printingAllBanks ? 'no-print' : ''
          }`}
        >
          {activeTab === 'dashboard' && (
            <DashboardView
              temple={temple}
              periodClosed={periodClosed}
              onOpenTx={openNewTx}
              onNavigate={setActiveTab}
              onSelectBankAndOpenForm={(bankId) => {
                selectActiveBank(bankId);
                setActiveTab('bank');
              }}
              onEditTx={(tx) => openEditTx(tx.source, tx.bankId, tx)}
              onClosePeriod={handleCloseAndCarryForward}
            />
          )}

          {activeTab === 'entry' && (
            <EntriesView
              temple={temple}
              periodClosed={periodClosed}
              onOpenTx={() => openNewTx('cash_income')}
              onEditTx={(tx) => openEditTx(tx.source, tx.bankId, tx)}
              onDuplicateTx={openDuplicateTx}
              onDeleteTx={(tx) => handleDeleteTx(tx.source, tx.bankId, tx)}
            />
          )}

          {activeTab === 'cash' && (
            <OfficialLedgerSheet
              temple={temple}
              isCash
              periodClosed={periodClosed}
              onUpdateCarry={(val) =>
                updateActiveTemple((p) => ({ ...p, cash: { ...p.cash, carryForward: val } }))
              }
              onOpenTx={(cat, bId) => openNewTx(cat, bId)}
              onEditTx={openEditTx}
              onDeleteTx={handleDeleteTx}
              onPrint={triggerPrint}
              onNotify={showToast}
            />
          )}

          {activeTab === 'bank' && (
            <OfficialLedgerSheet
              temple={temple}
              isCash={false}
              periodClosed={periodClosed}
              onSelectBank={selectActiveBank}
              onAddBank={() => {
                setEditingBank(null);
                setBankOpen(true);
              }}
              onEditBank={(bank) => {
                setEditingBank(bank);
                setBankOpen(true);
              }}
              onDeleteBank={handleDeleteBank}
              onUpdateCarry={(val) =>
                updateActiveTemple((p) => ({
                  ...p,
                  banks: p.banks.map((b) =>
                    b.id === p.selectedBankId ? { ...b, carryForward: val } : b
                  ),
                }))
              }
              onOpenTx={(cat, bId) => openNewTx(cat, bId)}
              onEditTx={openEditTx}
              onDeleteTx={handleDeleteTx}
              onPrint={triggerPrint}
              onPrintAllBanks={handlePrintAllBanks}
              onNotify={showToast}
            />
          )}

          {activeTab === 'report' && (
            <OfficialReportSheet temple={temple} onPrint={triggerPrint} onNotify={showToast} />
          )}

          {activeTab === 'backup' && (
            <BackupView
              store={store}
              temple={temple}
              onCreateSnapshot={handleCreateSnapshot}
              onRestoreSnapshot={handleRestoreSnapshot}
              onDeleteSnapshot={(id) => {
                updateActiveTemple((p) => ({
                  ...p,
                  backups: (p.backups || []).filter((x) => x.id !== id),
                }));
                showToast('ลบ Snapshot เรียบร้อยแล้ว');
              }}
              onImportJson={handleImportJson}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              store={store}
              temple={temple}
              developerInfo={developerInfo}
              isAdmin={isAdmin}
              themeMode={themeMode}
              onChangeThemeMode={applyThemeMode}
              onUpdateSetting={(key, value) =>
                updateActiveTemple((p) => ({
                  ...p,
                  settings: { ...p.settings, [key]: value },
                }))
              }
              onAddTemple={() => setTempleOpen(true)}
              onSwitchTemple={(id) => {
                setStore((prev) => ({ ...prev, activeTempleId: id }));
                showToast('สลับวัดเรียบร้อยแล้ว');
              }}
              onDeleteTemple={(id) => {
                if (store.temples.length <= 1) return;
                const target = store.temples.find((x) => x.id === id);
                setConfirmState({
                  title: 'ยืนยันการลบวัด',
                  message: `ต้องการลบข้อมูล "${target?.settings.templeName || ''}" ทั้งหมดออกจากเครื่องนี้ใช่หรือไม่?`,
                  confirmLabel: 'ยืนยันลบวัด',
                  tone: 'danger',
                  onConfirm: () => {
                    setStore((prev) => {
                      if (prev.temples.length <= 1) return prev;
                      const nextTemples = prev.temples.filter((x) => x.id !== id);
                      return {
                        ...prev,
                        activeTempleId:
                          prev.activeTempleId === id ? nextTemples[0].id : prev.activeTempleId,
                        temples: nextTemples,
                      };
                    });
                    showToast('ลบวัดเรียบร้อยแล้ว');
                  },
                });
              }}
              onAddBank={() => {
                setEditingBank(null);
                setBankOpen(true);
              }}
              onEditBank={(b) => {
                setEditingBank(b);
                setBankOpen(true);
              }}
              onDeleteBank={handleDeleteBank}
              onUpdatePresets={(presets: QuickPreset[]) => {
                updateActiveTemple((p) => ({ ...p, presets }));
                showToast('อัปเดตรายการด่วนเรียบร้อยแล้ว');
              }}
              onUpdateDeveloper={(key, value) => {
                const nextDev: DeveloperInfo = {
                  ...DEFAULT_DEVELOPER_INFO,
                  ...(globalDeveloper || store.developer || {}),
                  [key]: value,
                };
                setGlobalDeveloper(nextDev);
                setStore((prev) => ({
                  ...prev,
                  developer: nextDev,
                }));
                if (isAdmin && user) {
                  if (globalDevSaveTimerRef.current) {
                    window.clearTimeout(globalDevSaveTimerRef.current);
                  }
                  globalDevSaveTimerRef.current = window.setTimeout(() => {
                    globalDevSaveTimerRef.current = null;
                    void saveGlobalDeveloperInfo(user.uid, nextDev)
                      .then(() => {
                        globalDevExistsRef.current = true;
                      })
                      .catch(() => {
                        showToast('บันทึกข้อมูลผู้พัฒนาส่วนกลางไม่สำเร็จ กรุณาลองอีกครั้งครับ');
                      });
                  }, 1000);
                }
              }}
              onResetToTemplate={() => {
                setConfirmState({
                  title: 'ยืนยันล้างข้อมูลทั้งหมด',
                  message:
                    'ต้องการรีเซ็ตข้อมูลทั้งหมดกลับเป็นต้นแบบ “วัดตัวอย่าง” แบบว่างเปล่าใช่หรือไม่? รายการบัญชี บัญชีธนาคาร และประวัติสำรองทั้งหมดในพื้นที่ทำงานนี้จะถูกล้างออก',
                  confirmLabel: 'ยืนยันล้างข้อมูล',
                  tone: 'danger',
                  onConfirm: () => {
                    const fresh = getDefaultStore();
                    setStore((prev) => ({
                      ...fresh,
                      developer: { ...DEFAULT_DEVELOPER_INFO, ...(prev.developer || {}) },
                    }));
                    showToast('ล้างข้อมูลเรียบร้อยแล้ว เริ่มต้นใหม่จากต้นแบบวัดตัวอย่าง');
                  },
                });
              }}
            />
          )}

          {activeTab === 'admin' && isAdmin && user && (
            <AdminView
              adminUid={user.uid}
              registrations={allRegistrations}
              loading={regsLoading}
              onReview={handleReviewRegistration}
              onDelete={handleDeleteRegistration}
            />
          )}
        </main>

        {/* Quiet workspace footer (hidden on print) */}
        <footer className="no-print px-4 pb-24 pt-2 text-center text-[11px] text-[#826370] dark:text-[#9f828f] lg:px-7 lg:pb-6">
          <button
            type="button"
            onClick={() => setDeveloperOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 transition-colors hover:text-[#7d2e4c] dark:hover:text-[#f6b8cd]"
          >
            <Code2 className="h-3.5 w-3.5 shrink-0" />
            <span>
              {developerInfo.name.trim()
                ? `พัฒนาโดย ${developerInfo.name.trim()}${
                    developerInfo.version.trim() ? ` · เวอร์ชัน ${developerInfo.version.trim()}` : ''
                  }`
                : 'ข้อมูลผู้พัฒนา'}
            </span>
          </button>
        </footer>
      </div>

      {/* Print-all container for Form 2 (all bank accounts) */}
      <div
        className={`print-bank-all-container print:bg-white print:text-black ${
          printingAllBanks ? 'is-printing-all' : ''
        }`}
        aria-hidden={!printingAllBanks}
      >
        {printingAllBanks &&
          temple.banks.map((bank) => (
            <div key={bank.id} className="print-bank-all-sheet">
              <OfficialLedgerSheet
                temple={temple}
                isCash={false}
                bankOverride={bank}
                hideToolbar
                periodClosed={periodClosed}
              />
            </div>
          ))}
      </div>

      {/* Mobile Bottom Thumb Navigation (fixed 64px) */}
      <nav
        aria-label="เมนูนำทางมือถือ"
        className="no-print fixed bottom-0 left-0 right-0 z-40 grid h-16 grid-cols-5 items-center border-t border-[#eae0e4]/90 bg-white/92 pb-safe shadow-[0_-8px_24px_-12px_rgba(47,28,36,0.16)] backdrop-blur-xl lg:hidden dark:border-[#2e2228] dark:bg-[#1a1317]/92 dark:shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.45)]"
      >
        <button
          type="button"
          aria-current={activeTab === 'dashboard' ? 'page' : undefined}
          onClick={() => setActiveTab('dashboard')}
          className={`relative flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] transition-colors active:scale-95 ${
            activeTab === 'dashboard'
              ? 'font-semibold text-[#8e3b5b] dark:text-[#f6b8cd]'
              : 'font-medium text-[#755a65] dark:text-[#b89aa6]'
          }`}
        >
          {activeTab === 'dashboard' && (
            <span className="absolute top-0 h-[3px] w-7 rounded-b-full bg-[#8e3b5b] dark:bg-[#f2acc4]" />
          )}
          <LayoutDashboard className="h-5 w-5" />
          <span className="whitespace-nowrap">หน้าหลัก</span>
        </button>

        <button
          type="button"
          aria-current={activeTab === 'entry' ? 'page' : undefined}
          onClick={() => setActiveTab('entry')}
          className={`relative flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] transition-colors active:scale-95 ${
            activeTab === 'entry'
              ? 'font-semibold text-[#8e3b5b] dark:text-[#f6b8cd]'
              : 'font-medium text-[#755a65] dark:text-[#b89aa6]'
          }`}
        >
          {activeTab === 'entry' && (
            <span className="absolute top-0 h-[3px] w-7 rounded-b-full bg-[#8e3b5b] dark:bg-[#f2acc4]" />
          )}
          <List className="h-5 w-5" />
          <span className="whitespace-nowrap">รายการ</span>
        </button>

        <div className="flex items-center justify-center">
          <button
            type="button"
            disabled={periodClosed}
            onClick={() => openNewTx(activeTab === 'bank' ? 'bank_income' : 'cash_income')}
            aria-label="บันทึกรายการด่วน"
            className="-mt-4 flex h-[52px] w-[52px] items-center justify-center rounded-2xl bg-gradient-to-br from-[#a3486c] to-[#6f2541] text-white shadow-lg shadow-[#8e3b5b]/30 ring-4 ring-[#faf7f8] transition-transform active:scale-95 disabled:opacity-50 dark:from-[#b4587a] dark:to-[#8e3b5b] dark:ring-[#140f12]"
          >
            <Plus className="h-6 w-6" />
          </button>
        </div>

        <button
          type="button"
          aria-current={isFormTabActive ? 'page' : undefined}
          onClick={() => setMobileFormsOpen(true)}
          className={`relative flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] transition-colors active:scale-95 ${
            isFormTabActive
              ? 'font-semibold text-[#8e3b5b] dark:text-[#f6b8cd]'
              : 'font-medium text-[#755a65] dark:text-[#b89aa6]'
          }`}
        >
          {isFormTabActive && (
            <span className="absolute top-0 h-[3px] w-7 rounded-b-full bg-[#8e3b5b] dark:bg-[#f2acc4]" />
          )}
          <FileText className="h-5 w-5" />
          <span className="whitespace-nowrap">แบบฟอร์ม</span>
        </button>

        <button
          type="button"
          aria-current={activeTab === 'backup' || activeTab === 'settings' ? 'page' : undefined}
          onClick={() => setMobileMoreOpen(true)}
          className={`relative flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] transition-colors active:scale-95 ${
            activeTab === 'backup' || activeTab === 'settings'
              ? 'font-semibold text-[#8e3b5b] dark:text-[#f6b8cd]'
              : 'font-medium text-[#755a65] dark:text-[#b89aa6]'
          }`}
        >
          {(activeTab === 'backup' || activeTab === 'settings') && (
            <span className="absolute top-0 h-[3px] w-7 rounded-b-full bg-[#8e3b5b] dark:bg-[#f2acc4]" />
          )}
          <Menu className="h-5 w-5" />
          <span className="whitespace-nowrap">เพิ่มเติม</span>
        </button>
      </nav>

      {/* Mobile Forms Action Sheet */}
      {mobileFormsOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end bg-black/50 backdrop-blur-[2px] lg:hidden animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileFormsOpen(false);
          }}
        >
          <div className="animate-sheet-up w-full rounded-t-3xl bg-white p-5 pb-safe dark:bg-[#20181c]">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-neutral-300 dark:bg-neutral-600" />
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#7d2e4c] dark:text-[#f6b8cd]">
                เลือกแบบฟอร์มราชการ
              </h3>
              <button
                type="button"
                onClick={() => setMobileFormsOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[#6f5761]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-2">
              {(
                [
                  { id: 'cash' as TabId, title: 'แบบที่ 1 เงินสด', desc: 'บัญชีรายรับ-รายจ่ายเงินสด (A4 แนวนอน)', icon: Wallet },
                  { id: 'bank' as TabId, title: 'แบบที่ 2 เงินฝากธนาคาร', desc: 'บัญชีแยกตามธนาคาร (A4 แนวนอน)', icon: Building2 },
                  { id: 'report' as TabId, title: 'แบบที่ 3 รายงานเงินคงเหลือ', desc: 'สรุปเงินคงเหลือทั้งสิ้น (A4 แนวตั้ง)', icon: FileText },
                ]
              ).map((f) => {
                const Icon = f.icon;
                const active = activeTab === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(f.id);
                      setMobileFormsOpen(false);
                    }}
                    className={`flex min-h-[58px] w-full items-center gap-3 rounded-2xl border px-4 text-left ${
                      active
                        ? 'border-[#8e3b5b] bg-[#fcf3f6] dark:border-[#b4587a] dark:bg-[#312028]'
                        : 'border-[#ece3e7] bg-white dark:border-[#36272e] dark:bg-[#261c21]'
                    }`}
                  >
                    <Icon className="h-5 w-5 shrink-0 text-[#8e3b5b] dark:text-[#f3a8c1]" />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#2f1c24] dark:text-white">{f.title}</div>
                      <div className="text-xs text-[#6f5761] dark:text-[#cbb3bd]">{f.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile More / Temple & Period Sheet */}
      {mobileMoreOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end bg-black/50 backdrop-blur-[2px] lg:hidden animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMoreOpen(false);
          }}
        >
          <div className="animate-sheet-up max-h-[85vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 pb-safe dark:bg-[#20181c]">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-neutral-300 dark:bg-neutral-600" />
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#7d2e4c] dark:text-[#f6b8cd]">
                จัดการเดือนและเมนูเพิ่มเติม
              </h3>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[#6f5761]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Temple selector (Admin) or read-only temple name (registered temple) */}
              <div>
                <label className="mb-1 block text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]">
                  {isAdmin ? 'เลือกวัด' : 'บัญชีวัดของคุณ'}
                </label>
                {isAdmin ? (
                  <div className="flex gap-2">
                    <select
                      value={temple.id}
                      onChange={(e) => setStore((prev) => ({ ...prev, activeTempleId: e.target.value }))}
                      className="min-h-[44px] flex-1 rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3 text-sm font-semibold dark:border-[#3d2d34] dark:bg-[#2a1f24]"
                    >
                      {store.temples.map((tm) => (
                        <option key={tm.id} value={tm.id}>
                          {tm.settings.templeName}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMoreOpen(false);
                        setTempleOpen(true);
                      }}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-[#8e3b5b] px-3.5 text-xs font-semibold text-white"
                    >
                      <Plus className="h-4 w-4" />
                      เพิ่มวัด
                    </button>
                  </div>
                ) : (
                  <div className="flex min-h-[44px] items-center rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-sm font-semibold text-[#2f1c24] dark:border-[#3d2d34] dark:bg-[#2a1f24] dark:text-white">
                    <span className="truncate">{temple.settings.templeName}</span>
                  </div>
                )}
              </div>

              {/* Month / Year selector */}
              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium text-[#6f5761] dark:text-[#cbb3bd]">เดือนบัญชี</span>
                  <span className={periodClosed ? 'font-semibold text-amber-700' : 'font-semibold text-emerald-700'}>
                    {periodClosed ? 'ปิดเดือนแล้ว' : 'เปิดเดือนอยู่'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => switchPeriod(prevMeta.month, prevMeta.year)}
                    className="flex h-[44px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-[#e0d4d9] bg-[#faf6f8] dark:border-[#3d2d34] dark:bg-[#2a1f24]"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <select
                    value={temple.settings.month}
                    onChange={(e) => switchPeriod(e.target.value, temple.settings.year)}
                    className="min-h-[44px] flex-1 rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-2.5 text-sm font-semibold dark:border-[#3d2d34] dark:bg-[#2a1f24]"
                  >
                    {THAI_MONTHS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                  <select
                    value={temple.settings.year}
                    onChange={(e) => switchPeriod(temple.settings.month, e.target.value)}
                    className="min-h-[44px] w-20 rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-2 text-sm font-semibold tabular-nums dark:border-[#3d2d34] dark:bg-[#2a1f24]"
                  >
                    {years.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => switchPeriod(nextMeta.month, nextMeta.year)}
                    className="flex h-[44px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-[#e0d4d9] bg-[#faf6f8] dark:border-[#3d2d34] dark:bg-[#2a1f24]"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Period actions */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMoreOpen(false);
                    handleCloseAndCarryForward();
                  }}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-900 dark:border-amber-800/50 dark:bg-amber-950/35 dark:text-amber-200"
                >
                  <Calendar className="h-4 w-4" />
                  ปิดเดือนและยกยอด
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMoreOpen(false);
                    handleToggleLock();
                  }}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3 text-xs font-semibold dark:border-[#3d2d34] dark:bg-[#2a1f24]"
                >
                  {periodClosed ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                  {periodClosed ? 'ปลดล็อกเดือน' : 'ล็อกเดือน'}
                </button>
              </div>

              {/* Secondary tabs */}
              <div className="space-y-2 border-t border-[#efe7ea] pt-3 dark:border-[#34262d]">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('backup');
                    setMobileMoreOpen(false);
                  }}
                  className="flex min-h-[48px] w-full items-center gap-3 rounded-xl border border-[#ece3e7] bg-white px-4 text-sm font-semibold dark:border-[#36272e] dark:bg-[#261c21]"
                >
                  <Database className="h-4 w-4 text-[#8e3b5b] dark:text-[#f3a8c1]" />
                  สำรองข้อมูลและส่งออก CSV / JSON
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('settings');
                    setMobileMoreOpen(false);
                  }}
                  className="flex min-h-[48px] w-full items-center gap-3 rounded-xl border border-[#ece3e7] bg-white px-4 text-sm font-semibold dark:border-[#36272e] dark:bg-[#261c21]"
                >
                  <Settings className="h-4 w-4 text-[#8e3b5b] dark:text-[#f3a8c1]" />
                  ตั้งค่าข้อมูลวัด ธนาคาร & รายการด่วน
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMoreOpen(false);
                    setDeveloperOpen(true);
                  }}
                  className="flex min-h-[48px] w-full items-center gap-3 rounded-xl border border-[#ece3e7] bg-white px-4 text-sm font-semibold dark:border-[#36272e] dark:bg-[#261c21]"
                >
                  <Code2 className="h-4 w-4 text-[#8e3b5b] dark:text-[#f3a8c1]" />
                  <span className="truncate">
                    {developerInfo.name.trim()
                      ? `ข้อมูลผู้พัฒนา (${developerInfo.name.trim()})`
                      : 'ข้อมูลผู้พัฒนา'}
                  </span>
                </button>
                <PWAInstallButton variant="menu" showGuideFallback />
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('admin');
                      setMobileMoreOpen(false);
                    }}
                    className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border border-[#ece3e7] bg-white px-4 text-sm font-semibold dark:border-[#36272e] dark:bg-[#261c21]"
                  >
                    <span className="flex items-center gap-3">
                      <ShieldCheck className="h-4 w-4 text-[#8e3b5b] dark:text-[#f3a8c1]" />
                      จัดการคำขอใช้งาน (Admin)
                    </span>
                    {pendingRegCount > 0 && (
                      <span className="text-xs font-bold tabular-nums text-amber-700 dark:text-amber-300">
                        ({pendingRegCount})
                      </span>
                    )}
                  </button>
                )}
                {user ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMoreOpen(false);
                      void handleSignOut();
                    }}
                    className="flex min-h-[48px] w-full items-center gap-3 rounded-xl border border-rose-200/80 bg-rose-50/70 px-4 text-sm font-semibold text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200"
                  >
                    <LogOut className="h-4 w-4" />
                    <span className="truncate">
                      ออกจากระบบ (
                      {(
                        temple.settings.templeName ||
                        myRegistration?.templeName ||
                        formatAccountIdentifier(user.email)
                      ).trim()}
                      )
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMoreOpen(false);
                      void handleGoogleSignIn();
                    }}
                    className="flex min-h-[48px] w-full items-center gap-3 rounded-xl border border-[#e6ced7] bg-[#fcf3f6] px-4 text-sm font-semibold text-[#7d2e4c] dark:border-[#4c303c] dark:bg-[#2d1e25] dark:text-[#f6b8cd]"
                  >
                    <LogIn className="h-4 w-4" />
                    <span>เข้าสู่ระบบ / ซิงก์ออนไลน์</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <TransactionModal
        open={txOpen}
        temple={temple}
        initialCategory={txCategory}
        initialBankId={txBankId}
        editingTx={txEditing}
        initialTx={txInitialData}
        onClose={() => {
          setTxOpen(false);
          setTxEditing(null);
        }}
        onSubmit={handleSubmitTx}
      />

      <BankModal
        open={bankOpen}
        editingBank={editingBank}
        defaultAccountName={temple.settings.templeName}
        onClose={() => {
          setBankOpen(false);
          setEditingBank(null);
        }}
        onSave={handleSaveBank}
      />

      <TempleModal
        open={templeOpen}
        onClose={() => setTempleOpen(false)}
        onSave={(name, address) => {
          const newId = `temple-${Date.now()}`;
          const newTemple = createTempleData(newId, name, address);
          setStore((prev) => ({
            ...prev,
            activeTempleId: newId,
            temples: [...prev.temples, newTemple],
          }));
          setTempleOpen(false);
          showToast(`เพิ่ม ${name} เรียบร้อยแล้ว`);
        }}
      />

      <ConfirmModal confirm={confirmState} onClose={() => setConfirmState(null)} />
      <OfflineIndicator
        hasPendingSync={hasPendingSync}
        onRetrySync={() => void flushCloudWorkspace({ announceSynced: true })}
      />

      <DeveloperModal
        open={developerOpen}
        developer={developerInfo}
        canEdit={isAdmin}
        onClose={() => setDeveloperOpen(false)}
        onEdit={() => {
          setDeveloperOpen(false);
          setActiveTab('settings');
          window.setTimeout(() => {
            document.getElementById('dev-name')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            document.getElementById('dev-name')?.focus();
          }, 100);
        }}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="no-print animate-sheet-up fixed bottom-20 left-4 right-4 z-[70] mx-auto flex max-w-sm items-center gap-2 rounded-xl bg-[#2f1c24] px-4 py-3 text-sm font-medium text-white shadow-lg lg:bottom-6 lg:left-auto lg:right-6 dark:bg-[#f6dbe4] dark:text-[#2f1c24]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 dark:text-emerald-700" />
          <span className="leading-snug">{toast}</span>
        </div>
      )}
    </div>
  );
}
