import { useState } from 'react';
import { Code2, Moon, Pencil, Plus, RotateCcw, Sun, SunMoon, Trash2 } from 'lucide-react';
import type {
  AccountingStore,
  BankAccount,
  DeveloperInfo,
  QuickPreset,
  TempleData,
  TempleSettings,
  ThemeMode,
  TransactionCategory,
} from '../types/accounting';
import { DEFAULT_DEVELOPER_INFO, DEFAULT_PRESETS } from '../utils/accounting';
import { OfflineSettingsCard } from './PWAInstallControls';

interface SettingsViewProps {
  store: AccountingStore;
  temple: TempleData;
  isAdmin: boolean;
  themeMode: ThemeMode;
  onChangeThemeMode: (mode: ThemeMode) => void;
  onUpdateSetting: <K extends keyof TempleSettings>(key: K, value: TempleSettings[K]) => void;
  onAddTemple: () => void;
  onSwitchTemple: (templeId: string) => void;
  onDeleteTemple: (templeId: string) => void;
  onAddYear: () => void;
  onAddBank: () => void;
  onEditBank: (bank: BankAccount) => void;
  onDeleteBank: (bankId: string) => void;
  onUpdatePresets: (presets: QuickPreset[]) => void;
  onUpdateDeveloper: <K extends keyof DeveloperInfo>(key: K, value: DeveloperInfo[K]) => void;
  onResetToTemplate: () => void;
}

const PRESET_CAT_LABELS: Record<TransactionCategory, string> = {
  cash_income: 'รับเงินสด',
  cash_expense: 'จ่ายเงินสด',
  bank_income: 'รับธนาคาร',
  bank_expense: 'จ่ายธนาคาร',
  deposit_to_bank: 'ฝากธนาคาร',
  withdraw_from_bank: 'ถอนธนาคาร',
};

export function SettingsView({
  store,
  temple,
  isAdmin,
  themeMode,
  onChangeThemeMode,
  onUpdateSetting,
  onAddTemple,
  onSwitchTemple,
  onDeleteTemple,
  onAddYear,
  onAddBank,
  onEditBank,
  onDeleteBank,
  onUpdatePresets,
  onUpdateDeveloper,
  onResetToTemplate,
}: SettingsViewProps) {
  const [newPresetLabel, setNewPresetLabel] = useState('');
  const [newPresetCat, setNewPresetCat] = useState<TransactionCategory>('cash_income');
  const presets = temple.presets && temple.presets.length > 0 ? temple.presets : DEFAULT_PRESETS;
  const developer: DeveloperInfo = { ...DEFAULT_DEVELOPER_INFO, ...(store.developer || {}) };

  const handleAddPreset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPresetLabel.trim()) return;
    onUpdatePresets([
      ...presets,
      {
        id: `pre-${Date.now()}`,
        label: newPresetLabel.trim(),
        category: newPresetCat,
      },
    ]);
    setNewPresetLabel('');
  };

  return (
    <div className="space-y-6">
      {/* Temple info & signatories */}
      <section className="rounded-2xl border border-[#e7dde1] bg-white p-5 dark:border-[#36272e] dark:bg-[#20181c]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#efe7ea] pb-4 dark:border-[#34262d]">
          <div>
            <h2 className="text-base font-bold text-[#2f1c24] dark:text-white">
              ข้อมูลวัดและผู้ลงนามแบบฟอร์ม
            </h2>
            <p className="text-xs text-[#6f5761] dark:text-[#cbb3bd]">
              แสดงผลอัตโนมัติในหัวกระดาษและช่องลงนามแบบที่ 1, 2 และ 3
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onAddYear}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#e0d4d9] px-3 text-xs font-semibold hover:bg-[#f5edf0] dark:border-[#3d2d34] dark:hover:bg-[#312329]"
            >
              <Plus className="h-3.5 w-3.5" />
              เพิ่ม พ.ศ.
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={onAddTemple}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-[#8e3b5b] px-3.5 text-xs font-semibold text-white hover:bg-[#7d2e4c] dark:bg-[#b4587a]"
              >
                <Plus className="h-3.5 w-3.5" />
                เพิ่มวัดใหม่
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]">ชื่อวัด</label>
            <input
              type="text"
              value={temple.settings.templeName}
              onChange={(e) => onUpdateSetting('templeName', e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]">ที่อยู่วัด</label>
            <input
              type="text"
              value={temple.settings.templeAddress}
              onChange={(e) => onUpdateSetting('templeAddress', e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]">ชื่อผู้จัดทำบัญชี</label>
            <input
              type="text"
              value={temple.settings.preparerName}
              onChange={(e) => onUpdateSetting('preparerName', e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]">ตำแหน่งผู้จัดทำบัญชี</label>
            <input
              type="text"
              value={temple.settings.preparerRole}
              onChange={(e) => onUpdateSetting('preparerRole', e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]">ชื่อเจ้าอาวาส / ผู้รับรอง</label>
            <input
              type="text"
              value={temple.settings.abbotName}
              onChange={(e) => onUpdateSetting('abbotName', e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]">ตำแหน่งผู้รับรอง</label>
            <input
              type="text"
              value={temple.settings.abbotRole}
              onChange={(e) => onUpdateSetting('abbotRole', e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
            />
          </div>
        </div>
      </section>

      {/* Bank accounts & Multi-temple (Admin only) */}
      <div className={`grid grid-cols-1 gap-6 ${isAdmin ? 'lg:grid-cols-2' : ''}`}>
        <section className="rounded-2xl border border-[#e7dde1] bg-white p-5 dark:border-[#36272e] dark:bg-[#20181c]">
          <div className="flex items-center justify-between gap-2 border-b border-[#efe7ea] pb-3.5 dark:border-[#34262d]">
            <div>
              <h2 className="text-base font-bold text-[#2f1c24] dark:text-white">
                บัญชีธนาคาร ({temple.banks.length})
              </h2>
              <p className="text-xs text-[#6f5761] dark:text-[#cbb3bd]">ใช้ในแบบที่ 2 และแบบที่ 3</p>
            </div>
            <button
              type="button"
              onClick={onAddBank}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#e6ced7] bg-[#fcf3f6] px-3 text-xs font-semibold text-[#7d2e4c] hover:bg-[#f7e5ec] dark:border-[#4c303c] dark:bg-[#2d1e25] dark:text-[#f4b3ca]"
            >
              <Plus className="h-3.5 w-3.5" />
              เพิ่มบัญชี
            </button>
          </div>
          <div className="mt-3 divide-y divide-[#f2eaed] dark:divide-[#2e2127]">
            {temple.banks.map((b, i) => (
              <div key={b.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0 text-sm">
                  <div className="truncate font-semibold text-[#2f1c24] dark:text-[#f9eff2]">
                    2.{i + 1} ธนาคาร{b.name}
                  </div>
                  <div className="truncate text-xs text-[#6f5761] dark:text-[#cbb3bd]">
                    {b.accountName || temple.settings.templeName} · สาขา{b.branch} · {b.accountNo}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label="แก้ไขบัญชี"
                    onClick={() => onEditBank(b)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950/40"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  {temple.banks.length > 1 && (
                    <button
                      type="button"
                      aria-label="ลบบัญชี"
                      onClick={() => onDeleteBank(b.id)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {isAdmin && (
          <section className="rounded-2xl border border-[#e7dde1] bg-white p-5 dark:border-[#36272e] dark:bg-[#20181c]">
            <div className="flex items-center justify-between gap-2 border-b border-[#efe7ea] pb-3.5 dark:border-[#34262d]">
              <div>
                <h2 className="text-base font-bold text-[#2f1c24] dark:text-white">
                  รายชื่อวัดในระบบ ({store.temples.length})
                </h2>
                <p className="text-xs text-[#6f5761] dark:text-[#cbb3bd]">สลับหรือจัดการข้อมูลหลายวัดแยกกัน</p>
              </div>
            </div>
            <div className="mt-3 divide-y divide-[#f2eaed] dark:divide-[#2e2127]">
              {store.temples.map((tm) => {
                const active = tm.id === temple.id;
                return (
                  <div key={tm.id} className="flex items-center justify-between gap-3 py-3">
                    <button
                      type="button"
                      onClick={() => onSwitchTemple(tm.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div
                        className={`truncate text-sm font-semibold ${
                          active ? 'text-[#7d2e4c] dark:text-[#f6b8cd]' : 'text-[#2f1c24] dark:text-[#f9eff2]'
                        }`}
                      >
                        {tm.settings.templeName}
                        {active ? ' (กำลังใช้งาน)' : ''}
                      </div>
                      <div className="truncate text-xs text-[#6f5761] dark:text-[#cbb3bd]">
                        {tm.settings.templeAddress}
                      </div>
                    </button>
                    {store.temples.length > 1 && (
                      <button
                        type="button"
                        aria-label="ลบวัด"
                        onClick={() => onDeleteTemple(tm.id)}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Quick Presets customization */}
      <section className="rounded-2xl border border-[#e7dde1] bg-white p-5 dark:border-[#36272e] dark:bg-[#20181c]">
        <h2 className="text-base font-bold text-[#2f1c24] dark:text-white">
          รายการด่วนที่ใช้บ่อย (Quick Presets)
        </h2>
        <p className="mt-1 text-xs text-[#6f5761] dark:text-[#cbb3bd]">
          ปุ่มลัดที่แสดงในหน้าต่างบันทึกรายการ เพื่อให้กดลงบัญชีซ้ำได้ในคลิกเดียว
        </p>

        <form onSubmit={handleAddPreset} className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={newPresetLabel}
            onChange={(e) => setNewPresetLabel(e.target.value)}
            placeholder="เพิ่มชื่อรายการที่ใช้บ่อย เช่น ค่าอินเทอร์เน็ตวัด"
            className="min-h-[42px] flex-1 rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
          />
          <select
            aria-label="ประเภทรายการด่วน"
            value={newPresetCat}
            onChange={(e) => setNewPresetCat(e.target.value as TransactionCategory)}
            className="min-h-[42px] rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
          >
            {(Object.keys(PRESET_CAT_LABELS) as TransactionCategory[]).map((k) => (
              <option key={k} value={k}>
                {PRESET_CAT_LABELS[k]}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="inline-flex min-h-[42px] items-center justify-center gap-1 rounded-xl bg-[#8e3b5b] px-4 text-sm font-semibold text-white hover:bg-[#7d2e4c] dark:bg-[#b4587a]"
          >
            <Plus className="h-4 w-4" />
            เพิ่มรายการด่วน
          </button>
        </form>

        <div className="mt-4 flex flex-wrap gap-2">
          {presets.map((p) => (
            <div
              key={p.id}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#e5dce0] bg-[#faf6f8] py-1.5 pl-3 pr-1.5 text-xs dark:border-[#3d2d34] dark:bg-[#2a1f24]"
            >
              <span className="font-semibold text-[#2f1c24] dark:text-[#f9eff2]">{p.label}</span>
              <span className="text-[#7d5e6b] dark:text-[#bfa3ae]">· {PRESET_CAT_LABELS[p.category]}</span>
              <button
                type="button"
                aria-label={`ลบ ${p.label}`}
                onClick={() => onUpdatePresets(presets.filter((x) => x.id !== p.id))}
                className="flex h-6 w-6 items-center justify-center rounded-lg text-[#8d6e7b] hover:bg-rose-100 hover:text-rose-700 dark:hover:bg-rose-950/50 dark:hover:text-rose-300"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Offline & Desktop/Mobile Install */}
      <OfflineSettingsCard />

      {/* Display / Auto Day-Night Theme */}
      <section className="rounded-2xl border border-[#e7dde1] bg-white p-5 dark:border-[#36272e] dark:bg-[#20181c]">
        <div className="flex items-start gap-3 border-b border-[#efe7ea] pb-4 dark:border-[#34262d]">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f6e8ee] text-[#7d2e4c] dark:bg-[#35212a] dark:text-[#f6b8cd]">
            <SunMoon className="h-[18px] w-[18px]" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#2f1c24] dark:text-white">
              โหมดกลางวัน / กลางคืน
            </h2>
            <p className="text-xs text-[#6f5761] dark:text-[#cbb3bd]">
              โหมดอัตโนมัติจะสลับตามเวลาในเครื่อง: 06:00–17:59 น. โหมดสว่าง · 18:00–05:59 น. โหมดมืด
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {(
            [
              { id: 'auto' as ThemeMode, label: 'อัตโนมัติตามเวลา', desc: 'กลางวันสว่าง / กลางคืนมืด', icon: SunMoon },
              { id: 'light' as ThemeMode, label: 'โหมดสว่าง', desc: 'ใช้พื้นหลังสว่างตลอดเวลา', icon: Sun },
              { id: 'dark' as ThemeMode, label: 'โหมดมืด', desc: 'ถนอมสายตาในที่แสงน้อย', icon: Moon },
            ]
          ).map((opt) => {
            const Icon = opt.icon;
            const active = themeMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeThemeMode(opt.id)}
                className={`flex min-h-[56px] items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                  active
                    ? 'border-[#8e3b5b] bg-[#fcf3f6] text-[#7d2e4c] shadow-sm shadow-[#8e3b5b]/10 dark:border-[#b4587a] dark:bg-[#312028] dark:text-[#f6b8cd]'
                    : 'border-[#e5dce0] bg-[#faf6f8] text-[#4f3440] hover:bg-[#f4ecef] dark:border-[#3d2d34] dark:bg-[#2a1f24] dark:text-[#e2ccd5] dark:hover:bg-[#32252b]'
                }`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">{opt.label}</div>
                  <div className="truncate text-[11px] opacity-80">{opt.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Developer Info & Reset to Blank Template (Admin only) */}
      {isAdmin && (
        <>
          <section className="rounded-2xl border border-[#e7dde1] bg-white p-5 dark:border-[#36272e] dark:bg-[#20181c]">
        <div className="flex items-start gap-3 border-b border-[#efe7ea] pb-4 dark:border-[#34262d]">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f6e8ee] text-[#7d2e4c] dark:bg-[#35212a] dark:text-[#f6b8cd]">
            <Code2 className="h-[18px] w-[18px]" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#2f1c24] dark:text-white">ข้อมูลผู้พัฒนา</h2>
            <p className="text-xs text-[#6f5761] dark:text-[#cbb3bd]">
              แสดงเป็นเครดิตมุมล่างของระบบและหน้าเกี่ยวกับผู้พัฒนา (ไม่แสดงบนแบบฟอร์มพิมพ์หรือไฟล์ PDF ราชการ)
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label
              htmlFor="dev-name"
              className="mb-1 block text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]"
            >
              ชื่อผู้พัฒนา / ทีมพัฒนา
            </label>
            <input
              id="dev-name"
              type="text"
              value={developer.name}
              onChange={(e) => onUpdateDeveloper('name', e.target.value)}
              placeholder="เช่น นายสมชาย ใจดี"
              className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
            />
          </div>
          <div>
            <label
              htmlFor="dev-org"
              className="mb-1 block text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]"
            >
              บทบาท / หน่วยงาน / สังกัด
            </label>
            <input
              id="dev-org"
              type="text"
              value={developer.organization}
              onChange={(e) => onUpdateDeveloper('organization', e.target.value)}
              placeholder="เช่น ไวยาวัจกร / ผู้ดูแลระบบบัญชีวัด"
              className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
            />
          </div>
          <div>
            <label
              htmlFor="dev-contact"
              className="mb-1 block text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]"
            >
              ช่องทางติดต่อ (โทรศัพท์ / อีเมล / Line)
            </label>
            <input
              id="dev-contact"
              type="text"
              value={developer.contact}
              onChange={(e) => onUpdateDeveloper('contact', e.target.value)}
              placeholder="เช่น 08x-xxx-xxxx หรือ email@example.com"
              className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
            />
          </div>
          <div>
            <label
              htmlFor="dev-version"
              className="mb-1 block text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]"
            >
              เวอร์ชันระบบ
            </label>
            <input
              id="dev-version"
              type="text"
              value={developer.version}
              onChange={(e) => onUpdateDeveloper('version', e.target.value)}
              placeholder="เช่น 1.0"
              className="min-h-[44px] w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 text-sm tabular-nums focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
            />
          </div>
          <div className="md:col-span-2">
            <label
              htmlFor="dev-note"
              className="mb-1 block text-xs font-medium text-[#6f5761] dark:text-[#cbb3bd]"
            >
              หมายเหตุเพิ่มเติม (ถ้ามี)
            </label>
            <textarea
              id="dev-note"
              rows={2}
              value={developer.note}
              onChange={(e) => onUpdateDeveloper('note', e.target.value)}
              placeholder="เช่น พัฒนาเพื่อสนับสนุนงานบัญชีวัดและการจัดทำรายงานประจำเดือน"
              className="w-full rounded-xl border border-[#e0d4d9] bg-[#faf6f8] px-3.5 py-2.5 text-sm focus:border-[#8e3b5b] focus:outline-none dark:border-[#3d2d34] dark:bg-[#2a1f24]"
            />
          </div>
        </div>
      </section>

      {/* Reset to Blank Template */}
      <section className="rounded-2xl border border-rose-200 bg-white p-5 dark:border-rose-900/50 dark:bg-[#20181c]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
              <RotateCcw className="h-[18px] w-[18px]" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#2f1c24] dark:text-white">
                ล้างข้อมูลและเริ่มต้นใหม่จากต้นแบบ
              </h2>
              <p className="text-xs leading-relaxed text-[#6f5761] dark:text-[#cbb3bd]">
                รีเซ็ตข้อมูลในพื้นที่ทำงานนี้ให้กลับเป็นต้นแบบ “วัดพันษี” แบบว่างเปล่าทั้งหมด (ไม่มีบัญชีธนาคาร รายการ หรือยอดยกมาเดิม)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onResetToTemplate}
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-100 dark:border-rose-800/70 dark:bg-rose-950/40 dark:text-rose-200 dark:hover:bg-rose-900/50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            ล้างข้อมูลเริ่มใหม่
          </button>
        </div>
      </section>
        </>
      )}
    </div>
  );
}
