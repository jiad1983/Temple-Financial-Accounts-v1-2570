import type {
  AccountingStore,
  BackupSnapshot,
  BankAccount,
  DeveloperInfo,
  PeriodRecord,
  QuickPreset,
  TempleData,
  TempleSettings,
  TransactionItem,
} from '../types/accounting';
import {
  calculateLedger,
  cascadeCarryForwardFromPeriod,
  createPeriodRecord,
  getPeriodKey,
  MAX_SNAPSHOTS_PER_TEMPLE,
  normalizeTemplePeriods,
} from './accounting';

function jsonEq(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

function mergeScalar<T>(base: T, local: T, remote: T): T {
  const localChanged = !jsonEq(base, local);
  const remoteChanged = !jsonEq(base, remote);
  if (localChanged && !remoteChanged) return local;
  if (!localChanged && remoteChanged) return remote;
  if (jsonEq(local, remote)) return local;
  // Both modified the exact same scalar field: prefer local user's explicit edit
  return local;
}

function mergeById<T extends { id: string }>(
  baseList: T[] | undefined,
  localList: T[] | undefined,
  remoteList: T[] | undefined,
  mergeItem?: (base: T, local: T, remote: T) => T,
  allowDeletions = true
): T[] {
  const bArr = Array.isArray(baseList) ? baseList : [];
  const lArr = Array.isArray(localList) ? localList : [];
  const rArr = Array.isArray(remoteList) ? remoteList : [];

  const bMap = new Map(bArr.map((x) => [x.id, x]));
  const lMap = new Map(lArr.map((x) => [x.id, x]));
  const rMap = new Map(rArr.map((x) => [x.id, x]));

  const orderedIds: string[] = [];
  const seen = new Set<string>();
  const pushId = (id: string) => {
    if (!seen.has(id)) {
      seen.add(id);
      orderedIds.push(id);
    }
  };

  rArr.forEach((x) => pushId(x.id));
  lArr.forEach((x) => pushId(x.id));

  const out: T[] = [];
  for (const id of orderedIds) {
    const inB = bMap.has(id);
    const inL = lMap.has(id);
    const inR = rMap.has(id);
    const bVal = bMap.get(id);
    const lVal = lMap.get(id);
    const rVal = rMap.get(id);

    if (!inB && inL && !inR && lVal) {
      // Added locally
      out.push(lVal);
    } else if (!inB && !inL && inR && rVal) {
      // Added remotely
      out.push(rVal);
    } else if (!inB && inL && inR && lVal && rVal) {
      // Added on both with same ID
      out.push(mergeItem ? mergeItem(lVal, lVal, rVal) : lVal);
    } else if (inB && !inL && inR && bVal && rVal) {
      // Deleted locally: only honor deletion when a verified base snapshot exists
      if (!allowDeletions || !jsonEq(bVal, rVal)) {
        out.push(rVal);
      }
    } else if (inB && inL && !inR && bVal && lVal) {
      // Deleted remotely: only honor deletion when a verified base snapshot exists
      if (!allowDeletions || !jsonEq(bVal, lVal)) {
        out.push(lVal);
      }
    } else if (inB && inL && inR && bVal && lVal && rVal) {
      const localChanged = !jsonEq(bVal, lVal);
      const remoteChanged = !jsonEq(bVal, rVal);
      if (!localChanged && remoteChanged) {
        out.push(rVal);
      } else if (localChanged && !remoteChanged) {
        out.push(lVal);
      } else if (jsonEq(lVal, rVal)) {
        out.push(lVal);
      } else {
        out.push(mergeItem ? mergeItem(bVal, lVal, rVal) : lVal);
      }
    }
  }
  return out;
}

function mergeTransactionItem(
  base: TransactionItem,
  local: TransactionItem,
  remote: TransactionItem
): TransactionItem {
  return {
    id: local.id,
    type: mergeScalar(base.type, local.type, remote.type),
    day: mergeScalar(base.day, local.day, remote.day),
    month: mergeScalar(base.month, local.month, remote.month),
    year: mergeScalar(base.year, local.year, remote.year),
    desc: mergeScalar(base.desc, local.desc, remote.desc),
    receipt: mergeScalar(base.receipt, local.receipt, remote.receipt),
    amount: mergeScalar(base.amount, local.amount, remote.amount),
  };
}

function mergeBankMeta(
  base: BankAccount,
  local: BankAccount,
  remote: BankAccount
): BankAccount {
  return {
    id: local.id,
    name: mergeScalar(base.name, local.name, remote.name),
    accountName: mergeScalar(base.accountName, local.accountName, remote.accountName),
    branch: mergeScalar(base.branch, local.branch, remote.branch),
    accountNo: mergeScalar(base.accountNo, local.accountNo, remote.accountNo),
    // carryForward and items are always re-derived from periods[viewKey]
    carryForward: remote.carryForward,
    items: Array.isArray(remote.items) ? [...remote.items] : [],
  };
}

function mergeSettingsSyncedFields(
  base: TempleSettings,
  local: TempleSettings,
  remote: TempleSettings
): TempleSettings {
  return {
    templeName: mergeScalar(base.templeName, local.templeName, remote.templeName),
    templeAddress: mergeScalar(base.templeAddress, local.templeAddress, remote.templeAddress),
    preparerName: mergeScalar(base.preparerName, local.preparerName, remote.preparerName),
    preparerRole: mergeScalar(base.preparerRole, local.preparerRole, remote.preparerRole),
    abbotName: mergeScalar(base.abbotName, local.abbotName, remote.abbotName),
    abbotRole: mergeScalar(base.abbotRole, local.abbotRole, remote.abbotRole),
    // Keep local viewing month/year (never jump another person's screen)
    month: local.month,
    year: local.year,
  };
}

function mergePeriodRecord(
  base: PeriodRecord | undefined,
  local: PeriodRecord | undefined,
  remote: PeriodRecord | undefined,
  bankIds: string[],
  allowDeletions = true
): PeriodRecord {
  const sample = (local || remote || base)!;
  const fallback: PeriodRecord = createPeriodRecord(
    sample.month,
    sample.year,
    0,
    bankIds.map((id) => ({ id, opening: 0 })),
    [],
    {},
    false
  );
  const b = allowDeletions ? base || fallback : fallback;
  const l = local || b;
  const r = remote || b;

  const cashItems = mergeById(
    b.cashItems,
    l.cashItems,
    r.cashItems,
    mergeTransactionItem,
    allowDeletions
  );

  const bankIdSet = new Set<string>(bankIds);
  Object.keys(b.bankItems || {}).forEach((id) => {
    if (bankIds.includes(id)) bankIdSet.add(id);
  });
  Object.keys(l.bankItems || {}).forEach((id) => {
    if (bankIds.includes(id)) bankIdSet.add(id);
  });
  Object.keys(r.bankItems || {}).forEach((id) => {
    if (bankIds.includes(id)) bankIdSet.add(id);
  });

  const openingBanks: Record<string, number> = {};
  const bankItems: Record<string, TransactionItem[]> = {};
  bankIdSet.forEach((bId) => {
    openingBanks[bId] = Number(
      mergeScalar(
        Number(b.openingBanks?.[bId] ?? 0),
        Number(l.openingBanks?.[bId] ?? 0),
        Number(r.openingBanks?.[bId] ?? 0)
      )
    );
    bankItems[bId] = mergeById(
      b.bankItems?.[bId],
      l.bankItems?.[bId],
      r.bankItems?.[bId],
      mergeTransactionItem,
      allowDeletions
    );
  });

  const openingCash = Number(
    mergeScalar(Number(b.openingCash ?? 0), Number(l.openingCash ?? 0), Number(r.openingCash ?? 0))
  );

  const closedChangedL = b.closed !== l.closed;
  const closedChangedR = b.closed !== r.closed;
  let closed = r.closed;
  let closedAt = r.closedAt;
  if (closedChangedL && !closedChangedR) {
    closed = l.closed;
    closedAt = l.closedAt;
  } else if (closedChangedL && closedChangedR) {
    closed = l.closed;
    closedAt = l.closedAt;
  }

  return {
    key: sample.key,
    month: sample.month,
    year: String(sample.year),
    openingCash,
    openingBanks,
    cashItems,
    bankItems,
    closed: Boolean(closed),
    closedAt: String(closedAt || ''),
  };
}

function periodHasAnyData(rec: PeriodRecord | undefined): boolean {
  if (!rec) return false;
  if (Math.abs(Number(rec.openingCash || 0)) > 0.001) return true;
  if (Object.values(rec.openingBanks || {}).some((v) => Math.abs(Number(v || 0)) > 0.001)) return true;
  if (Array.isArray(rec.cashItems) && rec.cashItems.length > 0) return true;
  if (Object.values(rec.bankItems || {}).some((arr) => Array.isArray(arr) && arr.length > 0)) return true;
  return false;
}

function periodBalancesOrItemsChanged(
  a: PeriodRecord | undefined,
  b: PeriodRecord | undefined,
  bankIds: string[]
): boolean {
  if (!a || !b) return false;
  if (Math.abs(Number(a.openingCash || 0) - Number(b.openingCash || 0)) > 0.001) return true;
  const allBankIds = new Set<string>([
    ...bankIds,
    ...Object.keys(a.openingBanks || {}),
    ...Object.keys(b.openingBanks || {}),
    ...Object.keys(a.bankItems || {}),
    ...Object.keys(b.bankItems || {}),
  ]);
  for (const id of allBankIds) {
    if (Math.abs(Number(a.openingBanks?.[id] ?? 0) - Number(b.openingBanks?.[id] ?? 0)) > 0.001) {
      return true;
    }
    if (!jsonEq(a.bankItems?.[id] || [], b.bankItems?.[id] || [])) {
      return true;
    }
  }
  if (!jsonEq(a.cashItems || [], b.cashItems || [])) return true;
  return false;
}

function mergeYears(
  base: string[] | undefined,
  local: string[] | undefined,
  remote: string[] | undefined,
  allowDeletions = true
): string[] {
  const bSet = new Set(Array.isArray(base) ? base : []);
  const lSet = new Set(Array.isArray(local) ? local : []);
  const rSet = new Set(Array.isArray(remote) ? remote : []);
  const result = new Set<string>();

  rSet.forEach((y) => result.add(y));
  lSet.forEach((y) => result.add(y));

  // Honor explicit deletion only when a verified base snapshot exists
  if (allowDeletions) {
    bSet.forEach((y) => {
      if (!lSet.has(y) && rSet.has(y)) result.delete(y);
      if (!rSet.has(y) && lSet.has(y)) result.delete(y);
    });
  }

  const sorted = Array.from(result).sort((a, b) => Number(a) - Number(b));
  return sorted.length > 0 ? sorted : ['2567', '2568', '2569', '2570'];
}

function mergeBackups(
  base: BackupSnapshot[] | undefined,
  local: BackupSnapshot[] | undefined,
  remote: BackupSnapshot[] | undefined,
  allowDeletions = true
): BackupSnapshot[] {
  const merged = mergeById(base, local, remote, undefined, allowDeletions);
  return merged.slice(-MAX_SNAPSHOTS_PER_TEMPLE);
}

function mergeDeveloperInfo(
  base: DeveloperInfo | undefined,
  local: DeveloperInfo | undefined,
  remote: DeveloperInfo | undefined
): DeveloperInfo | undefined {
  if (!local && !remote) return undefined;
  const b = base || { name: '', organization: '', contact: '', version: '', note: '' };
  const l = local || b;
  const r = remote || b;
  return {
    name: mergeScalar(b.name, l.name, r.name),
    organization: mergeScalar(b.organization, l.organization, r.organization),
    contact: mergeScalar(b.contact, l.contact, r.contact),
    version: mergeScalar(b.version, l.version, r.version),
    note: mergeScalar(b.note, l.note, r.note),
  };
}

function mergeTempleData(
  baseRaw: TempleData,
  localRaw: TempleData,
  remoteRaw: TempleData,
  allowDeletions = true
): TempleData {
  const base = normalizeTemplePeriods(baseRaw);
  const local = normalizeTemplePeriods(localRaw);
  const remote = normalizeTemplePeriods(remoteRaw);

  const settings = mergeSettingsSyncedFields(base.settings, local.settings, remote.settings);
  const years = mergeYears(allowDeletions ? base.years : [], local.years, remote.years, allowDeletions);
  const banks = mergeById(
    allowDeletions ? base.banks : [],
    local.banks,
    remote.banks,
    mergeBankMeta,
    allowDeletions
  );
  const bankIds = banks.map((b) => b.id);
  const presets = mergeById<QuickPreset>(
    allowDeletions ? base.presets : [],
    local.presets,
    remote.presets,
    undefined,
    allowDeletions
  );
  const backups = mergeBackups(
    allowDeletions ? base.backups : [],
    local.backups,
    remote.backups,
    allowDeletions
  );

  // Merge every period record across base/local/remote
  const allPeriodKeys = Array.from(
    new Set([
      ...(allowDeletions ? Object.keys(base.periods || {}) : []),
      ...Object.keys(local.periods || {}),
      ...Object.keys(remote.periods || {}),
    ])
  ).sort();

  const mergedPeriods: Record<string, PeriodRecord> = {};
  let earliestChangedKey: string | null = null;

  for (const key of allPeriodKeys) {
    const bRec = allowDeletions ? base.periods?.[key] : undefined;
    const lRec = local.periods?.[key];
    const rRec = remote.periods?.[key];
    const mergedRec = mergePeriodRecord(bRec, lRec, rRec, bankIds, allowDeletions);
    mergedPeriods[key] = mergedRec;

    if (
      !earliestChangedKey &&
      ((bRec && periodBalancesOrItemsChanged(bRec, mergedRec, bankIds)) ||
        (rRec && periodBalancesOrItemsChanged(rRec, mergedRec, bankIds)) ||
        (!bRec && !rRec && periodHasAnyData(mergedRec)))
    ) {
      earliestChangedKey = key;
    }
  }

  const finalPeriods = earliestChangedKey
    ? cascadeCarryForwardFromPeriod(mergedPeriods, earliestChangedKey, bankIds).periods
    : mergedPeriods;

  const viewKey = getPeriodKey(local.settings.month, local.settings.year);
  if (!finalPeriods[viewKey]) {
    finalPeriods[viewKey] = createPeriodRecord(
      local.settings.month,
      local.settings.year,
      0,
      bankIds.map((id) => ({ id, opening: 0 })),
      [],
      {},
      false
    );
  }

  const selectedBankId = banks.some((b) => b.id === local.selectedBankId)
    ? local.selectedBankId
    : banks[0]?.id || '';

  return normalizeTemplePeriods({
    id: local.id,
    settings,
    cash: { carryForward: 0, items: [] },
    banks,
    selectedBankId,
    years,
    backups,
    periods: finalPeriods,
    presets,
  });
}

/**
 * 3-way conflict-free merge of AccountingStore snapshots.
 * When a verified base snapshot exists, honors explicit deletions safely.
 * When base is null/undefined, performs a strictly non-destructive 2-way union
 * so records present on either local or remote are never silently dropped.
 */
export function mergeStoresThreeWay(
  base: AccountingStore | null | undefined,
  local: AccountingStore,
  remote: AccountingStore
): AccountingStore {
  const hasBase = Boolean(base && Array.isArray(base.temples) && base.temples.length > 0);
  const effectiveBase: AccountingStore = hasBase && base ? base : remote;

  const normalizedBase = effectiveBase.temples.map((t) => normalizeTemplePeriods(t));
  const normalizedLocal = local.temples.map((t) => normalizeTemplePeriods(t));
  const normalizedRemote = remote.temples.map((t) => normalizeTemplePeriods(t));

  const mergedTemples = mergeById(
    hasBase ? normalizedBase : [],
    normalizedLocal,
    normalizedRemote,
    (b, l, r) => mergeTempleData(b, l, r, hasBase),
    hasBase
  );

  const safeTemples =
    mergedTemples.length > 0 ? mergedTemples : normalizedRemote.length > 0 ? normalizedRemote : normalizedLocal;

  const activeTempleId = safeTemples.some((t) => t.id === local.activeTempleId)
    ? local.activeTempleId
    : safeTemples[0].id;

  const developer = mergeDeveloperInfo(effectiveBase.developer, local.developer, remote.developer);

  return {
    activeTempleId,
    temples: safeTemples,
    ...(developer ? { developer } : {}),
  };
}

/**
 * Applies a remote AccountingStore while preserving THIS device's current viewing state
 * (active temple, viewing month/year per temple, and selected bank tab) so another
 * person switching months or banks never jumps this user's screen.
 */
export function preserveLocalView(remote: AccountingStore, local: AccountingStore): AccountingStore {
  const localTempleMap = new Map(local.temples.map((t) => [t.id, t]));

  const nextTemples = remote.temples.map((rRaw) => {
    const r = normalizeTemplePeriods(rRaw);
    const l = localTempleMap.get(r.id);
    if (!l) return r;

    const viewMonth = l.settings.month || r.settings.month;
    const viewYear = String(l.settings.year || r.settings.year);
    const viewKey = getPeriodKey(viewMonth, viewYear);
    const hasViewPeriod = Boolean(r.periods?.[viewKey]);
    const nextPeriods = { ...r.periods };
    if (!hasViewPeriod) {
      // Seed ONLY the missing viewed month from the latest earlier period's closing balance
      // without cascading over any other existing periods
      const earlierKeys = Object.keys(nextPeriods)
        .filter((k) => k < viewKey)
        .sort();
      const prevRec = earlierKeys.length > 0 ? nextPeriods[earlierKeys[earlierKeys.length - 1]] : null;
      const bankIds = r.banks.map((b) => b.id);
      const seedCash = prevRec
        ? Math.round(calculateLedger(prevRec.openingCash, prevRec.cashItems).balance * 100) / 100
        : 0;
      const seedBanks = bankIds.map((id) => ({
        id,
        opening: prevRec
          ? Math.round(
              calculateLedger(prevRec.openingBanks?.[id] ?? 0, prevRec.bankItems?.[id] || []).balance *
                100
            ) / 100
          : 0,
      }));
      nextPeriods[viewKey] = createPeriodRecord(
        viewMonth,
        viewYear,
        seedCash,
        seedBanks,
        [],
        {},
        false
      );
    }

    const selectedBankId = r.banks.some((b) => b.id === l.selectedBankId)
      ? l.selectedBankId
      : r.selectedBankId;

    return normalizeTemplePeriods({
      ...r,
      settings: {
        ...r.settings,
        month: viewMonth,
        year: viewYear,
      },
      selectedBankId,
      periods: nextPeriods,
    });
  });

  const activeTempleId = nextTemples.some((t) => t.id === local.activeTempleId)
    ? local.activeTempleId
    : nextTemples[0]?.id || remote.activeTempleId;

  return {
    activeTempleId,
    temples: nextTemples,
    ...(remote.developer ? { developer: remote.developer } : {}),
  };
}

/**
 * Extracts only shared accounting data (excluding local viewing state like
 * activeTempleId, month/year, and selectedBankId) so switching months or tabs
 * never triggers unnecessary cloud writes or false sync notifications.
 */
function toComparableSyncedData(store: AccountingStore): unknown {
  return {
    developer: store.developer || null,
    temples: (store.temples || []).map((raw) => {
      const t = normalizeTemplePeriods(raw);
      return {
        id: t.id,
        settings: {
          templeName: t.settings.templeName,
          templeAddress: t.settings.templeAddress,
          preparerName: t.settings.preparerName,
          preparerRole: t.settings.preparerRole,
          abbotName: t.settings.abbotName,
          abbotRole: t.settings.abbotRole,
        },
        banks: t.banks.map((b) => ({
          id: b.id,
          name: b.name,
          accountName: b.accountName,
          branch: b.branch,
          accountNo: b.accountNo,
        })),
        years: t.years,
        presets: t.presets || [],
        backups: t.backups || [],
        periods: t.periods || {},
      };
    }),
  };
}

export function haveSyncedDataChanges(
  a: AccountingStore | null | undefined,
  b: AccountingStore | null | undefined
): boolean {
  if (!a || !b) return true;
  return !jsonEq(toComparableSyncedData(a), toComparableSyncedData(b));
}
