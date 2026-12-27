# 05. API และ Edge Functions

[← กลับสารบัญหลัก](./README.md)

## สารบัญ
- [5.1 ภาพรวมการเชื่อมต่อ API](#51-ภาพรวมการเชื่อมต่อ-api)
- [5.2 Edge Function: chat](#52-edge-function-chat)
- [5.3 Edge Function: diagnose](#53-edge-function-diagnose)
- [5.4 Edge Function: parse-ledger](#54-edge-function-parse-ledger)
- [5.5 API ภายนอกฝั่ง Frontend (ไม่ต้องใช้ Key)](#55-api-ภายนอกฝั่ง-frontend-ไม่ต้องใช้-key)

---

## 5.1 ภาพรวมการเชื่อมต่อ API
- การเรียก Google Gemini API ทั้งหมดทำงานผ่าน **Supabase Edge Functions (Deno)** เท่านั้น โดยอ่านคีย์จาก `GEMINI_API_KEY` ใน Supabase Secrets
- ทุกฟังก์ชันใช้ค่าคงที่ `GEMINI_MODEL = 'gemini-4-hydrogen'` พร้อม `FALLBACK_MODELS` (`gemini-2.5-flash`, `gemini-2.5-flash-lite`, `gemini-2.0-flash`, `gemini-2.0-flash-lite`, `gemini-flash-latest`) และ `console.time` จับเวลาการทำงาน

---

## 5.2 Edge Function: `chat`
- **URL**: `${VITE_SUPABASE_URL}/functions/v1/chat`
- **Secret ที่ใช้**: `GEMINI_API_KEY`
- **Input (JSON)**:
  ```json
  {
    "message": "พริกปลูกระยะห่างเท่าไหร่",
    "contextText": "- พริก (พืชสวน): พืชผักสวนครัวยอดนิยม...",
    "history": [
      { "role": "user", "content": "สวัสดี" },
      { "role": "assistant", "content": "สวัสดีครับ มีอะไรให้ช่วยเรื่องสวนไหมครับ" }
    ]
  }
  ```
- **Output**:
  - สำเร็จ: `text/event-stream` (SSE) ส่งทีละ chunk: `data: {"delta":"..."}` และปิดท้ายด้วย `data: {"done":true,"model":"..."}`
  - กรณีไม่พร้อม/ผิดพลาด:
    - `400`: `{"error":"กรุณาพิมพ์คำถาม"}`
    - `503`: `{"error":"AI_NOT_CONFIGURED","message":"ระบบ AI ยังไม่พร้อมใช้งาน"}`
    - `502`/`500`: `{"error":"GEMINI_ERROR","message":"ระบบ AI ยังไม่พร้อมใช้งาน"}`

---

## 5.3 Edge Function: `diagnose`
- **URL**: `${VITE_SUPABASE_URL}/functions/v1/diagnose`
- **Secret ที่ใช้**: `GEMINI_API_KEY`
- **Input (JSON)** *(รูปถูกย่อไม่เกิน 1024px และบีบอัดเป็น JPEG ฝั่งเว็บก่อนส่ง)*:
  ```json
  {
    "imageBase64": "<base64-jpeg-string>",
    "mimeType": "image/jpeg",
    "plantName": "พริก"
  }
  ```
- **Output (JSON)**:
  - สำเร็จ (`200`):
    ```json
    {
      "disease_name": "โรคใบจุด",
      "severity": "medium",
      "confidence": 0.85,
      "steps": ["ตัดใบที่เป็นโรคออก", "ลดความชื้นและไม่รดน้ำโดนใบช่วงค่ำ"]
    }
    ```
  - ผิดพลาด: `400` (`INVALID_INPUT`), `503` (`AI_NOT_CONFIGURED`), `502` (`EMPTY_AI_RESPONSE`, `INVALID_AI_JSON`, `GEMINI_ERROR`), `500` (`INTERNAL_ERROR`) — คืนข้อความภาษาไทยให้หน้าเว็บแสดงได้ทันที

---

## 5.4 Edge Function: `parse-ledger`
- **URL**: `${VITE_SUPABASE_URL}/functions/v1/parse-ledger`
- **Header ที่ต้องส่ง**: `Authorization: Bearer <user_jwt_token>`, `apikey: <VITE_SUPABASE_ANON_KEY>`
- **Secret ที่ใช้**: `GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY` (ตัวหลัง Supabase ฉีดให้อัตโนมัติ)
- **การป้องกัน**: ตรวจ JWT ผ่าน `auth.getUser()`, จำกัดข้อความ `<= 1,000` ตัวอักษร, เสียงชั่วคราว `<= 2 MB`, Rate limit `10` ครั้ง/นาทีต่อผู้ใช้ *(หมายเหตุ: ใน Phase 1 ได้เพิ่ม `auth.getUser()` + `ai_request_logs` ให้ `chat` และ `diagnose` ด้วยเช่นกัน)*

---

## 5.6 Edge Function: `satellite-sync` (Phase 3 & Technical Review v3.2)
- **URL**: `${VITE_SUPABASE_URL}/functions/v1/satellite-sync`
- **Secret ที่ใช้**: `CDSE_CLIENT_ID`, `CDSE_CLIENT_SECRET` (หากยังไม่ตั้ง ระบบรองรับคำขอ `allowDemo: true` และติดป้าย `is_demo = true` ชัดเจน)
- **Input (JSON)**: `{ "plotId": "<uuid>", "days": 90, "allowDemo": false }`
- **กระบวนการและ Metadata ความโปร่งใส**:
  - ตรวจ `auth.getUser()` -> ตรวจสิทธิ์เจ้าของ `farm_plots` -> ดึงฝน 7 วัน Open-Meteo -> เรียก CDSE Statistical API (`NDVI`, `NDMI`, กรองเมฆ `SCL`) + Process API (PNG 384x384)
  - บันทึก Metadata ความละเอียดแบนด์ลง `satellite_scenes.metadata`: `processing_version: 's2-l2a-v3.2'`, `ndvi_bands: 'B08 (10m NIR), B04 (10m Red)'`, `ndmi_bands: 'B08 (10m NIR), B11 (20m SWIR -> ~10m resampled)'`, `scl_masked_classes: [1, 3, 8, 9, 10]`, `quality_status: sufficient | insufficient_valid_pixels` (เกณฑ์ `valid_pixel_ratio >= 0.40`)

---

## 5.7 Edge Function: `geoai-analyze` (Phase 5 & Context-aware Baseline v3.2)
- **URL**: `${VITE_SUPABASE_URL}/functions/v1/geoai-analyze`
- **Secret ที่ใช้**: `GEMINI_API_KEY` (ไม่บังคับ — มี Deterministic Rule Fallback)
- **Input (JSON)**: `{ "plotId": "<uuid>" }`
- **กระบวนการ**:
  - อ่าน Time-series `vegetation_indices` (คัดเฉพาะรอบที่ `valid_pixel_ratio >= 0.40` และ `cloud_cover_pct <= 65`) + `garden_logs`
  - คำนวณ **Context-aware Plot Baseline** (`same_plot_same_season` / `same_plot_history` Median / `crop_phase_default`), `Z-score`, `Delta NDVI/NDMI`, `SD เชิงพื้นที่`, การตรวจซ้ำหลายรอบ (`multi_pass_confirmed` ≥ 2 รอบปลอดเมฆ), และแยกฤดูผลัดใบยางพาราภาคใต้ (โดยยังตรวจจับ `patch_stress` หาก `SD >= 0.14` และค่าลดลงแรง)
  - ส่งเฉพาะตัวเลขสรุปให้ Gemini เรียบเรียงคำแนะนำภาษาไทยภายใต้ข้อกำหนดจัดลำดับความสำคัญ (ไม่ใช่คำวินิจฉัยโรค) -> บันทึกลง `anomaly_events` (fallback ปลอดภัยหากยังไม่ได้รัน `012`)
- **Input (JSON)**:
  ```json
  {
    "text": "เมื่อวานซื้อปุ๋ยสองร้อยห้าสิบบาท วันนี้ขายผักได้แปดร้อย",
    "currentDate": "2026-12-20",
    "timezone": "Asia/Bangkok",
    "incomeCategories": ["ขายผลผลิต", "เงินอุดหนุน/อื่น ๆ"],
    "expenseCategories": ["ค่ากล้าพันธุ์", "ค่าปุ๋ย", "ค่ายา/สารบำรุง", "ค่าแรง", "ค่าน้ำ/ไฟฟ้า", "อื่น ๆ"]
  }
  ```
- **Output (JSON)** *(ไม่บันทึกลง DB โดยตรง ส่งให้ผู้ใช้ตรวจสอบก่อนเสมอ)*:
  ```json
  {
    "entries": [
      { "date": "2026-12-19", "type": "expense", "category": "ค่าปุ๋ย", "description": "ซื้อปุ๋ย", "amount": 250, "confidence": 0.96 },
      { "date": "2026-12-20", "type": "income", "category": "ขายผลผลิต", "description": "ขายผัก", "amount": 800, "confidence": 0.97 }
    ],
    "unclear": []
  }
  ```
- **Error ที่เป็นไปได้**: `401` (`UNAUTHORIZED`), `429` (`RATE_LIMITED`), `400` (`EMPTY_INPUT`, `TEXT_TOO_LONG`, `AUDIO_TOO_LARGE`), `503` (`AI_NOT_CONFIGURED`), `502` (`EMPTY_AI_RESPONSE`, `INVALID_AI_JSON`, `GEMINI_ERROR`)

---

## 5.5 API ภายนอกฝั่ง Frontend (ไม่ต้องใช้ Key)
1. **Open-Meteo (`https://api.open-meteo.com/v1/forecast`)**: ดึงสภาพอากาศปัจจุบันและพยากรณ์ 7 วัน (`Asia/Bangkok`)
2. **OpenStreetMap Nominatim (`https://nominatim.openstreetmap.org/reverse`)**: แปลงพิกัด GPS เป็นชื่อ ตำบล/อำเภอ/จังหวัด/ประเทศ (`accept-language=th`) จำกัดเรียกไม่เกิน 1 ครั้ง/วินาที และแคชใน `localStorage`
