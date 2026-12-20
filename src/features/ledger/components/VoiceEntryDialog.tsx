import { AlertTriangle, Loader2, Mic, MicOff, Send, Sparkles, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { parseLedgerByVoice } from '../api'
import type { ParsedLedgerDraft, VoiceMicStatus } from '../types'
import { VoiceReviewTable } from './VoiceReviewTable'

interface SpeechRecognitionInstance {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: (ev: {
    resultIndex: number
    results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>
  }) => void
  onerror: (ev: { error?: string }) => void
  onend: () => void
  start: () => void
  stop: () => void
}

type SpeechCtor = new () => SpeechRecognitionInstance

function getSpeechConstructor(): SpeechCtor | null {
  const win = window as unknown as {
    SpeechRecognition?: SpeechCtor
    webkitSpeechRecognition?: SpeechCtor
  }
  return win.SpeechRecognition || win.webkitSpeechRecognition || null
}

function mapMicError(code?: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'ไม่ได้อนุญาตไมค์ กรุณาอนุญาตการใช้ไมโครโฟนในการตั้งค่าเบราว์เซอร์'
    case 'no-speech':
      return 'ไม่ได้ยินเสียง กรุณาพูดให้ชัดเจนใกล้ไมโครโฟนแล้วลองใหม่'
    case 'network':
      return 'เครือข่ายล้มเหลว ไม่สามารถถอดเสียงได้ในขณะนี้'
    default:
      return 'ไม่สามารถรับเสียงได้ ลองพูดใหม่หรือพิมพ์ข้อความแทนนะ'
  }
}

async function blobToBase64(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer()
  const bytes = new Uint8Array(buf)
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

interface VoiceEntryDialogProps {
  isSaving: boolean
  onConfirmSave: (entries: ParsedLedgerDraft[]) => Promise<void>
  onClose: () => void
}

// กล่องพูดบันทึกรายการบัญชี (Web Speech API + MediaRecorder fallback + หน้าตรวจสอบก่อนบันทึก)
export function VoiceEntryDialog({
  isSaving,
  onConfirmSave,
  onClose,
}: VoiceEntryDialogProps) {
  const speechCtor = typeof window !== 'undefined' ? getSpeechConstructor() : null
  const supportsMediaRecorder =
    typeof window !== 'undefined' && typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices)

  const [status, setStatus] = useState<VoiceMicStatus>('ready')
  const [transcript, setTranscript] = useState('')
  const [interimText, setInterimText] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [reviewData, setReviewData] = useState<{
    entries: ParsedLedgerDraft[]
    unclear: string[]
  } | null>(null)

  const speechRef = useRef<SpeechRecognitionInstance | null>(null)
  const mediaRecRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  useEffect(() => {
    return () => {
      speechRef.current?.stop()
      mediaRecRef.current?.stop()
      streamRef.current?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  const stopAllRecording = () => {
    speechRef.current?.stop()
    if (mediaRecRef.current && mediaRecRef.current.state !== 'inactive') {
      mediaRecRef.current.stop()
    }
    streamRef.current?.getTracks().forEach((t) => t.stop())
  }

  const analyzeAudioBlob = async (blob: Blob) => {
    setStatus('processing')
    setErrorMsg(null)
    try {
      const audioBase64 = await blobToBase64(blob)
      const res = await parseLedgerByVoice({
        audioBase64,
        audioMimeType: blob.type || 'audio/webm',
      })
      if (res.entries.length === 0) {
        setStatus('error')
        setErrorMsg('AI แยกข้อมูลไม่ได้ กรุณาพูดใหม่อีกครั้งหรือพิมพ์ข้อความแทน')
        return
      }
      setStatus('ready')
      setReviewData({
        entries: res.entries.map((e, idx) => ({
          ...e,
          id: `voice-${Date.now()}-${idx}`,
          amount: String(e.amount),
        })),
        unclear: res.unclear,
      })
    } catch (err) {
      setStatus('error')
      setErrorMsg(err instanceof Error ? err.message : 'AI แยกข้อมูลไม่ได้ กรุณาลองใหม่')
    }
  }

  const handleToggleMic = async () => {
    setErrorMsg(null)

    if (status === 'listening') {
      stopAllRecording()
      setStatus('ready')
      return
    }

    if (speechCtor) {
      const rec = new speechCtor()
      rec.lang = 'th-TH'
      rec.interimResults = true
      rec.continuous = true
      speechRef.current = rec
      setStatus('listening')
      setInterimText('')

      rec.onresult = (ev) => {
        let finalChunk = ''
        let interimChunk = ''
        for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
          const text = ev.results[i][0]?.transcript ?? ''
          if (ev.results[i].isFinal) finalChunk += text
          else interimChunk += text
        }
        if (finalChunk) {
          setTranscript((prev) => `${prev} ${finalChunk}`.trim())
        }
        setInterimText(interimChunk)
      }

      rec.onerror = (ev) => {
        setStatus('error')
        setInterimText('')
        setErrorMsg(mapMicError(ev.error))
      }

      rec.onend = () => {
        setInterimText('')
        setStatus((prev) => (prev === 'listening' ? 'ready' : prev))
      }

      rec.start()
      return
    }

    // Fallback: ใช้ MediaRecorder เมื่อเบราว์เซอร์ไม่รองรับ Web Speech API (เช่น Firefox)
    if (!supportsMediaRecorder) {
      setStatus('error')
      setErrorMsg('เบราว์เซอร์นี้ไม่รองรับการอัดเสียง กรุณาพิมพ์ข้อความด้านล่างแทน')
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const chunks: BlobPart[] = []
      const recorder = new MediaRecorder(stream)
      mediaRecRef.current = recorder

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data)
      }
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' })
        if (blob.size > 0) {
          void analyzeAudioBlob(blob)
        } else {
          setStatus('error')
          setErrorMsg('ไม่ได้ยินเสียง กรุณาลองใหม่อีกครั้ง')
        }
      }

      setStatus('listening')
      recorder.start()
    } catch {
      setStatus('error')
      setErrorMsg('ไม่ได้อนุญาตไมค์ กรุณาอนุญาตการใช้ไมโครโฟนหรือพิมพ์ข้อความแทน')
    }
  }

  const handleAnalyzeText = async () => {
    const combined = `${transcript} ${interimText}`.trim()
    if (!combined) {
      setStatus('error')
      setErrorMsg('ไม่ได้ยินเสียงหรือยังไม่มีข้อความ กรุณาพูดหรือพิมพ์รายการก่อนนะ')
      return
    }
    stopAllRecording()
    setStatus('processing')
    setErrorMsg(null)

    try {
      const res = await parseLedgerByVoice({ text: combined })
      if (res.entries.length === 0) {
        setStatus('error')
        setErrorMsg('AI แยกข้อมูลไม่ได้ กรุณาระบุชื่อรายการและจำนวนเงินให้ชัดเจนขึ้น')
        return
      }
      setStatus('ready')
      setReviewData({
        entries: res.entries.map((e, idx) => ({
          ...e,
          id: `voice-${Date.now()}-${idx}`,
          amount: String(e.amount),
        })),
        unclear: res.unclear,
      })
    } catch (err) {
      setStatus('error')
      setErrorMsg(err instanceof Error ? err.message : 'AI แยกข้อมูลไม่ได้ กรุณาลองใหม่')
    }
  }

  if (reviewData) {
    return (
      <VoiceReviewTable
        initialEntries={reviewData.entries}
        unclearNotes={reviewData.unclear}
        isSaving={isSaving}
        onConfirmSave={onConfirmSave}
        onSpeakAgain={() => {
          setReviewData(null)
          setErrorMsg(null)
        }}
        onCancel={onClose}
      />
    )
  }

  return (
    <div className="space-y-3 rounded-3xl border border-emerald-200 bg-white p-4 shadow-sm dark:border-emerald-900/60 dark:bg-stone-900">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
          <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
            พูดเพื่อบันทึกรายการ
          </h3>
        </div>
        <button
          type="button"
          onClick={() => {
            stopAllRecording()
            onClose()
          }}
          aria-label="ปิดหน้าต่างพูด"
          className="touch-target flex items-center justify-center rounded-xl text-stone-400 hover:text-stone-700"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {!speechCtor && (
        <p className="rounded-2xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
          เบราว์เซอร์นี้ไม่รองรับการถอดเสียงสด ระบบจะใช้อัดเสียงส่ง AI หรือพิมพ์ข้อความแทนได้
        </p>
      )}

      {/* ปุ่มไมค์ 4 สถานะ */}
      <div className="flex flex-col items-center gap-2 py-2">
        <button
          type="button"
          onClick={() => void handleToggleMic()}
          disabled={status === 'processing'}
          aria-label={status === 'listening' ? 'หยุดฟัง' : 'เริ่มพูด'}
          className={[
            'relative flex h-16 w-16 items-center justify-center rounded-full text-white shadow-md transition-colors disabled:opacity-60',
            status === 'listening'
              ? 'animate-pulse bg-red-600 hover:bg-red-700'
              : status === 'error'
                ? 'bg-amber-600 hover:bg-amber-700'
                : 'bg-emerald-700 hover:bg-emerald-800',
          ].join(' ')}
        >
          {status === 'processing' ? (
            <Loader2 className="h-7 w-7 animate-spin" />
          ) : status === 'error' ? (
            <MicOff className="h-7 w-7" />
          ) : (
            <Mic className="h-7 w-7" />
          )}
        </button>
        <p className="text-xs font-semibold text-stone-700 dark:text-stone-300">
          {status === 'ready' && 'แตะไมค์แล้วพูด เช่น "เมื่อวานซื้อปุ๋ย 250 วันนี้ขายผักได้ 800"'}
          {status === 'listening' &&
            (speechCtor ? 'กำลังฟัง... แตะอีกครั้งเพื่อหยุด' : 'กำลังอัดเสียง... แตะอีกครั้งเพื่อส่ง')}
          {status === 'processing' && 'กำลังให้ AI แยกรายการบัญชี...'}
          {status === 'error' && 'เกิดข้อผิดพลาด แตะไมค์เพื่อลองใหม่หรือแก้ไขข้อความ'}
        </p>
      </div>

      {/* ช่องแสดงข้อความสด (interim) และแก้ไขได้ก่อนส่ง */}
      <div>
        <label className="mb-1 block text-xs font-medium text-stone-600 dark:text-stone-400">
          ข้อความที่ถอดได้ (แก้ไขเพิ่มเติมได้)
        </label>
        <textarea
          rows={3}
          value={interimText ? `${transcript} ${interimText}`.trim() : transcript}
          onChange={(e) => {
            setInterimText('')
            setTranscript(e.target.value)
          }}
          placeholder="เช่น เมื่อวานซื้อปุ๋ยสองร้อยห้าสิบบาท วันนี้ขายผักได้แปดร้อย"
          className="w-full rounded-2xl border border-stone-300 bg-white p-3 text-sm text-stone-900 outline-none focus:border-emerald-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
        />
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <p className="text-[11px] text-stone-500 dark:text-stone-400">
        ความเป็นส่วนตัว: ข้อความจะถูกส่งให้ AI ช่วยแยกรายการบัญชีเท่านั้น ไม่เก็บไฟล์เสียงถาวร
      </p>

      <button
        type="button"
        disabled={status === 'processing' || (!transcript.trim() && !interimText.trim())}
        onClick={() => void handleAnalyzeText()}
        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
      >
        {status === 'processing' ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Send className="h-4 w-4" />
        )}
        ให้ AI แยกรายการเพื่อตรวจสอบ
      </button>
    </div>
  )
}
