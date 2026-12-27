import {
  AlertCircle,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Stethoscope,
} from 'lucide-react'
import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { BackButton } from '../../../components/ui/BackButton'
import { useAuth } from '../../auth/hooks/useAuth'
import { usePlantOptionsQuery } from '../../garden/hooks/useGardens'
import { mapDoctorError } from '../api'
import { useDiagnosisCasesQuery, useSubmitDiagnosisMutation } from '../hooks/useDiagnosis'
import { SEVERITY_LABELS, type DiagnosisResultView } from '../types'

// หน้าหมอพืช AI (/doctor และ /plantdoctor)
export function PlantDoctorPage() {
  const { user } = useAuth()
  const { data: plants } = usePlantOptionsQuery()
  const { data: cases, isLoading, isError, error, refetch } = useDiagnosisCasesQuery()
  const submitMutation = useSubmitDiagnosisMutation()

  const [plantId, setPlantId] = useState('')
  const [symptoms, setSymptoms] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState<{ type: 'warn' | 'ok'; text: string } | null>(null)
  const [latestResult, setLatestResult] = useState<DiagnosisResultView | null>(null)
  const [historyWarning, setHistoryWarning] = useState<string | null>(null)

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] ?? null
    setFile(selected)
    setStatusMsg(null)
    if (selected) setPreviewUrl(URL.createObjectURL(selected))
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setStatusMsg(null)
    setHistoryWarning(null)
    if (!user || !file) {
      setStatusMsg({ type: 'warn', text: 'กรุณาเลือกรูปถ่ายใบหรือลำต้นที่มีอาการก่อนนะ' })
      return
    }

    const plantName = (plants ?? []).find((p) => p.id === plantId)?.name ?? null
    const localPreview = previewUrl

    try {
      const res = await submitMutation.mutateAsync({
        userId: user.id,
        plantId: plantId || null,
        plantName,
        symptoms,
        file,
      })

      if (res.aiReady && res.result) {
        setLatestResult({
          ...res.result,
          imageUrl: res.result.imageUrl || localPreview,
        })
        setHistoryWarning(res.historyWarning ?? null)
        setStatusMsg({ type: 'ok', text: res.message })
        setFile(null)
        setPreviewUrl(null)
        setSymptoms('')
      } else {
        setLatestResult(null)
        setStatusMsg({
          type: 'warn',
          text: res.message || 'ไม่สามารถวิเคราะห์ได้ กรุณาลองใหม่อีกครั้ง',
        })
      }
    } catch {
      setLatestResult(null)
      setStatusMsg({
        type: 'warn',
        text: 'ไม่สามารถวิเคราะห์ได้ กรุณาลองใหม่อีกครั้ง',
      })
    }
  }

  return (
    <section className="space-y-4">
      <BackButton fallbackTo="/" hasUnsavedChanges={Boolean(file || symptoms.trim())} />
      <div>
        <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">หมอพืช AI (รุ่นเดิม)</h2>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          ถ่ายรูปใบหรืออาการผิดปกติเพื่อตรวจวิเคราะห์เบื้องต้น
        </p>
      </div>

      {/* แจ้งเตือนการลดบทบาท (Soft Deprecation) */}
      <div className="space-y-2 rounded-2xl border border-blue-200 bg-blue-50 p-3.5 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200">
        <p className="font-semibold">
          หมายเหตุ: ระบบกำลังยกระดับสู่การติดตามสุขภาพแปลงด้วยดาวเทียม GIS และ GeoAI
        </p>
        <p>
          หน้าหมอพืช AI แบบแนบรูปถูกลดบทบาทออกจากเมนูหลักเพื่อเน้นการวิเคราะห์เชิงพื้นที่ระดับแปลงเกษตรกร คุณยังดูเคสเดิมหรือสอบถามผู้ช่วยเกษตรกรได้ตามปกติ
        </p>
        <div className="flex flex-wrap gap-2 pt-0.5">
          <Link
            to="/garden"
            className="inline-flex min-h-9 items-center rounded-xl bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            ไปที่แปลงเกษตร / GIS
          </Link>
          <Link
            to="/chat"
            className="inline-flex min-h-9 items-center rounded-xl border border-blue-300 bg-white px-3 text-xs font-semibold text-blue-900 dark:border-blue-800 dark:bg-stone-900 dark:text-blue-200"
          >
            ถามผู้ช่วย AI
          </Link>
        </div>
      </div>

      {/* คำเตือนตามกฎความปลอดภัย */}
      <div className="space-y-1.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
        <p className="flex items-center gap-1.5 font-semibold">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          คำแนะนำเบื้องต้น ไม่ใช่การวินิจฉัยโดยผู้เชี่ยวชาญ
        </p>
        <p>หากใช้สารเคมี กรุณาสวมถุงมือ หน้ากาก อ่านฉลากอย่างเคร่งครัด และปรึกษาเกษตรอำเภอ</p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900"
      >
        <div>
          <label htmlFor="doctor-plant" className="mb-1 block text-xs font-medium">
            ชนิดพืช (ไม่บังคับ)
          </label>
          <select
            id="doctor-plant"
            value={plantId}
            onChange={(e) => setPlantId(e.target.value)}
            disabled={submitMutation.isPending}
            className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3 text-sm text-stone-900 disabled:opacity-60 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
          >
            <option value="">-- ไม่ระบุชนิดพืช --</option>
            {(plants ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <label className="touch-target flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-stone-300 bg-stone-50 px-4 py-3 text-sm font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-300">
          <Camera className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
          <span>{file ? file.name : 'เลือกรูปอาการพืช'}</span>
          <input
            type="file"
            accept="image/*"
            disabled={submitMutation.isPending}
            onChange={handleFileChange}
            className="sr-only"
          />
        </label>

        {previewUrl && (
          <img src={previewUrl} alt="ภาพอาการพืช" className="h-44 w-full rounded-2xl object-cover" />
        )}

        <div>
          <label htmlFor="doctor-symptoms" className="mb-1 block text-xs font-medium">
            บรรยายอาการเพิ่มเติม (ถ้ามี)
          </label>
          <textarea
            id="doctor-symptoms"
            rows={3}
            value={symptoms}
            disabled={submitMutation.isPending}
            onChange={(e) => setSymptoms(e.target.value)}
            placeholder="เช่น ใบมีจุดสีน้ำตาล ขอบใบเหลือง เริ่มเป็นมา 3 วัน"
            className="w-full rounded-2xl border border-stone-300 bg-white p-3 text-sm text-stone-900 outline-none focus:border-emerald-600 disabled:opacity-60 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
          />
        </div>

        {statusMsg && (
          <div
            role={statusMsg.type === 'warn' ? 'alert' : 'status'}
            className={[
              'flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-sm font-medium',
              statusMsg.type === 'warn'
                ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
            ].join(' ')}
          >
            {statusMsg.type === 'warn' ? (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{statusMsg.text}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitMutation.isPending}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
        >
          {submitMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Stethoscope className="h-4 w-4" />
          )}
          {submitMutation.isPending ? 'กำลังวิเคราะห์...' : 'ส่งวินิจฉัย'}
        </button>
      </form>

      {/* Loading Spinner ชัดเจนขณะรอผลจาก AI */}
      {submitMutation.isPending && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col items-center justify-center gap-2 rounded-3xl border border-emerald-200 bg-emerald-50/70 p-6 text-center dark:border-emerald-900/60 dark:bg-emerald-950/30"
        >
          <Loader2 className="h-9 w-9 animate-spin text-emerald-700 dark:text-emerald-400" />
          <p className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
            กำลังวิเคราะห์รูปภาพและอาการด้วย AI...
          </p>
          <p className="text-xs text-stone-600 dark:text-stone-400">
            กรุณารอสักครู่ ระบบกำลังประมวลผลคำแนะนำเบื้องต้นให้คุณ
          </p>
        </div>
      )}

      {/* แสดงผลลัพธ์การวินิจฉัยล่าสุดบนหน้าจอทันที */}
      {!submitMutation.isPending && latestResult && (
        <div className="space-y-3 rounded-3xl border border-emerald-300 bg-white p-4 shadow-sm dark:border-emerald-800 dark:bg-stone-900">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                ผลการวิเคราะห์เบื้องต้น
              </p>
              <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                {latestResult.diseaseName}
              </h3>
            </div>
            <span
              className={[
                'shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold',
                latestResult.severity === 'high'
                  ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                  : latestResult.severity === 'medium'
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
              ].join(' ')}
            >
              ความรุนแรง: {SEVERITY_LABELS[latestResult.severity]}
            </span>
          </div>

          {latestResult.imageUrl && (
            <img
              src={latestResult.imageUrl}
              alt={latestResult.diseaseName}
              className="h-40 w-full rounded-2xl object-cover"
            />
          )}

          <div className="flex flex-wrap gap-3 text-xs text-stone-600 dark:text-stone-400">
            {latestResult.plantName && <span>พืช: {latestResult.plantName}</span>}
            {latestResult.confidence != null && (
              <span>ความมั่นใจ AI: {Math.round(latestResult.confidence * 100)}%</span>
            )}
          </div>

          {latestResult.symptoms && (
            <p className="rounded-2xl bg-stone-50 px-3 py-2 text-xs text-stone-700 dark:bg-stone-950 dark:text-stone-300">
              <strong>อาการที่ระบุ:</strong> {latestResult.symptoms}
            </p>
          )}

          {latestResult.steps.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-stone-800 dark:text-stone-200">
                คำแนะนำการดูแลเบื้องต้น:
              </p>
              <ol className="list-decimal space-y-1 pl-5 text-sm text-stone-700 dark:text-stone-300">
                {latestResult.steps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </div>
          )}

          {historyWarning && (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
              {historyWarning}
            </p>
          )}
        </div>
      )}

      <div className="space-y-2.5">
        <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">ประวัติการตรวจ</h3>

        {isLoading && (
          <div className="h-20 animate-pulse rounded-3xl bg-stone-200 dark:bg-stone-800" />
        )}

        {!isLoading && isError && (
          <div className="rounded-3xl border border-red-200 bg-red-50 p-5 text-center dark:border-red-900/60 dark:bg-red-950/40">
            <AlertCircle className="mx-auto h-7 w-7 text-red-600" />
            <p className="mt-1 text-sm text-red-800 dark:text-red-200">{mapDoctorError(error)}</p>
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

        {!isLoading && !isError && (cases?.length ?? 0) === 0 && (
          <div className="rounded-3xl border border-stone-200 bg-white p-6 text-center text-sm text-stone-500 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-400">
            ยังไม่มีประวัติการวินิจฉัยโรคพืช
          </div>
        )}

        {!isLoading && !isError && (cases?.length ?? 0) > 0 && (
          <div className="space-y-2">
            {cases!.map((c) => {
              const userSymptoms =
                typeof c.ai_raw?.user_symptoms === 'string' ? c.ai_raw.user_symptoms : null
              const planSteps = Array.isArray(c.treatment_plan) ? c.treatment_plan : []
              return (
                <div
                  key={c.id}
                  className="space-y-2 rounded-2xl border border-stone-200 bg-white p-3 dark:border-stone-800 dark:bg-stone-900"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={c.image_url}
                      alt={c.ai_disease_name || 'เคสวินิจฉัย'}
                      className="h-14 w-14 shrink-0 rounded-xl object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-bold text-stone-900 dark:text-stone-100">
                          {c.ai_disease_name || 'รอตรวจสอบ'}
                        </p>
                        {c.approval_status && (
                          <span
                            className={[
                              'rounded-full px-2 py-0.5 text-[11px] font-semibold',
                              c.approval_status === 'approved'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : c.approval_status === 'rejected'
                                  ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
                            ].join(' ')}
                          >
                            {c.approval_status === 'approved'
                              ? 'อนุมัติแล้ว'
                              : c.approval_status === 'rejected'
                                ? 'ปฏิเสธ'
                                : 'รอตรวจ'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-stone-500 dark:text-stone-400">
                        {c.plants?.name ? `${c.plants.name} • ` : ''}
                        {c.severity ? `ความรุนแรง: ${SEVERITY_LABELS[c.severity]}` : ''}
                        {c.ai_confidence != null
                          ? ` • มั่นใจ ${Math.round(c.ai_confidence * 100)}%`
                          : ''}
                      </p>
                      {c.approval_status === 'rejected' && c.rejection_reason && (
                        <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                          เหตุผลจากแอดมิน: {c.rejection_reason}
                        </p>
                      )}
                    </div>
                  </div>

                  {userSymptoms && (
                    <p className="text-xs text-stone-600 dark:text-stone-400">
                      อาการที่ระบุ: {userSymptoms}
                    </p>
                  )}

                  {planSteps.length > 0 && (
                    <ul className="list-disc space-y-0.5 pl-5 text-xs text-stone-700 dark:text-stone-300">
                      {planSteps.map((s) => (
                        <li key={s.step}>{s.text}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
