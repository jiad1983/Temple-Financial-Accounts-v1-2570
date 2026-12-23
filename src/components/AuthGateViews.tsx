import { useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Clock3,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogIn,
  LogOut,
  Mail,
  MailCheck,
  PencilLine,
  Phone,
  RefreshCw,
  Send,
  ShieldCheck,
  User as UserIcon,
  UserPlus,
  XCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { DeveloperInfo, TempleRegistration } from '../types/accounting';
import {
  formatAccountIdentifier,
  isSyntheticEmail,
  normalizeLoginIdentifier,
  type RegistrationFormInput,
} from '../lib/firebase';

interface WelcomeLoginViewProps {
  loading: boolean;
  error: string;
  notice?: string;
  onClearMessages: () => void;
  onGoogleSignIn: () => void;
  onEmailSignIn: (email: string, password: string) => void;
  onEmailSignUp: (email: string, password: string, displayName: string) => void;
  onResetPassword: (email: string) => void;
  developer: DeveloperInfo;
}

export function WelcomeLoginView({
  loading,
  error,
  notice,
  onClearMessages,
  onGoogleSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onResetPassword,
  developer,
}: WelcomeLoginViewProps) {
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState('');

  const switchMode = (next: 'login' | 'signup' | 'reset') => {
    setMode(next);
    setLocalError('');
    onClearMessages();
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const rawIdentifier = email.trim();
    try {
      normalizeLoginIdentifier(rawIdentifier);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'กรุณากรอกเบอร์โทรศัพท์หรือชื่อผู้ใช้ให้ถูกต้อง');
      return;
    }

    if (mode === 'reset') {
      if (!rawIdentifier.includes('@')) {
        setLocalError(
          `บัญชีที่ใช้เบอร์โทรหรือชื่อผู้ใช้ไม่สามารถรีเซ็ตทางอีเมลได้ กรุณาติดต่อผู้ดูแลระบบ${
            developer.contact.trim() ? ` (${developer.contact.trim()})` : ''
          }`
        );
        return;
      }
      setLocalError('');
      onResetPassword(rawIdentifier);
      return;
    }

    if (mode === 'signup') {
      if (displayName.trim().length < 2) {
        setLocalError('กรุณากรอกชื่อผู้ติดต่อ / ไวยาวัจกร อย่างน้อย 2 ตัวอักษร');
        return;
      }
      if (password.length < 6) {
        setLocalError('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('รหัสผ่านและการยืนยันรหัสผ่านไม่ตรงกัน');
        return;
      }
      setLocalError('');
      onEmailSignUp(rawIdentifier, password, displayName.trim());
      return;
    }

    if (!password) {
      setLocalError('กรุณากรอกรหัสผ่าน');
      return;
    }
    setLocalError('');
    onEmailSignIn(rawIdentifier, password);
  };

  const activeError = localError || error;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#faf7f8] px-4 py-8 text-[#2f1c24] dark:bg-[#140f12] dark:text-[#f9eff2]">
      <div className="w-full max-w-md rounded-3xl border border-[#eae0e4] bg-white p-6 shadow-[0_20px_50px_-24px_rgba(47,28,36,0.18)] dark:border-[#2e2228] dark:bg-[#1c1519] sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="h-16 w-16 overflow-hidden rounded-2xl shadow-md shadow-[#8e3b5b]/30 ring-1 ring-[#8e3b5b]/15 dark:ring-white/15">
            <img src="/pwa-192x192.png" alt="ตราสัญลักษณ์บัญชีวัด" className="h-full w-full object-cover" />
          </div>
          <h1 className="mt-4 text-xl font-bold tracking-tight text-[#2f1c24] dark:text-white">
            ระบบบัญชีรายรับ-รายจ่ายวัด
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-[#6f5761] dark:text-[#cbb3bd] sm:text-sm">
            ใช้แค่เบอร์โทรศัพท์ หรือชื่อผู้ใช้ + รหัสผ่าน (ไม่ต้องมีอีเมล) หรือเข้าสู่ระบบด้วยบัญชี Google
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="mt-5 grid grid-cols-2 rounded-2xl bg-[#f5eef1] p-1 dark:bg-[#271e23]">
          <button
            type="button"
            disabled={loading}
            onClick={() => switchMode('login')}
            className={`min-h-[38px] rounded-xl text-xs font-semibold transition-all sm:text-sm ${
              mode !== 'signup'
                ? 'bg-white text-[#6f2541] shadow-sm dark:bg-[#1c1519] dark:text-[#f6b8cd]'
                : 'text-[#7a5b68] hover:text-[#2f1c24] dark:text-[#b496a2] dark:hover:text-white'
            }`}
          >
            เข้าสู่ระบบ
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => switchMode('signup')}
            className={`min-h-[38px] rounded-xl text-xs font-semibold transition-all sm:text-sm ${
              mode === 'signup'
                ? 'bg-white text-[#6f2541] shadow-sm dark:bg-[#1c1519] dark:text-[#f6b8cd]'
                : 'text-[#7a5b68] hover:text-[#2f1c24] dark:text-[#b496a2] dark:hover:text-white'
            }`}
          >
            สมัครขอใช้งาน
          </button>
        </div>

        {activeError && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
            {activeError}
          </div>
        )}

        {notice && !activeError && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        <form onSubmit={handleFormSubmit} className="mt-4 space-y-3.5">
          {mode === 'signup' && (
            <div>
              <label
                htmlFor="auth-display-name"
                className="mb-1 block text-xs font-semibold text-[#5e444f] dark:text-[#d5bdc7]"
              >
                ชื่อผู้ติดต่อ / ไวยาวัจกร
              </label>
              <input
                id="auth-display-name"
                type="text"
                autoComplete="name"
                maxLength={120}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="เช่น นายสมชาย ใจดี หรือ พระมหา..."
                className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="mb-1 block text-xs font-semibold text-[#5e444f] dark:text-[#d5bdc7]"
            >
              เบอร์โทรศัพท์ หรือ ชื่อผู้ใช้
            </label>
            <div className="relative">
              <UserIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9a7b88] dark:text-[#8f717d]" />
              <input
                id="auth-email"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                maxLength={200}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="เช่น 0812345678 หรือ watsrisawang"
                className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] pl-10 pr-3.5 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
              />
            </div>
            <p className="mt-1 text-[11px] text-[#7a5b68] dark:text-[#a88a96]">
              ใช้เบอร์โทร 8–15 หลัก หรือชื่อผู้ใช้ภาษาอังกฤษ/ตัวเลข (ไม่ต้องมีอีเมล)
            </p>
          </div>

          {mode !== 'reset' && (
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label
                  htmlFor="auth-password"
                  className="text-xs font-semibold text-[#5e444f] dark:text-[#d5bdc7]"
                >
                  รหัสผ่าน {mode === 'signup' && <span className="font-normal">(อย่างน้อย 6 ตัวอักษร)</span>}
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => switchMode('reset')}
                    className="text-[11px] font-semibold text-[#8e3b5b] hover:underline dark:text-[#f6b8cd]"
                  >
                    ลืมรหัสผ่าน?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่าน"
                  className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] pl-3.5 pr-10 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#7a5b68] hover:bg-[#efe6ea] dark:text-[#bfa3ae] dark:hover:bg-[#3a2b32]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          )}

          {mode === 'signup' && (
            <div>
              <label
                htmlFor="auth-confirm-password"
                className="mb-1 block text-xs font-semibold text-[#5e444f] dark:text-[#d5bdc7]"
              >
                ยืนยันรหัสผ่านอีกครั้ง
              </label>
              <input
                id="auth-confirm-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="กรอกรหัสผ่านซ้ำอีกครั้ง"
                className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#9e4568] to-[#742845] px-5 text-sm font-semibold text-white shadow-sm shadow-[#8e3b5b]/25 transition-all hover:from-[#8e3b5b] hover:to-[#65203b] active:scale-[0.99] disabled:opacity-60 dark:from-[#b4587a] dark:to-[#8e3b5b]"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : mode === 'signup' ? (
              <UserPlus className="h-4 w-4" />
            ) : mode === 'reset' ? (
              <KeyRound className="h-4 w-4" />
            ) : (
              <LogIn className="h-4 w-4" />
            )}
            <span>
              {loading
                ? 'กำลังดำเนินการ...'
                : mode === 'signup'
                  ? 'สร้างบัญชีและกรอกข้อมูลวัด'
                  : mode === 'reset'
                    ? 'ส่งลิงก์ตั้งรหัสผ่านใหม่ (เฉพาะอีเมล)'
                    : 'เข้าสู่ระบบ'}
            </span>
          </button>

          {mode === 'reset' && (
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="w-full py-1 text-center text-xs font-medium text-[#7a5b68] hover:text-[#2f1c24] dark:text-[#b496a2] dark:hover:text-white"
            >
              ← กลับไปหน้าเข้าสู่ระบบ
            </button>
          )}
        </form>

        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#efe5e9] dark:bg-[#2e2228]" />
          <span className="text-[11px] font-medium text-[#8a6c78] dark:text-[#a68995]">หรือ</span>
          <div className="h-px flex-1 bg-[#efe5e9] dark:bg-[#2e2228]" />
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={onGoogleSignIn}
            className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-2xl border border-[#dfd2d7] bg-white px-4 text-sm font-semibold text-[#3f2932] transition-colors hover:bg-[#f9f4f6] disabled:opacity-60 dark:border-[#3d2d34] dark:bg-[#241b20] dark:text-[#f2e2e8] dark:hover:bg-[#2e2228]"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#f3e9ed] text-[12px] font-bold text-[#7d2e4c] dark:bg-[#3a2831] dark:text-[#f6b8cd]">
              G
            </span>
            <span>เข้าสู่ระบบด้วยบัญชี Google</span>
          </button>
        </div>

        <div className="mt-5 border-t border-[#f0e7ea] pt-4 text-center text-[11px] leading-relaxed text-[#7a5b68] dark:border-[#2a1f25] dark:text-[#b496a2]">
          <p className="inline-flex items-center justify-center gap-1.5 font-medium">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            วัดใหม่จะต้องได้รับการอนุมัติจากผู้ดูแลก่อนเข้าใช้งานระบบบัญชี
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

interface VerifyEmailViewProps {
  user: User;
  checking: boolean;
  resending: boolean;
  error: string;
  notice: string;
  onCheckVerified: () => void;
  onResendEmail: () => void;
  onSignOut: () => void;
}

export function VerifyEmailView({
  user,
  checking,
  resending,
  error,
  notice,
  onCheckVerified,
  onResendEmail,
  onSignOut,
}: VerifyEmailViewProps) {
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [cooldown]);

  const handleResend = () => {
    if (cooldown > 0 || resending) return;
    onResendEmail();
    setCooldown(60);
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#faf7f8] px-4 py-10 text-[#2f1c24] dark:bg-[#140f12] dark:text-[#f9eff2]">
      <div className="w-full max-w-md rounded-3xl border border-[#eae0e4] bg-white p-6 shadow-[0_20px_50px_-24px_rgba(47,28,36,0.18)] dark:border-[#2e2228] dark:bg-[#1c1519] sm:p-7">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f6e8ee] text-[#8e3b5b] dark:bg-[#35212a] dark:text-[#f6b8cd]">
            <MailCheck className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-[#2f1c24] dark:text-white">
            กรุณายืนยันอีเมลก่อนกรอกข้อมูลวัด
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#6f5761] dark:text-[#cbb3bd]">
            ระบบได้ส่งลิงก์ยืนยันไปยัง
            <span className="mt-1 block break-all font-semibold text-[#2f1c24] dark:text-white">
              {user.email}
            </span>
          </p>
        </div>

        <ol className="mt-5 space-y-2 rounded-2xl bg-[#f7f2f4] p-4 text-xs leading-relaxed text-[#5e444f] dark:bg-[#241b20] dark:text-[#d5bdc7]">
          <li>1. เปิดกล่องข้อความอีเมลของคุณ (ตรวจในโฟลเดอร์ Spam / อีเมลขยะ ด้วยครับ)</li>
          <li>2. กดลิงก์ยืนยันอีเมลในจดหมาย</li>
          <li>3. กลับมาหน้านี้แล้วกดปุ่ม <strong>“ฉันยืนยันอีเมลแล้ว”</strong> เพื่อกรอกข้อมูลสมัครวัด</li>
        </ol>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
            {error}
          </div>
        )}

        {notice && !error && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        <div className="mt-5 space-y-2.5">
          <button
            type="button"
            disabled={checking}
            onClick={onCheckVerified}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#9e4568] to-[#742845] px-4 text-sm font-semibold text-white shadow-sm hover:from-[#8e3b5b] hover:to-[#65203b] disabled:opacity-60 dark:from-[#b4587a] dark:to-[#8e3b5b]"
          >
            {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            <span>{checking ? 'กำลังตรวจสอบ...' : 'ฉันยืนยันอีเมลแล้ว · ดำเนินการต่อ'}</span>
          </button>

          <button
            type="button"
            disabled={resending || cooldown > 0}
            onClick={handleResend}
            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#e3d7dc] bg-white px-4 text-xs font-semibold text-[#5e444f] hover:bg-[#f7f2f4] disabled:opacity-60 dark:border-[#3a2b32] dark:bg-[#241b20] dark:text-[#d5bdc7]"
          >
            {resending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />}
            <span>
              {cooldown > 0
                ? `ส่งลิงก์ยืนยันอีกครั้งได้ใน ${cooldown} วินาที`
                : 'ส่งลิงก์ยืนยันอีเมลอีกครั้ง'}
            </span>
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-medium text-[#7a5b68] hover:bg-[#f6eef1] dark:text-[#cbb3bd] dark:hover:bg-[#2a1f24]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>ออกจากระบบ / เปลี่ยนอีเมล</span>
          </button>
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
  const cleanId = formatAccountIdentifier(user.email);
  const prefillPhone = isSyntheticEmail(user.email) && /^\d{8,15}$/.test(cleanId) ? cleanId : '';
  const [contactPhone, setContactPhone] = useState(existing?.contactPhone || prefillPhone);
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
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl shadow-sm shadow-[#8e3b5b]/20 ring-1 ring-[#8e3b5b]/15 dark:ring-white/15">
              <img src="/pwa-192x192.png" alt="ตราสัญลักษณ์บัญชีวัด" className="h-full w-full object-cover" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#2f1c24] dark:text-white">
                {existing ? 'แก้ไขข้อมูลคำขอใช้งาน' : 'สมัครขอใช้งานระบบบัญชีวัด'}
              </h1>
              <p className="text-xs text-[#6f5761] dark:text-[#cbb3bd]">
                บัญชี: {formatAccountIdentifier(user.email)}
              </p>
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
}

export function PendingStatusView({
  registration,
  developer,
  onEdit,
  onSignOut,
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
            <dd className="truncate text-right text-[#4f3842] dark:text-[#e2ccd5]">
              {formatAccountIdentifier(registration.email)}
            </dd>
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
            onClick={onSignOut}
            className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-medium text-[#7a5b68] hover:bg-[#f6eef1] dark:text-[#cbb3bd] dark:hover:bg-[#2a1f24]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>ออกจากระบบ / สลับบัญชี</span>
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
