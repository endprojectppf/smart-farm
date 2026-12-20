import { Eye, EyeOff, Loader2, UserPlus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { mapAuthError, signUpWithEmail } from '../api'

interface RegisterFormProps {
  onSuccessNeedConfirm?: () => void
}

// ฟอร์มสมัครสมาชิกใหม่
export function RegisterForm({ onSuccessNeedConfirm }: RegisterFormProps) {
  const navigate = useNavigate()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [infoMsg, setInfoMsg] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setInfoMsg(null)

    if (!fullName.trim() || !email.trim() || !password || !confirmPassword) {
      setErrorMsg('กรุณากรอกข้อมูลให้ครบทุกช่องนะ')
      return
    }

    if (password.length < 6) {
      setErrorMsg('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร')
      return
    }

    if (password !== confirmPassword) {
      setErrorMsg('รหัสผ่านทั้งสองช่องไม่ตรงกัน')
      return
    }

    setSubmitting(true)
    try {
      const createdUser = await signUpWithEmail({ fullName, email, password })
      // ถ้าเปิด Confirm email ไว้ใน Supabase จะยังไม่มี session ทันที
      if (createdUser && !createdUser.confirmed_at && !createdUser.email_confirmed_at) {
        setInfoMsg('สมัครสมาชิกสำเร็จ กรุณาตรวจสอบอีเมลเพื่อยืนยันบัญชี หรือปิด Confirm email ใน Supabase')
        onSuccessNeedConfirm?.()
        return
      }
      navigate('/', { replace: true })
    } catch (err) {
      setErrorMsg(mapAuthError(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div>
        <label htmlFor="reg-name" className="mb-1.5 block text-sm font-medium">
          ชื่อที่แสดง
        </label>
        <input
          id="reg-name"
          type="text"
          autoComplete="name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="เช่น พ่อสมชาย สวนทุเรียน"
          className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-4 text-base text-stone-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
        />
      </div>

      <div>
        <label htmlFor="reg-email" className="mb-1.5 block text-sm font-medium">
          อีเมล
        </label>
        <input
          id="reg-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="example@email.com"
          className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-4 text-base text-stone-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
        />
      </div>

      <div>
        <label htmlFor="reg-password" className="mb-1.5 block text-sm font-medium">
          รหัสผ่าน (อย่างน้อย 6 ตัวอักษร)
        </label>
        <div className="relative">
          <input
            id="reg-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="อย่างน้อย 6 ตัวอักษร"
            className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white pr-12 pl-4 text-base text-stone-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
            className="touch-target absolute top-1/2 right-1 flex -translate-y-1/2 items-center justify-center rounded-xl text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200"
          >
            {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <div>
        <label htmlFor="reg-confirm" className="mb-1.5 block text-sm font-medium">
          ยืนยันรหัสผ่าน
        </label>
        <input
          id="reg-confirm"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="พิมพ์รหัสผ่านอีกครั้ง"
          className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-4 text-base text-stone-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
        />
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
        >
          {errorMsg}
        </div>
      )}

      {infoMsg && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300">
          {infoMsg}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-4 py-3 text-base font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
      >
        {submitting ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : (
          <UserPlus className="h-5 w-5" />
        )}
        <span>{submitting ? 'กำลังสมัครสมาชิก...' : 'สมัครสมาชิก'}</span>
      </button>
    </form>
  )
}
