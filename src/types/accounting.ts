export type TransactionType = 'income' | 'expense';

export type TransactionCategory =
  | 'cash_income'
  | 'cash_expense'
  | 'bank_income'
  | 'bank_expense'
  | 'deposit_to_bank'
  | 'withdraw_from_bank';

export type TabId =
  | 'dashboard'
  | 'entry'
  | 'cash'
  | 'bank'
  | 'report'
  | 'backup'
  | 'settings'
  | 'admin';

export type ThemeMode = 'auto' | 'light' | 'dark';

export interface TransactionItem {
  id: string;
  type: TransactionType;
  day: number;
  month: string;
  year: string;
  desc: string;
  receipt: string;
  amount: number;
}

export interface FlattenedTransaction extends TransactionItem {
  source: 'cash' | 'bank';
  sourceLabel: string;
  bankId: string;
}

export interface BankAccount {
  id: string;
  name: string;
  accountName: string;
  branch: string;
  accountNo: string;
  carryForward: number;
  items: TransactionItem[];
}

export interface TempleSettings {
  templeName: string;
  templeAddress: string;
  month: string;
  year: string;
  preparerName: string;
  preparerRole: string;
  abbotName: string;
  abbotRole: string;
}

export interface PeriodRecord {
  key: string;
  month: string;
  year: string;
  openingCash: number;
  openingBanks: Record<string, number>;
  cashItems: TransactionItem[];
  bankItems: Record<string, TransactionItem[]>;
  closed: boolean;
  closedAt: string;
}

export interface BackupSummary {
  cashBalance: number;
  bankBalance: number;
  grandTotal: number;
  txCount: number;
}

export interface BackupSnapshot {
  id: string;
  month: string;
  year: string;
  backupType: string;
  createdAt: string;
  checksum: string;
  summary: BackupSummary;
  snapshot: {
    settings: TempleSettings;
    cash: { carryForward: number; items: TransactionItem[] };
    banks: BankAccount[];
    selectedBankId: string;
  };
}

export interface QuickPreset {
  id: string;
  label: string;
  category: TransactionCategory;
  defaultAmount?: number;
}

export interface TempleData {
  id: string;
  settings: TempleSettings;
  cash: {
    carryForward: number;
    items: TransactionItem[];
  };
  banks: BankAccount[];
  selectedBankId: string;
  years: string[];
  backups: BackupSnapshot[];
  periods: Record<string, PeriodRecord>;
  presets?: QuickPreset[];
}

export interface DeveloperInfo {
  name: string;
  organization: string;
  contact: string;
  version: string;
  note: string;
}

export interface AccountingStore {
  activeTempleId: string;
  temples: TempleData[];
  developer?: DeveloperInfo;
}

export interface LedgerSummary {
  carryForward: number;
  totalIncome: number;
  incomeOnly: number;
  totalExpense: number;
  balance: number;
}

export interface EditingTxRef {
  id: string;
  source: 'cash' | 'bank';
  bankId: string;
  linkedTransfer?: {
    baseId: string;
    cashItemId: string;
    bankItemId: string;
    bankId: string;
    category: 'deposit_to_bank' | 'withdraw_from_bank';
  };
}

export interface ConfirmState {
  title: string;
  message: string;
  confirmLabel?: string;
  tone?: 'primary' | 'danger';
  onConfirm: () => void;
}

export type RegistrationStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export interface TempleRegistration {
  ownerId: string;
  email: string;
  displayName: string;
  templeName: string;
  templeAddress: string;
  contactName: string;
  contactPhone: string;
  note: string;
  status: RegistrationStatus;
  reviewNote: string;
  reviewedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}
