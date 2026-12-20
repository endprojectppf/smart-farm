import { ArrowUpDown, ChevronLeft, ChevronRight, Eye, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { ApprovalStatus } from '../../../types/db'
import {
  APPROVAL_STATUS_LABELS,
  APPROVAL_TYPE_LABELS,
  type ApprovalItemType,
  type ApprovalQueueItem,
} from '../types'

interface ApprovalQueueTableProps {
  items: ApprovalQueueItem[]
  onSelectDetail: (item: ApprovalQueueItem, filteredList: ApprovalQueueItem[]) => void
}

const PAGE_SIZE = 8

function formatShortDate(iso: string) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('th-TH', { year: '2-digit', month: 'short', day: 'numeric' })
}

// หน้ารายการรออนุมัติ: ค้นหา กรองตามประเภท/สถานะ/ช่วงวันที่ เรียงลำดับ แบ่งหน้า และปุ่มดูรายละเอียด
export function ApprovalQueueTable({ items, onSelectDetail }: ApprovalQueueTableProps) {
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<'all' | ApprovalItemType>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | ApprovalStatus>('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [sortDesc, setSortDesc] = useState(true)
  const [page, setPage] = useState(1)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = items.filter((item) => {
      if (typeFilter !== 'all' && item.item_type !== typeFilter) return false
      if (statusFilter !== 'all' && item.approval_status !== statusFilter) return false
      if (dateFrom && item.submitted_at.slice(0, 10) < dateFrom) return false
      if (dateTo && item.submitted_at.slice(0, 10) > dateTo) return false
      if (!q) return true
      return (
        item.title.toLowerCase().includes(q) ||
        item.submitter_name.toLowerCase().includes(q) ||
        (item.submitter_email ?? '').toLowerCase().includes(q)
      )
    })

    return [...list].sort((a, b) => {
      const diff = new Date(a.submitted_at).getTime() - new Date(b.submitted_at).getTime()
      return sortDesc ? -diff : diff
    })
  }, [items, search, typeFilter, statusFilter, dateFrom, dateTo, sortDesc])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  return (
    <div className="space-y-3">
      {/* ตัวกรองและค้นหา */}
      <div className="space-y-2 rounded-3xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-stone-900">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder="ค้นหาชื่อรายการ หรือชื่อ/อีเมลผู้ส่ง..."
            className="min-h-[44px] w-full rounded-2xl border border-stone-300 bg-white pr-3 pl-9 text-sm text-stone-900 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label="กรองตามประเภท"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as 'all' | ApprovalItemType)
              setPage(1)
            }}
            className="min-h-[44px] rounded-2xl border border-stone-300 bg-white px-2.5 text-xs dark:border-stone-700 dark:bg-stone-950"
          >
            <option value="all">ทุกประเภท</option>
            <option value="variety">สายพันธุ์พืช</option>
            <option value="disease">โรคพืช</option>
            <option value="diagnosis_case">เคสหมอพืช AI</option>
          </select>

          <select
            aria-label="กรองตามสถานะ"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'all' | ApprovalStatus)
              setPage(1)
            }}
            className="min-h-[44px] rounded-2xl border border-stone-300 bg-white px-2.5 text-xs dark:border-stone-700 dark:bg-stone-950"
          >
            <option value="all">ทุกสถานะ</option>
            <option value="pending">รออนุมัติ</option>
            <option value="approved">อนุมัติแล้ว</option>
            <option value="rejected">ปฏิเสธ</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <input
            type="date"
            aria-label="ตั้งแต่วันที่"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value)
              setPage(1)
            }}
            className="min-h-[44px] rounded-2xl border border-stone-300 bg-white px-2.5 text-xs dark:border-stone-700 dark:bg-stone-950"
          />
          <input
            type="date"
            aria-label="ถึงวันที่"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value)
              setPage(1)
            }}
            className="min-h-[44px] rounded-2xl border border-stone-300 bg-white px-2.5 text-xs dark:border-stone-700 dark:bg-stone-950"
          />
        </div>

        <div className="flex items-center justify-between text-xs text-stone-600 dark:text-stone-400">
          <span>พบทั้งหมด {filtered.length} รายการ</span>
          <button
            type="button"
            onClick={() => setSortDesc((v) => !v)}
            className="touch-target inline-flex items-center gap-1 rounded-xl px-2 font-semibold text-emerald-700 dark:text-emerald-400"
          >
            <ArrowUpDown className="h-3.5 w-3.5" />
            {sortDesc ? 'เรียง: ใหม่ไปเก่า' : 'เรียง: เก่าไปใหม่'}
          </button>
        </div>
      </div>

      {/* สถานะว่าง */}
      {pageItems.length === 0 ? (
        <div className="rounded-3xl border border-stone-200 bg-white p-6 text-center text-sm text-stone-500 dark:border-stone-800 dark:bg-stone-900">
          ไม่พบรายการที่ตรงกับเงื่อนไขการค้นหา
        </div>
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-stone-200 bg-white shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <table className="w-full min-w-[560px] text-left text-xs">
            <thead className="border-b border-stone-200 bg-stone-50 text-stone-600 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-400">
              <tr>
                <th className="px-3 py-3 font-semibold">ประเภท</th>
                <th className="px-3 py-3 font-semibold">ชื่อ / หัวข้อ</th>
                <th className="px-3 py-3 font-semibold">ผู้ส่ง</th>
                <th className="px-3 py-3 font-semibold">วันที่ส่ง</th>
                <th className="px-3 py-3 font-semibold">สถานะ</th>
                <th className="px-3 py-3 text-right font-semibold">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
              {pageItems.map((item) => (
                <tr key={`${item.item_type}-${item.item_id}`} className="hover:bg-stone-50/70 dark:hover:bg-stone-800/40">
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span className="rounded-full bg-stone-100 px-2 py-0.5 font-medium dark:bg-stone-800">
                      {APPROVAL_TYPE_LABELS[item.item_type]}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 font-semibold text-stone-900 dark:text-stone-100">
                    {item.title}
                  </td>
                  <td className="px-3 py-2.5 text-stone-600 dark:text-stone-400">
                    {item.submitter_name}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-stone-500">
                    {formatShortDate(item.submitted_at)}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span
                      className={[
                        'rounded-full px-2 py-0.5 font-semibold',
                        item.approval_status === 'approved'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : item.approval_status === 'rejected'
                            ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
                      ].join(' ')}
                    >
                      {APPROVAL_STATUS_LABELS[item.approval_status]}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onSelectDetail(item, filtered)}
                      className="touch-target inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      ดูรายละเอียด
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* แบ่งหน้า */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="touch-target inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-3 font-semibold disabled:opacity-40 dark:border-stone-800 dark:bg-stone-900"
          >
            <ChevronLeft className="h-4 w-4" />
            ก่อนหน้า
          </button>
          <span className="text-stone-600 dark:text-stone-400">
            หน้า {safePage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="touch-target inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-3 font-semibold disabled:opacity-40 dark:border-stone-800 dark:bg-stone-900"
          >
            ถัดไป
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  )
}
