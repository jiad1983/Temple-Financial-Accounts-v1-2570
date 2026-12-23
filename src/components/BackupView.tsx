import { useRef } from 'react';
import {
  Download,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AccountingStore, BackupSnapshot, TempleData } from '../types/accounting';
import {
  downloadTextFile,
  estimateUtf8Bytes,
  exportTransactionsCsv,
  flattenTransactions,
  formatMoney,
  MAX_SNAPSHOTS_PER_TEMPLE,
  WORKSPACE_LIMIT_BYTES,
  WORKSPACE_WARN_BYTES,
} from '../utils/accounting';

interface BackupViewProps {
  store: AccountingStore;
  temple: TempleData;
  onCreateSnapshot: () => void;
  onRestoreSnapshot: (snapshot: BackupSnapshot) => void;
  onDeleteSnapshot: (snapshotId: string) => void;
  onImportJson: (rawText: string) => void;
}

export function BackupView({
  store,
  temple,
  onCreateSnapshot,
  onRestoreSnapshot,
  onDeleteSnapshot,
  onImportJson,
}: BackupViewProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const backups = temple.backups || [];
  const usedBytes = estimateUtf8Bytes(JSON.stringify(store)) + 2048;
  const usedKb = Math.max(1, Math.round(usedBytes / 1024));
  const limitKb = Math.round(WORKSPACE_LIMIT_BYTES / 1024);
  const isNearLimit = usedBytes >= WORKSPACE_WARN_BYTES;
  const isOverLimit = usedBytes > WORKSPACE_LIMIT_BYTES;

  const handleExportTempleJson = () => {
    downloadTextFile(
      `${temple.settings.templeName}-backup-${temple.settings.year}-${temple.settings.month}.json`,
      JSON.stringify({ exportedAt: new Date().toISOString(), temple }, null, 2),
      'application/json'
    );
  };

  const handleExportAllJson = () => {
    downloadTextFile(
      `temple-accounting-all-temples-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify({ exportedAt: new Date().toISOString(), store }, null, 2),
      'application/json'
    );
  };

  const handleExportCsv = () => {
    exportTransactionsCsv(temple, flattenTransactions(temple), 'รวมทุกบัญชี');
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Export / Import */}
      <section className="rounded-2xl border border-[#e7dde1] bg-white p-5 lg:col-span-5 dark:border-[#36272e] dark:bg-[#20181c]">
        <h2 className="text-base font-bold text-[#2f1c24] dark:text-white">
          สำรองและส่งออกข้อมูล
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-[#6f5761] dark:text-[#cbb3bd]">
          ข้อมูลทั้งหมดซิงก์ขึ้นระบบคลาวด์อัตโนมัติเมื่อออนไลน์ แนะนำให้ดาวน์โหลดไฟล์สำรอง (.json) เก็บไว้เป็นประจำทุกเดือนเพื่อความปลอดภัยอีกชั้น
        </p>

        <div className="mt-5 space-y-2.5">
          <button
            type="button"
            onClick={handleExportTempleJson}
            className="flex min-h-[46px] w-full items-center justify-between rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-4 text-sm font-semibold text-[#2f1c24] transition-colors hover:bg-[#f2e8ec] dark:border-[#3d2d34] dark:bg-[#2a1f24] dark:text-[#f9eff2] dark:hover:bg-[#35272d]"
          >
            <span className="flex items-center gap-2.5">
              <Download className="h-4 w-4 text-[#8e3b5b] dark:text-[#f3a8c1]" />
              สำรองเฉพาะ{temple.settings.templeName} (.json)
            </span>
          </button>

          {store.temples.length > 1 && (
            <button
              type="button"
              onClick={handleExportAllJson}
              className="flex min-h-[46px] w-full items-center justify-between rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-4 text-sm font-semibold text-[#2f1c24] transition-colors hover:bg-[#f2e8ec] dark:border-[#3d2d34] dark:bg-[#2a1f24] dark:text-[#f9eff2] dark:hover:bg-[#35272d]"
            >
              <span className="flex items-center gap-2.5">
                <Download className="h-4 w-4 text-[#8e3b5b] dark:text-[#f3a8c1]" />
                สำรองทั้งหมดทุกวัด ({store.temples.length} วัด)
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            className="flex min-h-[46px] w-full items-center justify-between rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-4 text-sm font-semibold text-[#2f1c24] transition-colors hover:bg-[#f2e8ec] dark:border-[#3d2d34] dark:bg-[#2a1f24] dark:text-[#f9eff2] dark:hover:bg-[#35272d]"
          >
            <span className="flex items-center gap-2.5">
              <FileSpreadsheet className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              ส่งออก Excel / CSV เดือน{temple.settings.month}
            </span>
          </button>

          <div className="border-t border-[#efe7ea] pt-3 dark:border-[#34262d]">
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  onImportJson(String(reader.result || ''));
                  e.target.value = '';
                };
                reader.readAsText(file);
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#c9a8b5] bg-white px-4 text-sm font-semibold text-[#7d2e4c] transition-colors hover:bg-[#fcf3f6] dark:border-[#5e3d4b] dark:bg-[#24191e] dark:text-[#f6b8cd] dark:hover:bg-[#312229]"
            >
              <Upload className="h-4 w-4" />
              นำเข้าไฟล์สำรอง (.json)
            </button>
          </div>
        </div>
      </section>

      {/* Monthly snapshots */}
      <section className="rounded-2xl border border-[#e7dde1] bg-white p-5 lg:col-span-7 dark:border-[#36272e] dark:bg-[#20181c]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#efe7ea] pb-4 dark:border-[#34262d]">
          <div>
            <h2 className="text-base font-bold text-[#2f1c24] dark:text-white">
              จุดสำรองรายเดือน (Snapshots)
            </h2>
            <p className="text-xs text-[#6f5761] dark:text-[#cbb3bd]">
              บันทึกสถานะบัญชีเดือนปัจจุบันพร้อมรหัสตรวจสอบ SHA-256 (เก็บสูงสุด {MAX_SNAPSHOTS_PER_TEMPLE} จุดล่าสุด)
            </p>
            <p
              className={`mt-1 text-[11px] font-medium tabular-nums ${
                isOverLimit
                  ? 'text-rose-700 dark:text-rose-300'
                  : isNearLimit
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-[#7d5e6b] dark:text-[#bfa3ae]'
              }`}
            >
              พื้นที่ข้อมูลคลาวด์โดยประมาณ: {usedKb.toLocaleString('th-TH')} / {limitKb.toLocaleString('th-TH')} KB
              {isOverLimit
                ? ' · เกินขีดจำกัด กรุณาลบ Snapshot เก่าหรือสำรองเป็นไฟล์ .json'
                : isNearLimit
                  ? ' · ใกล้เต็ม แนะนำดาวน์โหลดไฟล์ .json และลบ Snapshot เก่า'
                  : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onCreateSnapshot}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800 dark:bg-emerald-600"
          >
            <Plus className="h-4 w-4" />
            สำรองเดือนนี้
          </button>
        </div>

        {backups.length === 0 ? (
          <div className="py-12 text-center text-sm text-[#6f5761] dark:text-[#cbb3bd]">
            ยังไม่มี Snapshot สำรองข้อมูลรายเดือน กดปุ่ม &ldquo;สำรองเดือนนี้&rdquo; เพื่อสร้างจุดบันทึกแรก
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            {backups.map((bk) => (
              <div
                key={bk.id}
                className="flex flex-col gap-3 rounded-xl border border-[#ece3e7] bg-[#faf6f8] p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-[#3a2b32] dark:bg-[#2a1f24]"
              >
                <div className="min-w-0 text-xs">
                  <div className="text-sm font-bold text-[#7d2e4c] dark:text-[#f6b8cd]">
                    {bk.month} พ.ศ. {bk.year} · {bk.backupType}
                  </div>
                  <div className="mt-0.5 text-[#4f3842] dark:text-[#e2ccd5]">
                    ยอดรวม <strong className="tabular-nums">{formatMoney(bk.summary?.grandTotal || 0)} บาท</strong>
                    <span className="mx-1.5">·</span>
                    {bk.summary?.txCount ?? 0} รายการ
                    <span className="mx-1.5">·</span>
                    {bk.createdAt}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-[#7d5e6b] dark:text-[#bfa3ae]">
                    SHA-256: {String(bk.checksum || '').slice(0, 20)}…
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onRestoreSnapshot(bk)}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#dfd2d7] bg-white px-3 text-xs font-semibold text-[#2f1c24] hover:bg-[#f2e8ec] dark:border-[#49363f] dark:bg-[#20181c] dark:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    กู้คืน
                  </button>
                  <button
                    type="button"
                    aria-label="ลบ Snapshot"
                    onClick={() => onDeleteSnapshot(bk.id)}
                    className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-rose-200 bg-white px-2.5 text-rose-700 hover:bg-rose-50 dark:border-rose-900/50 dark:bg-[#20181c] dark:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
