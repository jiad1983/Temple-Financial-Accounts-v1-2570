import { useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Copy,
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { FlattenedTransaction, TempleData } from '../types/accounting';
import {
  exportTransactionsCsv,
  flattenTransactions,
  formatMoney,
  THAI_MONTH_ABBR,
} from '../utils/accounting';

interface EntriesViewProps {
  temple: TempleData;
  periodClosed: boolean;
  onOpenTx: () => void;
  onEditTx: (tx: FlattenedTransaction) => void;
  onDuplicateTx: (tx: FlattenedTransaction) => void;
  onDeleteTx: (tx: FlattenedTransaction) => void;
}

type TypeFilter = 'all' | 'income' | 'expense';
type SourceFilter = 'all' | 'cash' | 'bank';

export function EntriesView({
  temple,
  periodClosed,
  onOpenTx,
  onEditTx,
  onDuplicateTx,
  onDeleteTx,
}: EntriesViewProps) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const searchInputRef = useRef<HTMLInputElement>(null);

  const allTx = useMemo(() => flattenTransactions(temple), [temple]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allTx.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (sourceFilter !== 'all' && tx.source !== sourceFilter) return false;
      if (q) {
        const hay = `${tx.desc} ${tx.receipt} ${tx.sourceLabel} ${tx.day}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allTx, query, typeFilter, sourceFilter]);

  const filteredIncome = filtered
    .filter((tx) => tx.type === 'income')
    .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
  const filteredExpense = filtered
    .filter((tx) => tx.type === 'expense')
    .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="rounded-2xl border border-[#e7dde1] bg-white p-4 sm:p-5 dark:border-[#36272e] dark:bg-[#20181c]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#2f1c24] dark:text-white">
              รายการบัญชีทั้งหมด
            </h2>
            <p className="text-xs text-[#6f5761] dark:text-[#cbb3bd]">
              {temple.settings.templeName} · {temple.settings.month} พ.ศ. {temple.settings.year} ·{' '}
              <span className="tabular-nums">{filtered.length}</span> จาก{' '}
              <span className="tabular-nums">{allTx.length}</span> รายการ
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => exportTransactionsCsv(temple, filtered, 'รายการบัญชี')}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#e0d4d9] bg-white px-3.5 text-xs font-semibold text-[#4a2b37] hover:bg-[#f5edf0] dark:border-[#3d2d34] dark:bg-[#261c21] dark:text-[#eedce2]"
            >
              <FileSpreadsheet className="h-4 w-4" />
              ส่งออก CSV
            </button>
            <button
              type="button"
              disabled={periodClosed}
              onClick={onOpenTx}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#8e3b5b] px-4 text-xs font-semibold text-white hover:bg-[#7d2e4c] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#b4587a]"
            >
              <Plus className="h-4 w-4" />
              บันทึกรายการใหม่
            </button>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8d6e7b]" />
            <input
              ref={searchInputRef}
              id="entries-search-input"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหารายละเอียด, เลขที่ใบเสร็จ, ชื่อบัญชี..."
              className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] pl-10 pr-9 text-sm text-[#2f1c24] focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24] dark:text-[#f9eff2]"
            />
            {query && (
              <button
                type="button"
                aria-label="ล้างคำค้นหา"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#7d5e6b] hover:bg-[#ebd9e0] dark:hover:bg-[#3a2a31]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-[#f3ebee] p-1 dark:bg-[#2c2026]">
              {(
                [
                  { id: 'all', label: 'ทั้งหมด' },
                  { id: 'income', label: 'รายรับ' },
                  { id: 'expense', label: 'รายจ่าย' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTypeFilter(item.id)}
                  className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                    typeFilter === item.id
                      ? 'bg-white text-[#7d2e4c] shadow-sm dark:bg-[#3e2b34] dark:text-white'
                      : 'text-[#6f5761] hover:text-[#2f1c24] dark:text-[#bfa3ae] dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-xl bg-[#f3ebee] p-1 dark:bg-[#2c2026]">
              {(
                [
                  { id: 'all', label: 'ทุกบัญชี' },
                  { id: 'cash', label: 'เงินสด' },
                  { id: 'bank', label: 'ธนาคาร' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSourceFilter(item.id)}
                  className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                    sourceFilter === item.id
                      ? 'bg-white text-[#7d2e4c] shadow-sm dark:bg-[#3e2b34] dark:text-white'
                      : 'text-[#6f5761] hover:text-[#2f1c24] dark:text-[#bfa3ae] dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Inline filtered totals */}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#efe7ea] pt-3 text-xs text-[#6f5761] dark:border-[#34262d] dark:text-[#cbb3bd]">
          <span>
            รวมรายรับที่แสดง:{' '}
            <strong className="tabular-nums text-emerald-700 dark:text-emerald-400">
              +{formatMoney(filteredIncome)} ฿
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            รวมรายจ่ายที่แสดง:{' '}
            <strong className="tabular-nums text-rose-700 dark:text-rose-400">
              -{formatMoney(filteredExpense)} ฿
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            ส่วนต่าง:{' '}
            <strong className="tabular-nums text-[#2f1c24] dark:text-white">
              {filteredIncome - filteredExpense >= 0 ? '+' : ''}
              {formatMoney(filteredIncome - filteredExpense)} ฿
            </strong>
          </span>
        </div>
      </div>

      {/* Empty state */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#e7dde1] bg-white px-5 py-14 text-center dark:border-[#36272e] dark:bg-[#20181c]">
          <p className="text-sm font-medium text-[#4f3842] dark:text-[#e2ccd5]">
            {allTx.length === 0
              ? 'ยังไม่มีรายการบันทึกในเดือนนี้'
              : 'ไม่พบรายการที่ตรงกับเงื่อนไขการค้นหา'}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            {allTx.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setTypeFilter('all');
                  setSourceFilter('all');
                }}
                className="min-h-[42px] rounded-xl border border-[#e0d4d9] px-4 text-sm font-semibold hover:bg-[#f5edf0] dark:border-[#3d2d34] dark:hover:bg-[#312329]"
              >
                ล้างตัวกรอง
              </button>
            )}
            <button
              type="button"
              disabled={periodClosed}
              onClick={onOpenTx}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#8e3b5b] px-4 text-sm font-semibold text-white hover:bg-[#7d2e4c] disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              บันทึกรายการ
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Mobile card list */}
          <div className="space-y-2.5 md:hidden">
            {filtered.map((tx) => {
              const isInc = tx.type === 'income';
              return (
                <div
                  key={`${tx.source}-${tx.bankId}-${tx.id}`}
                  className="rounded-2xl border border-[#e7dde1] bg-white p-4 dark:border-[#36272e] dark:bg-[#20181c]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <div
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          isInc
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                        }`}
                      >
                        {isInc ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#2f1c24] dark:text-[#f9eff2]">
                          {tx.desc}
                        </div>
                        <div className="mt-0.5 text-xs text-[#6f5761] dark:text-[#cbb3bd]">
                          {tx.day} {THAI_MONTH_ABBR[tx.month] || tx.month} {tx.year} · {tx.sourceLabel}
                          {tx.receipt ? ` · ใบเสร็จ ${tx.receipt}` : ''}
                        </div>
                      </div>
                    </div>
                    <div
                      className={`shrink-0 text-right text-sm font-bold tabular-nums ${
                        isInc ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {isInc ? '+' : '-'}
                      {formatMoney(tx.amount)}
                    </div>
                  </div>

                  {!periodClosed && (
                    <div className="mt-3 flex items-center justify-end gap-1.5 border-t border-[#f3ecee] pt-2.5 dark:border-[#302228]">
                      <button
                        type="button"
                        onClick={() => onDuplicateTx(tx)}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#e5dce0] px-2.5 text-xs font-medium text-[#5c3e4a] hover:bg-[#f5edf0] dark:border-[#3d2d34] dark:text-[#e5ccd6] dark:hover:bg-[#312329]"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        ทำซ้ำ
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditTx(tx)}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 text-xs font-medium text-amber-900 hover:bg-amber-100 dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-200"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        แก้ไข
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTx(tx)}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-xs font-medium text-rose-800 hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-200"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        ลบ
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop high-density table */}
          <div className="hidden overflow-hidden rounded-2xl border border-[#e7dde1] bg-white md:block dark:border-[#36272e] dark:bg-[#20181c]">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#e7dde1] bg-[#faf6f8] text-xs font-semibold text-[#6f5761] dark:border-[#36272e] dark:bg-[#281d22] dark:text-[#cbb3bd]">
                    <th className="px-4 py-3 text-left whitespace-nowrap">วันที่</th>
                    <th className="px-4 py-3 text-left whitespace-nowrap">บัญชี · ประเภท</th>
                    <th className="px-4 py-3 text-left">รายละเอียด</th>
                    <th className="px-4 py-3 text-center whitespace-nowrap">ใบเสร็จ</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">จำนวนเงิน (บาท)</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f2eaed] dark:divide-[#2e2127]">
                  {filtered.map((tx) => {
                    const isInc = tx.type === 'income';
                    return (
                      <tr
                        key={`${tx.source}-${tx.bankId}-${tx.id}`}
                        className="transition-colors hover:bg-[#fcf8fa] dark:hover:bg-[#271d22]"
                      >
                        <td className="px-4 py-3 text-xs tabular-nums whitespace-nowrap text-[#5c3e4a] dark:text-[#d8c1ca]">
                          {tx.day} {THAI_MONTH_ABBR[tx.month] || tx.month} {tx.year}
                        </td>
                        <td className="px-4 py-3 text-xs whitespace-nowrap">
                          <span className="font-semibold text-[#2f1c24] dark:text-[#f9eff2]">
                            {tx.sourceLabel}
                          </span>
                          <span className="mx-1.5 text-[#b59aa5]">·</span>
                          <span
                            className={`font-semibold ${
                              isInc ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                            }`}
                          >
                            {isInc ? 'รายรับ' : 'รายจ่าย'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-[#2f1c24] dark:text-[#f9eff2]">
                          {tx.desc}
                        </td>
                        <td className="px-4 py-3 text-center text-xs tabular-nums text-[#6f5761] dark:text-[#cbb3bd]">
                          {tx.receipt?.trim() || '-'}
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-bold tabular-nums whitespace-nowrap ${
                            isInc ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {isInc ? '+' : '-'}
                          {formatMoney(tx.amount)}
                        </td>
                        <td className="px-4 py-2 text-right whitespace-nowrap">
                          {!periodClosed ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                title="ทำซ้ำรายการ"
                                onClick={() => onDuplicateTx(tx)}
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#6f5761] hover:bg-[#f2e8ec] hover:text-[#2f1c24] dark:text-[#cbb3bd] dark:hover:bg-[#35272d]"
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                title="แก้ไข"
                                onClick={() => onEditTx(tx)}
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950/40"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                title="ลบ"
                                onClick={() => onDeleteTx(tx)}
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-[#9b808b]">ปิดเดือนแล้ว</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
