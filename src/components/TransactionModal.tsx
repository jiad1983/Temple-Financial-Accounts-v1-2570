import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  Landmark,
  Plus,
  Repeat,
  Wallet,
  X,
} from 'lucide-react';
import type {
  EditingTxRef,
  TempleData,
  TransactionCategory,
} from '../types/accounting';
import {
  DEFAULT_PRESETS,
  formatMoney,
  getDaysInThaiMonth,
  THAI_MONTHS,
  thaiBahtText,
} from '../utils/accounting';

export interface TxSubmitPayload {
  category: TransactionCategory;
  bankId: string;
  day: number;
  month: string;
  year: string;
  desc: string;
  receipt: string;
  amount: number;
  keepOpen: boolean;
}

interface TransactionModalProps {
  open: boolean;
  temple: TempleData;
  initialCategory: TransactionCategory;
  initialBankId?: string;
  initialDesc?: string;
  initialAmount?: string;
  editingTx: EditingTxRef | null;
  initialTx?: {
    day: number;
    month: string;
    year: string;
    desc: string;
    receipt: string;
    amount: number;
  } | null;
  onClose: () => void;
  onSubmit: (payload: TxSubmitPayload) => void;
}

const QUICK_AMOUNTS = [100, 500, 1000, 5000, 10000];

const CATEGORY_OPTIONS: Array<{
  id: TransactionCategory;
  label: string;
  shortLabel: string;
  group: 'cash' | 'bank' | 'transfer';
  tone: 'income' | 'expense' | 'transfer';
}> = [
  { id: 'cash_income', label: 'รับเงินสด (แบบที่ 1)', shortLabel: 'รับเงินสด', group: 'cash', tone: 'income' },
  { id: 'cash_expense', label: 'จ่ายเงินสด (แบบที่ 1)', shortLabel: 'จ่ายเงินสด', group: 'cash', tone: 'expense' },
  { id: 'bank_income', label: 'รับเงินธนาคาร (แบบที่ 2)', shortLabel: 'รับธนาคาร', group: 'bank', tone: 'income' },
  { id: 'bank_expense', label: 'จ่ายจากธนาคาร (แบบที่ 2)', shortLabel: 'จ่ายธนาคาร', group: 'bank', tone: 'expense' },
  { id: 'deposit_to_bank', label: 'ฝากเงินสดเข้าธนาคาร', shortLabel: 'ฝากธนาคาร', group: 'transfer', tone: 'transfer' },
  { id: 'withdraw_from_bank', label: 'ถอนเงินจากธนาคาร', shortLabel: 'ถอนธนาคาร', group: 'transfer', tone: 'transfer' },
];

export function TransactionModal({
  open,
  temple,
  initialCategory,
  initialBankId,
  initialDesc,
  initialAmount,
  editingTx,
  initialTx,
  onClose,
  onSubmit,
}: TransactionModalProps) {
  const [category, setCategory] = useState<TransactionCategory>(initialCategory);
  const [bankId, setBankId] = useState(initialBankId || temple.selectedBankId || temple.banks[0]?.id || '');
  const [day, setDay] = useState(1);
  const [month, setMonth] = useState(temple.settings.month);
  const [year, setYear] = useState(temple.settings.year);
  const [desc, setDesc] = useState('');
  const [receipt, setReceipt] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const amountInputRef = useRef<HTMLInputElement>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    if (!justOpened) return;

    setError('');
    setCategory(initialCategory);
    setBankId(initialBankId || temple.selectedBankId || temple.banks[0]?.id || '');

    if (initialTx) {
      setDay(Number(initialTx.day) || 1);
      setMonth(initialTx.month || temple.settings.month);
      setYear(String(initialTx.year || temple.settings.year));
      setDesc(initialTx.desc || '');
      setReceipt(initialTx.receipt || '');
      setAmount(initialTx.amount ? String(initialTx.amount) : '');
    } else {
      const now = new Date();
      const currentThaiMonth = THAI_MONTHS[now.getMonth()];
      const currentThaiYear = String(now.getFullYear() + 543);
      const isSameCurrentMonth =
        temple.settings.month === currentThaiMonth && String(temple.settings.year) === currentThaiYear;
      const defaultDay = isSameCurrentMonth ? now.getDate() : 1;

      setDay(defaultDay);
      setMonth(temple.settings.month);
      setYear(temple.settings.year);
      setDesc(initialDesc || '');
      setReceipt('');
      setAmount(initialAmount || '');
    }

    const timer = window.setTimeout(() => {
      amountInputRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [open, initialCategory, initialBankId, initialDesc, initialAmount, initialTx, temple.settings.month, temple.settings.year, temple.selectedBankId, temple.banks]);

  const days = useMemo(() => getDaysInThaiMonth(month, year), [month, year]);
  useEffect(() => {
    if (day > days) setDay(days);
  }, [days, day]);

  const years = useMemo(
    () =>
      Array.from(new Set([...(temple.years || []), String(temple.settings.year)])).sort(
        (a, b) => Number(a) - Number(b)
      ),
    [temple.years, temple.settings.year]
  );

  const presets = temple.presets && temple.presets.length > 0 ? temple.presets : DEFAULT_PRESETS;
  const filteredPresets = useMemo(() => {
    const exact = presets.filter((p) => p.category === category);
    if (exact.length > 0) return exact;
    return presets.slice(0, 6);
  }, [presets, category]);

  if (!open) return null;

  const isEditingTransfer = Boolean(editingTx?.linkedTransfer);
  const availableCategories = editingTx
    ? isEditingTransfer
      ? CATEGORY_OPTIONS.filter((c) => c.group === 'transfer')
      : CATEGORY_OPTIONS.filter((c) => c.group !== 'transfer')
    : CATEGORY_OPTIONS;

  const showBankSelect = category !== 'cash_income' && category !== 'cash_expense';
  const parsedAmount = parseFloat(amount);
  const hasValidAmount = !Number.isNaN(parsedAmount) && parsedAmount > 0;

  const handleQuickAddAmount = (delta: number) => {
    const current = parseFloat(amount);
    const base = Number.isNaN(current) || current < 0 ? 0 : current;
    setAmount(String(base + delta));
    setError('');
  };

  const handleSetDayOffset = (offsetDays: number) => {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    setDay(d.getDate());
    setMonth(THAI_MONTHS[d.getMonth()]);
    setYear(String(d.getFullYear() + 543));
  };

  const handleSave = (keepOpen: boolean) => {
    if (!desc.trim()) {
      setError('กรุณากรอกรายละเอียดรายการ');
      return;
    }
    if (!hasValidAmount) {
      setError('กรุณากรอกจำนวนเงินที่มากกว่า 0');
      return;
    }
    if (showBankSelect && !bankId) {
      setError('กรุณาเลือกบัญชีธนาคาร');
      return;
    }
    setError('');
    onSubmit({
      category,
      bankId: bankId || temple.banks[0]?.id || '',
      day,
      month,
      year,
      desc: desc.trim(),
      receipt: receipt.trim(),
      amount: parsedAmount,
      keepOpen,
    });
    if (keepOpen) {
      setDesc('');
      setReceipt('');
      setAmount('');
      window.setTimeout(() => amountInputRef.current?.focus(), 40);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white text-[#2f1c24] shadow-2xl dark:bg-[#20181c] dark:text-[#f9eff2] sm:max-w-xl sm:rounded-2xl"
      >
        {/* Drag handle on mobile */}
        <div className="flex justify-center pt-2.5 sm:hidden">
          <div className="h-1 w-10 rounded-full bg-neutral-300 dark:bg-neutral-600" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#ece3e7] px-5 py-3.5 dark:border-[#382930]">
          <div className="min-w-0">
            <h2 id="tx-modal-title" className="truncate text-base font-bold text-[#7d2e4c] dark:text-[#f6b8cd] sm:text-lg">
              {isEditingTransfer
                ? 'แก้ไขรายการโอนคู่กัน (แบบที่ 1 และ 2)'
                : editingTx
                  ? 'แก้ไขรายการบัญชี'
                  : 'บันทึกรายรับ-รายจ่ายด่วน'}
            </h2>
            <p className="truncate text-xs text-[#6f5761] dark:text-[#cbb3bd]">
              {temple.settings.templeName} · เดือน {temple.settings.month} พ.ศ. {temple.settings.year}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#6f5761] transition-colors hover:bg-[#f5edf0] dark:text-[#cbb3bd] dark:hover:bg-[#312329]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSave(false);
          }}
          className="flex-1 overflow-y-auto px-5 py-4 space-y-4"
        >
          {/* Segmented category buttons */}
          <div>
            <span className="mb-1.5 block text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]">
              ประเภทรายการ
            </span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {availableCategories.map((opt) => {
                const active = category === opt.id;
                const activeCls =
                  opt.tone === 'income'
                    ? 'bg-emerald-700 text-white border-emerald-700 dark:bg-emerald-600 dark:border-emerald-600'
                    : opt.tone === 'expense'
                      ? 'bg-rose-700 text-white border-rose-700 dark:bg-rose-600 dark:border-rose-600'
                      : 'bg-[#7d2e4c] text-white border-[#7d2e4c] dark:bg-[#b4587a] dark:border-[#b4587a]';
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setCategory(opt.id);
                      setError('');
                    }}
                    className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap sm:text-[13px] ${
                      active
                        ? activeCls
                        : 'border-[#e5dce0] bg-[#faf6f8] text-[#3a222b] hover:bg-[#f2e8ec] dark:border-[#3b2c33] dark:bg-[#2a1f24] dark:text-[#f2e2e7] dark:hover:bg-[#35272d]'
                    }`}
                  >
                    {opt.tone === 'income' && <ArrowDownLeft className="h-3.5 w-3.5 shrink-0" />}
                    {opt.tone === 'expense' && <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />}
                    {opt.tone === 'transfer' && <Repeat className="h-3.5 w-3.5 shrink-0" />}
                    {opt.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bank selector when applicable */}
          {showBankSelect && (
            <div>
              <label htmlFor="tx-bank" className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]">
                <Building2 className="h-3.5 w-3.5" />
                บัญชีธนาคาร
              </label>
              <select
                id="tx-bank"
                value={bankId}
                onChange={(e) => setBankId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3 text-sm text-[#2f1c24] focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24] dark:text-[#f9eff2]"
              >
                {temple.banks.map((b, i) => (
                  <option key={b.id} value={b.id}>
                    2.{i + 1} ธ.{b.name} · {b.accountName || temple.settings.templeName} ({b.accountNo})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Amount input with quick increment buttons and live Thai Baht text */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="tx-amount" className="text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]">
                จำนวนเงิน (บาท)
              </label>
              {amount && (
                <button
                  type="button"
                  onClick={() => setAmount('')}
                  className="text-xs font-medium text-[#8e3b5b] hover:underline dark:text-[#f3a8c1]"
                >
                  ล้างยอดเงิน
                </button>
              )}
            </div>
            <div className="relative">
              <input
                ref={amountInputRef}
                id="tx-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setError('');
                }}
                placeholder="0.00"
                className="min-h-[52px] w-full rounded-xl border border-[#d8c8cf] bg-[#faf6f8] px-4 pr-12 text-right text-2xl font-bold tabular-nums text-[#2f1c24] focus:border-[#8e3b5b] focus:outline-none dark:border-[#44333b] dark:bg-[#2a1f24] dark:text-white"
              />
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#7d5e6b] dark:text-[#bfa3ae]">
                บาท
              </span>
            </div>

            {hasValidAmount && (
              <p className="mt-1.5 text-xs text-[#6f5761] dark:text-[#cbb3bd]">
                ตัวอักษร: <span className="font-semibold text-[#7d2e4c] dark:text-[#f6b8cd]">{thaiBahtText(parsedAmount)}</span>
                <span className="mx-1.5">·</span>
                <span className="tabular-nums">{formatMoney(parsedAmount)} ฿</span>
              </p>
            )}

            <div className="mt-2 flex flex-wrap gap-1.5">
              {QUICK_AMOUNTS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => handleQuickAddAmount(val)}
                  className="min-h-[36px] rounded-lg border border-[#e5dce0] bg-white px-2.5 text-xs font-semibold tabular-nums text-[#5b3544] transition-colors hover:border-[#b4587a] hover:bg-[#fcf3f6] dark:border-[#3d2d34] dark:bg-[#261c21] dark:text-[#f0d8e1] dark:hover:bg-[#33242b]"
                >
                  +{val.toLocaleString('th-TH')}
                </button>
              ))}
            </div>
          </div>

          {/* Description + quick presets */}
          <div>
            <label htmlFor="tx-desc" className="mb-1.5 block text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]">
              รายละเอียดรายการ
            </label>
            <input
              id="tx-desc"
              type="text"
              value={desc}
              onChange={(e) => {
                setDesc(e.target.value);
                setError('');
              }}
              placeholder="เช่น รับบริจาคตู้บุญ / จ่ายค่าน้ำประปา"
              className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-sm text-[#2f1c24] focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24] dark:text-[#f9eff2]"
            />
            {!editingTx && filteredPresets.length > 0 && (
              <div className="mt-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                <span className="shrink-0 text-[11px] text-[#7d5e6b] dark:text-[#bfa3ae]">ใช้บ่อย:</span>
                {filteredPresets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setDesc(p.label);
                      if (p.defaultAmount && !amount) setAmount(String(p.defaultAmount));
                      setError('');
                    }}
                    className="shrink-0 rounded-lg border border-[#e5dce0] bg-[#faf6f8] px-2.5 py-1.5 text-xs font-medium text-[#4a2b37] transition-colors hover:bg-[#f2e5ea] dark:border-[#3d2d34] dark:bg-[#2a1f24] dark:text-[#eedce2] dark:hover:bg-[#36282e]"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Date row with smart shortcuts */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]">วันที่ทำรายการ</span>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => handleSetDayOffset(0)}
                  className="font-semibold text-[#8e3b5b] hover:underline dark:text-[#f3a8c1]"
                >
                  วันนี้
                </button>
                <span className="text-[#c9b4bc] dark:text-[#553d47]">·</span>
                <button
                  type="button"
                  onClick={() => handleSetDayOffset(-1)}
                  className="font-semibold text-[#8e3b5b] hover:underline dark:text-[#f3a8c1]"
                >
                  เมื่อวาน
                </button>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select
                aria-label="วันที่"
                value={day}
                onChange={(e) => setDay(Number(e.target.value))}
                className="min-h-[44px] rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-2.5 text-sm tabular-nums text-[#2f1c24] focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24] dark:text-[#f9eff2]"
              >
                {Array.from({ length: days }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <select
                aria-label="เดือน"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="min-h-[44px] rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-2 text-sm text-[#2f1c24] focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24] dark:text-[#f9eff2]"
              >
                {THAI_MONTHS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                aria-label="ปีพุทธศักราช"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="min-h-[44px] rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-2.5 text-sm tabular-nums text-[#2f1c24] focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24] dark:text-[#f9eff2]"
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Receipt no */}
          <div>
            <label htmlFor="tx-receipt" className="mb-1.5 block text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]">
              เลขที่ใบเสร็จ (ถ้ามี)
            </label>
            <input
              id="tx-receipt"
              type="text"
              value={receipt}
              onChange={(e) => setReceipt(e.target.value)}
              placeholder="เช่น 001/69"
              className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-sm text-[#2f1c24] focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24] dark:text-[#f9eff2]"
            />
          </div>

          {/* Helper note for transfers */}
          {(category === 'deposit_to_bank' || category === 'withdraw_from_bank') && (
            <div className="flex items-start gap-2 rounded-xl border border-[#e9d8df] bg-[#fcf5f8] p-3 text-xs text-[#6f354b] dark:border-[#4b313c] dark:bg-[#2c1d24] dark:text-[#f3c6d6]">
              {category === 'deposit_to_bank' ? (
                <Landmark className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <Wallet className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>
                {isEditingTransfer
                  ? 'เมื่อบันทึกการแก้ไข ระบบจะอัปเดตให้ทั้งฝั่งแบบที่ 1 (เงินสด) และแบบที่ 2 (ธนาคารที่เลือก) พร้อมกันอัตโนมัติ เพื่อให้ยอดตรงกันเสมอ'
                  : category === 'deposit_to_bank'
                    ? 'ระบบจะลงรายการคู่ให้อัตโนมัติ: จ่ายเงินสด (แบบที่ 1) และรับเงินเข้าธนาคารที่เลือก (แบบที่ 2)'
                    : 'ระบบจะลงรายการคู่ให้อัตโนมัติ: จ่ายเงินจากธนาคารที่เลือก (แบบที่ 2) และรับเงินสด (แบบที่ 1)'}
              </span>
            </div>
          )}

          {error && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-200">
              {error}
            </p>
          )}
        </form>

        {/* Pinned footer actions */}
        <div className="border-t border-[#ece3e7] bg-[#fdfbfc] px-5 py-3.5 pb-safe dark:border-[#382930] dark:bg-[#1a1317]">
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[44px] items-center justify-center rounded-xl border border-[#e0d4d9] bg-white px-4 py-2 text-sm font-medium text-[#5c3e4a] transition-colors hover:bg-[#f5edf0] dark:border-[#3d2d34] dark:bg-[#24191e] dark:text-[#e5ccd6] dark:hover:bg-[#312329]"
            >
              ยกเลิก
            </button>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              {!editingTx && (
                <button
                  type="button"
                  onClick={() => handleSave(true)}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#d8c0c9] bg-white px-4 py-2 text-sm font-semibold text-[#7d2e4c] transition-colors hover:bg-[#fcf3f6] dark:border-[#4a313c] dark:bg-[#2a1d23] dark:text-[#f6b8cd] dark:hover:bg-[#38272e]"
                >
                  <Plus className="h-4 w-4" />
                  บันทึกและเพิ่มต่อ
                </button>
              )}
              <button
                type="button"
                onClick={() => handleSave(false)}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#8e3b5b] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#7d2e4c] dark:bg-[#b4587a] dark:hover:bg-[#a04868]"
              >
                {editingTx ? 'บันทึกการแก้ไข' : 'บันทึกรายการ'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
