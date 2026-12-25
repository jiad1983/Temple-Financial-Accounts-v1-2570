import { useState } from 'react';
import {
  FileDown,
  FileSpreadsheet,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Printer,
  Table2,
  Trash2,
  LayoutList,
} from 'lucide-react';
import type { BankAccount, TempleData, TransactionItem } from '../types/accounting';
import {
  buildLedgerRows,
  calculateLedger,
  exportTransactionsCsv,
  formatAccountingMoney,
  formatMoney,
  formatParenName,
  getDaysInThaiMonth,
  getLedgerPrintFontSizePt,
  getReportSigFontSizePt,
  THAI_MONTH_ABBR,
  thaiBahtText,
} from '../utils/accounting';
import { exportOfficialFormPdf, type PdfExportMode } from '../utils/pdfExport';

interface LedgerSheetProps {
  temple: TempleData;
  isCash: boolean;
  bankOverride?: BankAccount | null;
  hideToolbar?: boolean;
  periodClosed: boolean;
  onSelectBank?: (bankId: string) => void;
  onAddBank?: () => void;
  onEditBank?: (bank: BankAccount) => void;
  onDeleteBank?: (bankId: string) => void;
  onUpdateCarry?: (value: number) => void;
  onOpenTx?: (category: 'cash_income' | 'bank_income', bankId?: string) => void;
  onEditTx?: (src: 'cash' | 'bank', bankId: string, item: TransactionItem) => void;
  onDeleteTx?: (src: 'cash' | 'bank', bankId: string, item: TransactionItem) => void;
  onPrint?: () => void;
  onPrintAllBanks?: () => void;
  onNotify?: (msg: string, duration?: number) => void;
}

export function OfficialLedgerSheet({
  temple,
  isCash,
  bankOverride = null,
  hideToolbar = false,
  periodClosed,
  onSelectBank,
  onAddBank,
  onEditBank,
  onDeleteBank,
  onUpdateCarry,
  onOpenTx,
  onEditTx,
  onDeleteTx,
  onPrint,
  onPrintAllBanks,
  onNotify,
}: LedgerSheetProps) {
  const [mobileViewMode, setMobileViewMode] = useState<'paper' | 'cards'>('paper');
  const [pdfBusy, setPdfBusy] = useState<PdfExportMode | null>(null);
  const bank = bankOverride || temple.banks.find((b) => b.id === temple.selectedBankId) || temple.banks[0] || null;
  const carry = isCash ? Number(temple.cash.carryForward || 0) : Number(bank?.carryForward || 0);
  const items = isCash ? temple.cash.items : bank?.items || [];
  const ledger = calculateLedger(carry, items);
  const monthAbbr = THAI_MONTH_ABBR[temple.settings.month] || temple.settings.month;
  const daysInMonth = getDaysInThaiMonth(temple.settings.month, temple.settings.year);
  const rows = buildLedgerRows(carry, items, temple.settings.month, temple.settings.year);
  const printFontSizePt = getLedgerPrintFontSizePt(rows);
  const sigFontSizePt = printFontSizePt === 14 ? 16 : 14;

  const handleExportCsv = () => {
    const label = isCash ? 'แบบที่1-เงินสด' : `แบบที่2-ธ.${bank?.name || 'ธนาคาร'}`;
    const flattened = items.map((it) => ({
      ...it,
      source: (isCash ? 'cash' : 'bank') as 'cash' | 'bank',
      sourceLabel: isCash ? 'เงินสด' : `ธ.${bank?.name || ''}`,
      bankId: bank?.id || '',
    }));
    exportTransactionsCsv(temple, flattened, label);
  };

  const handleExportPdf = async (mode: PdfExportMode) => {
    if (pdfBusy) return;
    setPdfBusy(mode);
    try {
      await exportOfficialFormPdf(temple, mode, mode === 'bank_single' ? bank : null);
      onNotify?.('บันทึกไฟล์ PDF เรียบร้อยแล้ว', 3500);
    } catch {
      onNotify?.('ไม่สามารถสร้างไฟล์ PDF ได้ กรุณาลองอีกครั้งหรือสั่งพิมพ์หลัง Publish ครับ', 5000);
    } finally {
      setPdfBusy(null);
    }
  };

  return (
    <div>
      {!hideToolbar && (
        <div className="no-print mb-4 rounded-2xl border border-[#e7dde1] bg-white p-4 dark:border-[#36272e] dark:bg-[#20181c]">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {!isCash ? (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="เลือกบัญชีธนาคาร"
                  value={bank?.id || ''}
                  onChange={(e) => onSelectBank?.(e.target.value)}
                  className="min-h-[42px] max-w-full flex-1 rounded-xl border border-[#dfd2d7] bg-[#faf6f8] px-3 text-sm font-medium text-[#2f1c24] focus:border-[#8e3b5b] focus:outline-none dark:border-[#3e2e35] dark:bg-[#2a1f24] dark:text-[#f9eff2] sm:flex-initial"
                >
                  {temple.banks.length === 0 ? (
                    <option value="">ยังไม่มีบัญชีธนาคาร</option>
                  ) : (
                    temple.banks.map((b, i) => (
                      <option key={b.id} value={b.id}>
                        2.{i + 1} ธ.{b.name} · {b.accountName || temple.settings.templeName} ({b.accountNo})
                      </option>
                    ))
                  )}
                </select>
                {bank && onEditBank && (
                  <button
                    type="button"
                    onClick={() => onEditBank(bank)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-200"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    แก้ไขบัญชี
                  </button>
                )}
                {onAddBank && (
                  <button
                    type="button"
                    onClick={onAddBank}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#e6ced7] bg-[#fcf3f6] px-3 text-xs font-semibold text-[#7d2e4c] hover:bg-[#f7e5ec] dark:border-[#4c303c] dark:bg-[#2d1e25] dark:text-[#f4b3ca]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    เพิ่มบัญชี
                  </button>
                )}
                {temple.banks.length > 1 && bank && onDeleteBank && (
                  <button
                    type="button"
                    onClick={() => onDeleteBank(bank.id)}
                    aria-label="ลบบัญชีธนาคาร"
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-rose-200 bg-white px-2.5 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-900/50 dark:bg-[#261a20] dark:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ) : (
              <div>
                <h2 className="text-base font-bold text-[#7d2e4c] dark:text-[#f6b8cd]">
                  แบบที่ 1 บัญชีเงินสด
                </h2>
                <p className="text-xs text-[#6f5761] dark:text-[#cbb3bd]">
                  รายรับ-รายจ่ายเงินสด ประจำเดือน {temple.settings.month} พ.ศ. {temple.settings.year}
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#e5dce0] bg-[#faf6f8] px-3 text-xs font-medium text-[#5c3e4a] dark:border-[#3d2d34] dark:bg-[#2a1f24] dark:text-[#e5ccd6]">
                <span>ยอดยกมา:</span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  disabled={periodClosed || (!isCash && !bank)}
                  value={carry === 0 ? '' : carry}
                  onChange={(e) =>
                    onUpdateCarry?.(e.target.value === '' ? 0 : parseFloat(e.target.value) || 0)
                  }
                  placeholder="0.00"
                  className="w-24 rounded-lg border border-[#dfd2d7] bg-white px-2 py-1 text-right text-xs font-semibold tabular-nums text-[#2f1c24] disabled:opacity-60 dark:border-[#49363f] dark:bg-[#1e151a] dark:text-white"
                />
                <span>บาท</span>
                {periodClosed && <Lock className="h-3 w-3 text-amber-700 dark:text-amber-300" />}
              </div>

              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#e0d4d9] bg-white px-3 text-xs font-semibold text-[#4a2b37] hover:bg-[#f5edf0] dark:border-[#3d2d34] dark:bg-[#261c21] dark:text-[#eedce2]"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                ส่งออก CSV
              </button>

              {isCash ? (
                <>
                  <button
                    type="button"
                    disabled={pdfBusy !== null}
                    onClick={() => handleExportPdf('cash')}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-60 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-200"
                  >
                    {pdfBusy === 'cash' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <FileDown className="h-3.5 w-3.5" />
                    )}
                    {pdfBusy === 'cash' ? 'กำลังสร้าง PDF...' : 'บันทึก PDF'}
                  </button>
                  {onPrint && (
                    <button
                      type="button"
                      onClick={onPrint}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#2f1c24] px-3.5 text-xs font-semibold text-white hover:bg-[#462b36] dark:bg-[#f0d8e1] dark:text-[#23141a]"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      พิมพ์แบบที่ 1
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={pdfBusy !== null}
                    onClick={() => handleExportPdf('bank_single')}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-60 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-200"
                  >
                    {pdfBusy === 'bank_single' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <FileDown className="h-3.5 w-3.5" />
                    )}
                    {pdfBusy === 'bank_single' ? 'กำลังสร้าง PDF...' : 'บันทึก PDF'}
                  </button>
                  {temple.banks.length > 1 && (
                    <button
                      type="button"
                      disabled={pdfBusy !== null}
                      onClick={() => handleExportPdf('bank_all')}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60 dark:border-rose-700 dark:bg-rose-700"
                    >
                      {pdfBusy === 'bank_all' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <FileDown className="h-3.5 w-3.5" />
                      )}
                      {pdfBusy === 'bank_all' ? 'กำลังสร้าง PDF...' : `PDF ทุกบัญชี (${temple.banks.length})`}
                    </button>
                  )}
                  {onPrint && (
                    <button
                      type="button"
                      onClick={onPrint}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#2f1c24] px-3.5 text-xs font-semibold text-white hover:bg-[#462b36] dark:bg-[#f0d8e1] dark:text-[#23141a]"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      พิมพ์บัญชีนี้
                    </button>
                  )}
                  {onPrintAllBanks && temple.banks.length > 1 && (
                    <button
                      type="button"
                      onClick={onPrintAllBanks}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#8e3b5b] px-3.5 text-xs font-semibold text-white hover:bg-[#7d2e4c] dark:bg-[#b4587a]"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      พิมพ์ทุกบัญชี ({temple.banks.length})
                    </button>
                  )}
                </>
              )}

              {onOpenTx && (
                <button
                  type="button"
                  disabled={periodClosed}
                  onClick={() => onOpenTx(isCash ? 'cash_income' : 'bank_income', bank?.id)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#8e3b5b] px-3.5 text-xs font-semibold text-white hover:bg-[#7d2e4c] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#b4587a]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  ลงรายการ
                </button>
              )}
            </div>
          </div>

          {/* Mobile view switch */}
          <div className="mt-3 flex items-center justify-between border-t border-[#efe7ea] pt-3 dark:border-[#34262d] sm:hidden">
            <span className="text-xs text-[#6f5761] dark:text-[#cbb3bd]">มุมมองบนมือถือ</span>
            <div className="inline-flex rounded-lg bg-[#f3ebee] p-0.5 dark:bg-[#2c2026]">
              <button
                type="button"
                onClick={() => setMobileViewMode('cards')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold ${
                  mobileViewMode === 'cards'
                    ? 'bg-white text-[#7d2e4c] shadow-sm dark:bg-[#3d2b33] dark:text-white'
                    : 'text-[#6f5761] dark:text-[#bfa3ae]'
                }`}
              >
                <LayoutList className="h-3.5 w-3.5" />
                การ์ดอ่านง่าย
              </button>
              <button
                type="button"
                onClick={() => setMobileViewMode('paper')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold ${
                  mobileViewMode === 'paper'
                    ? 'bg-white text-[#7d2e4c] shadow-sm dark:bg-[#3d2b33] dark:text-white'
                    : 'text-[#6f5761] dark:text-[#bfa3ae]'
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                ตารางกระดาษ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile card list (hidden on print & sm+) */}
      {!hideToolbar && mobileViewMode === 'cards' && (
        <div className="no-print space-y-2.5 sm:hidden">
          <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[#e7dde1] bg-white p-3 text-center dark:border-[#36272e] dark:bg-[#20181c]">
            <div>
              <div className="text-[11px] text-[#6f5761] dark:text-[#cbb3bd]">รวมรับ+ยกมา</div>
              <div className="mt-0.5 text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {formatMoney(ledger.totalIncome)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#6f5761] dark:text-[#cbb3bd]">รวมรายจ่าย</div>
              <div className="mt-0.5 text-sm font-bold tabular-nums text-rose-700 dark:text-rose-400">
                {formatMoney(ledger.totalExpense)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#6f5761] dark:text-[#cbb3bd]">คงเหลือยกไป</div>
              <div className="mt-0.5 text-sm font-bold tabular-nums text-[#7d2e4c] dark:text-[#f6b8cd]">
                {formatMoney(ledger.balance)}
              </div>
            </div>
          </div>

          {rows.map((r, idx) => (
            <div
              key={`${idx}-${r.day}`}
              className="rounded-2xl border border-[#e7dde1] bg-white p-3.5 dark:border-[#36272e] dark:bg-[#20181c]"
            >
              <div className="mb-2 flex items-center justify-between text-xs text-[#6f5761] dark:text-[#cbb3bd]">
                <span className="font-semibold tabular-nums">
                  {r.day} {THAI_MONTH_ABBR[r.month] || monthAbbr} {r.year}
                </span>
                <span className="tabular-nums">
                  คงเหลือ <strong className="text-[#2f1c24] dark:text-white">{formatMoney(r.balance)}</strong> ฿
                </span>
              </div>

              {r.income && (
                <div className="flex items-start justify-between gap-2 py-1">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#2f1c24] dark:text-[#f9eff2]">{r.income.desc}</div>
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                      {r.isCarry ? 'ยอดยกมา' : `รายรับ${r.income.receipt ? ` · ใบเสร็จ ${r.income.receipt}` : ''}`}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <span className="text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                      +{formatMoney(r.income.amount)}
                    </span>
                    {!r.isCarry && !periodClosed && onEditTx && onDeleteTx && (
                      <>
                        <button
                          type="button"
                          onClick={() => onEditTx(isCash ? 'cash' : 'bank', bank?.id || '', r.income!)}
                          aria-label="แก้ไขรายรับ"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950/40"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTx(isCash ? 'cash' : 'bank', bank?.id || '', r.income!)}
                          aria-label="ลบรายรับ"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}

              {r.expense && (
                <div className="mt-1 flex items-start justify-between gap-2 border-t border-[#f3ecee] pt-2 dark:border-[#302228]">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#2f1c24] dark:text-[#f9eff2]">{r.expense.desc}</div>
                    <div className="text-[11px] text-rose-700 dark:text-rose-400">
                      รายจ่าย{r.expense.receipt ? ` · ใบเสร็จ ${r.expense.receipt}` : ''}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <span className="text-sm font-bold tabular-nums text-rose-700 dark:text-rose-400">
                      -{formatMoney(r.expense.amount)}
                    </span>
                    {!periodClosed && onEditTx && onDeleteTx && (
                      <>
                        <button
                          type="button"
                          onClick={() => onEditTx(isCash ? 'cash' : 'bank', bank?.id || '', r.expense!)}
                          aria-label="แก้ไขรายจ่าย"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950/40"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTx(isCash ? 'cash' : 'bank', bank?.id || '', r.expense!)}
                          aria-label="ลบรายจ่าย"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Official paper sheet (always visible on sm+ and print) */}
      <div
        className={`sheet-scroll-wrap overflow-x-auto pb-2 ${
          !hideToolbar && mobileViewMode === 'cards' ? 'hidden sm:block print:block' : 'block'
        }`}
      >
        <div
          className={`sheet-paper sheet-landscape thai-official-font min-w-[780px] print:min-w-0 ${
            rows.length >= 18 && rows.length <= 21 ? 'compact-fit-21' : ''
          }`}
        >
          <div className="mb-2 flex justify-end">
            <span className="sheet-badge">
              {isCash ? 'แบบที่ 1 เงินสด' : 'แบบที่ 2 เงินฝากธนาคาร'}
            </span>
          </div>

          <div className="sheet-header-block">
            <h2>
              {isCash
                ? 'บัญชีรายรับ - บัญชีรายจ่าย (เงินสด)'
                : 'บัญชีรายรับ - บัญชีรายจ่าย (เงินฝากธนาคาร)'}
            </h2>
            <div className="sheet-header-line">
              {temple.settings.templeName} {temple.settings.templeAddress}
            </div>
            <div className="sheet-header-line is-regular">
              ประจำเดือน {temple.settings.month} พ.ศ. {temple.settings.year}
            </div>
            <div className="sheet-header-line is-regular">
              (ตั้งแต่วันที่ 1 เดือน {temple.settings.month} พ.ศ. {temple.settings.year} ถึง วันที่{' '}
              {daysInMonth} เดือน {temple.settings.month} พ.ศ. {temple.settings.year})
            </div>
            {!isCash && bank && (
              <div className="sheet-header-line is-regular">
                ชื่อบัญชี {(bank.accountName || temple.settings.templeName || '-').trim() || '-'}
                {'\u00A0\u00A0'}ธนาคาร {(bank.name || '-').trim().replace(/^ธนาคาร\s*/, '') || '-'}
                {'\u00A0\u00A0'}สาขา {(bank.branch || '-').trim().replace(/^สาขา\s*/, '') || '-'}
                {'\u00A0\u00A0'}เลขที่บัญชี {(bank.accountNo || '-').trim() || '-'}
              </div>
            )}
          </div>

          <div className="w-full overflow-x-auto print:overflow-visible">
            <table className={`official-table print-font-${printFontSizePt} ${!hideToolbar ? 'has-action-col' : ''}`}>
              <colgroup>
                <col className="col-month" />
                <col className="col-day" />
                <col className="col-desc-fixed" />
                <col className="col-receipt" />
                <col className="col-amount" />
                <col className="col-month" />
                <col className="col-day" />
                <col className="col-desc-fixed" />
                <col className="col-receipt" />
                <col className="col-amount" />
                <col className="col-balance" />
                {!hideToolbar && <col className="no-print col-actions" />}
              </colgroup>
              <thead>
                <tr>
                  <th colSpan={2} className="col-fit text-center">พ.ศ. {temple.settings.year}</th>
                  <th rowSpan={2} className="col-desc text-center">รายการรับ</th>
                  <th rowSpan={2} className="col-fit text-center">ใบเสร็จ<br />เลขที่</th>
                  <th rowSpan={2} className="col-fit text-center">จำนวนเงิน</th>
                  <th colSpan={2} className="col-fit text-center">พ.ศ. {temple.settings.year}</th>
                  <th rowSpan={2} className="col-desc text-center">รายการจ่าย</th>
                  <th rowSpan={2} className="col-fit text-center">ใบเสร็จ<br />เลขที่</th>
                  <th rowSpan={2} className="col-fit text-center">จำนวนเงิน</th>
                  <th rowSpan={2} className="col-fit text-center">เงินคงเหลือ</th>
                  {!hideToolbar && (
                    <th rowSpan={2} className="no-print col-fit text-center">จัดการรับ / จ่าย</th>
                  )}
                </tr>
                <tr>
                  <th className="col-fit text-center">เดือน</th>
                  <th className="col-fit text-center">วันที่</th>
                  <th className="col-fit text-center">เดือน</th>
                  <th className="col-fit text-center">วันที่</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, idx) => {
                  const abbr = THAI_MONTH_ABBR[r.month] || monthAbbr;
                  const inc = r.income;
                  const exp = r.expense;
                  const shouldBreakAfter20 = rows.length > 21 && idx === 19;
                  return (
                    <tr
                      key={`${idx}-${r.day}`}
                      className={shouldBreakAfter20 ? 'break-after-ledger-row' : undefined}
                    >
                      <td className="col-fit text-center tabular-nums">{abbr}</td>
                      <td className="col-fit text-center tabular-nums">{r.day}</td>
                      <td className="col-desc">{inc ? inc.desc : ''}</td>
                      <td className="col-receipt text-center">{inc && inc.receipt?.trim() ? inc.receipt : '-'}</td>
                      <td className="col-fit text-right tabular-nums">
                        {inc ? formatAccountingMoney(inc.amount) : '-'}
                      </td>
                      <td className="col-fit text-center tabular-nums">{abbr}</td>
                      <td className="col-fit text-center tabular-nums">{r.day}</td>
                      <td className="col-desc">{exp ? exp.desc : ''}</td>
                      <td className="col-receipt text-center">{exp && exp.receipt?.trim() ? exp.receipt : '-'}</td>
                      <td className="col-fit text-right tabular-nums">
                        {exp ? formatAccountingMoney(exp.amount) : '-'}
                      </td>
                      <td className="col-fit text-right font-bold tabular-nums">
                        {formatAccountingMoney(r.balance)}
                      </td>
                      {!hideToolbar && (
                        <td className="no-print text-center">
                          {!r.isCarry && inc && !periodClosed && onEditTx && onDeleteTx && (
                            <span className="m-0.5 inline-flex items-center gap-0.5 rounded border border-emerald-200 bg-emerald-50 px-1 py-0.5">
                              <span className="text-[11px] font-bold text-emerald-800">รับ</span>
                              <button
                                type="button"
                                title="แก้ไขรายรับ"
                                onClick={() => onEditTx(isCash ? 'cash' : 'bank', bank?.id || '', inc)}
                                className="cursor-pointer p-0.5 text-amber-700 hover:text-amber-900"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                title="ลบรายรับ"
                                onClick={() => onDeleteTx(isCash ? 'cash' : 'bank', bank?.id || '', inc)}
                                className="cursor-pointer p-0.5 text-rose-600 hover:text-rose-800"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </span>
                          )}
                          {!r.isCarry && exp && !periodClosed && onEditTx && onDeleteTx && (
                            <span className="m-0.5 inline-flex items-center gap-0.5 rounded border border-rose-200 bg-rose-50 px-1 py-0.5">
                              <span className="text-[11px] font-bold text-rose-800">จ่าย</span>
                              <button
                                type="button"
                                title="แก้ไขรายจ่าย"
                                onClick={() => onEditTx(isCash ? 'cash' : 'bank', bank?.id || '', exp)}
                                className="cursor-pointer p-0.5 text-amber-700 hover:text-amber-900"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                title="ลบรายจ่าย"
                                onClick={() => onDeleteTx(isCash ? 'cash' : 'bank', bank?.id || '', exp)}
                                className="cursor-pointer p-0.5 text-rose-600 hover:text-rose-800"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}

                <tr className="summary-row-no-left-bottom font-bold">
                  <td colSpan={4} className="summary-label-cell text-right">รวมรายรับ</td>
                  <td className="summary-amount-cell double-bottom text-right whitespace-nowrap tabular-nums">
                    {formatAccountingMoney(ledger.totalIncome)}
                  </td>
                  <td colSpan={4} className="summary-label-cell text-right">รวมรายจ่าย</td>
                  <td className="summary-amount-cell double-bottom text-right whitespace-nowrap tabular-nums">
                    {formatAccountingMoney(ledger.totalExpense)}
                  </td>
                  <td className="summary-amount-cell double-bottom text-right whitespace-nowrap tabular-nums">
                    {formatAccountingMoney(ledger.balance)}
                  </td>
                  {!hideToolbar && <td className="no-print summary-trailing-cell" />}
                </tr>
                <tr className="summary-row-no-left-bottom font-bold">
                  <td colSpan={10} className="carry-label-cell text-right">ยอดคงเหลือยกไป</td>
                  <td className="carry-amount-cell double-bottom text-right whitespace-nowrap tabular-nums">
                    {formatAccountingMoney(ledger.balance)}
                  </td>
                  {!hideToolbar && <td className="no-print summary-trailing-cell" />}
                </tr>
              </tbody>
            </table>
          </div>

          <div className="sig-footer-keep">
            <div className={`sig-grid sig-font-${sigFontSizePt}`}>
              <div className="sig-preparer">
                <p className="sig-line">ลงชื่อ.................................................ผู้จัดทำบัญชี</p>
                <div className="sig-name">{formatParenName(temple.settings.preparerName)}</div>
                <div className="sig-role">{temple.settings.preparerRole}</div>
              </div>
              <div className="sig-abbot">
                <p className="sig-check">ตรวจถูกต้องแล้ว</p>
                <div className="sig-abbot-space" aria-hidden="true" />
                <div className="sig-name">{formatParenName(temple.settings.abbotName)}</div>
                <div className="sig-role">{temple.settings.abbotRole}</div>
              </div>
            </div>

            <div className="sheet-note-below-sig">
              <span className="font-bold">หมายเหตุ:</span> กำหนดให้รายงาน 1 ตาราง เท่ากับ 1 เดือน
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ReportSheetProps {
  temple: TempleData;
  onPrint: () => void;
  onNotify?: (msg: string, duration?: number) => void;
}

export function OfficialReportSheet({ temple, onPrint, onNotify }: ReportSheetProps) {
  const [pdfBusy, setPdfBusy] = useState(false);
  const cashLedger = calculateLedger(temple.cash.carryForward, temple.cash.items);
  const bankLedgers = temple.banks.map((bank) => ({
    bank,
    ledger: calculateLedger(bank.carryForward, bank.items),
  }));
  const totalBankBalance = bankLedgers.reduce((sum, e) => sum + e.ledger.balance, 0);
  const grandTotal = cashLedger.balance + totalBankBalance;
  const daysInMonth = getDaysInThaiMonth(temple.settings.month, temple.settings.year);
  const sigFontSizePt = getReportSigFontSizePt(temple.banks.length);

  const handleExportPdf = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    try {
      await exportOfficialFormPdf(temple, 'report');
      onNotify?.('บันทึกไฟล์ PDF แบบที่ 3 เรียบร้อยแล้ว', 3500);
    } catch {
      onNotify?.('ไม่สามารถสร้างไฟล์ PDF ได้ กรุณาลองอีกครั้งหรือสั่งพิมพ์หลัง Publish ครับ', 5000);
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <div>
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e7dde1] bg-white p-4 dark:border-[#36272e] dark:bg-[#20181c]">
        <div>
          <h2 className="text-base font-bold text-[#7d2e4c] dark:text-[#f6b8cd]">
            แบบที่ 3 รายงานเงินคงเหลือของวัด
          </h2>
          <p className="text-xs text-[#6f5761] dark:text-[#cbb3bd]">
            ณ วันที่ {daysInMonth} {temple.settings.month} พ.ศ. {temple.settings.year} · รวมทั้งสิ้น{' '}
            <strong className="tabular-nums">{formatMoney(grandTotal)}</strong> บาท
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={pdfBusy}
            onClick={handleExportPdf}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-60 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-200"
          >
            {pdfBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
            {pdfBusy ? 'กำลังสร้าง PDF...' : 'บันทึก PDF'}
          </button>
          <button
            type="button"
            onClick={onPrint}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#2f1c24] px-4 text-xs font-semibold text-white hover:bg-[#462b36] dark:bg-[#f0d8e1] dark:text-[#23141a]"
          >
            <Printer className="h-4 w-4" />
            พิมพ์แบบที่ 3 (A4 แนวตั้ง)
          </button>
        </div>
      </div>

      <div className="sheet-scroll-wrap overflow-x-auto pb-2">
        <div className="sheet-paper sheet-portrait sheet-portrait-page thai-official-font min-w-[600px] print:min-w-0">
          <div className="mb-3.5 flex justify-end">
            <span className="sheet-badge">แบบที่ 3 รายงานเงินคงเหลือ</span>
          </div>

          <div className="sheet-header-block mb-6">
            <h2>รายงานเงินคงเหลือของวัด</h2>
            <div className="sheet-header-line">
              {temple.settings.templeName} {temple.settings.templeAddress}
            </div>
            <div className="sheet-header-line is-regular">
              ณ วันที่ {daysInMonth} เดือน {temple.settings.month} พ.ศ. {temple.settings.year} (ณ วันสุดท้ายของเดือน)
            </div>
            <div className="sheet-header-line is-regular">
              ----------------------------------------
            </div>
          </div>

          <div className={`report-body-font-${sigFontSizePt}`}>
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold">1. เงินสด / เช็ค</span>
              <span className="tabular-nums">
                จำนวน{' '}
                <strong className="inline-block min-w-[120px] text-right">
                  {formatMoney(cashLedger.balance)}
                </strong>{' '}
                บาท
              </span>
            </div>

            <div className="mb-1.5 font-bold">2. เงินฝากธนาคาร</div>
            {bankLedgers.map(({ bank, ledger }, idx) => (
              <div key={bank.id} className="mb-2 pl-7">
                <div>
                  2.{idx + 1} ธนาคาร{bank.name} สาขา{bank.branch}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>เลขที่บัญชี {bank.accountNo}</span>
                  <span className="tabular-nums">
                    จำนวน{' '}
                    <strong className="inline-block min-w-[120px] text-right">
                      {formatMoney(ledger.balance)}
                    </strong>{' '}
                    บาท
                  </span>
                </div>
              </div>
            ))}

            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 font-bold">
              <span>3. รวมทั้งสิ้น</span>
              <span className="tabular-nums">
                จำนวน{' '}
                <strong className="inline-block min-w-[120px] text-right">
                  {formatMoney(grandTotal)}
                </strong>{' '}
                บาท
              </span>
            </div>

            <div className="mt-2.5 text-center font-bold">
              ตัวอักษร ({thaiBahtText(grandTotal)})
            </div>
          </div>

          <div className="sig-footer-keep">
            <div className={`mt-10 flex flex-col items-end gap-14 text-center print:mt-5 print:gap-11 sig-font-${sigFontSizePt}`}>
              <div className="sig-report-block">
                <p className="sig-line">ลงชื่อ.................................................ผู้จัดทำบัญชี</p>
                <div className="sig-name">{formatParenName(temple.settings.preparerName)}</div>
                <div className="sig-role">{temple.settings.preparerRole}</div>
              </div>
              <div className="sig-report-block">
                <p className="sig-line">ลงชื่อ.................................................ผู้รับรอง</p>
                <div className="sig-name">{formatParenName(temple.settings.abbotName)}</div>
                <div className="sig-role">{temple.settings.abbotRole}</div>
              </div>
            </div>

            <div className="mt-9 flex items-start gap-2 text-[15px] leading-relaxed print:mt-4 print:text-[12.5pt]">
              <div className="shrink-0 font-bold whitespace-nowrap">หมายเหตุ :</div>
              <div className="font-normal">
                <div>1. รายงานเฉพาะส่วนที่เป็นเงินสดของวัด / เช็คในนามชื่อวัด / บัญชีเงินฝากธนาคารชื่อวัด</div>
                <div>2. รายงานทุกบัญชีที่ชื่อบัญชีเป็นชื่อวัด</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
