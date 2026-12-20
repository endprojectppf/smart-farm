import {
  Activity,
  BookOpen,
  BookOpenCheck,
  Database,
  ExternalLink,
  FileText,
  GitBranch,
  Layers,
  Layout,
  Printer,
  Search,
  ShieldCheck,
  Users,
  Webhook,
  X,
} from 'lucide-react'
import { useEffect, useState, type ComponentType } from 'react'
import { BackButton } from '../../../components/ui/BackButton'
import { PROJECT_METADATA } from '../data/overviewAndArchData'
import type { DocsTabId } from '../types'
import { ApiAndEdgeSection, DatabaseSection } from './DocsSectionsDbApi'
import { FeaturesCatalogSection } from './DocsSectionsFeatures'
import { ArchitectureSection, OverviewSection } from './DocsSectionsOverview'
import { SecurityAndRolesSection, TestingAndOpsSection } from './DocsSectionsSecurityOps'
import { UmlAndFlowsSection } from './DocsSectionsUmlFlows'
import { WireframesSection } from './DocsSectionsWireframes'

const DOCS_TABS: Array<{ id: DocsTabId; label: string; icon: ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: '1. ภาพรวม', icon: BookOpen },
  { id: 'architecture', label: '2. สถาปัตยกรรม', icon: Layers },
  { id: 'uml_flows', label: '3-4. Use Case & Flow', icon: Users },
  { id: 'features', label: '5. ฟีเจอร์ 14 หน้า', icon: BookOpenCheck },
  { id: 'database', label: '6. ฐานข้อมูล 22 ตาราง', icon: Database },
  { id: 'api', label: '7. API & Edge Functions', icon: Webhook },
  { id: 'wireframe', label: '8. Wireframes & Routes', icon: Layout },
  { id: 'security', label: '9. สิทธิ์ & Security', icon: ShieldCheck },
  { id: 'testing_ops', label: '10. ทดสอบ & Deploy', icon: Activity },
]

interface LightboxState {
  src: string
  title: string
  sourceHref?: string
}

// หน้าศูนย์เอกสารและรายงานระบบฉบับสมบูรณ์ (/docs)
export function DocsPage() {
  const [tab, setTab] = useState<DocsTabId>('overview')
  const [viewAll, setViewAll] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [lightbox, setLightbox] = useState<LightboxState | null>(null)
  const [preparingPrint, setPreparingPrint] = useState(false)

  useEffect(() => {
    if (!lightbox) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [lightbox])

  const openLightbox = (src: string, title: string, sourceHref?: string) => {
    setLightbox({ src, title, sourceHref })
  }

  const handlePrintReport = () => {
    if (!viewAll) {
      setViewAll(true)
      setPreparingPrint(true)
      // รอให้รูป SVG และ Mermaid render ครบทุกบทก่อนเปิดหน้าต่างพิมพ์
      setTimeout(() => {
        setPreparingPrint(false)
        window.print()
      }, 650)
      return
    }
    window.print()
  }

  return (
    <section className="min-w-0 space-y-4">
      <div className="print:hidden">
        <BackButton
          fallbackTo="/"
          onStepBack={() => {
            if (lightbox) {
              setLightbox(null)
              return true
            }
            if (searchQuery.trim()) {
              setSearchQuery('')
              return true
            }
            if (viewAll) {
              setViewAll(false)
              return true
            }
            if (tab !== 'overview') {
              setTab('overview')
              return true
            }
            return false
          }}
        />
      </div>

      {/* หัวเรื่องรายงาน */}
      <div className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              <FileText className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                เอกสารประกอบรายงานระบบฉบับสมบูรณ์
              </h2>
              <p className="text-xs text-stone-600 dark:text-stone-400">
                {PROJECT_METADATA.title} — ครบทุกบท: ภาพรวม, สถาปัตยกรรม, UML Use Case, Flowchart/Sequence 9 กระบวนการ,
                สเปก 14 หน้า, DB 22 ตาราง, Edge Functions, Wireframes, ความปลอดภัย, ผลทดสอบ และ Deploy
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 print:hidden">
            <button
              type="button"
              onClick={() => setViewAll((v) => !v)}
              className={[
                'min-h-[44px] inline-flex items-center gap-1.5 rounded-2xl px-3.5 text-xs font-semibold transition-colors',
                viewAll
                  ? 'bg-emerald-700 text-white'
                  : 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300',
              ].join(' ')}
            >
              <GitBranch className="h-4 w-4" />
              {viewAll ? 'กำลังแสดงครบทั้ง 10 บท' : 'รวมเล่มครบทุกบท (10 บท)'}
            </button>

            <button
              type="button"
              onClick={handlePrintReport}
              disabled={preparingPrint}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-2xl bg-stone-900 px-3.5 text-xs font-semibold text-white hover:bg-stone-800 disabled:opacity-60 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
            >
              <Printer className="h-4 w-4" />
              {preparingPrint ? 'กำลังจัดหน้าพิมพ์...' : 'พิมพ์ / บันทึก PDF'}
            </button>
          </div>
        </div>

        {/* ช่องค้นหาในเอกสาร */}
        <div className="relative mt-3 print:hidden">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ค้นหาในรายงาน เช่น ชื่อตาราง, สูตรคำนวณ, Edge Function, UC-11, /admin..."
            className="min-h-[44px] w-full rounded-2xl border border-stone-200 bg-stone-50 pl-10 pr-10 text-xs text-stone-900 placeholder:text-stone-400 focus:border-emerald-600 focus:bg-white focus:outline-none dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="ล้างคำค้นหา"
              className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-200 dark:hover:bg-stone-800"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* แถบเลือกบทเรียน / หมวดเอกสาร (ซ่อนตอนพิมพ์ และซ่อนเมื่อเปิดรวมเล่ม 10 บทหากต้องการกดสลับ) */}
      <nav aria-label="หมวดเอกสารรายงาน" className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-5 print:hidden">
        {DOCS_TABS.map(({ id, label, icon: Icon }) => {
          const active = !viewAll && tab === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setViewAll(false)
                setTab(id)
              }}
              className={[
                'min-h-[44px] flex items-center justify-start gap-1.5 rounded-2xl px-3 text-left text-xs font-semibold transition-colors',
                active
                  ? 'bg-emerald-700 text-white'
                  : 'border border-stone-200 bg-white text-stone-700 hover:border-emerald-300 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300',
              ].join(' ')}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          )
        })}
      </nav>

      {/* เนื้อหาตามบท หรือโหมดรวมเล่ม 10 บท */}
      <div className="min-w-0 space-y-6">
        {(viewAll || tab === 'overview') && <OverviewSection searchQuery={searchQuery} />}
        {(viewAll || tab === 'architecture') && <ArchitectureSection />}
        {(viewAll || tab === 'uml_flows') && (
          <UmlAndFlowsSection searchQuery={searchQuery} onZoomImage={openLightbox} />
        )}
        {(viewAll || tab === 'features') && (
          <FeaturesCatalogSection searchQuery={searchQuery} onZoomImage={openLightbox} />
        )}
        {(viewAll || tab === 'database') && <DatabaseSection searchQuery={searchQuery} />}
        {(viewAll || tab === 'api') && <ApiAndEdgeSection searchQuery={searchQuery} />}
        {(viewAll || tab === 'wireframe') && (
          <WireframesSection searchQuery={searchQuery} onZoomImage={openLightbox} />
        )}
        {(viewAll || tab === 'security') && <SecurityAndRolesSection searchQuery={searchQuery} />}
        {(viewAll || tab === 'testing_ops') && <TestingAndOpsSection searchQuery={searchQuery} />}
      </div>

      {/* Lightbox ขยายภาพ SVG เต็มจอ */}
      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.title}
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightbox(null)
          }}
          className="fixed inset-0 z-50 flex flex-col bg-black/90 p-3 print:hidden sm:p-5"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-white">
            <h3 className="text-sm font-bold">{lightbox.title}</h3>
            <div className="flex flex-wrap gap-2">
              <a
                href={lightbox.src}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-white/25 px-3 text-xs font-semibold text-white hover:bg-white/10"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                เปิดไฟล์ SVG
              </a>
              {lightbox.sourceHref && (
                <a
                  href={lightbox.sourceHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-white/25 px-3 text-xs font-semibold text-white hover:bg-white/10"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  ดูโค้ดต้นฉบับ
                </a>
              )}
              <button
                type="button"
                onClick={() => setLightbox(null)}
                className="min-h-[40px] rounded-xl bg-red-600 px-3.5 text-xs font-bold text-white hover:bg-red-700"
              >
                ปิด (ESC)
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-auto rounded-2xl bg-white p-2">
            <img src={lightbox.src} alt={lightbox.title} className="mx-auto h-auto max-w-full" />
          </div>
        </div>
      )}
    </section>
  )
}
