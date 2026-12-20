import { useEffect, useId, useState } from 'react'

interface MermaidBlockProps {
  title: string
  code: string
  caption?: string
}

// แสดงแผนภาพ Mermaid ด้วย Dynamic Import โดยไม่เรียก setState แบบ sync ใน useEffect
export function MermaidBlock({ title, code, caption }: MermaidBlockProps) {
  const reactId = useId().replace(/:/g, '')
  const [result, setResult] = useState<{ code: string; svg: string | null; error: boolean }>({
    code: '',
    svg: null,
    error: false,
  })

  useEffect(() => {
    let active = true

    import('mermaid')
      .then(async (m) => {
        m.default.initialize({ startOnLoad: false, theme: 'default', securityLevel: 'loose' })
        const { svg } = await m.default.render(`sf-mmd-${reactId}-${Date.now()}`, code)
        if (active) {
          setResult({ code, svg, error: false })
        }
      })
      .catch(() => {
        if (active) {
          setResult({ code, svg: null, error: true })
        }
      })

    return () => {
      active = false
    }
  }, [code, reactId])

  const isLoading = result.code !== code
  const hasError = !isLoading && result.error
  const svgHtml = !isLoading && !result.error ? result.svg : null

  return (
    <div className="break-inside-avoid rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100">{title}</h4>
        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          Mermaid Live Render
        </span>
      </div>
      {caption && <p className="mb-3 text-xs text-stone-600 dark:text-stone-400">{caption}</p>}

      {isLoading && <div className="h-44 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800" />}

      {svgHtml && (
        <div
          className="overflow-x-auto rounded-2xl border border-stone-100 bg-stone-50 p-3 dark:border-stone-800 dark:bg-stone-100"
          dangerouslySetInnerHTML={{ __html: svgHtml }}
        />
      )}

      {hasError && (
        <pre className="overflow-x-auto rounded-2xl bg-stone-100 p-3 text-xs text-stone-800 dark:bg-stone-950 dark:text-stone-200">
          {code}
        </pre>
      )}
    </div>
  )
}
