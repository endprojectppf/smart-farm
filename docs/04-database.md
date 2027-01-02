# 04. โครงสร้างฐานข้อมูล (Database & RLS)

[← กลับสารบัญหลัก](./README.md)

## สารบัญ
- [4.1 แผนภาพความสัมพันธ์ (ER Diagram)](#41-แผนภาพความสัมพันธ์-er-diagram)
- [4.2 รายละเอียดตารางหลัก (22 ตารางจาก 001, 005, 006 — รวมทั้งหมดในระบบ 30 ตาราง)](#42-รายละเอียดตารางหลัก-22-ตารางจาก-001-005-006--รวมทั้งหมดในระบบ-30-ตาราง)
- [4.3 ฟังก์ชัน SQL (Triggers & RPC)](#43-ฟังก์ชัน-sql-triggers--rpc)
- [4.4 Storage Buckets และ Policies](#44-storage-buckets-และ-policies)
- [4.5 ตารางและฟังก์ชันส่วนขยาย (Phase 1–6: Migrations `007`–`012`)](#45-ตารางและฟังก์ชันส่วนขยาย-phase-16-migrations-007012)

---

## 4.1 แผนภาพความสัมพันธ์ (ER Diagram)

```mermaid
erDiagram
  profiles ||--o{ gardens : "owns"
  plants ||--o{ gardens : "referenced_by (003)"
  plants ||--o{ varieties : "has"
  varieties ||--o{ growth_stages : "has"
  varieties ||--o{ growth_metrics : "has"
  gardens ||--o{ garden_logs : "has"
  gardens ||--o{ reminders : "has"
  plants ||--o{ plant_diseases : "affected_by"
  diseases ||--o{ plant_diseases : "affects"
  diseases ||--o{ treatments : "treated_by"
  profiles ||--o{ diagnosis_cases : "creates"
  diagnosis_cases ||--o{ case_followups : "has"
  diagnosis_cases ||--o| kb_approved : "becomes"
  profiles ||--o{ ledger_entries : "records"
  profiles ||--o{ farm_plans : "makes"
  profiles ||--o{ chat_messages : "sends"
  profiles ||--o{ approval_logs : "audits (006)"
  crops
```

---

## 4.2 รายละเอียดตารางหลัก (22 ตารางจาก 001, 005, 006 — รวมทั้งหมดในระบบ 30 ตาราง)

### กลุ่มที่ 1: ผู้ใช้และการแจ้งเตือน
| ตาราง | คอลัมน์และชนิดข้อมูล | ความสัมพันธ์ & RLS |
|---|---|---|
| `profiles` | `id` (uuid PK), `full_name` (text), `phone` (text), `address` (text), `role` ('user'\|'admin'), `notify_channel` ('app'\|'line'\|'sms'), `font_scale` (numeric), `theme` (text), `created_at` (timestamptz) | FK `id -> auth.users(id)`<br>**RLS (`own_profile`)**: เจ้าของหรือ `is_admin()` |
| `mock_notifications` | `id` (uuid PK), `user_id` (uuid), `channel` (text), `message` (text), `created_at` (timestamptz) | FK `user_id -> profiles`<br>**RLS (`own_mock_notifications`)**: เจ้าของหรือ `is_admin()` |

### กลุ่มที่ 2: คลังความรู้พืชและเครื่องคำนวณ
| ตาราง | คอลัมน์และชนิดข้อมูล | ความสัมพันธ์ & RLS |
|---|---|---|
| `plants` | `id` (uuid PK), `name` (text unique), `category` ('พืชไร่'\|'พืชสวน'), `description` (text), `image_url` (text), `search` (tsvector), `updated_at` (timestamptz) | **RLS**: ทุกคนอ่านได้, แก้ไขเฉพาะ `is_admin()` |
| `varieties` | `id` (uuid PK), `plant_id` (uuid), `name` (text), `trees_per_rai` (int), `spacing_m` (text), `price_per_tree` (numeric), `sunlight`, `water_note`, `fertilizer_note`, `harvest_start_year` (int), `description`, `verified` (boolean), `approval_status` (`006`), `rejection_reason` (`006`), `submitted_by` (`006`), `previous_snapshot` (jsonb, `006`), `updated_at` | FK `plant_id -> plants`<br>**RLS**: ทุกคนอ่านได้, แก้ไขเฉพาะ `is_admin()` |
| `growth_stages` | `id`, `variety_id`, `stage_order`, `stage_name`, `age_from_month`, `age_to_month`, `water_l_per_tree_week`, `fertilizer_formula`, `fertilizer_g_per_tree`, `note` | FK `variety_id -> varieties`<br>**RLS**: ทุกคนอ่านได้, แก้ไขเฉพาะ `is_admin()` |
| `growth_metrics` | `id`, `variety_id`, `age_year`, `height_cm`, `canopy_cm`, `yield_kg_per_tree`, `water_l_per_week`, `fertilizer_g_per_year`, `cost_per_rai` | FK `variety_id -> varieties`<br>**RLS**: ทุกคนอ่านได้, แก้ไขเฉพาะ `is_admin()` |
| `crops` *(005)* | `id` (uuid PK), `name_th` (text unique), `category` ('พืชไร่'\|'พืชสวน'\|'ผักสวนครัว'\|'ไม้ผล'), `row_spacing_m`, `col_spacing_m`, `trees_per_rai`, `price_per_tree`, `fertilizer_g_per_tree`, `water_l_per_tree_day`, `yield_kg_per_rai`, `harvest_days`, `note`, `created_at` | Seed 22 ชนิด<br>**RLS**: ทุกคนอ่านได้ (`read_crops`), แก้ไขเฉพาะ `is_admin()` |

### กลุ่มที่ 3: สวนและกิจกรรมของเกษตรกร
| ตาราง | คอลัมน์และชนิดข้อมูล | ความสัมพันธ์ & RLS |
|---|---|---|
| `gardens` | `id`, `user_id`, `name`, `plant_id` (`003`), `variety_id`, `area_rai`, `tree_count`, `planted_on`, `location_note` (`003`), `photo_url` (`003`), `lat`, `lon`, `created_at` | FK `user_id -> profiles`, `plant_id -> plants`<br>**RLS (`own_gardens`)**: เจ้าของหรือ `is_admin()` |
| `garden_logs` | `id`, `garden_id`, `log_type` ('water'\|'fertilize'\|'medicine'\|'harvest'\|'note'), `amount`, `unit`, `note`, `photo_url`, `logged_at` | FK `garden_id -> gardens`<br>**RLS (`own_garden_logs`)**: ตรวจผ่านเจ้าของ `gardens` |
| `reminders` | `id`, `user_id`, `garden_id`, `type`, `title`, `due_at`, `repeat_days`, `done`, `source` | FK `user_id -> profiles`<br>**RLS (`own_reminders`)**: เจ้าของหรือ `is_admin()` |

### กลุ่มที่ 4: โรคพืชและการวินิจฉัย
| ตาราง | คอลัมน์และชนิดข้อมูล | ความสัมพันธ์ & RLS |
|---|---|---|
| `diseases` | `id`, `name` (unique), `symptoms`, `cause`, `severity_guide`, `prevention`, `image_url`, `verified`, `approval_status` (`006`), `rejection_reason` (`006`), `submitted_by` (`006`), `previous_snapshot` (`006`), `search` | **RLS**: ทุกคนอ่านได้, แก้ไขเฉพาะ `is_admin()` |
| `plant_diseases` | `plant_id`, `disease_id` | FK `plants`, `diseases` / **RLS**: ทุกคนอ่านได้, แก้เฉพาะแอดมิน |
| `treatments` | `id`, `disease_id`, `severity`, `method`, `chemical_name`, `dosage`, `safety_warning`, `duration_days`, `step_order` | FK `disease_id -> diseases` / **RLS**: ทุกคนอ่านได้, แก้เฉพาะแอดมิน |
| `diagnosis_cases` | `id`, `user_id`, `garden_id`, `plant_id`, `image_url`, `ai_disease_name`, `disease_id`, `severity`, `ai_confidence`, `ai_raw`, `treatment_plan`, `status`, `approval_status` (`006`), `rejection_reason` (`006`), `created_at` | FK `user_id -> profiles`<br>**RLS (`own_diagnosis_cases`)**: เจ้าของหรือ `is_admin()` |
| `case_followups` | `id`, `case_id`, `result_photo_url`, `rating`, `outcome`, `user_note`, `confirmed_at` | **RLS (`own_followups`)**: ตรวจผ่านเจ้าของเคส |
| `kb_approved` | `id`, `case_id` (unique), `disease_id`, `summary`, `approved_by`, `approved_at` | **RLS**: ทุกคนอ่านได้, แก้ไขเฉพาะ `is_admin()` |

### กลุ่มที่ 5: การเงิน แชต และ Audit Log
| ตาราง | คอลัมน์และชนิดข้อมูล | ความสัมพันธ์ & RLS |
|---|---|---|
| `ledger_entries` | `id`, `user_id`, `garden_id`, `entry_type` ('income'\|'expense'), `category`, `amount`, `note`, `entry_date`, `source` | FK `user_id -> profiles`<br>**RLS (`own_ledger_entries`)**: เจ้าของหรือ `is_admin()` |
| `farm_plans` | `id`, `user_id`, `name`, `variety_id`, `area_rai`, `tree_count`, `inputs` (jsonb), `result` (jsonb), `summary_text`, `created_at` | FK `user_id -> profiles`<br>**RLS (`own_farm_plans`)**: เจ้าของหรือ `is_admin()` |
| `chat_messages` | `id`, `user_id`, `role` ('user'\|'assistant'), `content`, `context`, `created_at` | FK `user_id -> profiles`<br>**RLS (`own_chat_messages`)**: เจ้าของหรือ `is_admin()` |
| `popular_questions` | `question` (PK), `count`, `updated_at` | **RLS**: ทุกคนอ่านได้, แก้เฉพาะ `is_admin()` |
| `usage_stats` | `id` (bigserial), `event`, `user_id`, `meta`, `created_at` | **RLS**: insert ได้ทุกคน, select เฉพาะ `is_admin()` |
| `approval_logs` *(006)* | `id` (uuid PK), `item_type` ('variety'\|'disease'\|'diagnosis_case'), `item_id`, `admin_id`, `action` ('approved'\|'rejected'), `reason`, `created_at` | FK `admin_id -> profiles`<br>**RLS**: select/insert เฉพาะ `is_admin()` |

---

## 4.3 ฟังก์ชัน SQL (Triggers & RPC)
- `handle_new_user()` (`001`, แก้ไข `search_path` ใน `002`): สร้างแถวใน `profiles` อัตโนมัติเมื่อสมัครสมาชิกใหม่
- `is_admin()` (`001`, แก้ไข `search_path` ใน `002`): คืนค่า `true` เมื่อ `profiles.role = 'admin'`
- `get_admin_approval_queue()` (`006`): ดึงรายการ `varieties`, `diseases`, `diagnosis_cases` พร้อมข้อมูลผู้ส่ง (ตรวจ `is_admin()`)
- `get_admin_approval_logs(p_item_type, p_item_id)` (`006`): ดึงประวัติการตรวจย้อนหลัง (ตรวจ `is_admin()`)
- `process_approval(p_item_type, p_item_id, p_action, p_reason)` (`006`): อนุมัติ/ปฏิเสธ + บันทึก `approval_logs` + อัปเดต `kb_approved` + แจ้งเตือนใน Transaction เดียว

---

## 4.4 Storage Buckets และ Policies
- `garden-photos` (Private ตั้งแต่ `012`, เดิม Public ใน `003`): อัปโหลด/แก้ไข/ลบ/อ่านเฉพาะเจ้าของโฟลเดอร์ `auth.uid()/*` และ `is_admin()` (`012_technical_review_geoai_quality.sql`) — หน้าเว็บแปลงเป็น Signed URL ผ่าน `resolvePrivateStorageUrl()`
- `case-photos` (Private ตั้งแต่ `012`, เดิม Public ใน `004`): อัปโหลด/ลบ/อ่านเฉพาะเจ้าของโฟลเดอร์ `auth.uid()/*` และ `is_admin()` (`012_technical_review_geoai_quality.sql`)
- `satellite-previews` (Private): เก็บภาพพรีวิว NDVI ขนาดเล็กและภาพถ่ายจุดตรวจภาคสนาม — ดูและอัปโหลดได้เฉพาะเจ้าของโฟลเดอร์ `auth.uid()/*` และ `is_admin()` (`009_phase3_4_5_satellite_geoai.sql`)

---

## 4.5 ตารางและฟังก์ชันส่วนขยาย (Phase 1–6: Migrations `007`–`012`)
- **`007_phase1_security_telemetry.sql`**:
  - แก้นโยบาย `usage_stats` ให้ insert ได้เฉพาะผู้ใช้ล็อกอิน
  - ตาราง `telemetry_events` (บันทึกผ่าน `log_telemetry_event()` พร้อมลบ PII และกัน refresh ซ้ำ)
  - ตาราง `ai_request_logs` (บันทึก Rate Limit / Latency ของ Edge Functions)
  - RPC `get_admin_analytics_summary(p_days)` และ `get_admin_system_health()` (ตรวจ `is_admin()`)
- **`008_phase2_gis_postgis.sql`**:
  - เปิด `postgis` ใน schema `extensions`
  - ตาราง `farm_plots` (`boundary_geojson`, `geom`, `centroid`, `calculated_area_rai`, GIST Index, Trigger ซิงค์พื้นที่และพิกัดกลับไปยัง `gardens`)
- **`009_phase3_4_5_satellite_geoai.sql`**:
  - ตาราง `satellite_scenes`, `vegetation_indices`, `analysis_jobs`, `anomaly_events`, `field_observations` (Trigger `sync_anomaly_status_from_observation`)
  - RPC `get_admin_satellite_overview()` (ตรวจ `is_admin()`)
- **`010_phase6_rubber_kb.sql`**:
  - Seed พืชนำร่องภาคใต้ (`ยางพารา`, `ปาล์มน้ำมัน`), สายพันธุ์ (`RRIM 600`, `RRIT 251`, `PB 235`, `สุราษฎร์ธานี 2`), `growth_stages`, `growth_metrics`, โรคยางพาราภาคใต้ 3 โรค และเพิ่มใน `crops`
- **`011_phase8_trim_library_4_plants.sql`**:
  - คงพืชในคลังความรู้ `/library` (`plants`) ไว้เฉพาะ 4 ชนิด (`ยางพารา`, `ปาล์มน้ำมัน`, `ทุเรียน`, `มะม่วง`) โดยปลดการอ้างอิง FK ก่อนลบอย่างปลอดภัย *(ตรวจสอบแล้วว่าสอดคล้องกับ `supabase/seed/plants.sql` และ `005` ที่มี `มะม่วง` และไม่มี `มังคุด` ในฐานข้อมูล)*
- **`012_technical_review_geoai_quality.sql`**:
  - กำหนด `REVOKE ALL ... FROM PUBLIC` / `GRANT EXECUTE ... TO authenticated` ให้ RPC ระบบอนุมัติ (`006`)
  - ปรับ `case-photos` และ `garden-photos` เป็น Private (`public = false`) + Policy เจ้าของหรือ `is_admin()` เท่านั้น
  - เพิ่มคอลัมน์ `baseline_ndvi`, `baseline_ndmi`, `baseline_source`, `processing_version`, `multi_pass_confirmed`, `sufficient_data` ใน `anomaly_events`
  - เพิ่มระบบ QC ภาคสนาม (`observation_category`, `sub_location_note`, `photo_path`, `review_status`, `reviewed_by`, `reviewed_at`, `review_note`) ใน `field_observations` + ปรับ Trigger ไม่นับรายการรอตรวจเข้า Precision จนกว่า Admin จะตรวจผ่านด้วย `review_field_observation()`
  - อัปเกรด `get_admin_satellite_overview()` แยก Platform Analytics vs GeoAI Quality Analytics โดยไม่เปิดเผย PII
