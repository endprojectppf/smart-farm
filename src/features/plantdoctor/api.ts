import { resolvePrivateStorageUrl } from '../../lib/storageUrl'
import { isSupabaseConfigured, supabase, supabaseAnonKey, supabaseUrl } from '../../lib/supabase'
import type { SeverityLevel, TreatmentPlanStep } from '../../types/db'
import type {
  DiagnoseResponse,
  DiagnosisCaseItem,
  DiagnosisResultView,
  SubmitDiagnosisResult,
} from './types'

const MAX_SIDE_PX = 1024
const JPEG_QUALITY = 0.8

export function mapDoctorError(err: unknown): string {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return 'เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่นะ'
  }
  const msg = err instanceof Error ? err.message.toLowerCase() : ''
  if (msg.includes('failed to fetch') || msg.includes('network')) {
    return 'เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่นะ'
  }
  return 'ไม่สามารถโหลดประวัติการวินิจฉัยได้ ลองใหม่อีกครั้งนะ'
}

// ย่อรูปด้านยาวสุดไม่เกิน 1024px และบีบอัดเป็น JPEG ฝั่งเบราว์เซอร์ก่อนส่ง
async function resizeImageToJpeg(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) return file
  const bitmap = await createImageBitmap(file)
  const longest = Math.max(bitmap.width, bitmap.height)
  const scale = longest > MAX_SIDE_PX ? MAX_SIDE_PX / longest : 1

  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    bitmap.close()
    return file
  }
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  return await new Promise<Blob>((resolve) => {
    canvas.toBlob((blob) => resolve(blob ?? file), 'image/jpeg', JPEG_QUALITY)
  })
}

async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer()
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

// แปลงและตรวจสอบผล JSON จาก Edge Function (รองรับหลายรูปแบบและกันผลว่าง)
function normalizeDiagnosePayload(raw: unknown): DiagnoseResponse | null {
  let candidate: unknown = raw

  if (typeof candidate === 'string') {
    const match = candidate.match(/\{[\s\S]*\}/)
    if (!match) return null
    try {
      candidate = JSON.parse(match[0])
    } catch {
      return null
    }
  }

  if (Array.isArray(candidate)) {
    candidate = candidate[0]
  }

  if (typeof candidate !== 'object' || candidate === null) return null

  const obj = candidate as Record<string, unknown>
  if (typeof obj.data === 'object' && obj.data !== null) {
    return normalizeDiagnosePayload(obj.data)
  }

  if (obj.error) return null

  const rawName = obj.disease_name ?? obj.diseaseName
  const diseaseName = typeof rawName === 'string' ? rawName.trim() : ''

  const rawSteps = obj.steps ?? obj.treatment_steps
  const steps = Array.isArray(rawSteps)
    ? rawSteps
        .map((s) => (typeof s === 'string' ? s.trim() : ''))
        .filter((s) => s.length > 0)
    : []

  // ถ้าผลลัพธ์ไม่มีทั้งชื่อโรคและขั้นตอนดูแล ถือว่าผลลัพธ์ว่าง
  if (!diseaseName && steps.length === 0) {
    return null
  }

  const rawSeverity = typeof obj.severity === 'string' ? obj.severity.toLowerCase() : 'medium'
  const severity: SeverityLevel =
    rawSeverity === 'low' || rawSeverity === 'high' ? rawSeverity : 'medium'

  let confidence: number | undefined
  if (typeof obj.confidence === 'number' && !Number.isNaN(obj.confidence)) {
    confidence = obj.confidence > 1 ? Math.min(1, obj.confidence / 100) : Math.max(0, obj.confidence)
  }

  return {
    disease_name: diseaseName || 'รอตรวจสอบเพิ่มเติม',
    severity,
    confidence,
    steps,
  }
}

export async function fetchDiagnosisCases(userId: string): Promise<DiagnosisCaseItem[]> {
  if (!isSupabaseConfigured) return []
  const { data, error } = await supabase
    .from('diagnosis_cases')
    .select('*, plants(name)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  const items = (data ?? []) as unknown as DiagnosisCaseItem[]
  return await Promise.all(
    items.map(async (item) => ({
      ...item,
      image_url: (await resolvePrivateStorageUrl(item.image_url, 'case-photos')) ?? item.image_url,
    })),
  )
}

// ส่งรูปและข้อความบรรยายอาการไปวินิจฉัยผ่าน Edge Function 'diagnose'
export async function submitDiagnosisCase(params: {
  userId: string
  plantId: string | null
  plantName: string | null
  symptoms: string
  file: File
}): Promise<SubmitDiagnosisResult> {
  if (!isSupabaseConfigured) {
    return { aiReady: false, message: 'ระบบ AI ยังไม่พร้อมใช้งาน' }
  }

  const resized = await resizeImageToJpeg(params.file)
  const filePath = `${params.userId}/${Date.now()}.jpg`
  const cleanSymptoms = params.symptoms.trim()

  let storedImageRef = ''
  let signedImageUrl: string | null = null
  let historyWarning: string | null = null
  const { error: uploadError } = await supabase.storage
    .from('case-photos')
    .upload(filePath, resized, { contentType: 'image/jpeg', upsert: false })

  if (uploadError) {
    historyWarning = 'ไม่สามารถบันทึกรูปลงประวัติได้ (กรุณาตรวจ bucket case-photos ใน Supabase)'
  } else {
    storedImageRef = `storage://case-photos/${filePath}`
    signedImageUrl = await resolvePrivateStorageUrl(storedImageRef, 'case-photos')
  }

  let parsedResult: DiagnoseResponse | null = null
  let errorMessage = 'ไม่สามารถวิเคราะห์ได้ กรุณาลองใหม่อีกครั้ง'

  try {
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData.session?.access_token
    if (!token) {
      return { aiReady: false, message: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' }
    }

    const imageBase64 = await blobToBase64(resized)
    const res = await fetch(`${supabaseUrl}/functions/v1/diagnose`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        imageBase64,
        mimeType: 'image/jpeg',
        plantName: params.plantName,
        symptoms: cleanSymptoms || undefined,
      }),
    })

    const rawText = await res.text()
    let rawJson: unknown = null
    try {
      rawJson = rawText ? JSON.parse(rawText) : null
    } catch {
      rawJson = rawText
    }

    const errObj =
      typeof rawJson === 'object' && rawJson !== null ? (rawJson as DiagnoseResponse) : null

    if (!res.ok || errObj?.error) {
      errorMessage = errObj?.message || 'ระบบ AI ยังไม่พร้อมใช้งาน'
    } else {
      parsedResult = normalizeDiagnosePayload(rawJson)
      if (!parsedResult) {
        errorMessage = 'ไม่สามารถวิเคราะห์ได้ กรุณาลองใหม่อีกครั้ง'
      }
    }
  } catch {
    errorMessage =
      typeof navigator !== 'undefined' && !navigator.onLine
        ? 'เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่นะ'
        : 'ไม่สามารถวิเคราะห์ได้ กรุณาลองใหม่อีกครั้ง'
  }

  if (!parsedResult) {
    return { aiReady: false, message: errorMessage }
  }

  const steps: TreatmentPlanStep[] = (parsedResult.steps ?? []).map((text, idx) => ({
    step: idx + 1,
    text,
    done: false,
  }))
  const severity: SeverityLevel =
    parsedResult.severity === 'low' || parsedResult.severity === 'high'
      ? parsedResult.severity
      : 'medium'

  if (storedImageRef) {
    const { error: insertError } = await supabase.from('diagnosis_cases').insert({
      user_id: params.userId,
      plant_id: params.plantId || null,
      image_url: storedImageRef,
      ai_disease_name: parsedResult.disease_name ?? 'รอตรวจสอบเพิ่มเติม',
      severity,
      ai_confidence: parsedResult.confidence ?? null,
      ai_raw: {
        ...parsedResult,
        user_symptoms: cleanSymptoms || null,
      },
      treatment_plan: steps,
      status: 'diagnosed',
    })
    if (insertError) {
      historyWarning = 'วิเคราะห์สำเร็จ แต่บันทึกประวัติลงฐานข้อมูลไม่สำเร็จ'
    }
  }

  const resultView: DiagnosisResultView = {
    diseaseName: parsedResult.disease_name ?? 'รอตรวจสอบเพิ่มเติม',
    severity,
    confidence: parsedResult.confidence ?? null,
    steps: parsedResult.steps ?? [],
    plantName: params.plantName,
    symptoms: cleanSymptoms || null,
    imageUrl: signedImageUrl,
  }

  return {
    aiReady: true,
    message: 'วิเคราะห์อาการเบื้องต้นสำเร็จ',
    result: resultView,
    historyWarning,
  }
}
