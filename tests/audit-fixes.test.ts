import assert from 'node:assert/strict'
import test from 'node:test'
import { findMatchingCrop } from '../src/features/calculator/types.ts'
import { inferCropTypeFromPlantName } from '../src/features/garden/types.ts'
import { getBangkokDateString } from '../src/lib/date.ts'
import type { Crop } from '../src/types/db.ts'

function makeCrop(nameTh: string): Crop {
  return {
    id: `crop-${nameTh}`,
    name_th: nameTh,
    category: 'พืชสวน',
    row_spacing_m: 3,
    col_spacing_m: 3,
    trees_per_rai: 178,
    price_per_tree: 50,
    fertilizer_g_per_tree: 200,
    water_l_per_tree_day: 20,
    yield_kg_per_rai: 1500,
    harvest_days: 120,
    note: null,
    created_at: '2026-01-01T00:00:00Z',
  }
}

test('getBangkokDateString: uses Asia/Bangkok calendar day across UTC midnight boundary', () => {
  // 2027-01-02T17:30:00Z = 2027-01-03 00:30:00 ICT (+07:00)
  assert.equal(getBangkokDateString(new Date('2027-01-02T17:30:00.000Z')), '2027-01-03')
  // 2027-01-02T16:59:59Z = 2027-01-02 23:59:59 ICT (+07:00)
  assert.equal(getBangkokDateString(new Date('2027-01-02T16:59:59.000Z')), '2027-01-02')
})

test('findMatchingCrop: prefers exact Thai name match then substring fallback', () => {
  const crops = [makeCrop('ยางพารา'), makeCrop('ปาล์มน้ำมัน'), makeCrop('ทุเรียนหมอนทอง')]

  assert.equal(findMatchingCrop(crops, ' ยางพารา ')?.name_th, 'ยางพารา')
  assert.equal(findMatchingCrop(crops, 'ทุเรียน')?.name_th, 'ทุเรียนหมอนทอง')
  assert.equal(findMatchingCrop(crops, 'ทุเรียนหมอนทองสายใย')?.name_th, 'ทุเรียนหมอนทอง')
  assert.equal(findMatchingCrop(crops, '') ?? null, null)
  assert.equal(findMatchingCrop(crops, 'ข้าวโพด') ?? null, null)
})

test('inferCropTypeFromPlantName: maps southern Thailand crops including fruit aliases consistently', () => {
  assert.equal(inferCropTypeFromPlantName('ยางพารา RRIM 600'), 'rubber')
  assert.equal(inferCropTypeFromPlantName('ปาล์มน้ำมันเทเนอร่า'), 'oil_palm')
  assert.equal(inferCropTypeFromPlantName('ทุเรียนหมอนทอง'), 'durian')
  assert.equal(inferCropTypeFromPlantName('มะม่วงน้ำดอกไม้'), 'fruit')
  assert.equal(inferCropTypeFromPlantName('มังคุดใต้'), 'fruit')
  assert.equal(inferCropTypeFromPlantName('เงาะโรงเรียน'), 'fruit')
  assert.equal(inferCropTypeFromPlantName('ผักคะน้า'), 'other')
  assert.equal(inferCropTypeFromPlantName(null), 'rubber')
})
