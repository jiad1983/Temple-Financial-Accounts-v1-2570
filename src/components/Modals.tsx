import { useEffect, useRef, useState } from 'react';
import { Code2, X } from 'lucide-react';
import type { BankAccount, ConfirmState, DeveloperInfo } from '../types/accounting';
import { THAI_BANKS } from '../utils/accounting';

interface BankModalProps {
  open: boolean;
  editingBank: BankAccount | null;
  defaultAccountName: string;
  onClose: () => void;
  onSave: (data: {
    name: string;
    accountName: string;
    branch: string;
    accountNo: string;
    carryForward: number;
  }) => void;
}

export function BankModal({
  open,
  editingBank,
  defaultAccountName,
  onClose,
  onSave,
}: BankModalProps) {
  const [name, setName] = useState<string>('กรุงไทย');
  const [customName, setCustomName] = useState('');
  const [accountName, setAccountName] = useState('');
  const [branch, setBranch] = useState('');
  const [accountNo, setAccountNo] = useState('');
  const [carryForward, setCarryForward] = useState('0');
  const wasOpenRef = useRef(false);

  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    if (!justOpened) return;
    if (editingBank) {
      const isStd = (THAI_BANKS as readonly string[]).includes(editingBank.name);
      setName(isStd ? editingBank.name : 'อื่นๆ');
      setCustomName(isStd ? '' : editingBank.name);
      setAccountName(editingBank.accountName || defaultAccountName);
      setBranch(editingBank.branch === '-' ? '' : editingBank.branch || '');
      setAccountNo(editingBank.accountNo || '');
      setCarryForward(String(editingBank.carryForward ?? 0));
    } else {
      setName('กรุงไทย');
      setCustomName('');
      setAccountName(defaultAccountName);
      setBranch('');
      setAccountNo('');
      setCarryForward('0');
    }
  }, [open, editingBank, defaultAccountName]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedName = name === 'อื่นๆ' ? customName.trim() : name;
    if (!resolvedName || !accountNo.trim()) return;
    onSave({
      name: resolvedName,
      accountName: accountName.trim() || defaultAccountName,
      branch: branch.trim() || '-',
      accountNo: accountNo.trim(),
      carryForward: parseFloat(carryForward) || 0,
    });
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 text-[#2f1c24] shadow-2xl dark:bg-[#20181c] dark:text-[#f9eff2] sm:max-w-md sm:rounded-2xl"
      >
        <div className="mb-4 flex items-center justify-between border-b border-[#ece3e7] pb-3 dark:border-[#382930]">
          <h3 className="text-base font-bold text-[#7d2e4c] dark:text-[#f6b8cd]">
            {editingBank ? 'แก้ไขบัญชีธนาคาร' : 'เพิ่มบัญชีธนาคาร'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#6f5761] hover:bg-[#f5edf0] dark:text-[#cbb3bd] dark:hover:bg-[#312329]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label htmlFor="bk-name" className="mb-1 block text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]">
              ชื่อธนาคาร
            </label>
            <select
              id="bk-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
            >
              {THAI_BANKS.map((bn) => (
                <option key={bn} value={bn}>
                  ธนาคาร{bn}
                </option>
              ))}
              <option value="อื่นๆ">อื่นๆ (ระบุเอง)</option>
            </select>
          </div>

          {name === 'อื่นๆ' && (
            <div>
              <label htmlFor="bk-custom" className="mb-1 block text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]">
                ระบุชื่อธนาคาร
              </label>
              <input
                id="bk-custom"
                type="text"
                required
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="เช่น เกียรตินาคินภัทร"
                className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
              />
            </div>
          )}

          <div>
            <label htmlFor="bk-acc-name" className="mb-1 block text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]">
              ชื่อบัญชี
            </label>
            <input
              id="bk-acc-name"
              type="text"
              required
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              placeholder="เช่น วัดตัวอย่าง หรือ กองทุนบำรุงวัด"
              className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
            />
          </div>

          <div>
            <label htmlFor="bk-branch" className="mb-1 block text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]">
              สาขา
            </label>
            <input
              id="bk-branch"
              type="text"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              placeholder="เช่น ศีขรภูมิ"
              className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
            />
          </div>

          <div>
            <label htmlFor="bk-no" className="mb-1 block text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]">
              เลขที่บัญชี
            </label>
            <input
              id="bk-no"
              type="text"
              required
              value={accountNo}
              onChange={(e) => setAccountNo(e.target.value)}
              placeholder="เช่น 000-0-00000-0"
              className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-sm tabular-nums focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
            />
          </div>

          <div>
            <label htmlFor="bk-carry" className="mb-1 block text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]">
              ยอดยกมาต้นเดือน (บาท)
            </label>
            <input
              id="bk-carry"
              type="number"
              inputMode="decimal"
              step="0.01"
              value={carryForward}
              onChange={(e) => setCarryForward(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-right text-sm tabular-nums focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
            />
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-[#e0d4d9] px-4 text-sm font-medium text-[#4f3440] hover:bg-[#f5edf0] dark:border-[#3d2d34] dark:text-[#ead7df] dark:hover:bg-[#312329]"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            className="min-h-[44px] rounded-xl bg-[#8e3b5b] px-5 text-sm font-semibold text-white hover:bg-[#7d2e4c] dark:bg-[#b4587a]"
          >
            {editingBank ? 'บันทึกการแก้ไข' : 'บันทึกบัญชี'}
          </button>
        </div>
      </form>
    </div>
  );
}

interface TempleModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (name: string, address: string) => void;
}

export function TempleModal({ open, onClose, onSave }: TempleModalProps) {
  const [name, setName] = useState('');
  const [address, setAddress] = useState('ตำบลจารพัต อำเภอศีขรภูมิ จังหวัดสุรินทร์');
  const wasOpenRef = useRef(false);

  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    if (justOpened) {
      setName('');
      setAddress('ตำบลจารพัต อำเภอศีขรภูมิ จังหวัดสุรินทร์');
    }
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          onSave(name.trim(), address.trim() || 'ตำบลจารพัต อำเภอศีขรภูมิ จังหวัดสุรินทร์');
        }}
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up w-full rounded-t-3xl bg-white p-5 text-[#2f1c24] shadow-2xl dark:bg-[#20181c] dark:text-[#f9eff2] sm:max-w-md sm:rounded-2xl"
      >
        <div className="mb-4 flex items-center justify-between border-b border-[#ece3e7] pb-3 dark:border-[#382930]">
          <h3 className="text-base font-bold text-[#7d2e4c] dark:text-[#f6b8cd]">เพิ่มวัดใหม่</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#6f5761] hover:bg-[#f5edf0] dark:text-[#cbb3bd] dark:hover:bg-[#312329]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label htmlFor="tp-name" className="mb-1 block text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]">
              ชื่อวัด
            </label>
            <input
              id="tp-name"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น วัดหนองบัว"
              className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
            />
          </div>
          <div>
            <label htmlFor="tp-addr" className="mb-1 block text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]">
              ที่อยู่วัด
            </label>
            <input
              id="tp-addr"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
            />
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-[#e0d4d9] px-4 text-sm font-medium hover:bg-[#f5edf0] dark:border-[#3d2d34] dark:hover:bg-[#312329]"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            className="min-h-[44px] rounded-xl bg-[#8e3b5b] px-5 text-sm font-semibold text-white hover:bg-[#7d2e4c] dark:bg-[#b4587a]"
          >
            เพิ่มวัด
          </button>
        </div>
      </form>
    </div>
  );
}

interface YearModalProps {
  open: boolean;
  defaultYear: string;
  onClose: () => void;
  onSave: (year: string) => void;
}

export function YearModal({ open, defaultYear, onClose, onSave }: YearModalProps) {
  const [year, setYear] = useState(defaultYear);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    if (justOpened) setYear(defaultYear);
  }, [open, defaultYear]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const cleaned = year.trim();
          if (!/^\d{4}$/.test(cleaned)) return;
          onSave(cleaned);
        }}
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up w-full rounded-t-3xl bg-white p-5 text-[#2f1c24] shadow-2xl dark:bg-[#20181c] dark:text-[#f9eff2] sm:max-w-sm sm:rounded-2xl"
      >
        <div className="mb-4 flex items-center justify-between border-b border-[#ece3e7] pb-3 dark:border-[#382930]">
          <h3 className="text-base font-bold text-[#7d2e4c] dark:text-[#f6b8cd]">เพิ่มปี พ.ศ.</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#6f5761] hover:bg-[#f5edf0] dark:text-[#cbb3bd] dark:hover:bg-[#312329]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <label htmlFor="yr-val" className="mb-1 block text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]">
          ปีพุทธศักราช (ตัวเลข 4 หลัก)
        </label>
        <input
          id="yr-val"
          type="text"
          inputMode="numeric"
          maxLength={4}
          required
          autoFocus
          value={year}
          onChange={(e) => setYear(e.target.value.replace(/\D/g, ''))}
          placeholder="เช่น 2571"
          className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-sm tabular-nums focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
        />

        <div className="mt-5 flex justify-end gap-2 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-[#e0d4d9] px-4 text-sm font-medium hover:bg-[#f5edf0] dark:border-[#3d2d34] dark:hover:bg-[#312329]"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            className="min-h-[44px] rounded-xl bg-[#8e3b5b] px-5 text-sm font-semibold text-white hover:bg-[#7d2e4c] dark:bg-[#b4587a]"
          >
            บันทึก
          </button>
        </div>
      </form>
    </div>
  );
}

interface ConfirmModalProps {
  confirm: ConfirmState | null;
  onClose: () => void;
}

export function ConfirmModal({ confirm, onClose }: ConfirmModalProps) {
  if (!confirm) return null;

  return (
    <div
      className="no-print fixed inset-0 z-[60] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px] animate-fade-in"
      role="alertdialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-sheet-up w-full max-w-md rounded-2xl bg-white p-5 text-[#2f1c24] shadow-2xl dark:bg-[#20181c] dark:text-[#f9eff2]">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-base font-bold text-[#7d2e4c] dark:text-[#f6b8cd]">{confirm.title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#6f5761] hover:bg-[#f5edf0] dark:text-[#cbb3bd] dark:hover:bg-[#312329]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mb-5 text-sm leading-relaxed text-[#4f3842] dark:text-[#e2ccd5]">
          {confirm.message}
        </p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl border border-[#e0d4d9] px-4 text-sm font-medium hover:bg-[#f5edf0] dark:border-[#3d2d34] dark:hover:bg-[#312329]"
          >
            ยกเลิก
          </button>
          <button
            type="button"
            onClick={() => {
              const fn = confirm.onConfirm;
              onClose();
              fn();
            }}
            className={`min-h-[42px] rounded-xl px-5 text-sm font-semibold text-white transition-colors ${
              confirm.tone === 'danger'
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-[#8e3b5b] hover:bg-[#7d2e4c] dark:bg-[#b4587a]'
            }`}
          >
            {confirm.confirmLabel || 'ยืนยัน'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface DeveloperModalProps {
  open: boolean;
  developer: DeveloperInfo;
  canEdit?: boolean;
  onClose: () => void;
  onEdit: () => void;
}

export function DeveloperModal({ open, developer, canEdit = true, onClose, onEdit }: DeveloperModalProps) {
  if (!open) return null;

  const hasDetails =
    developer.name.trim() ||
    developer.organization.trim() ||
    developer.contact.trim() ||
    developer.note.trim();

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="ข้อมูลผู้พัฒนา"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-sheet-up w-full rounded-t-3xl bg-white p-5 text-[#2f1c24] shadow-2xl dark:bg-[#20181c] dark:text-[#f9eff2] sm:max-w-md sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-[#ece3e7] pb-3 dark:border-[#382930]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#a3486c] to-[#6f2541] text-white shadow-sm dark:from-[#b4587a] dark:to-[#8e3b5b]">
              <Code2 className="h-[18px] w-[18px]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#2f1c24] dark:text-white">ข้อมูลผู้พัฒนา</h3>
              <p className="text-[11px] font-medium text-[#7a5b68] dark:text-[#b496a2]">
                ระบบบัญชีรายรับ-รายจ่ายวัด{developer.version.trim() ? ` · เวอร์ชัน ${developer.version.trim()}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#6f5761] hover:bg-[#f5edf0] dark:text-[#cbb3bd] dark:hover:bg-[#312329]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {hasDetails ? (
          <dl className="space-y-3 text-sm">
            {developer.name.trim() && (
              <div className="rounded-xl bg-[#f7f2f4] px-3.5 py-2.5 dark:bg-[#2a1f24]">
                <dt className="text-[11px] font-medium text-[#7a5b68] dark:text-[#bfa3ae]">ชื่อผู้พัฒนา / ทีมพัฒนา</dt>
                <dd className="mt-0.5 font-semibold text-[#2f1c24] dark:text-white">{developer.name.trim()}</dd>
              </div>
            )}
            <div className="rounded-xl bg-[#f7f2f4] px-3.5 py-2.5 dark:bg-[#2a1f24]">
              <dt className="text-[11px] font-medium text-[#7a5b68] dark:text-[#bfa3ae]">
                บทบาท / หน่วยงาน / สังกัด
              </dt>
              <dd className="mt-0.5 font-medium text-[#2f1c24] dark:text-[#f9eff2]">
                {developer.organization.trim() || '-'}
              </dd>
            </div>
            {developer.contact.trim() && (
              <div className="rounded-xl bg-[#f7f2f4] px-3.5 py-2.5 dark:bg-[#2a1f24]">
                <dt className="text-[11px] font-medium text-[#7a5b68] dark:text-[#bfa3ae]">ช่องทางติดต่อ</dt>
                <dd className="mt-0.5 break-words font-medium text-[#2f1c24] dark:text-[#f9eff2]">
                  {developer.contact.trim()}
                </dd>
              </div>
            )}
            {developer.note.trim() && (
              <div className="rounded-xl bg-[#f7f2f4] px-3.5 py-2.5 dark:bg-[#2a1f24]">
                <dt className="text-[11px] font-medium text-[#7a5b68] dark:text-[#bfa3ae]">หมายเหตุ</dt>
                <dd className="mt-0.5 whitespace-pre-line leading-relaxed text-[#4f3842] dark:text-[#e2ccd5]">
                  {developer.note.trim()}
                </dd>
              </div>
            )}
          </dl>
        ) : (
          <div className="rounded-xl bg-[#f7f2f4] px-4 py-6 text-center dark:bg-[#2a1f24]">
            <p className="text-sm font-medium text-[#4f3842] dark:text-[#e2ccd5]">ยังไม่ได้ระบุข้อมูลผู้พัฒนา</p>
            {canEdit && (
              <p className="mt-1 text-xs text-[#7a5b68] dark:text-[#b496a2]">
                กดปุ่มด้านล่างเพื่อกรอกชื่อผู้พัฒนา บทบาท / หน่วยงาน / สังกัด และช่องทางติดต่อ
              </p>
            )}
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl border border-[#e0d4d9] px-4 text-sm font-medium text-[#4f3440] hover:bg-[#f5edf0] dark:border-[#3d2d34] dark:text-[#ead7df] dark:hover:bg-[#312329]"
          >
            ปิด
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="min-h-[42px] rounded-xl bg-[#8e3b5b] px-5 text-sm font-semibold text-white hover:bg-[#7d2e4c] dark:bg-[#b4587a]"
            >
              {hasDetails ? 'แก้ไขข้อมูล' : 'เพิ่มข้อมูลผู้พัฒนา'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
