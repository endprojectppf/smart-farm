import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  History,
  Loader2,
  Maximize2,
  User as UserIcon,
  X,
  XCircle,
} from 'lucide-react'
import { useState } from 'react'
import { mapAdminError } from '../api'
import { useApprovalLogsQuery } from '../hooks/useAdmin'
import {
  APPROVAL_STATUS_LABELS,
  APPROVAL_TYPE_LABELS,
  type ApprovalItemType,
  type ApprovalQueueItem,
} from '../types'

interface ApprovalDetailModalProps {
  item: ApprovalQueueItem
  allItems: ApprovalQueueItem[]
  hasPrev: boolean
  hasNext: boolean
  isSubmitting: boolean
  onPrev: () => void
  onNext: () => void
  onClose: () => void
  onDecision: (params: {
    itemType: ApprovalItemType
    itemId: string
    action: 'approved' | 'rejected'
    reason?: string
  }) => Promise<void>
}

function formatDateTime(iso: string | null) {
  if (!iso) return '-'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('th-TH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

// หน้าต่างรายละเอียดรายการอนุมัติ: แสดงข้อมูลครบ, รูปขยายได้, ดาวน์โหลด, ก่อน/หลัง, ประวัติ และยืนยันอนุมัติ/ปฏิเสธ
export function ApprovalDetailModal({
  item,
  allItems,
  hasPrev,
  hasNext,
  isSubmitting,
  onPrev,
  onNext,
  onClose,
  onDecision,
}: ApprovalDetailModalProps) {
  const logsQuery = useApprovalLogsQuery(item.item_type, item.item_id)
  const [zoomImage, setZoomImage] = useState(false)
  const [pendingAction, setPendingAction] = useState<'approved' | 'rejected' | null>(null)
  const [reason, setReason] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const previousSubmissions = item.submitter_id
    ? allItems.filter(
        (other) =>
          other.submitter_id === item.submitter_id &&
          !(other.item_type === item.item_type && other.item_id === item.item_id),
      )
    : []

  const handleDownloadAttachment = () => {
    const attachment = {
      type: APPROVAL_TYPE_LABELS[item.item_type],
      title: item.title,
      status: APPROVAL_STATUS_LABELS[item.approval_status],
      submitted_at: item.submitted_at,
      submitter: {
        name: item.submitter_name,
        email: item.submitter_email,
      },
      data: item.payload,
      image_url: item.image_url,
    }
    const blob = new Blob([JSON.stringify(attachment, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${item.item_type}-${item.item_id.slice(0, 8)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleConfirmDecision = async () => {
    if (!pendingAction) return
    setErrorMsg(null)
    if (pendingAction === 'rejected' && !reason.trim()) {
      setErrorMsg('กรุณากรอกเหตุผลที่ปฏิเสธก่อนยืนยันนะ')
      return
    }
    try {
      await onDecision({
        itemType: item.item_type,
        itemId: item.item_id,
        action: pendingAction,
        reason: pendingAction === 'rejected' ? reason.trim() : undefined,
      })
      setPendingAction(null)
      setReason('')
    } catch (err) {
      setErrorMsg(mapAdminError(err))
    }
  }

  const payloadEntries = Object.entries(item.payload ?? {})

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`รายละเอียด ${item.title}`}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
    >
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-xl sm:rounded-3xl dark:bg-stone-900">
        {/* ส่วนหัว Modal + ปุ่มย้อนกลับ / ปิด */}
        <div className="flex items-center justify-between gap-2 border-b border-stone-200 px-4 py-3 dark:border-stone-800">
          <button
            type="button"
            onClick={onClose}
            className="touch-target inline-flex items-center gap-1.5 rounded-xl px-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            <ArrowLeft className="h-4 w-4" />
            ย้อนกลับ
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={!hasPrev || isSubmitting}
              onClick={onPrev}
              aria-label="รายการก่อนหน้า"
              className="touch-target inline-flex items-center gap-1 rounded-xl border border-stone-200 px-2.5 text-xs font-semibold text-stone-700 disabled:opacity-40 dark:border-stone-700 dark:text-stone-200"
            >
              <ChevronLeft className="h-4 w-4" />
              ก่อนหน้า
            </button>
            <button
              type="button"
              disabled={!hasNext || isSubmitting}
              onClick={onNext}
              aria-label="รายการถัดไป"
              className="touch-target inline-flex items-center gap-1 rounded-xl border border-stone-200 px-2.5 text-xs font-semibold text-stone-700 disabled:opacity-40 dark:border-stone-700 dark:text-stone-200"
            >
              ถัดไป
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่าง"
              className="touch-target flex items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* เนื้อหารายละเอียด */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 text-sm">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                {APPROVAL_TYPE_LABELS[item.item_type]}
              </span>
              <h3 className="mt-1 text-lg font-bold text-stone-900 dark:text-stone-100">
                {item.title}
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                ส่งเมื่อ {formatDateTime(item.submitted_at)}
              </p>
            </div>

            <span
              className={[
                'rounded-full px-3 py-1 text-xs font-bold',
                item.approval_status === 'approved'
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                  : item.approval_status === 'rejected'
                    ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
              ].join(' ')}
            >
              {APPROVAL_STATUS_LABELS[item.approval_status]}
            </span>
          </div>

          {item.rejection_reason && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
              <strong>เหตุผลที่ปฏิเสธล่าสุด:</strong> {item.rejection_reason}
            </div>
          )}

          {/* รูปภาพ + ขยาย + ดาวน์โหลดไฟล์แนบ */}
          <div className="flex flex-wrap items-center gap-2">
            {item.image_url && (
              <button
                type="button"
                onClick={() => setZoomImage(true)}
                className="group relative overflow-hidden rounded-2xl border border-stone-200 dark:border-stone-700"
              >
                <img
                  src={item.image_url}
                  alt={item.title}
                  className="h-32 w-44 object-cover"
                />
                <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-lg bg-black/70 px-2 py-1 text-[11px] text-white">
                  <Maximize2 className="h-3 w-3" />
                  คลิกขยาย
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleDownloadAttachment}
              className="touch-target inline-flex items-center gap-1.5 rounded-2xl border border-stone-200 bg-stone-50 px-3.5 text-xs font-semibold text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
            >
              <Download className="h-4 w-4" />
              ดาวน์โหลดข้อมูลแนบ (.json)
            </button>
          </div>

          {/* ข้อมูลผู้ส่ง */}
          <div className="rounded-2xl border border-stone-200 bg-stone-50 p-3.5 text-xs dark:border-stone-800 dark:bg-stone-950">
            <p className="mb-1.5 flex items-center gap-1.5 font-bold text-stone-800 dark:text-stone-200">
              <UserIcon className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              ข้อมูลผู้ส่ง
            </p>
            <div className="grid grid-cols-1 gap-1 sm:grid-cols-3">
              <p>
                <span className="text-stone-500">ชื่อ: </span>
                <span className="font-medium">{item.submitter_name}</span>
              </p>
              <p className="truncate">
                <span className="text-stone-500">อีเมล: </span>
                <span className="font-medium">{item.submitter_email || '-'}</span>
              </p>
              <p>
                <span className="text-stone-500">วันที่สมัคร: </span>
                <span className="font-medium">{formatDateTime(item.submitter_joined_at)}</span>
              </p>
            </div>
          </div>

          {/* ข้อมูลทุกฟิลด์ที่ส่งมา (และเปรียบเทียบก่อน/หลังถ้ามี previous_snapshot) */}
          <div className="space-y-2 rounded-2xl border border-stone-200 p-3.5 dark:border-stone-800">
            <h4 className="text-xs font-bold text-stone-800 dark:text-stone-200">
              {item.previous_snapshot ? 'เปรียบเทียบข้อมูล ก่อน / หลัง แก้ไข' : 'รายละเอียดข้อมูลทั้งหมด'}
            </h4>
            <div className="divide-y divide-stone-100 text-xs dark:divide-stone-800">
              {payloadEntries.map(([key, value]) => {
                const prevVal = item.previous_snapshot?.[key]
                const changed = prevVal !== undefined && String(prevVal) !== String(value)
                return (
                  <div
                    key={key}
                    className={[
                      'grid grid-cols-3 gap-2 py-2',
                      changed ? 'rounded-lg bg-amber-50/70 px-2 dark:bg-amber-950/30' : '',
                    ].join(' ')}
                  >
                    <span className="font-medium text-stone-500 dark:text-stone-400">{key}</span>
                    <div className="col-span-2 space-y-0.5">
                      {changed && (
                        <p className="text-[11px] text-red-600 line-through dark:text-red-400">
                          เดิม: {String(prevVal)}
                        </p>
                      )}
                      <p className="break-words font-medium text-stone-900 dark:text-stone-100">
                        {String(value || '-')}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* ประวัติการส่งก่อนหน้าของผู้ส่งคนเดียวกัน */}
          {previousSubmissions.length > 0 && (
            <div className="space-y-1.5 rounded-2xl border border-stone-200 p-3.5 text-xs dark:border-stone-800">
              <h4 className="font-bold text-stone-800 dark:text-stone-200">
                รายการอื่นของผู้ส่งคนนี้ ({previousSubmissions.length})
              </h4>
              <div className="space-y-1">
                {previousSubmissions.slice(0, 5).map((prev) => (
                  <div key={`${prev.item_type}-${prev.item_id}`} className="flex justify-between gap-2">
                    <span className="truncate">{prev.title}</span>
                    <span className="shrink-0 text-stone-500">
                      {APPROVAL_STATUS_LABELS[prev.approval_status]}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ประวัติการตรวจ (approval_logs) */}
          <div className="space-y-1.5 rounded-2xl border border-stone-200 p-3.5 text-xs dark:border-stone-800">
            <h4 className="flex items-center gap-1.5 font-bold text-stone-800 dark:text-stone-200">
              <History className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              ประวัติการตรวจ (Audit Log)
            </h4>
            {logsQuery.isLoading ? (
              <p className="text-stone-500">กำลังโหลดประวัติ...</p>
            ) : (logsQuery.data?.length ?? 0) === 0 ? (
              <p className="text-stone-500">ยังไม่มีประวัติการตรวจสำหรับรายการนี้</p>
            ) : (
              <div className="space-y-1.5">
                {logsQuery.data!.map((log) => (
                  <div key={log.id} className="rounded-xl bg-stone-50 p-2 dark:bg-stone-950">
                    <p className="font-semibold">
                      {log.action === 'approved' ? 'อนุมัติ' : 'ปฏิเสธ'} โดย {log.admin_name}{' '}
                      <span className="font-normal text-stone-500">
                        ({formatDateTime(log.created_at)})
                      </span>
                    </p>
                    {log.reason && <p className="mt-0.5 text-red-700 dark:text-red-300">เหตุผล: {log.reason}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* กล่องยืนยันก่อนอนุมัติ / ปฏิเสธ */}
          {pendingAction && (
            <div
              role="alertdialog"
              className="space-y-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 dark:border-amber-800 dark:bg-amber-950/40"
            >
              <p className="flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-200">
                <AlertTriangle className="h-4 w-4" />
                {pendingAction === 'approved'
                  ? `ยืนยันอนุมัติ "${item.title}" ใช่ไหม?`
                  : `ยืนยันปฏิเสธ "${item.title}" (ต้องระบุเหตุผล)`}
              </p>

              {pendingAction === 'rejected' && (
                <textarea
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="ระบุเหตุผลที่ปฏิเสธ (ผู้ส่งจะเห็นข้อความนี้)..."
                  className="w-full rounded-xl border border-stone-300 bg-white p-2.5 text-xs text-stone-900 outline-none focus:border-red-500 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                />
              )}

              {errorMsg && <p className="text-xs font-medium text-red-600">{errorMsg}</p>}

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => {
                    setPendingAction(null)
                    setErrorMsg(null)
                  }}
                  className="min-h-[44px] flex-1 rounded-xl border border-stone-300 bg-white text-xs font-semibold text-stone-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void handleConfirmDecision()}
                  className={[
                    'min-h-[44px] inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold text-white disabled:opacity-60',
                    pendingAction === 'approved'
                      ? 'bg-emerald-700 hover:bg-emerald-800'
                      : 'bg-red-600 hover:bg-red-700',
                  ].join(' ')}
                >
                  {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {pendingAction === 'approved' ? 'ยืนยันอนุมัติ' : 'ยืนยันปฏิเสธ'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* แถบปุ่มด้านล่าง */}
        <div className="flex gap-2 border-t border-stone-200 p-3 dark:border-stone-800">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => {
              setPendingAction('rejected')
              setErrorMsg(null)
            }}
            className="min-h-[44px] inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            <XCircle className="h-4 w-4" />
            ปฏิเสธ
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => {
              setPendingAction('approved')
              setErrorMsg(null)
            }}
            className="min-h-[44px] inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-emerald-700 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            อนุมัติ
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="min-h-[44px] rounded-2xl border border-stone-300 bg-white px-4 text-xs font-semibold text-stone-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
          >
            ปิด
          </button>
        </div>
      </div>

      {/* Modal ขยายรูปภาพ */}
      {zoomImage && item.image_url && (
        <div
          onClick={() => setZoomImage(false)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 p-4"
        >
          <button
            type="button"
            aria-label="ปิดรูปขยาย"
            onClick={() => setZoomImage(false)}
            className="touch-target fixed top-4 right-4 flex items-center justify-center rounded-full bg-white/20 text-white"
          >
            <X className="h-6 w-6" />
          </button>
          <img
            src={item.image_url}
            alt={item.title}
            className="max-h-[85dvh] max-w-full rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  )
}
