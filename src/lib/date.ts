// ตัวช่วยจัดการวันที่ตามเขตเวลาไทย (Asia/Bangkok) เพื่อไม่ให้คลาดเคลื่อนในช่วงหลังเที่ยงคืน UTC

const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000

/** คืนวันที่รูปแบบ YYYY-MM-DD ตามเวลา Asia/Bangkok */
export function getBangkokDateString(date: Date = new Date()): string {
  try {
    const formatted = date.toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' })
    if (/^\d{4}-\d{2}-\d{2}$/.test(formatted)) {
      return formatted
    }
  } catch {
    // fallback ด้านล่างหากสภาพแวดล้อมไม่รองรับ timeZone
  }
  return new Date(date.getTime() + BANGKOK_OFFSET_MS).toISOString().slice(0, 10)
}
