import { Construction } from 'lucide-react'

interface PlaceholderPageProps {
  title: string
  description?: string
}

// หน้าตัวอย่างชั่วคราวสำหรับฟีเจอร์ที่ยังไม่ได้พัฒนา
export function PlaceholderPage({ title, description }: PlaceholderPageProps) {
  return (
    <section className="rounded-3xl border border-stone-200 bg-white p-6 text-center shadow-sm dark:border-stone-800 dark:bg-stone-900">
      <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
        <Construction className="h-7 w-7" />
      </div>
      <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">{title}</h2>
      <p className="mt-1 text-sm font-medium text-emerald-700 dark:text-emerald-400">
        กำลังพัฒนา
      </p>
      {description && (
        <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">{description}</p>
      )}
    </section>
  )
}
