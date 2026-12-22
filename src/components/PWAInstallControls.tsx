import { useState } from 'react';
import { CheckCircle2, Download, MonitorSmartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'menu' | 'header';
  showGuideFallback?: boolean;
}

export function PWAInstallButton({
  variant = 'sidebar',
  showGuideFallback = false,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (isInstalled) return null;

  const canShowDirect = isInstallable;
  const shouldRender = canShowDirect || isIOS || showGuideFallback;
  if (!shouldRender) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setGuideOpen(true);
    }
  };

  const buttonClass =
    variant === 'menu'
      ? 'flex min-h-[48px] w-full items-center gap-3 rounded-xl border border-[#e6ced7] bg-[#fcf3f6] px-4 text-sm font-semibold text-[#7d2e4c] dark:border-[#4c303c] dark:bg-[#2d1e25] dark:text-[#f6b8cd]'
      : variant === 'header'
        ? 'inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#e6ced7] bg-[#fcf3f6] px-3 text-xs font-semibold text-[#7d2e4c] transition-colors hover:bg-[#f6e5ec] dark:border-[#4c303c] dark:bg-[#2d1e25] dark:text-[#f6b8cd]'
        : 'flex min-h-[38px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#e6ced7] bg-[#fcf3f6] px-3 text-xs font-semibold text-[#7d2e4c] transition-colors hover:bg-[#f5e4eb] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8e3b5b]/30 dark:border-[#4c303c] dark:bg-[#2d1e25] dark:text-[#f6b8cd] dark:hover:bg-[#38252e]';

  const label = isInstallable
    ? variant === 'menu'
      ? 'ติดตั้งเป็นแอปบนเครื่อง (ใช้ได้ออฟไลน์)'
      : 'ติดตั้งแอปลงเครื่อง'
    : variant === 'menu'
      ? 'วิธีติดตั้งใช้งานออฟไลน์'
      : 'วิธีติดตั้งลงเครื่อง';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClass}>
        <Download className="h-4 w-4 shrink-0" />
        <span>{label}</span>
      </button>

      {guideOpen && (
        <div
          className="no-print fixed inset-0 z-[60] flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center sm:p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label="วิธีติดตั้งแอปใช้งานออฟไลน์"
          onClick={(e) => {
            if (e.target === e.currentTarget) setGuideOpen(false);
          }}
        >
          <div className="animate-sheet-up w-full rounded-t-3xl bg-white p-5 text-[#2f1c24] shadow-2xl dark:bg-[#20181c] dark:text-[#f9eff2] sm:max-w-md sm:rounded-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#ece3e7] pb-3 dark:border-[#382930]">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#a3486c] to-[#6f2541] text-white">
                  <MonitorSmartphone className="h-[18px] w-[18px]" />
                </div>
                <h3 className="text-base font-bold text-[#2f1c24] dark:text-white">
                  วิธีติดตั้งใช้งานออฟไลน์
                </h3>
              </div>
              <button
                type="button"
                aria-label="ปิด"
                onClick={() => setGuideOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[#6f5761] hover:bg-[#f5edf0] dark:text-[#cbb3bd] dark:hover:bg-[#312329]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-sm leading-relaxed text-[#4f3842] dark:text-[#e2ccd5]">
                <li>1. เปิดหน้าเว็บนี้ด้วยแอป <strong>Safari</strong></li>
                <li>2. แตะปุ่ม <strong>แชร์ (Share)</strong> ที่แถบด้านล่าง</li>
                <li>3. เลื่อนลงแล้วเลือก <strong>เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)</strong></li>
              </ol>
            ) : (
              <div className="space-y-3 text-sm leading-relaxed text-[#4f3842] dark:text-[#e2ccd5]">
                <p>
                  เปิดลิงก์แอปที่เผยแพร่แล้วด้วย <strong>Google Chrome</strong> หรือ <strong>Microsoft Edge</strong> แล้วทำตามขั้นตอน:
                </p>
                <ol className="space-y-2 rounded-xl bg-[#f7f2f4] p-3.5 text-[13px] dark:bg-[#2a1f24]">
                  <li>1. มองหาไอคอน <strong>ติดตั้ง (Install)</strong> ที่มุมขวาของแถบที่อยู่ด้านบน</li>
                  <li>2. หรือกดเมนูจุด 3 จุด → <strong>บันทึกและแชร์ / แอป</strong> → <strong>ติดตั้ง “บัญชีวัด”</strong></li>
                  <li>3. หลังติดตั้งเสร็จ สามารถเปิดใช้งานจากหน้าจอคอมพิวเตอร์ได้แม้ไม่มีอินเทอร์เน็ต</li>
                </ol>
                <p className="text-xs text-[#7a5b68] dark:text-[#bfa3ae]">
                  หมายเหตุ: ข้อมูลบัญชีจะเก็บแยกในแต่ละเครื่อง สามารถย้ายข้อมูลข้ามเครื่องได้ด้วยเมนู <strong>สำรองและส่งออก</strong> (ไฟล์ JSON)
                </p>
              </div>
            )}

            <div className="mt-5 flex justify-end pb-safe">
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="min-h-[42px] rounded-xl bg-[#8e3b5b] px-5 text-sm font-semibold text-white hover:bg-[#7d2e4c] dark:bg-[#b4587a]"
              >
                เข้าใจแล้ว
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineSettingsCard() {
  const { isInstalled, isInstallable } = usePWAInstall();
  const isOnline = useOnlineStatus();

  return (
    <section className="rounded-2xl border border-[#e7dde1] bg-white p-5 dark:border-[#36272e] dark:bg-[#20181c]">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#efe7ea] pb-4 dark:border-[#34262d]">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f6e8ee] text-[#7d2e4c] dark:bg-[#35212a] dark:text-[#f6b8cd]">
            <MonitorSmartphone className="h-[18px] w-[18px]" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#2f1c24] dark:text-white">
              ใช้งานแบบออฟไลน์และติดตั้งลงเครื่อง
            </h2>
            <p className="text-xs text-[#6f5761] dark:text-[#cbb3bd]">
              ติดตั้งเป็นแอปบนคอมพิวเตอร์หรือมือถือ เพื่อเปิดทำงานได้แม้ไม่มีอินเทอร์เน็ต
            </p>
          </div>
        </div>
        <div className="text-xs font-semibold">
          {isOnline ? (
            <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              ออนไลน์
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
              <WifiOff className="h-3.5 w-3.5" />
              โหมดออฟไลน์
            </span>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1 text-xs leading-relaxed text-[#5e444f] dark:text-[#d5bdc7]">
          {isInstalled ? (
            <p className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              ติดตั้งแอปบนเครื่องนี้เรียบร้อยแล้ว พร้อมใช้งานแบบออฟไลน์
            </p>
          ) : isInstallable ? (
            <p>พร้อมติดตั้งลงเครื่องนี้แล้ว กดปุ่มด้านขวาเพื่อสร้างไอคอนบนหน้าจอและเปิดใช้ได้แม้ไม่มีเน็ต</p>
          ) : (
            <p>
              ข้อมูลทุกอย่างเก็บไว้ในเครื่องนี้และทำงานออฟไลน์ได้ทันทีหลังเปิดครั้งแรก · หากต้องการสร้างไอคอนแอปบนหน้าจอ กดปุ่มดูวิธีติดตั้ง
            </p>
          )}
        </div>
        {!isInstalled && (
          <div className="shrink-0 sm:w-48">
            <PWAInstallButton variant="sidebar" showGuideFallback />
          </div>
        )}
      </div>
    </section>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 shadow-lg lg:bottom-5 dark:border-amber-700/70 dark:bg-amber-950 dark:text-amber-100"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>กำลังใช้งานแบบออฟไลน์ · ข้อมูลบันทึกในเครื่องนี้</span>
    </div>
  );
}
