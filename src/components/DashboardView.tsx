import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  ChevronRight,
  FileText,
  Landmark,
  Lock,
  Plus,
  Repeat,
  Wallet,
} from 'lucide-react';
import type {
  FlattenedTransaction,
  TabId,
  TempleData,
  TransactionCategory,
} from '../types/accounting';
import {
  calculateLedger,
  flattenTransactions,
  formatMoney,
  THAI_MONTH_ABBR,
  thaiBahtText,
} from '../utils/accounting';

interface DashboardViewProps {
  temple: TempleData;
  periodClosed: boolean;
  onOpenTx: (category: TransactionCategory, bankId?: string) => void;
  onNavigate: (tab: TabId) => void;
  onSelectBankAndOpenForm: (bankId: string) => void;
  onEditTx: (tx: FlattenedTransaction) => void;
  onClosePeriod: () => void;
}

export function DashboardView({
  temple,
  periodClosed,
  onOpenTx,
  onNavigate,
  onSelectBankAndOpenForm,
  onEditTx,
  onClosePeriod,
}: DashboardViewProps) {
  const cashLedger = calculateLedger(temple.cash.carryForward, temple.cash.items);
  const bankLedgers = temple.banks.map((bank) => ({
    bank,
    ledger: calculateLedger(bank.carryForward, bank.items),
  }));
  const totalBankBalance = bankLedgers.reduce((sum, entry) => sum + entry.ledger.balance, 0);
  const grandTotal = cashLedger.balance + totalBankBalance;

  const monthIncomeOnly =
    cashLedger.incomeOnly + bankLedgers.reduce((sum, e) => sum + e.ledger.incomeOnly, 0);
  const monthExpense =
    cashLedger.totalExpense + bankLedgers.reduce((sum, e) => sum + e.ledger.totalExpense, 0);
  const netFlow = monthIncomeOnly - monthExpense;
  const maxBar = Math.max(monthIncomeOnly, monthExpense, 1);

  const recentTx = flattenTransactions(temple).slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Primary Balance Summary Anchor */}
      <section className="rounded-2xl bg-gradient-to-br from-[#7d2e4c] via-[#9c4264] to-[#b4587a] p-5 text-white shadow-sm sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-medium text-white/85 sm:text-sm">
              รวมเงินคงเหลือทั้งสิ้น (แบบที่ 3) · {temple.settings.templeName} · {temple.settings.month} พ.ศ. {temple.settings.year}
              {periodClosed ? ' · ปิดเดือนแล้ว' : ''}
            </p>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-2">
              <span className="text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">
                {formatMoney(grandTotal)}
              </span>
              <span className="text-base font-medium text-white/85">บาท</span>
            </div>
            <p className="mt-1.5 text-xs text-white/85 sm:text-sm">
              ตัวอักษร: {thaiBahtText(grandTotal)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={periodClosed}
              onClick={() => onOpenTx('cash_income')}
              className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-[#7d2e4c] transition-transform hover:bg-[#fcf4f7] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-initial"
            >
              {periodClosed ? <Lock className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              บันทึกรายการด่วน
            </button>
            <button
              type="button"
              onClick={() => onNavigate('report')}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/20"
            >
              <FileText className="h-4 w-4" />
              ดูแบบที่ 3
            </button>
          </div>
        </div>

        {/* One-tap quick action bar */}
        <div className="mt-5 grid grid-cols-2 gap-2 border-t border-white/20 pt-4 sm:grid-cols-4">
          <button
            type="button"
            disabled={periodClosed}
            onClick={() => onOpenTx('cash_income')}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white/12 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/22 disabled:opacity-50 sm:text-sm"
          >
            <ArrowDownLeft className="h-4 w-4 shrink-0" />
            รับเงินสด
          </button>
          <button
            type="button"
            disabled={periodClosed}
            onClick={() => onOpenTx('cash_expense')}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white/12 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/22 disabled:opacity-50 sm:text-sm"
          >
            <ArrowUpRight className="h-4 w-4 shrink-0" />
            จ่ายเงินสด
          </button>
          <button
            type="button"
            disabled={periodClosed}
            onClick={() => onOpenTx('deposit_to_bank')}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white/12 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/22 disabled:opacity-50 sm:text-sm"
          >
            <Landmark className="h-4 w-4 shrink-0" />
            ฝากธนาคาร
          </button>
          <button
            type="button"
            disabled={periodClosed}
            onClick={() => onOpenTx('withdraw_from_bank')}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white/12 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/22 disabled:opacity-50 sm:text-sm"
          >
            <Repeat className="h-4 w-4 shrink-0" />
            ถอนธนาคาร
          </button>
        </div>
      </section>

      {/* Core KPI Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('cash')}
          className="group rounded-2xl border border-[#e7dde1] bg-white p-5 text-left transition-colors hover:border-[#c89caf] dark:border-[#36272e] dark:bg-[#20181c] dark:hover:border-[#6e4556]"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]">
            <span>เงินสดคงเหลือ (แบบที่ 1)</span>
            <Wallet className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#2f1c24] dark:text-white">
            {formatMoney(cashLedger.balance)}
          </div>
          <div className="mt-1 flex items-center gap-1 text-xs text-[#7d5e6b] dark:text-[#bfa3ae]">
            <span>{temple.cash.items.length} รายการ</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-[#7d2e4c] group-hover:underline dark:text-[#f6b8cd]">เปิดบัญชี</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('bank')}
          className="group rounded-2xl border border-[#e7dde1] bg-white p-5 text-left transition-colors hover:border-[#c89caf] dark:border-[#36272e] dark:bg-[#20181c] dark:hover:border-[#6e4556]"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]">
            <span>เงินฝากธนาคารรวม (แบบที่ 2)</span>
            <Building2 className="h-4 w-4 text-[#8e3b5b] dark:text-[#f3a8c1]" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#2f1c24] dark:text-white">
            {formatMoney(totalBankBalance)}
          </div>
          <div className="mt-1 flex items-center gap-1 text-xs text-[#7d5e6b] dark:text-[#bfa3ae]">
            <span>{temple.banks.length} บัญชี</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-[#7d2e4c] group-hover:underline dark:text-[#f6b8cd]">เปิดบัญชี</span>
          </div>
        </button>

        <div className="rounded-2xl border border-[#e7dde1] bg-white p-5 dark:border-[#36272e] dark:bg-[#20181c]">
          <div className="flex items-center justify-between text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]">
            <span>รายรับเดือนนี้ (ไม่รวมยกมา)</span>
            <ArrowDownLeft className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            +{formatMoney(monthIncomeOnly)}
          </div>
          <div className="mt-1 text-xs text-[#7d5e6b] dark:text-[#bfa3ae]">
            รวมรับทั้งเงินสดและธนาคาร
          </div>
        </div>

        <div className="rounded-2xl border border-[#e7dde1] bg-white p-5 dark:border-[#36272e] dark:bg-[#20181c]">
          <div className="flex items-center justify-between text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]">
            <span>รายจ่ายเดือนนี้</span>
            <ArrowUpRight className="h-4 w-4 text-rose-700 dark:text-rose-400" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-rose-700 dark:text-rose-400">
            -{formatMoney(monthExpense)}
          </div>
          <div className="mt-1 text-xs tabular-nums text-[#7d5e6b] dark:text-[#bfa3ae]">
            สุทธิ {netFlow >= 0 ? '+' : ''}
            {formatMoney(netFlow)} ฿
          </div>
        </div>
      </section>

      {/* Main 2-column split: Income vs Expense summary + Bank accounts + Recent */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Recent transactions */}
        <section className="rounded-2xl border border-[#e7dde1] bg-white lg:col-span-7 dark:border-[#36272e] dark:bg-[#20181c]">
          <div className="flex items-center justify-between border-b border-[#efe7ea] px-5 py-4 dark:border-[#34262d]">
            <h2 className="text-base font-bold text-[#2f1c24] dark:text-white">รายการล่าสุดประจำเดือน</h2>
            <button
              type="button"
              onClick={() => onNavigate('entry')}
              className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#8e3b5b] hover:underline dark:text-[#f3a8c1]"
            >
              ดูทั้งหมด
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {recentTx.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-sm text-[#6f5761] dark:text-[#cbb3bd]">
                ยังไม่มีรายการบันทึกในเดือน {temple.settings.month} พ.ศ. {temple.settings.year}
              </p>
              <button
                type="button"
                disabled={periodClosed}
                onClick={() => onOpenTx('cash_income')}
                className="mt-4 inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#8e3b5b] px-4 text-sm font-semibold text-white hover:bg-[#7d2e4c] disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                บันทึกแรกของเดือน
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#f2eaed] dark:divide-[#2e2127]">
              {recentTx.map((tx) => {
                const isInc = tx.type === 'income';
                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => onEditTx(tx)}
                    className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-[#fcf8fa] dark:hover:bg-[#271d22]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          isInc
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                        }`}
                      >
                        {isInc ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-[#2f1c24] dark:text-[#f9eff2]">
                          {tx.desc}
                        </div>
                        <div className="mt-0.5 text-xs text-[#6f5761] dark:text-[#cbb3bd]">
                          {tx.day} {THAI_MONTH_ABBR[tx.month] || tx.month} {tx.year}
                          <span className="mx-1.5">·</span>
                          {tx.sourceLabel}
                          {tx.receipt ? (
                            <>
                              <span className="mx-1.5">·</span>
                              ใบเสร็จ {tx.receipt}
                            </>
                          ) : null}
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
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Right column: Income/Expense ratio + Bank accounts */}
        <div className="space-y-6 lg:col-span-5">
          {/* Flow bar */}
          <section className="rounded-2xl border border-[#e7dde1] bg-white p-5 dark:border-[#36272e] dark:bg-[#20181c]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-[#2f1c24] dark:text-white">สรุปรับ-จ่ายเดือนนี้</h2>
              <button
                type="button"
                onClick={onClosePeriod}
                className="text-xs font-semibold text-[#8e3b5b] hover:underline dark:text-[#f3a8c1]"
              >
                ปิดเดือนและยกยอด
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-[#5c434d] dark:text-[#d8c1ca]">รายรับใหม่</span>
                  <span className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {formatMoney(monthIncomeOnly)} ฿
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#f3ebee] dark:bg-[#2e2227]">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                    style={{ width: `${Math.min(100, (monthIncomeOnly / maxBar) * 100)}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-[#5c434d] dark:text-[#d8c1ca]">รายจ่าย</span>
                  <span className="font-semibold tabular-nums text-rose-700 dark:text-rose-400">
                    {formatMoney(monthExpense)} ฿
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#f3ebee] dark:bg-[#2e2227]">
                  <div
                    className="h-full rounded-full bg-rose-600 transition-all duration-300"
                    style={{ width: `${Math.min(100, (monthExpense / maxBar) * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Bank accounts quick list */}
          <section className="rounded-2xl border border-[#e7dde1] bg-white dark:border-[#36272e] dark:bg-[#20181c]">
            <div className="flex items-center justify-between border-b border-[#efe7ea] px-5 py-3.5 dark:border-[#34262d]">
              <h2 className="text-base font-bold text-[#2f1c24] dark:text-white">บัญชีเงินฝากธนาคาร</h2>
              <button
                type="button"
                onClick={() => onNavigate('bank')}
                className="text-xs font-semibold text-[#8e3b5b] hover:underline dark:text-[#f3a8c1]"
              >
                จัดการบัญชี
              </button>
            </div>
            <div className="divide-y divide-[#f2eaed] dark:divide-[#2e2127]">
              {bankLedgers.map(({ bank, ledger }, i) => (
                <button
                  key={bank.id}
                  type="button"
                  onClick={() => onSelectBankAndOpenForm(bank.id)}
                  className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-[#fcf8fa] dark:hover:bg-[#271d22]"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[#2f1c24] dark:text-[#f9eff2]">
                      2.{i + 1} ธนาคาร{bank.name}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-[#6f5761] dark:text-[#cbb3bd]">
                      สาขา{bank.branch} · {bank.accountNo}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="text-sm font-bold tabular-nums text-[#2f1c24] dark:text-white">
                      {formatMoney(ledger.balance)} ฿
                    </span>
                    <ChevronRight className="h-4 w-4 text-[#a48893]" />
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
