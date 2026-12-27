import {
  BookOpen,
  Calculator,
  CalendarRange,
  CloudSun,
  FileText,
  Home,
  MapPin,
  MessageCircle,
  Satellite,
  Settings,
  Wallet,
} from 'lucide-react'

export const PRIMARY_NAV_ITEMS = [
  { to: '/', label: 'หน้าแรก', mobileLabel: 'หน้าแรก', icon: Home, end: true },
  { to: '/garden', label: 'แปลงเกษตร / GIS', mobileLabel: 'แปลง GIS', icon: MapPin, end: false },
  { to: '/analysis', label: 'วิเคราะห์ดาวเทียม', mobileLabel: 'วิเคราะห์', icon: Satellite, end: false },
  { to: '/chat', label: 'ผู้ช่วย GeoAI', mobileLabel: 'ผู้ช่วย AI', icon: MessageCircle, end: false },
] as const

export const DESKTOP_EXTRA_MAIN_ITEMS = [
  { to: '/library', label: 'คลังพืชภาคใต้', icon: BookOpen, badge: '4 พืชหลัก' },
] as const

export const SECONDARY_TOOL_ITEMS = [
  { to: '/library', label: 'คลังความรู้พืชภาคใต้', icon: BookOpen, badge: 'หลัก' },
  { to: '/weather', label: 'พยากรณ์อากาศ 7 วัน', icon: CloudSun, badge: 'พร้อมใช้งาน' },
  { to: '/calculator', label: 'เครื่องคำนวณปลูก/ปุ๋ย/น้ำ', icon: Calculator, badge: 'เครื่องมือ' },
  { to: '/ledger', label: 'บัญชีครัวเรือน (รองรับเสียง)', icon: Wallet, badge: 'เครื่องมือ' },
  { to: '/planner', label: 'วางแผนทำไร่ & กำไรสุทธิ', icon: CalendarRange, badge: 'เครื่องมือ' },
] as const

export const SYSTEM_NAV_ITEMS = [
  { to: '/settings', label: 'ตั้งค่าแอปและการแสดงผล', icon: Settings },
  { to: '/docs', label: 'เอกสารและคู่มือระบบ (/docs)', icon: FileText },
] as const
