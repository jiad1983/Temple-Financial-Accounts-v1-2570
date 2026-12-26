import type {
  AccountingStore,
  BankAccount,
  FlattenedTransaction,
  LedgerSummary,
  PeriodRecord,
  QuickPreset,
  TempleData,
  TransactionItem,
} from '../types/accounting';

export const STORAGE_KEY = 'temple_accounting_phansee_v2';
export const THEME_KEY = 'temple_accounting_dark_mode_v1';
export const MAX_SNAPSHOTS_PER_TEMPLE = 12;
export const WORKSPACE_WARN_BYTES = 750_000;
export const WORKSPACE_LIMIT_BYTES = 950_000;

export function estimateUtf8Bytes(text: string): number {
  try {
    return new TextEncoder().encode(text).length;
  } catch {
    return text.length * 2;
  }
}

export const THAI_MONTHS = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
] as const;

export const THAI_MONTH_ABBR: Record<string, string> = {
  มกราคม: 'ม.ค.',
  กุมภาพันธ์: 'ก.พ.',
  มีนาคม: 'มี.ค.',
  เมษายน: 'เม.ย.',
  พฤษภาคม: 'พ.ค.',
  มิถุนายน: 'มิ.ย.',
  กรกฎาคม: 'ก.ค.',
  สิงหาคม: 'ส.ค.',
  กันยายน: 'ก.ย.',
  ตุลาคม: 'ต.ค.',
  พฤศจิกายน: 'พ.ย.',
  ธันวาคม: 'ธ.ค.',
};

export const THAI_MONTH_INDEX: Record<string, number> = Object.fromEntries(
  THAI_MONTHS.map((m, i) => [m, i])
);

export const THAI_BANKS = [
  'กรุงไทย',
  'ออมสิน',
  'ธ.ก.ส.',
  'กสิกรไทย',
  'ไทยพาณิชย์',
  'กรุงเทพ',
  'กรุงศรีอยุธยา',
  'ทหารไทยธนชาต',
  'ยูโอบี',
  'ซีไอเอ็มบี ไทย',
  'อาคารสงเคราะห์',
  'อิสลามแห่งประเทศไทย',
] as const;

export const DEFAULT_PRESETS: QuickPreset[] = [
  { id: 'pre-1', label: 'รับบริจาคตู้บุญ', category: 'cash_income' },
  { id: 'pre-2', label: 'รับปัจจัยทำบุญ', category: 'cash_income' },
  { id: 'pre-3', label: 'ค่าไฟฟ้า', category: 'cash_expense' },
  { id: 'pre-4', label: 'ค่าน้ำประปา', category: 'cash_expense' },
  { id: 'pre-5', label: 'ค่าภัตตาหาร', category: 'cash_expense' },
  { id: 'pre-6', label: 'ค่าบำรุงเสนาสนะ', category: 'cash_expense' },
  { id: 'pre-7', label: 'รับเงินโอนบริจาค', category: 'bank_income' },
  { id: 'pre-8', label: 'ดอกเบี้ยเงินฝาก', category: 'bank_income' },
  { id: 'pre-9', label: 'นำเงินสดฝากเข้าบัญชี', category: 'deposit_to_bank' },
  { id: 'pre-10', label: 'ถอนเงินใช้จ่ายวัด', category: 'withdraw_from_bank' },
];

export function getPeriodKey(monthName: string, buddhistYear: string | number): string {
  const idx = THAI_MONTH_INDEX[monthName] ?? 0;
  const ceYear = (parseInt(String(buddhistYear), 10) || 2569) - 543;
  return `${String(ceYear).padStart(4, '0')}-${String(idx + 1).padStart(2, '0')}`;
}

export function getNextPeriodMeta(monthName: string, buddhistYear: string | number) {
  const idx = THAI_MONTH_INDEX[monthName] ?? 0;
  let yr = parseInt(String(buddhistYear), 10) || 2569;
  let nextIdx = idx + 1;
  if (nextIdx > 11) {
    nextIdx = 0;
    yr += 1;
  }
  const nextMonth = THAI_MONTHS[nextIdx];
  const nextYear = String(yr);
  return { month: nextMonth, year: nextYear, key: getPeriodKey(nextMonth, nextYear) };
}

export function getPrevPeriodMeta(monthName: string, buddhistYear: string | number) {
  const idx = THAI_MONTH_INDEX[monthName] ?? 0;
  let yr = parseInt(String(buddhistYear), 10) || 2569;
  let prevIdx = idx - 1;
  if (prevIdx < 0) {
    prevIdx = 11;
    yr -= 1;
  }
  const prevMonth = THAI_MONTHS[prevIdx];
  const prevYear = String(yr);
  return { month: prevMonth, year: prevYear, key: getPeriodKey(prevMonth, prevYear) };
}

export function createPeriodRecord(
  monthName: string,
  buddhistYear: string | number,
  openingCash = 0,
  bankOpenings: Array<string | { id: string; opening: number }> = [],
  cashItems: TransactionItem[] = [],
  bankItemsMap: Record<string, TransactionItem[]> = {},
  closed = false
): PeriodRecord {
  const openingBanks: Record<string, number> = {};
  const bankItems: Record<string, TransactionItem[]> = {};
  bankOpenings.forEach((entry) => {
    const bankId = typeof entry === 'string' ? entry : entry.id;
    const openingVal = typeof entry === 'string' ? 0 : Number(entry.opening || 0);
    if (bankId) {
      openingBanks[bankId] = openingVal;
      bankItems[bankId] = Array.isArray(bankItemsMap[bankId]) ? bankItemsMap[bankId] : [];
    }
  });
  return {
    key: getPeriodKey(monthName, buddhistYear),
    month: monthName,
    year: String(buddhistYear),
    openingCash: Number(openingCash || 0),
    openingBanks,
    cashItems: Array.isArray(cashItems) ? cashItems : [],
    bankItems,
    closed: Boolean(closed),
    closedAt: closed ? new Date().toLocaleString('th-TH') : '',
  };
}

function roundMoney2(value: number): number {
  return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}

/** Wraps a signatory name in parentheses when non-empty and not already wrapped. */
export function formatParenName(name?: string): string {
  const trimmed = (name || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('(') && trimmed.endsWith(')')) return trimmed;
  return `(${trimmed})`;
}

/**
 * Propagates closing cash and bank balances from `startKey` forward into every
 * subsequent existing period (sorted chronologically by YYYY-MM key).
 * Only updates `openingCash` and `openingBanks`; never touches transactions or lock states.
 */
export function cascadeCarryForwardFromPeriod(
  periods: Record<string, PeriodRecord>,
  startKey: string,
  bankIds: string[]
): { periods: Record<string, PeriodRecord>; updatedKeys: string[] } {
  const sortedKeys = Object.keys(periods).sort();
  const startIdx = sortedKeys.indexOf(startKey);
  if (startIdx < 0 || startIdx >= sortedKeys.length - 1) {
    return { periods, updatedKeys: [] };
  }

  const nextPeriods: Record<string, PeriodRecord> = { ...periods };
  const updatedKeys: string[] = [];

  const startRec = nextPeriods[startKey];
  let prevCashBalance = roundMoney2(
    calculateLedger(startRec.openingCash, startRec.cashItems).balance
  );
  const prevBankBalances: Record<string, number> = {};
  bankIds.forEach((bId) => {
    prevBankBalances[bId] = roundMoney2(
      calculateLedger(startRec.openingBanks?.[bId] ?? 0, startRec.bankItems?.[bId] || []).balance
    );
  });

  for (let i = startIdx + 1; i < sortedKeys.length; i++) {
    const k = sortedKeys[i];
    const rec = nextPeriods[k];
    const prevOpeningCash = roundMoney2(rec.openingCash);
    const nextOpeningBanks: Record<string, number> = { ...(rec.openingBanks || {}) };
    let changed = Math.abs(prevOpeningCash - prevCashBalance) > 0.001;

    bankIds.forEach((bId) => {
      const oldVal = roundMoney2(rec.openingBanks?.[bId] ?? 0);
      const nextVal = prevBankBalances[bId] ?? 0;
      if (Math.abs(oldVal - nextVal) > 0.001) {
        changed = true;
      }
      nextOpeningBanks[bId] = nextVal;
    });

    if (changed) {
      nextPeriods[k] = {
        ...rec,
        openingCash: prevCashBalance,
        openingBanks: nextOpeningBanks,
      };
      updatedKeys.push(k);
    }

    const updatedRec = nextPeriods[k];
    prevCashBalance = roundMoney2(
      calculateLedger(updatedRec.openingCash, updatedRec.cashItems).balance
    );
    bankIds.forEach((bId) => {
      prevBankBalances[bId] = roundMoney2(
        calculateLedger(updatedRec.openingBanks?.[bId] ?? 0, updatedRec.bankItems?.[bId] || []).balance
      );
    });
  }

  return { periods: nextPeriods, updatedKeys };
}

export function createTempleData(
  id: string,
  templeName: string,
  templeAddress = ''
): TempleData {
  const defaultYear = '2569';
  const defaultMonth = 'ธันวาคม';
  const defaultPeriodKey = getPeriodKey(defaultMonth, defaultYear);

  const baseTemple: TempleData = {
    id,
    settings: {
      templeName,
      templeAddress,
      month: defaultMonth,
      year: defaultYear,
      preparerName: '',
      preparerRole: 'ไวยาวัจกร / ผู้ที่ได้รับมอบหมาย',
      abbotName: '',
      abbotRole: `เจ้าอาวาส${templeName}`,
    },
    cash: { carryForward: 0, items: [] },
    banks: [],
    selectedBankId: '',
    years: ['2567', '2568', '2569', '2570'],
    backups: [],
    periods: {},
    presets: [...DEFAULT_PRESETS],
  };

  baseTemple.periods[defaultPeriodKey] = createPeriodRecord(
    defaultMonth,
    defaultYear,
    0,
    [],
    [],
    {},
    false
  );

  return baseTemple;
}

export function normalizeTemplePeriods(temple: TempleData): TempleData {
  const t: TempleData = {
    ...temple,
    settings: { ...temple.settings },
    cash: {
      carryForward: Number(temple.cash?.carryForward || 0),
      items: Array.isArray(temple.cash?.items) ? [...temple.cash.items] : [],
    },
    banks: Array.isArray(temple.banks)
      ? temple.banks.map((b) => ({ ...b, items: Array.isArray(b.items) ? [...b.items] : [] }))
      : [],
    periods: temple.periods && typeof temple.periods === 'object' ? { ...temple.periods } : {},
    backups: Array.isArray(temple.backups) ? [...temple.backups] : [],
    years: Array.isArray(temple.years) && temple.years.length > 0 ? [...temple.years] : ['2567', '2568', '2569', '2570'],
    presets: Array.isArray(temple.presets) && temple.presets.length > 0 ? [...temple.presets] : [...DEFAULT_PRESETS],
  };

  const activeKey = getPeriodKey(t.settings.month, t.settings.year);
  if (!t.periods[activeKey]) {
    const bankOpenings = t.banks.map((b) => ({ id: b.id, opening: Number(b.carryForward || 0) }));
    const bankItemsMap = Object.fromEntries(t.banks.map((b) => [b.id, [...b.items]]));
    t.periods[activeKey] = createPeriodRecord(
      t.settings.month,
      t.settings.year,
      t.cash.carryForward,
      bankOpenings,
      t.cash.items,
      bankItemsMap,
      false
    );
  }

  const activePeriod = t.periods[activeKey];
  t.cash = {
    carryForward: Number(activePeriod.openingCash ?? t.cash.carryForward ?? 0),
    items: Array.isArray(activePeriod.cashItems) ? [...activePeriod.cashItems] : [],
  };
  t.banks = t.banks.map((b) => {
    const opening =
      activePeriod.openingBanks && Object.prototype.hasOwnProperty.call(activePeriod.openingBanks, b.id)
        ? Number(activePeriod.openingBanks[b.id] || 0)
        : Number(b.carryForward || 0);
    const items =
      activePeriod.bankItems && Array.isArray(activePeriod.bankItems[b.id])
        ? [...activePeriod.bankItems[b.id]]
        : [];
    return { ...b, carryForward: opening, items };
  });

  if (!t.banks.some((b) => b.id === t.selectedBankId) && t.banks[0]) {
    t.selectedBankId = t.banks[0].id;
  }

  return t;
}

export const DEFAULT_DEVELOPER_INFO = {
  name: 'พระบุญทัน ธมฺมธาตา',
  organization: '',
  contact: 'โทร. 0953282362',
  version: '1.0',
  note: '',
};

export function getDefaultStore(): AccountingStore {
  const first = createTempleData('temple-1', 'วัดตัวอย่าง', '');
  return { activeTempleId: first.id, temples: [first], developer: { ...DEFAULT_DEVELOPER_INFO } };
}

export function loadStore(): AccountingStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultStore();
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.temples) && parsed.temples.length > 0) {
      const normalized = parsed.temples.map((t: TempleData) => normalizeTemplePeriods(t));
      const activeId = normalized.some((t: TempleData) => t.id === parsed.activeTempleId)
        ? parsed.activeTempleId
        : normalized[0].id;
      const devRaw = parsed.developer && typeof parsed.developer === 'object' ? parsed.developer : {};
      return {
        activeTempleId: activeId,
        temples: normalized,
        developer: {
          name: typeof devRaw.name === 'string' && devRaw.name.trim() ? devRaw.name : DEFAULT_DEVELOPER_INFO.name,
          organization: typeof devRaw.organization === 'string' ? devRaw.organization : '',
          contact:
            typeof devRaw.contact === 'string' && devRaw.contact.trim()
              ? devRaw.contact
              : DEFAULT_DEVELOPER_INFO.contact,
          version:
            typeof devRaw.version === 'string' && devRaw.version.trim()
              ? devRaw.version
              : DEFAULT_DEVELOPER_INFO.version,
          note: typeof devRaw.note === 'string' ? devRaw.note : '',
        },
      };
    }
    return getDefaultStore();
  } catch {
    return getDefaultStore();
  }
}

export function saveStore(store: AccountingStore): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors silently
  }
}

export function formatMoney(num: number): string {
  return Number(num || 0).toLocaleString('th-TH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatAccountingMoney(num: number): string {
  const val = Number(num || 0);
  if (val === 0) return '-';
  if (val < 0) return `(${formatMoney(Math.abs(val))})`;
  return formatMoney(val);
}

export function getDaysInThaiMonth(monthName: string, buddhistYear: string | number): number {
  const idx = THAI_MONTH_INDEX[monthName] ?? 0;
  const ceYear = (parseInt(String(buddhistYear), 10) || 2569) - 543;
  return new Date(ceYear, idx + 1, 0).getDate();
}

export function thaiBahtText(amount: number): string {
  let num = Number(amount || 0);
  if (Number.isNaN(num)) return 'ศูนย์บาทถ้วน';
  const isNeg = num < 0;
  num = Math.abs(num);
  const txtNum = ['ศูนย์', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
  const txtDigit = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน', 'ล้าน'];

  const convertInt = (str: string) => {
    let res = '';
    for (let i = 0; i < str.length; i += 1) {
      const n = parseInt(str[i], 10);
      const pos = str.length - i - 1;
      const dPos = pos % 6;
      if (n !== 0) {
        if (dPos === 1 && n === 1) res += 'สิบ';
        else if (dPos === 1 && n === 2) res += 'ยี่สิบ';
        else if (dPos === 0 && n === 1 && str.length > 1 && str[i - 1] !== '0') res += 'เอ็ด';
        else res += txtNum[n] + txtDigit[dPos];
      }
      if (pos > 0 && dPos === 0) res += 'ล้าน';
    }
    return res;
  };

  const [intPart, decPart] = num.toFixed(2).split('.');
  let out = isNeg ? 'ลบ' : '';
  if (parseInt(intPart, 10) === 0 && parseInt(decPart, 10) === 0) return 'ศูนย์บาทถ้วน';
  if (parseInt(intPart, 10) > 0) out += `${convertInt(intPart)}บาท`;
  out += parseInt(decPart, 10) === 0 ? 'ถ้วน' : `${convertInt(decPart)}สตางค์`;
  return out;
}

export function calculateLedger(carryForward: number, items: TransactionItem[]): LedgerSummary {
  const carry = Number(carryForward || 0);
  let incomeOnly = 0;
  let totalExpense = 0;
  (items || []).forEach((it) => {
    const amt = Number(it.amount || 0);
    if (it.type === 'income') incomeOnly += amt;
    else totalExpense += amt;
  });
  const totalIncome = carry + incomeOnly;
  return {
    carryForward: carry,
    totalIncome,
    incomeOnly,
    totalExpense,
    balance: totalIncome - totalExpense,
  };
}

export function flattenTransactions(temple: TempleData): FlattenedTransaction[] {
  const allTx: FlattenedTransaction[] = [];
  (temple.cash.items || []).forEach((it) =>
    allTx.push({ ...it, source: 'cash', sourceLabel: 'เงินสด', bankId: '' })
  );
  (temple.banks || []).forEach((b) =>
    (b.items || []).forEach((it) =>
      allTx.push({ ...it, source: 'bank', sourceLabel: `ธ.${b.name}`, bankId: b.id })
    )
  );
  allTx.sort(
    (a, b) =>
      Number(b.year || temple.settings.year) - Number(a.year || temple.settings.year) ||
      (THAI_MONTH_INDEX[b.month] ?? 0) - (THAI_MONTH_INDEX[a.month] ?? 0) ||
      Number(b.day) - Number(a.day)
  );
  return allTx;
}

export async function computeSnapshotHash(payloadText: string): Promise<string> {
  try {
    if (window.crypto && window.crypto.subtle) {
      const bytes = new TextEncoder().encode(payloadText);
      const digest = await window.crypto.subtle.digest('SHA-256', bytes);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback hash below
  }
  let h = 0;
  for (let i = 0; i < payloadText.length; i += 1) {
    h = (h * 31 + payloadText.charCodeAt(i)) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
}

function escapeCsvCell(val: string | number, isNumeric = false): string {
  let s = String(val ?? '');
  if (!isNumeric && s !== '-' && /^[ \t\r]*[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportTransactionsCsv(
  temple: TempleData,
  transactions: FlattenedTransaction[],
  label = 'ทั้งหมด'
): void {
  const header = ['วันที่', 'เดือน', 'พ.ศ.', 'บัญชี', 'ประเภท', 'รายละเอียด', 'ใบเสร็จเลขที่', 'จำนวนเงิน (บาท)'];
  const rows = transactions.map((tx) => [
    escapeCsvCell(tx.day, true),
    escapeCsvCell(tx.month || temple.settings.month),
    escapeCsvCell(tx.year || temple.settings.year),
    escapeCsvCell(tx.sourceLabel),
    escapeCsvCell(tx.type === 'income' ? 'รายรับ' : 'รายจ่าย'),
    escapeCsvCell(tx.desc),
    escapeCsvCell(tx.receipt || ''),
    escapeCsvCell(tx.type === 'income' ? Number(tx.amount).toFixed(2) : (-Number(tx.amount)).toFixed(2), true),
  ]);
  const csv = '\uFEFF' + [header.map((h) => escapeCsvCell(h)), ...rows].map((row) => row.join(',')).join('\r\n');
  downloadTextFile(
    `${temple.settings.templeName}-${label}-${temple.settings.month}-${temple.settings.year}.csv`,
    csv,
    'text/csv;charset=utf-8;'
  );
}

export interface LedgerRow {
  isCarry: boolean;
  day: number;
  month: string;
  year: string;
  income: TransactionItem | null;
  expense: TransactionItem | null;
  balance: number;
}

export function buildLedgerRows(
  carryForward: number,
  items: TransactionItem[],
  defaultMonth: string,
  defaultYear: string
): LedgerRow[] {
  const sorted = [...(items || [])].sort((a, b) => Number(a.day) - Number(b.day));
  let running = Number(carryForward || 0);
  const grouped = new Map<
    string,
    { year: string; month: string; day: number; incomes: TransactionItem[]; expenses: TransactionItem[] }
  >();

  sorted.forEach((it) => {
    const y = it.year || defaultYear;
    const m = it.month || defaultMonth;
    const d = Number(it.day) || 1;
    const key = `${y}__${m}__${d}`;
    if (!grouped.has(key)) {
      grouped.set(key, { year: y, month: m, day: d, incomes: [], expenses: [] });
    }
    const bucket = grouped.get(key)!;
    if (it.type === 'income') bucket.incomes.push(it);
    else bucket.expenses.push(it);
  });

  const rows: LedgerRow[] = [
    {
      isCarry: true,
      day: 1,
      month: defaultMonth,
      year: defaultYear,
      income: {
        id: 'carry',
        type: 'income',
        day: 1,
        month: defaultMonth,
        year: defaultYear,
        desc: 'ยอดคงเหลือยกมาจากเดือนก่อน',
        receipt: '-',
        amount: Number(carryForward || 0),
      },
      expense: null,
      balance: running,
    },
  ];

  grouped.forEach((b) => {
    const n = Math.max(b.incomes.length, b.expenses.length);
    for (let i = 0; i < n; i += 1) {
      const inc = b.incomes[i] || null;
      const exp = b.expenses[i] || null;
      if (inc) running += Number(inc.amount || 0);
      if (exp) running -= Number(exp.amount || 0);
      rows.push({ isCarry: false, day: b.day, month: b.month, year: b.year, income: inc, expense: exp, balance: running });
    }
  });

  return rows;
}

export function getLedgerPrintFontSizePt(rows: LedgerRow[]): 12 | 14 {
  const estimatedLines = rows.reduce((sum, r) => {
    const incLen = r.income?.desc?.length || 0;
    const expLen = r.expense?.desc?.length || 0;
    const maxLen = Math.max(incLen, expLen);
    const wrapFactor = maxLen > 48 ? Math.ceil(maxLen / 48) : 1;
    return sum + wrapFactor;
  }, 0);
  return estimatedLines > 16 ? 12 : 14;
}

export function getReportSigFontSizePt(bankCount: number): 14 | 16 {
  return bankCount > 5 ? 14 : 16;
}

export interface LinkedTransferInfo {
  baseId: string;
  category: 'deposit_to_bank' | 'withdraw_from_bank';
  rawDesc: string;
  cashItemId: string;
  bankItemId: string;
  bankId: string;
  cashItem: TransactionItem;
  bankItem: TransactionItem;
}

const TRANSFER_DESC_PREFIX_RE =
  /^(?:นำเงินสดฝากธนาคาร|รับฝากเงินสดจากวัด|ถอนเงินจากธนาคาร|รับเงินสดจากการถอนธนาคาร)\s*\(([\s\S]*)\)$/;

export function extractTransferRawDesc(desc: string): string {
  const trimmed = String(desc || '').trim();
  const match = trimmed.match(TRANSFER_DESC_PREFIX_RE);
  return match ? match[1].trim() : trimmed;
}

/**
 * Finds the matching counterpart entry for deposit_to_bank / withdraw_from_bank pairs
 * created with `<baseId>-out` and `<baseId>-in` IDs (works for both historical and new records).
 */
export function findLinkedTransferPair(
  temple: TempleData,
  src: 'cash' | 'bank',
  bankId: string,
  item: TransactionItem
): LinkedTransferInfo | null {
  const id = String(item.id || '');
  let baseId = '';
  let counterId = '';
  if (id.endsWith('-out')) {
    baseId = id.slice(0, -4);
    counterId = `${baseId}-in`;
  } else if (id.endsWith('-in')) {
    baseId = id.slice(0, -3);
    counterId = `${baseId}-out`;
  } else {
    return null;
  }
  if (!baseId) return null;

  if (src === 'cash') {
    for (const b of temple.banks || []) {
      const counter = (b.items || []).find((x) => x.id === counterId);
      if (!counter) continue;
      if (item.type === 'expense' && counter.type === 'income') {
        return {
          baseId,
          category: 'deposit_to_bank',
          rawDesc: extractTransferRawDesc(item.desc),
          cashItemId: item.id,
          bankItemId: counter.id,
          bankId: b.id,
          cashItem: item,
          bankItem: counter,
        };
      }
      if (item.type === 'income' && counter.type === 'expense') {
        return {
          baseId,
          category: 'withdraw_from_bank',
          rawDesc: extractTransferRawDesc(item.desc),
          cashItemId: item.id,
          bankItemId: counter.id,
          bankId: b.id,
          cashItem: item,
          bankItem: counter,
        };
      }
    }
    return null;
  }

  const counter = (temple.cash?.items || []).find((x) => x.id === counterId);
  if (!counter) return null;
  const resolvedBankId =
    bankId ||
    temple.banks.find((b) => (b.items || []).some((x) => x.id === item.id))?.id ||
    '';
  if (!resolvedBankId) return null;

  if (counter.type === 'expense' && item.type === 'income') {
    return {
      baseId,
      category: 'deposit_to_bank',
      rawDesc: extractTransferRawDesc(item.desc),
      cashItemId: counter.id,
      bankItemId: item.id,
      bankId: resolvedBankId,
      cashItem: counter,
      bankItem: item,
    };
  }
  if (item.type === 'expense' && counter.type === 'income') {
    return {
      baseId,
      category: 'withdraw_from_bank',
      rawDesc: extractTransferRawDesc(item.desc),
      cashItemId: counter.id,
      bankItemId: item.id,
      bankId: resolvedBankId,
      cashItem: counter,
      bankItem: item,
    };
  }
  return null;
}

export function buildTransferPairItems(params: {
  baseId: string;
  category: 'deposit_to_bank' | 'withdraw_from_bank';
  day: number;
  month: string;
  year: string;
  rawDesc: string;
  receipt: string;
  amount: number;
}): { cashItem: TransactionItem; bankItem: TransactionItem } {
  const cleanDesc = extractTransferRawDesc(params.rawDesc);
  if (params.category === 'deposit_to_bank') {
    return {
      cashItem: {
        id: `${params.baseId}-out`,
        type: 'expense',
        day: params.day,
        month: params.month,
        year: params.year,
        desc: `นำเงินสดฝากธนาคาร (${cleanDesc})`,
        receipt: params.receipt,
        amount: params.amount,
      },
      bankItem: {
        id: `${params.baseId}-in`,
        type: 'income',
        day: params.day,
        month: params.month,
        year: params.year,
        desc: `รับฝากเงินสดจากวัด (${cleanDesc})`,
        receipt: params.receipt,
        amount: params.amount,
      },
    };
  }
  return {
    bankItem: {
      id: `${params.baseId}-out`,
      type: 'expense',
      day: params.day,
      month: params.month,
      year: params.year,
      desc: `ถอนเงินจากธนาคาร (${cleanDesc})`,
      receipt: params.receipt,
      amount: params.amount,
    },
    cashItem: {
      id: `${params.baseId}-in`,
      type: 'income',
      day: params.day,
      month: params.month,
      year: params.year,
      desc: `รับเงินสดจากการถอนธนาคาร (${cleanDesc})`,
      receipt: params.receipt,
      amount: params.amount,
    },
  };
}

