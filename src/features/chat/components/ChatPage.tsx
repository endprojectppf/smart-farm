import {
  AlertCircle,
  AlertTriangle,
  Loader2,
  MessageCircle,
  Mic,
  RefreshCw,
  Send,
  Trash2,
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BackButton } from '../../../components/ui/BackButton'
import { trackEvent } from '../../../lib/telemetry'
import { useAuth } from '../../auth/hooks/useAuth'
import { mapChatError } from '../api'
import {
  useChatMessagesQuery,
  useClearChatMutation,
  useSendChatMutation,
} from '../hooks/useChat'
import type { ChatHistoryTurn } from '../types'

const QUICK_QUESTIONS = [
  'ค่า NDVI ยางพาราลดลงช่วง ม.ค.–มี.ค. ผิดปกติไหม',
  'ความชื้น NDMI ต่ำในสวนยางควรดูแลอย่างไร',
  'ช่วยสรุปสุขภาพแปลงเกษตรล่าสุดของฉันหน่อย',
]

// หน้าแชตผู้ช่วยสวน (/chat)
export function ChatPage() {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  const { data: messages, isLoading, isError, error, refetch } = useChatMessagesQuery()
  const sendMutation = useSendChatMutation()
  const clearMutation = useClearChatMutation()

  const [input, setInput] = useState(() => searchParams.get('q') ?? '')
  const [aiWarning, setAiWarning] = useState<string | null>(null)
  const [listening, setListening] = useState(false)
  const [streamingReply, setStreamingReply] = useState<string | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)

  const submitText = async (text: string) => {
    const trimmed = text.trim()
    if (!trimmed || !user) return
    setAiWarning(null)
    setInput('')
    setStreamingReply('')

    const history: ChatHistoryTurn[] = (messages ?? []).slice(-8).map((m) => ({
      role: m.role,
      content: m.content,
    }))

    try {
      const res = await sendMutation.mutateAsync({
        userId: user.id,
        content: trimmed,
        history,
        onDelta: (accumulated) => {
          setStreamingReply(accumulated)
        },
      })
      void trackEvent('ai_query', 'chat', { aiReady: res.aiReady }, res.aiReady ? 'ok' : 'warn')
      if (!res.aiReady) {
        setAiWarning(res.reply)
      }
    } finally {
      setStreamingReply(null)
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    void submitText(input)
  }

  const handleClearHistory = async () => {
    if (!user) return
    setAiWarning(null)
    try {
      await clearMutation.mutateAsync(user.id)
      setConfirmClear(false)
    } catch (err) {
      setAiWarning(mapChatError(err))
    }
  }

  const handleVoiceInput = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void
        onerror: () => void
        onend: () => void
        start: () => void
      }
      webkitSpeechRecognition?: new () => {
        lang: string
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void
        onerror: () => void
        onend: () => void
        start: () => void
      }
    }
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition
    if (!SpeechRec) {
      setAiWarning('เบราว์เซอร์นี้ยังไม่รองรับการสั่งงานด้วยเสียง')
      return
    }
    const rec = new SpeechRec()
    rec.lang = 'th-TH'
    setListening(true)
    rec.onresult = (ev) => {
      const text = ev.results[0]?.[0]?.transcript ?? ''
      if (text) setInput((prev) => (prev ? `${prev} ${text}` : text))
    }
    rec.onerror = () => setListening(false)
    rec.onend = () => setListening(false)
    rec.start()
  }

  return (
    <section className="space-y-4">
      <BackButton
        fallbackTo="/"
        hasUnsavedChanges={Boolean(input.trim())}
        onStepBack={() => {
          if (confirmClear) {
            setConfirmClear(false)
            return true
          }
          return false
        }}
      />
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
            ผู้ช่วย GeoAI เกษตรภาคใต้
          </h2>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            ถาม-ตอบจากข้อมูลแปลง GIS ดัชนีดาวเทียม NDVI/NDMI และการดูแลสวนยางพารา
          </p>
        </div>

        {(messages?.length ?? 0) > 0 && (
          <button
            type="button"
            onClick={() => setConfirmClear((v) => !v)}
            className="touch-target inline-flex shrink-0 items-center gap-1.5 rounded-2xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-600 hover:bg-red-50 hover:text-red-700 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-red-950/40 dark:hover:text-red-300"
          >
            <Trash2 className="h-4 w-4" />
            ล้างแชต
          </button>
        )}
      </div>

      {confirmClear && (
        <div className="space-y-2 rounded-2xl border border-red-200 bg-red-50 p-3.5 dark:border-red-900/60 dark:bg-red-950/40">
          <p className="text-xs font-medium text-red-800 dark:text-red-200">
            ต้องการลบประวัติแชตเก่าทั้งหมดใช่ไหม?
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="min-h-[44px] flex-1 rounded-xl border border-stone-300 bg-white text-xs font-semibold text-stone-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              disabled={clearMutation.isPending}
              onClick={() => void handleClearHistory()}
              className="min-h-[44px] flex-1 rounded-xl bg-red-600 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              {clearMutation.isPending ? 'กำลังลบ...' : 'ยืนยันลบ'}
            </button>
          </div>
        </div>
      )}

      {aiWarning && (
        <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm font-medium text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{aiWarning}</span>
        </div>
      )}

      {isLoading && (
        <div className="space-y-2">
          <div className="h-16 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800" />
          <div className="h-16 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800" />
        </div>
      )}

      {!isLoading && isError && (
        <div className="rounded-3xl border border-red-200 bg-red-50 p-5 text-center dark:border-red-900/60 dark:bg-red-950/40">
          <AlertCircle className="mx-auto h-7 w-7 text-red-600" />
          <p className="mt-1 text-sm text-red-800 dark:text-red-200">{mapChatError(error)}</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-red-600 px-4 text-sm font-semibold text-white"
          >
            <RefreshCw className="h-4 w-4" />
            ลองใหม่
          </button>
        </div>
      )}

      {!isLoading && !isError && (messages?.length ?? 0) === 0 && streamingReply === null && (
        <div className="space-y-3 rounded-3xl border border-stone-200 bg-white p-5 text-center dark:border-stone-800 dark:bg-stone-900">
          <MessageCircle className="mx-auto h-9 w-9 text-emerald-700/60 dark:text-emerald-400/60" />
          <p className="text-sm text-stone-600 dark:text-stone-400">
            ลองถามคำถามแรกกับผู้ช่วยสวน หรือเลือกคำถามยอดนิยมด้านล่าง
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => void submitText(q)}
                className="min-h-[44px] rounded-2xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      {!isLoading && !isError && ((messages?.length ?? 0) > 0 || streamingReply !== null) && (
        <div className="space-y-2.5">
          {(messages ?? []).map((m) => (
            <div
              key={m.id}
              className={[
                'max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed',
                m.role === 'user'
                  ? 'ml-auto bg-emerald-700 text-white'
                  : 'mr-auto border border-stone-200 bg-white text-stone-800 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-100',
              ].join(' ')}
            >
              {m.content}
            </div>
          ))}

          {streamingReply !== null && (
            <div className="mr-auto max-w-[85%] whitespace-pre-wrap rounded-2xl border border-emerald-200 bg-white px-4 py-2.5 text-sm leading-relaxed text-stone-800 dark:border-emerald-900/60 dark:bg-stone-900 dark:text-stone-100">
              {streamingReply || 'กำลังคิดคำตอบ...'}
            </div>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleVoiceInput}
          aria-label="พิมพ์ด้วยเสียง"
          className={[
            'touch-target flex shrink-0 items-center justify-center rounded-2xl border',
            listening
              ? 'border-red-300 bg-red-50 text-red-600 dark:border-red-900 dark:bg-red-950/40'
              : 'border-stone-300 bg-white text-stone-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200',
          ].join(' ')}
        >
          <Mic className="h-5 w-5" />
        </button>

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="พิมพ์คำถามเรื่องสวน..."
          className="min-h-[44px] flex-1 rounded-2xl border border-stone-300 bg-white px-4 text-base text-stone-900 outline-none focus:border-emerald-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
        />

        <button
          type="submit"
          disabled={sendMutation.isPending || !input.trim()}
          aria-label="ส่งข้อความ"
          className="touch-target flex shrink-0 items-center justify-center rounded-2xl bg-emerald-700 px-4 text-white hover:bg-emerald-800 disabled:opacity-50"
        >
          {sendMutation.isPending ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Send className="h-5 w-5" />
          )}
        </button>
      </form>
    </section>
  )
}
