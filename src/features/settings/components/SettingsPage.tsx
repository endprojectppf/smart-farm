import { Check, Loader2, Moon, Save, Sun } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { BackButton } from '../../../components/ui/BackButton'
import { useTheme, type FontScalePreset } from '../../../hooks/useTheme'
import { ProfileView } from '../../auth/components/ProfileView'
import { useAuth } from '../../auth/hooks/useAuth'
import { updateProfileSettings } from '../api'

const FONT_SCALE_NUM: Record<FontScalePreset, number> = { small: 0.9, medium: 1, large: 1.15 }

// หน้าตั้งค่า (/settings)
export function SettingsPage() {
  const { user, profile, refreshProfile } = useAuth()
  const { theme, fontScale, setTheme, setFontScale } = useTheme()

  const [fullNameDraft, setFullNameDraft] = useState<string | null>(null)
  const [phoneDraft, setPhoneDraft] = useState<string | null>(null)
  const [addressDraft, setAddressDraft] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [savedMsg, setSavedMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const fullName = fullNameDraft ?? profile?.full_name ?? ''
  const phone = phoneDraft ?? profile?.phone ?? ''
  const address = addressDraft ?? profile?.address ?? ''

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!user) return
    setSaving(true)
    setSavedMsg(null)
    setErrorMsg(null)
    try {
      await updateProfileSettings({
        userId: user.id,
        fullName,
        phone,
        address,
        theme,
        fontScale: FONT_SCALE_NUM[fontScale],
      })
      await refreshProfile()
      setFullNameDraft(null)
      setPhoneDraft(null)
      setAddressDraft(null)
      setSavedMsg('บันทึกการตั้งค่าเรียบร้อยแล้ว')
    } catch {
      setErrorMsg('บันทึกการตั้งค่าไม่สำเร็จ ลองใหม่อีกครั้งนะ')
    } finally {
      setSaving(false)
    }
  }

  const hasUnsavedChanges = Boolean(
    user &&
      profile &&
      (fullName !== (profile.full_name ?? '') ||
        phone !== (profile.phone ?? '') ||
        address !== (profile.address ?? '')),
  )

  return (
    <section className="space-y-4">
      <BackButton fallbackTo="/" hasUnsavedChanges={hasUnsavedChanges} />
      <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">ตั้งค่า</h2>

      {user ? (
        <ProfileView />
      ) : (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/40">
          <p className="text-sm text-emerald-900 dark:text-emerald-200">
            เข้าสู่ระบบเพื่อบันทึกการตั้งค่าและข้อมูลส่วนตัว
          </p>
          <Link
            to="/auth"
            className="touch-target inline-flex shrink-0 items-center rounded-xl bg-emerald-700 px-3.5 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            เข้าสู่ระบบ
          </Link>
        </div>
      )}

      {/* ตั้งค่าหน้าจอ */}
      <div className="space-y-3 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">การแสดงผล</h3>

        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">ธีมหน้าจอ</span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={[
                'min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-3 text-xs font-semibold',
                theme === 'light'
                  ? 'bg-emerald-700 text-white'
                  : 'border border-stone-200 bg-stone-50 text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300',
              ].join(' ')}
            >
              <Sun className="h-4 w-4" />
              สว่าง
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={[
                'min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-3 text-xs font-semibold',
                theme === 'dark'
                  ? 'bg-emerald-700 text-white'
                  : 'border border-stone-200 bg-stone-50 text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300',
              ].join(' ')}
            >
              <Moon className="h-4 w-4" />
              มืด
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">ขนาดตัวอักษร</span>
          <div className="flex gap-1.5">
            {(
              [
                ['small', 'เล็ก'],
                ['medium', 'กลาง'],
                ['large', 'ใหญ่'],
              ] as const
            ).map(([preset, label]) => (
              <button
                key={preset}
                type="button"
                onClick={() => setFontScale(preset)}
                className={[
                  'min-h-[44px] rounded-xl px-3 text-xs font-semibold',
                  fontScale === preset
                    ? 'bg-emerald-700 text-white'
                    : 'border border-stone-200 bg-stone-50 text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300',
                ].join(' ')}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ข้อมูลส่วนตัว */}
      {user && (
        <form
          onSubmit={handleSave}
          className="space-y-3 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900"
        >
          <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
            ข้อมูลส่วนตัว
          </h3>

          <div>
            <label className="mb-1 block text-xs font-medium">ชื่อที่แสดง</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullNameDraft(e.target.value)}
              className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3.5 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">เบอร์โทรศัพท์</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhoneDraft(e.target.value)}
              className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3.5 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">ที่อยู่ / ตำบล / อำเภอ</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddressDraft(e.target.value)}
              className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3.5 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
            />
          </div>

          {savedMsg && (
            <p className="flex items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-400">
              <Check className="h-4 w-4" />
              {savedMsg}
            </p>
          )}
          {errorMsg && <p className="text-sm text-red-600 dark:text-red-400">{errorMsg}</p>}

          <button
            type="submit"
            disabled={saving}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            บันทึกการตั้งค่า
          </button>
        </form>
      )}
    </section>
  )
}
