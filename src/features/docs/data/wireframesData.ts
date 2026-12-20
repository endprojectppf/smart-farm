import type { WireframeDoc } from '../types'

export const ROUTE_MAP_TABLE = [
  { path: '/', component: 'HomePage.tsx', purpose: 'หน้าแรก สรุปอากาศ เตือนรดน้ำ และเมนูลัด', access: 'ทั่วไป (Guest+)' },
  { path: '/library', component: 'LibraryPage.tsx', purpose: 'คลังความรู้พืช ค้นหา และกรองหมวด', access: 'ทั่วไป' },
  { path: '/library/:id', component: 'PlantDetailPage.tsx', purpose: 'รายละเอียดพืช สายพันธุ์ ระยะเติบโต และเพิ่มลงสวน', access: 'ทั่วไป' },
  { path: '/doctor, /plantdoctor', component: 'PlantDoctorPage.tsx', purpose: 'หมอพืช AI แนบรูป + บรรยายอาการ + ประวัติเคส', access: 'RequireAuth' },
  { path: '/chat', component: 'ChatPage.tsx', purpose: 'แชตผู้ช่วย AI (RAG + Streaming + สั่งเสียง)', access: 'RequireAuth' },
  { path: '/more', component: 'MorePage.tsx', purpose: 'ศูนย์รวมเมนูลัดฟีเจอร์ย่อยทั้งหมด', access: 'ทั่วไป' },
  { path: '/garden', component: 'GardenListPage.tsx', purpose: 'รายการพืชในสวนของฉัน + ป้ายเตือนรดน้ำ', access: 'RequireAuth' },
  { path: '/garden/new', component: 'GardenFormPage.tsx', purpose: 'ฟอร์มเพิ่มพืชลงสวน (รองรับ ?plantId=)', access: 'RequireAuth' },
  { path: '/garden/:id', component: 'GardenDetailPage.tsx', purpose: 'รายละเอียดพืชในสวน + บันทึก/ลบกิจกรรม', access: 'RequireAuth' },
  { path: '/garden/:id/edit', component: 'GardenFormPage.tsx', purpose: 'ฟอร์มแก้ไขข้อมูลพืชในสวน', access: 'RequireAuth' },
  { path: '/weather', component: 'WeatherPage.tsx', purpose: 'พยากรณ์อากาศ 7 วัน + GPS & ชื่อสถานที่ไทย', access: 'ทั่วไป' },
  { path: '/calculator', component: 'CalculatorPage.tsx', purpose: 'คำนวณต้น ปุ๋ย น้ำ + เลือกพืชแนะนำจาก crops', access: 'ทั่วไป' },
  { path: '/ledger', component: 'LedgerPage.tsx', purpose: 'บัญชีครัวเรือน + ปุ่มพูด AI + ตารางตรวจสอบ', access: 'RequireAuth' },
  { path: '/planner', component: 'PlannerPage.tsx', purpose: 'วางแผนทำไร่ + สวิตช์กำไรสุทธิ + พิมพ์/คัดลอก', access: 'RequireAuth' },
  { path: '/settings', component: 'SettingsPage.tsx', purpose: 'ธีม ขนาดฟอนต์ แก้โปรไฟล์ และแจ้งเตือน', access: 'ทั่วไป / สมาชิก' },
  { path: '/auth', component: 'AuthPage.tsx', purpose: 'เข้าสู่ระบบ สมัครสมาชิก และโปรไฟล์', access: 'ทั่วไป' },
  { path: '/admin', component: 'AdminPage.tsx', purpose: 'คิวอนุมัติ Modal รายละเอียด/ก่อน-หลัง + จัดการพืช/โรค', access: 'RequireAdmin' },
  { path: '/docs', component: 'DocsPage.tsx', purpose: 'ศูนย์เอกสารรายงานระบบฉบับสมบูรณ์ในแอป', access: 'ทั่วไป' },
]

export const WIREFRAMES_LIST: WireframeDoc[] = [
  { id: 'sitemap', group: 'แผนผังรวม', title: 'แผนผังการนำทางทั้งระบบ (Sitemap & BackButton Rules)', device: 'แผนผังรวม', routeRef: '/*', svgPath: '/report-assets/wireframes/sitemap.svg', description: 'แสดงโครงสร้างเส้นทางทั้ง 18 Routes เชื่อมจาก Bottom Navigation 5 ปุ่ม, เมนูเพิ่มเติม (/more) และกฎปุ่ม BackButton' },

  { id: 'home-desktop', group: 'หน้าหลักและเมนู', title: 'หน้าแรก (Home Dashboard) — Desktop 1440px', device: 'Desktop 1440px', routeRef: '/', svgPath: '/report-assets/wireframes/home-desktop.svg', description: 'โครงร่างหน้าแรกแสดงการ์ดทักทาย สภาพอากาศวันนี้ ตัวเตือนรดน้ำ 2 วัน และเมนูลัดบนจอเดสก์ท็อป' },
  { id: 'home-mobile', group: 'หน้าหลักและเมนู', title: 'หน้าแรก (Home Dashboard) — Mobile 390px', device: 'Mobile 390px', routeRef: '/', svgPath: '/report-assets/wireframes/home-mobile.svg', description: 'โครงร่างหน้าแรกแบบ Mobile-first พร้อม Bottom Navigation 5 ปุ่ม' },
  { id: 'more-desktop', group: 'หน้าหลักและเมนู', title: 'เมนูเพิ่มเติม (More Menu) — Desktop 1440px', device: 'Desktop 1440px', routeRef: '/more', svgPath: '/report-assets/wireframes/more-desktop.svg', description: 'รายการทางลัดทั้งหมดพร้อมป้ายสถานะ "พร้อมใช้งาน" และเมนู /admin เฉพาะแอดมิน' },
  { id: 'more-mobile', group: 'หน้าหลักและเมนู', title: 'เมนูเพิ่มเติม (More Menu) — Mobile 390px', device: 'Mobile 390px', routeRef: '/more', svgPath: '/report-assets/wireframes/more-mobile.svg', description: 'เมนูเพิ่มเติมเรียงคอลัมน์เดียวกดง่ายด้วยมือเดียวบนมือถือ' },

  { id: 'auth-desktop', group: 'บัญชีและตั้งค่า', title: 'เข้าสู่ระบบ / สมัครสมาชิก (Auth) — Desktop 1440px', device: 'Desktop 1440px', routeRef: '/auth', svgPath: '/report-assets/wireframes/auth-desktop.svg', description: 'หน้าจอสลับแท็บ Login / Register และหน้าโปรไฟล์เมื่อล็อกอินแล้ว' },
  { id: 'auth-mobile', group: 'บัญชีและตั้งค่า', title: 'เข้าสู่ระบบ / สมัครสมาชิก (Auth) — Mobile 390px', device: 'Mobile 390px', routeRef: '/auth', svgPath: '/report-assets/wireframes/auth-mobile.svg', description: 'ฟอร์มยืนยันตัวตนขนาดมือถือปุ่มสูง >= 44px' },
  { id: 'settings-desktop', group: 'บัญชีและตั้งค่า', title: 'ตั้งค่า โปรไฟล์ และการแจ้งเตือน — Desktop 1440px', device: 'Desktop 1440px', routeRef: '/settings', svgPath: '/report-assets/wireframes/settings-desktop.svg', description: 'สวิตช์ธีมสว่าง/มืด ปรับขนาดฟอนต์ ฟอร์มโปรไฟล์ และรายการแจ้งเตือนจำลอง' },
  { id: 'settings-mobile', group: 'บัญชีและตั้งค่า', title: 'ตั้งค่า โปรไฟล์ และการแจ้งเตือน — Mobile 390px', device: 'Mobile 390px', routeRef: '/settings', svgPath: '/report-assets/wireframes/settings-mobile.svg', description: 'โครงร่างหน้าตั้งค่าบนมือถือ' },

  { id: 'library-desktop', group: 'คลังความรู้และสวน', title: 'คลังความรู้พืช (Library) — Desktop 1440px', device: 'Desktop 1440px', routeRef: '/library', svgPath: '/report-assets/wireframes/library-desktop.svg', description: 'ช่องค้นหา ตัวกรองหมวด และการ์ดพืชพร้อมป้ายตรวจสอบจากแอดมิน' },
  { id: 'library-mobile', group: 'คลังความรู้และสวน', title: 'คลังความรู้พืช (Library) — Mobile 390px', device: 'Mobile 390px', routeRef: '/library', svgPath: '/report-assets/wireframes/library-mobile.svg', description: 'คลังความรู้พืชบนมือถือพร้อมตัวกรองเลื่อนแนวนอน' },
  { id: 'garden-desktop', group: 'คลังความรู้และสวน', title: 'สวนของฉัน (My Garden) — Desktop 1440px', device: 'Desktop 1440px', routeRef: '/garden', svgPath: '/report-assets/wireframes/garden-desktop.svg', description: 'รายการแปลงปลูกและป้ายเตือนรดน้ำสีเหลืองเมื่อเกิน 2 วัน' },
  { id: 'garden-mobile', group: 'คลังความรู้และสวน', title: 'สวนของฉัน (My Garden) — Mobile 390px', device: 'Mobile 390px', routeRef: '/garden', svgPath: '/report-assets/wireframes/garden-mobile.svg', description: 'สวนของฉันบนหน้าจอมือถือ' },

  { id: 'weather-desktop', group: 'เครื่องมือเกษตร', title: 'พยากรณ์อากาศและสถานที่ปัจจุบัน — Desktop 1440px', device: 'Desktop 1440px', routeRef: '/weather', svgPath: '/report-assets/wireframes/weather-desktop.svg', description: 'ตัวเลือกจังหวัด ปุ่มตำแหน่งปัจจุบัน การ์ดชื่อตำบล/อำเภอ/จังหวัด และตาราง 7 วัน' },
  { id: 'weather-mobile', group: 'เครื่องมือเกษตร', title: 'พยากรณ์อากาศและสถานที่ปัจจุบัน — Mobile 390px', device: 'Mobile 390px', routeRef: '/weather', svgPath: '/report-assets/wireframes/weather-mobile.svg', description: 'หน้าจอพยากรณ์อากาศบนมือถือ' },
  { id: 'calculator-desktop', group: 'เครื่องมือเกษตร', title: 'เครื่องคำนวณและคำนวณน้ำ — Desktop 1440px', device: 'Desktop 1440px', routeRef: '/calculator', svgPath: '/report-assets/wireframes/calculator-desktop.svg', description: 'CropPicker, แบนเนอร์ค่าแนะนำ, ป้าย "แนะนำ", และแท็บ จำนวนต้น / ปุ๋ย / คำนวณน้ำ' },
  { id: 'calculator-mobile', group: 'เครื่องมือเกษตร', title: 'เครื่องคำนวณและคำนวณน้ำ — Mobile 390px', device: 'Mobile 390px', routeRef: '/calculator', svgPath: '/report-assets/wireframes/calculator-mobile.svg', description: 'หน้าเครื่องคำนวณบนมือถือ' },

  { id: 'ledger-desktop', group: 'การเงินและวางแผน', title: 'บัญชีครัวเรือนและปุ่มพูด — Desktop 1440px', device: 'Desktop 1440px', routeRef: '/ledger', svgPath: '/report-assets/wireframes/ledger-desktop.svg', description: 'การ์ดสรุปรายรับ/รายจ่าย/คงเหลือ ปุ่มไมค์ "พูด" และรายการบัญชี' },
  { id: 'ledger-mobile', group: 'การเงินและวางแผน', title: 'บัญชีครัวเรือนและปุ่มพูด — Mobile 390px', device: 'Mobile 390px', routeRef: '/ledger', svgPath: '/report-assets/wireframes/ledger-mobile.svg', description: 'หน้าบัญชีครัวเรือนบนมือถือ' },
  { id: 'planner-desktop', group: 'การเงินและวางแผน', title: 'วางแผนทำไร่ & สวิตช์กำไรสุทธิ — Desktop 1440px', device: 'Desktop 1440px', routeRef: '/planner', svgPath: '/report-assets/wireframes/planner-desktop.svg', description: 'สวิตช์เปิด/ปิดกำไรสุทธิ ปุ่มพิมพ์รายงาน และฟอร์มคำนวณต้นทุน-รายได้' },
  { id: 'planner-mobile', group: 'การเงินและวางแผน', title: 'วางแผนทำไร่ & สวิตช์กำไรสุทธิ — Mobile 390px', device: 'Mobile 390px', routeRef: '/planner', svgPath: '/report-assets/wireframes/planner-mobile.svg', description: 'หน้าวางแผนทำไร่บนมือถือ' },

  { id: 'plantdoctor-desktop', group: 'ผู้ช่วย AI', title: 'หมอพืช AI (Plant Doctor) — Desktop 1440px', device: 'Desktop 1440px', routeRef: '/doctor', svgPath: '/report-assets/wireframes/plantdoctor-desktop.svg', description: 'กล่องคำเตือนความปลอดภัย ฟอร์มแนบรูป และประวัติเคสพร้อมสถานะอนุมัติ' },
  { id: 'plantdoctor-mobile', group: 'ผู้ช่วย AI', title: 'หมอพืช AI (Plant Doctor) — Mobile 390px', device: 'Mobile 390px', routeRef: '/doctor', svgPath: '/report-assets/wireframes/plantdoctor-mobile.svg', description: 'หน้าหมอพืช AI บนมือถือ' },
  { id: 'chat-desktop', group: 'ผู้ช่วย AI', title: 'แชตผู้ช่วยสวน (AI Chat) — Desktop 1440px', device: 'Desktop 1440px', routeRef: '/chat', svgPath: '/report-assets/wireframes/chat-desktop.svg', description: 'ห้องแชตบับเบิล ปุ่มล้างแชต คำถามยอดนิยม และปุ่มไมค์สั่งเสียง' },
  { id: 'chat-mobile', group: 'ผู้ช่วย AI', title: 'แชตผู้ช่วยสวน (AI Chat) — Mobile 390px', device: 'Mobile 390px', routeRef: '/chat', svgPath: '/report-assets/wireframes/chat-mobile.svg', description: 'ห้องแชตผู้ช่วยสวนบนมือถือ' },

  { id: 'admin-desktop', group: 'ผู้ดูแลระบบ', title: 'ระบบจัดการแอดมิน (คิวอนุมัติ) — Desktop 1440px', device: 'Desktop 1440px', routeRef: '/admin', svgPath: '/report-assets/wireframes/admin-desktop.svg', description: 'ตารางคิวอนุมัติ 3 ประเภท ตัวกรอง ค้นหา แบ่งหน้า และปุ่มดูรายละเอียด' },
  { id: 'admin-mobile', group: 'ผู้ดูแลระบบ', title: 'ระบบจัดการแอดมิน (คิวอนุมัติ) — Mobile 390px', device: 'Mobile 390px', routeRef: '/admin', svgPath: '/report-assets/wireframes/admin-mobile.svg', description: 'หน้าจัดการแอดมินบนมือถือ' },

  { id: 'docs-desktop', group: 'เอกสารระบบ', title: 'ศูนย์เอกสารในแอป (/docs) — Desktop 1440px', device: 'Desktop 1440px', routeRef: '/docs', svgPath: '/report-assets/wireframes/docs-desktop.svg', description: 'ภาพร่างโครงสร้างหน้าเอกสารระบบเวอร์ชันเดสก์ท็อป' },
  { id: 'docs-mobile', group: 'เอกสารระบบ', title: 'ศูนย์เอกสารในแอป (/docs) — Mobile 390px', device: 'Mobile 390px', routeRef: '/docs', svgPath: '/report-assets/wireframes/docs-mobile.svg', description: 'ภาพร่างหน้าเอกสารระบบบนมือถือ' },

  { id: 'state-voice-review', group: 'State พิเศษ & Modal', title: 'State: หน้าตรวจสอบก่อนบันทึก (ปุ่มพูดในบัญชี)', device: 'State พิเศษ', routeRef: '/ledger (Review)', svgPath: '/report-assets/wireframes/state-voice-review.svg', description: 'ตารางแก้ไขได้หลัง AI แยกข้อมูลจากเสียง พร้อมไฮไลต์ confidence ต่ำ และยอดรวมก่อนกดยืนยันบันทึก' },
  { id: 'state-admin-detail', group: 'State พิเศษ & Modal', title: 'State: หน้าต่างรายละเอียด & อนุมัติ/ปฏิเสธ (Admin Modal)', device: 'State พิเศษ', routeRef: '/admin (Modal)', svgPath: '/report-assets/wireframes/state-admin-detail.svg', description: 'Modal ดูรายละเอียดครบ รูปขยาย ดาวน์โหลด JSON ข้อมูลผู้ส่ง เทียบก่อน/หลัง และ approval_logs' },
  { id: 'state-confirm-dialog', group: 'State พิเศษ & Modal', title: 'State: หน้าต่างยืนยัน (ลบข้อมูล / ข้อมูลยังไม่บันทึก)', device: 'State พิเศษ', routeRef: 'Dialog กลาง', svgPath: '/report-assets/wireframes/state-confirm-dialog.svg', description: 'กล่องยืนยันป้องกันความผิดพลาดก่อนออกขณะมีค่าค้างหรือก่อนลบข้อมูล' },
  { id: 'state-empty-error', group: 'State พิเศษ & Modal', title: 'State: สถานะว่าง (Empty) และผิดพลาด (Error)', device: 'State พิเศษ', routeRef: 'All Pages', svgPath: '/report-assets/wireframes/state-empty-error.svg', description: 'รูปแบบมาตรฐานของการแสดงสถานะข้อมูลว่างและกล่อง Error ภาษาไทยพร้อมปุ่มลองใหม่' },
]
