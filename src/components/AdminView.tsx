import { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Clock3,
  Mail,
  Phone,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  User as UserIcon,
  X,
  XCircle,
} from 'lucide-react';
import { formatAccountIdentifier, isSyntheticEmail } from '../lib/firebase';
import type { RegistrationStatus, TempleRegistration } from '../types/accounting';

interface AdminViewProps {
  adminUid: string;
  registrations: TempleRegistration[];
  loading: boolean;
  onReview: (targetUid: string, status: RegistrationStatus, reviewNote: string) => Promise<void>;
  onDelete: (targetUid: string, templeName: string) => void;
}

const STATUS_META: Record<
  RegistrationStatus,
  { label: string; colorClass: string }
> = {
  pending: {
    label: 'รออนุมัติ',
    colorClass: 'text-amber-700 dark:text-amber-300',
  },
  approved: {
    label: 'อนุมัติแล้ว',
    colorClass: 'text-emerald-700 dark:text-emerald-400',
  },
  rejected: {
    label: 'ไม่อนุมัติ',
    colorClass: 'text-rose-700 dark:text-rose-300',
  },
  suspended: {
    label: 'ระงับใช้งาน',
    colorClass: 'text-slate-600 dark:text-slate-300',
  },
};

function formatTimestamp(ts: unknown): string {
  if (!ts) return '-';
  try {
    const maybeObj = ts as { toDate?: () => Date; seconds?: number };
    const date =
      typeof maybeObj.toDate === 'function'
        ? maybeObj.toDate()
        : typeof maybeObj.seconds === 'number'
          ? new Date(maybeObj.seconds * 1000)
          : new Date(String(ts));
    if (Number.isNaN(date.getTime())) return '-';
    return date.toLocaleString('th-TH', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '-';
  }
}

export function AdminView({
  registrations,
  loading,
  onReview,
  onDelete,
}: AdminViewProps) {
  const [filter, setFilter] = useState<'all' | RegistrationStatus>('all');
  const [search, setSearch] = useState('');
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [reviewModal, setReviewModal] = useState<{
    reg: TempleRegistration;
    nextStatus: RegistrationStatus;
    note: string;
  } | null>(null);

  const counts = useMemo(() => {
    const c = { all: registrations.length, pending: 0, approved: 0, rejected: 0, suspended: 0 };
    for (const r of registrations) {
      if (r.status in c) c[r.status] += 1;
    }
    return c;
  }, [registrations]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return registrations
      .filter((r) => (filter === 'all' ? true : r.status === filter))
      .filter((r) => {
        if (!q) return true;
        return (
          r.templeName.toLowerCase().includes(q) ||
          r.templeAddress.toLowerCase().includes(q) ||
          r.contactName.toLowerCase().includes(q) ||
          r.contactPhone.toLowerCase().includes(q) ||
          formatAccountIdentifier(r.email).toLowerCase().includes(q) ||
          r.email.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const order: Record<RegistrationStatus, number> = {
          pending: 0,
          approved: 1,
          rejected: 2,
          suspended: 3,
        };
        return order[a.status] - order[b.status];
      });
  }, [registrations, filter, search]);

  const handleConfirmReview = async () => {
    if (!reviewModal) return;
    const { reg, nextStatus, note } = reviewModal;
    setBusyUid(reg.ownerId);
    try {
      await onReview(reg.ownerId, nextStatus, note);
      setReviewModal(null);
    } finally {
      setBusyUid(null);
    }
  };

  const quickApprove = async (reg: TempleRegistration) => {
    setBusyUid(reg.ownerId);
    try {
      await onReview(reg.ownerId, 'approved', reg.reviewNote || '');
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Summary Stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#e7dde1] bg-white p-4 dark:border-[#36272e] dark:bg-[#20181c]">
          <div className="text-xs font-medium text-[#7a5b68] dark:text-[#b496a2]">คำขอทั้งหมด</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-[#2f1c24] dark:text-white">
            {counts.all}
          </div>
        </div>
        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4 dark:border-amber-800/40 dark:bg-amber-950/25">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
            <Clock3 className="h-3.5 w-3.5" />
            รออนุมัติ
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-amber-900 dark:text-amber-200">
            {counts.pending}
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-4 dark:border-emerald-800/40 dark:bg-emerald-950/25">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            อนุมัติแล้ว
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-emerald-900 dark:text-emerald-200">
            {counts.approved}
          </div>
        </div>
        <div className="rounded-2xl border border-[#e7dde1] bg-white p-4 dark:border-[#36272e] dark:bg-[#20181c]">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#7a5b68] dark:text-[#b496a2]">
            <Ban className="h-3.5 w-3.5" />
            ไม่อนุมัติ / ระงับ
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-[#2f1c24] dark:text-white">
            {counts.rejected + counts.suspended}
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <section className="rounded-2xl border border-[#e7dde1] bg-white p-5 dark:border-[#36272e] dark:bg-[#20181c]">
        <div className="flex flex-col gap-3 border-b border-[#efe7ea] pb-4 md:flex-row md:items-center md:justify-between dark:border-[#34262d]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f6e8ee] text-[#7d2e4c] dark:bg-[#35212a] dark:text-[#f6b8cd]">
              <ShieldCheck className="h-[18px] w-[18px]" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#2f1c24] dark:text-white">
                จัดการคำขอใช้งานของวัด
              </h2>
              <p className="text-xs text-[#6f5761] dark:text-[#cbb3bd]">
                ตรวจสอบข้อมูลวัด กดอนุมัติเพื่อเปิดใช้งาน หรือระงับสิทธิ์ชั่วคราวได้ทันที
              </p>
            </div>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8d6e7b]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่อวัด เบอร์โทร ชื่อผู้ใช้..."
              className="min-h-[40px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] pl-9 pr-3 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
            />
          </div>
        </div>

        {/* Status Filter Tabs */}
        <div className="mt-4 flex flex-wrap gap-1.5 border-b border-[#f0e7ea] pb-3 dark:border-[#2e2228]">
          {(
            [
              { id: 'all', label: `ทั้งหมด (${counts.all})` },
              { id: 'pending', label: `รออนุมัติ (${counts.pending})` },
              { id: 'approved', label: `อนุมัติแล้ว (${counts.approved})` },
              { id: 'rejected', label: `ไม่อนุมัติ (${counts.rejected})` },
              { id: 'suspended', label: `ระงับใช้งาน (${counts.suspended})` },
            ] as Array<{ id: 'all' | RegistrationStatus; label: string }>
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[36px] whitespace-nowrap rounded-xl px-3 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#8e3b5b] text-white dark:bg-[#b4587a]'
                    : 'bg-[#f7f2f4] text-[#5e444f] hover:bg-[#eee4e9] dark:bg-[#2a1f24] dark:text-[#d5bdc7] dark:hover:bg-[#35272e]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* List */}
        {loading ? (
          <div className="py-12 text-center text-sm text-[#7a5b68] dark:text-[#b496a2]">
            กำลังโหลดรายการคำขอ...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-sm text-[#7a5b68] dark:text-[#b496a2]">
            {registrations.length === 0
              ? 'ยังไม่มีวัดส่งคำขอสมัครเข้ามาในระบบ'
              : 'ไม่พบคำขอที่ตรงกับเงื่อนไขที่เลือก'}
          </div>
        ) : (
          <div className="divide-y divide-[#f2eaed] dark:divide-[#2e2127]">
            {filtered.map((reg) => {
              const meta = STATUS_META[reg.status];
              const isBusy = busyUid === reg.ownerId;
              return (
                <article
                  key={reg.ownerId}
                  className="flex flex-col gap-3 py-4 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                      <h3 className="text-[15px] font-bold text-[#2f1c24] dark:text-white">
                        {reg.templeName}
                      </h3>
                      <span className={`text-xs font-semibold ${meta.colorClass}`}>
                        · {meta.label}
                      </span>
                    </div>
                    {reg.templeAddress && (
                      <p className="text-xs text-[#6f5761] dark:text-[#cbb3bd]">{reg.templeAddress}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5e444f] dark:text-[#d5bdc7]">
                      <span>ผู้ติดต่อ: <strong>{reg.contactName}</strong></span>
                      {reg.contactPhone && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Phone className="h-3 w-3 opacity-70" />
                          {reg.contactPhone}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        {isSyntheticEmail(reg.email) ? (
                          <UserIcon className="h-3 w-3 opacity-70" />
                        ) : (
                          <Mail className="h-3 w-3 opacity-70" />
                        )}
                        {isSyntheticEmail(reg.email)
                          ? `ชื่อผู้ใช้: ${formatAccountIdentifier(reg.email)}`
                          : reg.email}
                      </span>
                      <span className="text-[#8d6e7b] dark:text-[#a88a96]">
                        ส่งเมื่อ {formatTimestamp(reg.createdAt)}
                      </span>
                    </div>
                    {reg.note && (
                      <p className="text-xs text-[#5e444f] dark:text-[#cbb3bd]">
                        หมายเหตุผู้สมัคร: {reg.note}
                      </p>
                    )}
                    {reg.reviewNote && (
                      <p className="text-xs text-amber-800 dark:text-amber-300">
                        หมายเหตุผู้ดูแล: {reg.reviewNote}
                      </p>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {reg.status !== 'approved' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          reg.status === 'pending'
                            ? void quickApprove(reg)
                            : setReviewModal({ reg, nextStatus: 'approved', note: reg.reviewNote || '' })
                        }
                        className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                      >
                        {reg.status === 'pending' ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <RotateCcw className="h-3.5 w-3.5" />
                        )}
                        {reg.status === 'pending' ? 'อนุมัติ' : 'เปิดใช้งานอีกครั้ง'}
                      </button>
                    )}

                    {reg.status === 'pending' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          setReviewModal({ reg, nextStatus: 'rejected', note: '' })
                        }
                        className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-100 disabled:opacity-50 dark:border-rose-800/50 dark:bg-rose-950/35 dark:text-rose-200"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        ไม่อนุมัติ
                      </button>
                    )}

                    {reg.status === 'approved' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          setReviewModal({ reg, nextStatus: 'suspended', note: '' })
                        }
                        className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100 disabled:opacity-50 dark:border-amber-800/50 dark:bg-amber-950/35 dark:text-amber-200"
                      >
                        <Ban className="h-3.5 w-3.5" />
                        ระงับใช้งาน
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      aria-label={`ลบคำขอ ${reg.templeName}`}
                      onClick={() => onDelete(reg.ownerId, reg.templeName)}
                      className="flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-[#e5dce0] text-[#7a5b68] hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50 dark:border-[#3d2d34] dark:text-[#b496a2] dark:hover:bg-rose-950/35 dark:hover:text-rose-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Review Note Modal */}
      {reviewModal && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px] animate-fade-in"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReviewModal(null);
          }}
        >
          <div className="animate-sheet-up w-full max-w-md rounded-2xl bg-white p-5 text-[#2f1c24] shadow-2xl dark:bg-[#20181c] dark:text-[#f9eff2]">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#7d2e4c] dark:text-[#f6b8cd]">
                {reviewModal.nextStatus === 'approved'
                  ? 'ยืนยันเปิดใช้งานวัด'
                  : reviewModal.nextStatus === 'rejected'
                    ? 'ยืนยันไม่อนุมัติคำขอ'
                    : 'ยืนยันระงับการใช้งาน'}
              </h3>
              <button
                type="button"
                aria-label="ปิด"
                onClick={() => setReviewModal(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#6f5761] hover:bg-[#f5edf0] dark:text-[#cbb3bd] dark:hover:bg-[#312329]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-3 text-sm text-[#4f3842] dark:text-[#e2ccd5]">
              วัด: <strong>{reviewModal.reg.templeName}</strong> ({reviewModal.reg.contactName})
            </p>
            <label
              htmlFor="admin-review-note"
              className="mb-1 block text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]"
            >
              หมายเหตุถึงผู้สมัคร (ถ้ามี)
            </label>
            <textarea
              id="admin-review-note"
              rows={3}
              maxLength={500}
              value={reviewModal.note}
              onChange={(e) =>
                setReviewModal((prev) => (prev ? { ...prev, note: e.target.value } : null))
              }
              placeholder={
                reviewModal.nextStatus === 'rejected'
                  ? 'เช่น กรุณาระบุชื่อวัดและเบอร์โทรศัพท์ให้ครบถ้วน'
                  : reviewModal.nextStatus === 'suspended'
                    ? 'เช่น ระงับชั่วคราวรอตรวจสอบข้อมูล'
                    : 'เช่น ยินดีต้อนรับเข้าสู่ระบบ'
              }
              className="w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 py-2.5 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewModal(null)}
                className="min-h-[42px] rounded-xl border border-[#e0d4d9] px-4 text-sm font-medium hover:bg-[#f5edf0] dark:border-[#3d2d34] dark:hover:bg-[#312329]"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={busyUid === reviewModal.reg.ownerId}
                onClick={() => void handleConfirmReview()}
                className={`min-h-[42px] rounded-xl px-5 text-sm font-semibold text-white transition-colors disabled:opacity-50 ${
                  reviewModal.nextStatus === 'approved'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : reviewModal.nextStatus === 'rejected'
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : 'bg-amber-600 hover:bg-amber-700'
                }`}
              >
                ยืนยัน
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
