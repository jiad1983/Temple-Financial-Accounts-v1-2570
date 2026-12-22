import { useState } from 'react';
import {
  Ban,
  Clock3,
  Landmark,
  Loader2,
  LogIn,
  LogOut,
  PencilLine,
  Phone,
  Send,
  ShieldCheck,
  WifiOff,
  XCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { DeveloperInfo, TempleRegistration } from '../types/accounting';
import type { RegistrationFormInput } from '../lib/firebase';

interface WelcomeLoginViewProps {
  loading: boolean;
  error: string;
  onSignIn: () => void;
  onContinueOffline: () => void;
  developer: DeveloperInfo;
}

export function WelcomeLoginView({
  loading,
  error,
  onSignIn,
  onContinueOffline,
  developer,
}: WelcomeLoginViewProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#faf7f8] px-4 py-10 text-[#2f1c24] dark:bg-[#140f12] dark:text-[#f9eff2]">
      <div className="w-full max-w-md rounded-3xl border border-[#eae0e4] bg-white p-7 shadow-[0_20px_50px_-24px_rgba(47,28,36,0.18)] dark:border-[#2e2228] dark:bg-[#1c1519] sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#a3486c] to-[#6f2541] text-white shadow-md shadow-[#8e3b5b]/30 ring-1 ring-inset ring-white/15 dark:from-[#b4587a] dark:to-[#8e3b5b]">
            <Landmark className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-xl font-bold tracking-tight text-[#2f1c24] dark:text-white">
            ระบบบัญชีรายรับ-รายจ่ายวัด
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[#6f5761] dark:text-[#cbb3bd]">
            เข้าสู่ระบบด้วยบัญชี Google เพื่อสมัครขอใช้งานสำหรับวัดของคุณ บันทึกบัญชีออนไลน์แยกแต่ละวัด หรือเข้าจัดการคำขอสำหรับผู้ดูแลระบบ
          </p>
        </div>

        {error && (
          <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
            {error}
          </div>
        )}

        <div className="mt-6 space-y-3">
          <button
            type="button"
            disabled={loading}
            onClick={onSignIn}
            className="flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#9e4568] to-[#742845] px-5 text-sm font-semibold text-white shadow-sm shadow-[#8e3b5b]/25 transition-all hover:from-[#8e3b5b] hover:to-[#65203b] active:scale-[0.99] disabled:opacity-60 dark:from-[#b4587a] dark:to-[#8e3b5b]"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
            <span>{loading ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบด้วยบัญชี Google'}</span>
          </button>

          <button
            type="button"
            onClick={onContinueOffline}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-[#e3d7dc] bg-[#faf6f8] px-4 text-xs font-semibold text-[#5e444f] transition-colors hover:bg-[#f2e9ed] dark:border-[#3a2b32] dark:bg-[#241b20] dark:text-[#d5bdc7] dark:hover:bg-[#2e2228]"
          >
            <WifiOff className="h-3.5 w-3.5 shrink-0" />
            <span>ใช้งานแบบออฟไลน์ในเครื่องนี้ต่อ</span>
          </button>
        </div>

        <div className="mt-6 border-t border-[#f0e7ea] pt-4 text-center text-[11px] leading-relaxed text-[#7a5b68] dark:border-[#2a1f25] dark:text-[#b496a2]">
          <p className="inline-flex items-center justify-center gap-1.5 font-medium">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            วัดใหม่จะต้องได้รับการอนุมัติจากผู้ดูแลก่อนเข้าใช้งานออนไลน์
          </p>
          {developer.name.trim() && (
            <p className="mt-1.5">
              พัฒนาโดย {developer.name.trim()}
              {developer.contact.trim() ? ` · ${developer.contact.trim()}` : ''}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

interface TempleRegistrationFormViewProps {
  user: User;
  existing?: TempleRegistration | null;
  submitting: boolean;
  error: string;
  onSubmit: (data: RegistrationFormInput) => void;
  onCancel?: () => void;
  onSignOut: () => void;
}

export function TempleRegistrationFormView({
  user,
  existing,
  submitting,
  error,
  onSubmit,
  onCancel,
  onSignOut,
}: TempleRegistrationFormViewProps) {
  const [templeName, setTempleName] = useState(existing?.templeName || '');
  const [templeAddress, setTempleAddress] = useState(existing?.templeAddress || '');
  const [contactName, setContactName] = useState(existing?.contactName || user.displayName || '');
  const [contactPhone, setContactPhone] = useState(existing?.contactPhone || '');
  const [note, setNote] = useState(existing?.note || '');
  const [localError, setLocalError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (templeName.trim().length < 2) {
      setLocalError('กรุณากรอกชื่อวัดอย่างน้อย 2 ตัวอักษร');
      return;
    }
    if (contactName.trim().length < 2) {
      setLocalError('กรุณากรอกชื่อผู้ติดต่อ / ไวยาวัจกร อย่างน้อย 2 ตัวอักษร');
      return;
    }
    setLocalError('');
    onSubmit({
      templeName: templeName.trim(),
      templeAddress: templeAddress.trim(),
      contactName: contactName.trim(),
      contactPhone: contactPhone.trim(),
      note: note.trim(),
    });
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#faf7f8] px-4 py-8 text-[#2f1c24] dark:bg-[#140f12] dark:text-[#f9eff2]">
      <div className="w-full max-w-lg rounded-3xl border border-[#eae0e4] bg-white p-6 shadow-[0_20px_50px_-24px_rgba(47,28,36,0.18)] dark:border-[#2e2228] dark:bg-[#1c1519] sm:p-7">
        <div className="flex items-start justify-between gap-3 border-b border-[#efe7ea] pb-4 dark:border-[#2e2228]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#a3486c] to-[#6f2541] text-white">
              <Landmark className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#2f1c24] dark:text-white">
                {existing ? 'แก้ไขข้อมูลคำขอใช้งาน' : 'สมัครขอใช้งานระบบบัญชีวัด'}
              </h1>
              <p className="text-xs text-[#6f5761] dark:text-[#cbb3bd]">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-xl px-2.5 text-xs font-medium text-[#7a5b68] hover:bg-[#f6eef1] dark:text-[#cbb3bd] dark:hover:bg-[#2a1f24]"
          >
            <LogOut className="h-3.5 w-3.5" />
            ออก
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {(error || localError) && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
              {localError || error}
            </div>
          )}

          <div>
            <label htmlFor="reg-temple-name" className="mb-1 block text-xs font-semibold text-[#5e444f] dark:text-[#d5bdc7]">
              ชื่อวัด <span className="text-rose-600">*</span>
            </label>
            <input
              id="reg-temple-name"
              type="text"
              required
              maxLength={150}
              value={templeName}
              onChange={(e) => setTempleName(e.target.value)}
              placeholder="เช่น วัดศรีสว่าง"
              className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
            />
          </div>

          <div>
            <label htmlFor="reg-temple-addr" className="mb-1 block text-xs font-semibold text-[#5e444f] dark:text-[#d5bdc7]">
              ที่อยู่วัด (ตำบล อำเภอ จังหวัด)
            </label>
            <input
              id="reg-temple-addr"
              type="text"
              maxLength={300}
              value={templeAddress}
              onChange={(e) => setTempleAddress(e.target.value)}
              placeholder="เช่น ตำบลจารพัต อำเภอศีขรภูมิ จังหวัดสุรินทร์"
              className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-contact-name" className="mb-1 block text-xs font-semibold text-[#5e444f] dark:text-[#d5bdc7]">
                ชื่อผู้ติดต่อ / ไวยาวัจกร <span className="text-rose-600">*</span>
              </label>
              <input
                id="reg-contact-name"
                type="text"
                required
                maxLength={120}
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="ชื่อ-นามสกุล หรือฉายา"
                className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
              />
            </div>

            <div>
              <label htmlFor="reg-phone" className="mb-1 block text-xs font-semibold text-[#5e444f] dark:text-[#d5bdc7]">
                เบอร์โทรศัพท์ติดต่อ
              </label>
              <input
                id="reg-phone"
                type="tel"
                maxLength={40}
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="เช่น 08x-xxx-xxxx"
                className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-sm tabular-nums focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-note" className="mb-1 block text-xs font-semibold text-[#5e444f] dark:text-[#d5bdc7]">
              หมายเหตุถึงผู้ดูแลระบบ (ถ้ามี)
            </label>
            <textarea
              id="reg-note"
              rows={2}
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="เช่น ต้องการใช้งานสำหรับจัดทำบัญชีประจำเดือน"
              className="w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 py-2.5 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
            />
          </div>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="min-h-[44px] rounded-xl border border-[#e0d4d9] px-4 text-sm font-medium text-[#4f3440] hover:bg-[#f5edf0] dark:border-[#3d2d34] dark:text-[#ead7df] dark:hover:bg-[#312329]"
              >
                ยกเลิก
              </button>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#9e4568] to-[#742845] px-5 text-sm font-semibold text-white shadow-sm hover:from-[#8e3b5b] hover:to-[#65203b] disabled:opacity-60 dark:from-[#b4587a] dark:to-[#8e3b5b]"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              <span>{existing ? 'บันทึกและส่งคำขอใหม่' : 'ส่งคำขอใช้งาน'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface PendingStatusViewProps {
  registration: TempleRegistration;
  developer: DeveloperInfo;
  onEdit: () => void;
  onSignOut: () => void;
  onContinueOffline: () => void;
}

export function PendingStatusView({
  registration,
  developer,
  onEdit,
  onSignOut,
  onContinueOffline,
}: PendingStatusViewProps) {
  const isRejected = registration.status === 'rejected';
  const isSuspended = registration.status === 'suspended';

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#faf7f8] px-4 py-10 text-[#2f1c24] dark:bg-[#140f12] dark:text-[#f9eff2]">
      <div className="w-full max-w-md rounded-3xl border border-[#eae0e4] bg-white p-6 shadow-[0_20px_50px_-24px_rgba(47,28,36,0.18)] dark:border-[#2e2228] dark:bg-[#1c1519] sm:p-7">
        <div className="flex flex-col items-center text-center">
          <div
            className={`flex h-14 w-14 items-center justify-center rounded-2xl ${
              isSuspended
                ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300'
                : isRejected
                  ? 'bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300'
                  : 'bg-[#f6e8ee] text-[#8e3b5b] dark:bg-[#35212a] dark:text-[#f6b8cd]'
            }`}
          >
            {isSuspended ? (
              <Ban className="h-7 w-7" />
            ) : isRejected ? (
              <XCircle className="h-7 w-7" />
            ) : (
              <Clock3 className="h-7 w-7" />
            )}
          </div>

          <h1 className="mt-4 text-lg font-bold text-[#2f1c24] dark:text-white">
            {isSuspended
              ? 'บัญชีนี้ถูกระงับการใช้งานชั่วคราว'
              : isRejected
                ? 'คำขอใช้งานยังไม่ได้รับการอนุมัติ'
                : 'ส่งคำขอเรียบร้อยแล้ว · รออนุมัติ'}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[#6f5761] dark:text-[#cbb3bd]">
            {isSuspended
              ? 'กรุณาติดต่อผู้ดูแลระบบเพื่อสอบถามรายละเอียดหรือขอเปิดใช้งานอีกครั้ง'
              : isRejected
                ? 'คุณสามารถแก้ไขรายละเอียดตามหมายเหตุของผู้ดูแลแล้วส่งคำขอใหม่อีกครั้งได้ครับ'
                : 'ระบบกำลังรอผู้ดูแลตรวจสอบและอนุมัติบัญชีวัดของคุณ เมื่ออนุมัติแล้วหน้าจอนี้จะเข้าสู่ระบบบัญชีให้อัตโนมัติครับ'}
          </p>
        </div>

        <dl className="mt-5 space-y-2 rounded-2xl bg-[#f7f2f4] p-4 text-xs dark:bg-[#241b20]">
          <div className="flex justify-between gap-3">
            <dt className="text-[#7a5b68] dark:text-[#b496a2]">ชื่อวัด</dt>
            <dd className="text-right font-semibold text-[#2f1c24] dark:text-white">{registration.templeName}</dd>
          </div>
          {registration.templeAddress && (
            <div className="flex justify-between gap-3">
              <dt className="text-[#7a5b68] dark:text-[#b496a2]">ที่อยู่</dt>
              <dd className="text-right text-[#4f3842] dark:text-[#e2ccd5]">{registration.templeAddress}</dd>
            </div>
          )}
          <div className="flex justify-between gap-3">
            <dt className="text-[#7a5b68] dark:text-[#b496a2]">ผู้ติดต่อ</dt>
            <dd className="text-right font-medium text-[#2f1c24] dark:text-white">{registration.contactName}</dd>
          </div>
          {registration.contactPhone && (
            <div className="flex justify-between gap-3">
              <dt className="text-[#7a5b68] dark:text-[#b496a2]">โทรศัพท์</dt>
              <dd className="text-right tabular-nums text-[#4f3842] dark:text-[#e2ccd5]">{registration.contactPhone}</dd>
            </div>
          )}
          <div className="flex justify-between gap-3">
            <dt className="text-[#7a5b68] dark:text-[#b496a2]">บัญชี</dt>
            <dd className="truncate text-right text-[#4f3842] dark:text-[#e2ccd5]">{registration.email}</dd>
          </div>
        </dl>

        {registration.reviewNote && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900 dark:border-amber-800/50 dark:bg-amber-950/35 dark:text-amber-200">
            <span className="font-semibold">หมายเหตุจากผู้ดูแล:</span> {registration.reviewNote}
          </div>
        )}

        <div className="mt-5 space-y-2.5">
          {!isSuspended && (
            <button
              type="button"
              onClick={onEdit}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#8e3b5b] px-4 text-sm font-semibold text-white hover:bg-[#7d2e4c] dark:bg-[#b4587a]"
            >
              <PencilLine className="h-4 w-4" />
              <span>{isRejected ? 'แก้ไขและส่งคำขอใหม่' : 'แก้ไขข้อมูลคำขอ'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onContinueOffline}
            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#e3d7dc] bg-white px-4 text-xs font-semibold text-[#5e444f] hover:bg-[#f7f2f4] dark:border-[#3a2b32] dark:bg-[#241b20] dark:text-[#d5bdc7]"
          >
            <WifiOff className="h-3.5 w-3.5" />
            <span>ใช้งานข้อมูลออฟไลน์ในเครื่องนี้ชั่วคราว</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-medium text-[#7a5b68] hover:bg-[#f6eef1] dark:text-[#cbb3bd] dark:hover:bg-[#2a1f24]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>ออกจากระบบ / สลับบัญชี Google</span>
          </button>
        </div>

        {(developer.name.trim() || developer.contact.trim()) && (
          <div className="mt-5 border-t border-[#f0e7ea] pt-3 text-center text-[11px] text-[#7a5b68] dark:border-[#2a1f25] dark:text-[#b496a2]">
            <span className="inline-flex items-center gap-1">
              <Phone className="h-3 w-3" />
              ติดต่อผู้ดูแล: {developer.name.trim()} {developer.contact.trim()}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
