import { AlertCircle, CheckCircle2, Clock, Eye, Plus, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useOverlay } from '../../../components/overlay/useOverlay'
import { ConfirmDialog } from '../../../components/ui/FloatingWindow'
import type { PlantCategory } from '../../../types/db'
import { mapAdminError } from '../api'
import { useAdminData, useAdminMutations } from '../hooks/useAdmin'
import { parseAdminSection, type AdminTab, type ApprovalItemType, type ApprovalQueueItem } from '../types'
import { AdminAnalyticsPanel } from './AdminAnalyticsPanel'
import { AdminHealthPanel } from './AdminHealthPanel'
import { AdminSatelliteMonitorPanel } from './AdminSatelliteMonitorPanel'
import { ApprovalDetailModal } from './ApprovalDetailModal'
import { ApprovalQueueTable } from './ApprovalQueueTable'

// หน้าหลักของ Admin Workspace (/admin?section=...) แสดงผลเต็มความกว้างหน้าจอ
export function AdminPage() {
  const [searchParams] = useSearchParams()
  const section = parseAdminSection(searchParams.get('section'))

  const [tab, setTab] = useState<AdminTab>('approvals')
  const { approvalsQuery, plantsQuery, varietiesQuery, diseasesQuery } = useAdminData()
  const mutations = useAdminMutations()

  const [plantName, setPlantName] = useState('')
  const [plantCat, setPlantCat] = useState<PlantCategory>('พืชสวน')
  const [plantDesc, setPlantDesc] = useState('')

  const [diseaseName, setDiseaseName] = useState('')
  const [diseaseSymptoms, setDiseaseSymptoms] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<{
    kind: 'plant' | 'variety' | 'disease'
    id: string
    label: string
  } | null>(null)

  const [selectedQueueList, setSelectedQueueList] = useState<ApprovalQueueItem[]>([])
  const { activeOverlay, openOverlay, closeOverlay } = useOverlay()
  const detailPayload =
    activeOverlay?.id === 'approval-detail'
      ? (activeOverlay.payload as { type: ApprovalItemType; id: string } | undefined)
      : undefined
  const selectedKey = detailPayload ?? null

  const queueItems = approvalsQuery.data ?? []
  const activeList = selectedQueueList.length > 0 ? selectedQueueList : queueItems
  const selectedIndex = selectedKey
    ? activeList.findIndex(
        (it) => it.item_type === selectedKey.type && it.item_id === selectedKey.id,
      )
    : -1
  const selectedItem =
    selectedKey && selectedIndex >= 0
      ? queueItems.find(
          (it) => it.item_type === selectedKey.type && it.item_id === selectedKey.id,
        ) ?? activeList[selectedIndex]
      : null

  const openDetailById = (type: ApprovalItemType, id: string) => {
    setSelectedQueueList(queueItems)
    openOverlay({
      id: 'approval-detail',
      surface: 'modal',
      payload: { type, id },
      instanceToken: `${type}:${id}`,
    })
  }

  const handleAddPlant = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)
    if (!plantName.trim()) {
      setFormError('กรุณากรอกชื่อพืช')
      return
    }
    try {
      await mutations.createPlant.mutateAsync({
        name: plantName,
        category: plantCat,
        description: plantDesc,
      })
      setPlantName('')
      setPlantDesc('')
    } catch (err) {
      setFormError(mapAdminError(err))
    }
  }

  const isDeleting =
    mutations.deletePlant.isPending ||
    mutations.deleteVariety.isPending ||
    mutations.deleteDisease.isPending

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return
    setDeleteError(null)
    try {
      if (pendingDelete.kind === 'plant') {
        await mutations.deletePlant.mutateAsync(pendingDelete.id)
      } else if (pendingDelete.kind === 'variety') {
        await mutations.deleteVariety.mutateAsync(pendingDelete.id)
      } else {
        await mutations.deleteDisease.mutateAsync(pendingDelete.id)
      }
      setPendingDelete(null)
    } catch (err) {
      setDeleteError(mapAdminError(err))
      setPendingDelete(null)
    }
  }

  const handleAddDisease = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)
    if (!diseaseName.trim()) {
      setFormError('กรุณากรอกชื่อโรคพืช')
      return
    }
    try {
      await mutations.createDisease.mutateAsync({
        name: diseaseName,
        symptoms: diseaseSymptoms,
        prevention: '',
      })
      setDiseaseName('')
      setDiseaseSymptoms('')
    } catch (err) {
      setFormError(mapAdminError(err))
    }
  }

  const activeQuery =
    tab === 'approvals'
      ? approvalsQuery
      : tab === 'plants'
        ? plantsQuery
        : tab === 'varieties'
          ? varietiesQuery
          : diseasesQuery

  const pendingCount = queueItems.filter((i) => i.approval_status === 'pending').length

  if (section === 'analytics') {
    return <AdminAnalyticsPanel />
  }

  if (section === 'satellite') {
    return <AdminSatelliteMonitorPanel />
  }

  if (section === 'health') {
    return <AdminHealthPanel />
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-6 w-6 text-emerald-700 dark:text-emerald-400" />
          <div>
            <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
              คิวอนุมัติและจัดการคลังความรู้
            </h2>
            <p className="text-xs text-stone-600 dark:text-stone-400">
              ตรวจสอบรายละเอียดก่อนอนุมัติหรือปฏิเสธ พร้อมบันทึกประวัติการตรวจ
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-stone-100 p-1 sm:grid-cols-4 dark:bg-stone-800">
          {(
            [
              ['approvals', `คิวอนุมัติ (${pendingCount})`],
              ['plants', 'พืช'],
              ['varieties', 'สายพันธุ์'],
              ['diseases', 'โรคพืช'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id)
                setFormError(null)
              }}
              className={[
                'min-h-[40px] rounded-xl px-3 text-xs font-semibold sm:text-sm',
                tab === id
                  ? 'bg-white text-emerald-800 shadow-sm dark:bg-stone-950 dark:text-emerald-300'
                  : 'text-stone-600 dark:text-stone-400',
              ].join(' ')}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'plants' && (
        <form
          onSubmit={handleAddPlant}
          className="space-y-2.5 rounded-3xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900"
        >
          <p className="text-sm font-bold">เพิ่มพืชใหม่</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input
              type="text"
              value={plantName}
              onChange={(e) => setPlantName(e.target.value)}
              placeholder="ชื่อพืช"
              className="min-h-[44px] rounded-2xl border border-stone-300 bg-white px-3 text-sm dark:border-stone-700 dark:bg-stone-950"
            />
            <select
              value={plantCat}
              onChange={(e) => setPlantCat(e.target.value as PlantCategory)}
              className="min-h-[44px] rounded-2xl border border-stone-300 bg-white px-3 text-sm dark:border-stone-700 dark:bg-stone-950"
            >
              <option value="พืชสวน">พืชสวน</option>
              <option value="พืชไร่">พืชไร่</option>
            </select>
            <input
              type="text"
              value={plantDesc}
              onChange={(e) => setPlantDesc(e.target.value)}
              placeholder="คำอธิบายสั้น ๆ (ไม่บังคับ)"
              className="min-h-[44px] rounded-2xl border border-stone-300 bg-white px-3 text-sm dark:border-stone-700 dark:bg-stone-950"
            />
          </div>
          {formError && <p className="text-xs text-red-600">{formError}</p>}
          <button
            type="submit"
            disabled={mutations.createPlant.isPending}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-emerald-700 px-5 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            <Plus className="h-4 w-4" />
            เพิ่มพืช
          </button>
        </form>
      )}

      {tab === 'diseases' && (
        <form
          onSubmit={handleAddDisease}
          className="space-y-2.5 rounded-3xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900"
        >
          <p className="text-sm font-bold">เพิ่มโรคพืชใหม่</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={diseaseName}
              onChange={(e) => setDiseaseName(e.target.value)}
              placeholder="ชื่อโรคพืช"
              className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3 text-sm dark:border-stone-700 dark:bg-stone-950"
            />
            <input
              type="text"
              value={diseaseSymptoms}
              onChange={(e) => setDiseaseSymptoms(e.target.value)}
              placeholder="อาการเบื้องต้น"
              className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white px-3 text-sm dark:border-stone-700 dark:bg-stone-950"
            />
          </div>
          {formError && <p className="text-xs text-red-600">{formError}</p>}
          <button
            type="submit"
            disabled={mutations.createDisease.isPending}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-emerald-700 px-5 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            <Plus className="h-4 w-4" />
            เพิ่มโรคพืช
          </button>
        </form>
      )}

      {activeQuery.isLoading && (
        <div className="h-24 animate-pulse rounded-3xl bg-stone-200 dark:bg-stone-800" />
      )}

      {!activeQuery.isLoading && activeQuery.isError && (
        <div className="rounded-3xl border border-red-200 bg-red-50 p-5 text-center dark:border-red-900/60 dark:bg-red-950/40">
          <AlertCircle className="mx-auto h-7 w-7 text-red-600" />
          <p className="mt-1 text-sm text-red-800 dark:text-red-200">
            {mapAdminError(activeQuery.error)}
          </p>
          <button
            type="button"
            onClick={() => void activeQuery.refetch()}
            className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-red-600 px-4 text-sm font-semibold text-white"
          >
            <RefreshCw className="h-4 w-4" />
            ลองใหม่
          </button>
        </div>
      )}

      {!activeQuery.isLoading &&
        !activeQuery.isError &&
        tab !== 'approvals' &&
        (activeQuery.data?.length ?? 0) === 0 && (
          <div className="rounded-3xl border border-stone-200 bg-white p-6 text-center text-sm text-stone-500 dark:border-stone-800 dark:bg-stone-900">
            ยังไม่มีข้อมูลในหมวดนี้
          </div>
        )}

      {deleteError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
        >
          <span>{deleteError}</span>
          <button
            type="button"
            onClick={() => setDeleteError(null)}
            className="shrink-0 font-semibold underline"
          >
            ปิด
          </button>
        </div>
      )}

      {tab === 'approvals' && !approvalsQuery.isLoading && !approvalsQuery.isError && (
        <ApprovalQueueTable
          items={queueItems}
          onSelectDetail={(item, list) => {
            setSelectedQueueList(list)
            openOverlay({
              id: 'approval-detail',
              surface: 'modal',
              payload: { type: item.item_type, id: item.item_id },
              instanceToken: `${item.item_type}:${item.item_id}`,
            })
          }}
        />
      )}

      {tab === 'plants' && !plantsQuery.isLoading && !plantsQuery.isError && (
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
          {(plantsQuery.data ?? []).map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-stone-900"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-bold">{p.name}</p>
                <p className="text-xs text-stone-500">{p.category}</p>
              </div>
              <button
                type="button"
                aria-label="ลบพืช"
                onClick={() => {
                  setDeleteError(null)
                  setPendingDelete({ kind: 'plant', id: p.id, label: p.name })
                }}
                className="touch-target flex items-center justify-center rounded-xl text-stone-400 hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'varieties' && !varietiesQuery.isLoading && !varietiesQuery.isError && (
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {(varietiesQuery.data ?? []).map((v) => (
            <div
              key={v.id}
              className="flex items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-stone-900"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{v.name}</p>
                <p className="text-xs text-stone-500">{v.plants?.name ?? '-'}</p>
              </div>
              <button
                type="button"
                onClick={() => openDetailById('variety', v.id)}
                className={[
                  'inline-flex min-h-[44px] items-center gap-1 rounded-xl px-3 text-xs font-semibold',
                  v.verified
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
                ].join(' ')}
              >
                {v.verified ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    ตรวจแล้ว
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    ดูรายละเอียด
                  </>
                )}
              </button>
              <button
                type="button"
                aria-label="ลบสายพันธุ์"
                onClick={() => {
                  setDeleteError(null)
                  setPendingDelete({ kind: 'variety', id: v.id, label: v.name })
                }}
                className="touch-target flex items-center justify-center rounded-xl text-stone-400 hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'diseases' && !diseasesQuery.isLoading && !diseasesQuery.isError && (
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {(diseasesQuery.data ?? []).map((d) => (
            <div
              key={d.id}
              className="flex items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-stone-900"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{d.name}</p>
                {d.symptoms && <p className="truncate text-xs text-stone-500">{d.symptoms}</p>}
              </div>
              <button
                type="button"
                onClick={() => openDetailById('disease', d.id)}
                className={[
                  'inline-flex min-h-[44px] items-center gap-1 rounded-xl px-3 text-xs font-semibold',
                  d.verified
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
                ].join(' ')}
              >
                {d.verified ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    ตรวจแล้ว
                  </>
                ) : (
                  <>
                    <Clock className="h-3.5 w-3.5" />
                    ตรวจดู
                  </>
                )}
              </button>
              <button
                type="button"
                aria-label="ลบโรคพืช"
                onClick={() => {
                  setDeleteError(null)
                  setPendingDelete({ kind: 'disease', id: d.id, label: d.name })
                }}
                className="touch-target flex items-center justify-center rounded-xl text-stone-400 hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {selectedItem && (
        <ApprovalDetailModal
          item={selectedItem}
          allItems={queueItems}
          hasPrev={selectedIndex > 0}
          hasNext={selectedIndex >= 0 && selectedIndex < activeList.length - 1}
          isSubmitting={mutations.processApproval.isPending}
          onPrev={() => {
            const prev = activeList[selectedIndex - 1]
            if (prev) openDetailById(prev.item_type, prev.item_id)
          }}
          onNext={() => {
            const next = activeList[selectedIndex + 1]
            if (next) openDetailById(next.item_type, next.item_id)
          }}
          onClose={() => closeOverlay('approval-detail')}
          onDecision={(params) => mutations.processApproval.mutateAsync(params)}
        />
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="ยืนยันการลบข้อมูล"
        description={
          pendingDelete
            ? `ต้องการลบ "${pendingDelete.label}" ออกจากคลังความรู้ใช่ไหม? หากมีข้อมูลแปลงหรือการวินิจฉัยอ้างอิงอยู่ ระบบอาจไม่อนุญาตให้ลบ`
            : ''
        }
        cancelLabel="ยกเลิก"
        confirmLabel="ยืนยันลบ"
        tone="danger"
        isSubmitting={isDeleting}
        onCancel={() => {
          if (!isDeleting) setPendingDelete(null)
        }}
        onConfirm={() => void handleConfirmDelete()}
      />
    </section>
  )
}
