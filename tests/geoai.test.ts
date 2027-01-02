import assert from 'node:assert/strict'
import test from 'node:test'
import { analyzePlotTimeSeries, buildDemoTimeSeries } from '../src/lib/geoai.ts'
import {
  buildLocalDemoIndices,
  mapSatelliteError,
  preferRealCdseRows,
  selectSatelliteBundleBySource,
} from '../src/features/satellite/api.ts'

test('geoai: skips cloudy scenes (< 40% valid pixels) as cloudy_uncertain with sufficientData=false', () => {
  const res = analyzePlotTimeSeries(
    [
      { observed_date: '2026-06-01', ndvi_mean: 0.72, ndmi_mean: 0.18, valid_pixel_ratio: 0.9, cloud_cover_pct: 10 },
      { observed_date: '2026-06-15', ndvi_mean: 0.35, ndmi_mean: 0.05, valid_pixel_ratio: 0.25, cloud_cover_pct: 80 },
    ],
    { cropType: 'rubber', rubberPhase: 'tapping' },
  )
  assert.equal(res.anomalyType, 'cloudy_uncertain')
  assert.equal(res.sufficientData, false)
  assert.equal(res.severity, 'watch')
})

test('geoai: classifies uniform rubber wintering (Jan-Mar) as normal seasonal_wintering', () => {
  const res = analyzePlotTimeSeries(
    [
      { observed_date: '2026-01-10', ndvi_mean: 0.65, ndvi_std: 0.05, ndmi_mean: 0.14, valid_pixel_ratio: 0.9, cloud_cover_pct: 8 },
      { observed_date: '2026-02-10', ndvi_mean: 0.53, ndvi_std: 0.06, ndmi_mean: 0.09, valid_pixel_ratio: 0.88, cloud_cover_pct: 12 },
    ],
    { cropType: 'rubber', rubberPhase: 'tapping' },
  )
  assert.equal(res.anomalyType, 'seasonal_wintering')
  assert.equal(res.severity, 'normal')
})

test('geoai: even in wintering window, high spatial SD + NDVI drop flags patch_stress (does not blindly suppress)', () => {
  const res = analyzePlotTimeSeries(
    [
      { observed_date: '2026-01-05', ndvi_mean: 0.66, ndvi_std: 0.05, ndmi_mean: 0.15, valid_pixel_ratio: 0.9, cloud_cover_pct: 10 },
      { observed_date: '2026-01-20', ndvi_mean: 0.65, ndvi_std: 0.06, ndmi_mean: 0.15, valid_pixel_ratio: 0.9, cloud_cover_pct: 10 },
      { observed_date: '2026-02-05', ndvi_mean: 0.52, ndvi_std: 0.15, ndmi_mean: 0.09, valid_pixel_ratio: 0.85, cloud_cover_pct: 15 },
      { observed_date: '2026-02-20', ndvi_mean: 0.45, ndvi_std: 0.17, ndmi_mean: 0.07, valid_pixel_ratio: 0.87, cloud_cover_pct: 13 },
    ],
    { cropType: 'rubber', rubberPhase: 'tapping' },
  )
  assert.equal(res.anomalyType, 'patch_stress')
  assert.equal(res.multiPassConfirmed, true)
  assert.ok(res.severity === 'alert' || res.severity === 'critical')
})

test('geoai: uses same-plot clear history baseline (excluding cloudy rows from baseline) & detects water stress', () => {
  const res = analyzePlotTimeSeries(
    [
      { observed_date: '2026-05-01', ndvi_mean: 0.72, ndvi_std: 0.05, ndmi_mean: 0.18, valid_pixel_ratio: 0.92, cloud_cover_pct: 5 },
      { observed_date: '2026-05-15', ndvi_mean: 0.25, ndvi_std: 0.2, ndmi_mean: 0.0, valid_pixel_ratio: 0.15, cloud_cover_pct: 85 },
      { observed_date: '2026-06-01', ndvi_mean: 0.71, ndvi_std: 0.05, ndmi_mean: 0.17, valid_pixel_ratio: 0.9, cloud_cover_pct: 10 },
      { observed_date: '2026-06-15', ndvi_mean: 0.67, ndvi_std: 0.06, ndmi_mean: -0.05, valid_pixel_ratio: 0.88, cloud_cover_pct: 12, rainfall_mm_7d: 4 },
    ],
    { cropType: 'rubber', rubberPhase: 'tapping', recentRainfallMm7d: 4 },
  )
  assert.equal(res.baselineSource, 'same_plot_history')
  assert.ok((res.baselineNdvi ?? 0) > 0.7, 'Cloudy row must not drag plot baseline down')
  assert.equal(res.anomalyType, 'water_stress')
})

test('geoai: buildDemoTimeSeries produces deterministic outputs per plotId and valid bounds', () => {
  const a = buildDemoTimeSeries({ plotId: 'plot-demo-1', cropType: 'rubber', rubberPhase: 'tapping', days: 90 })
  const b = buildDemoTimeSeries({ plotId: 'plot-demo-1', cropType: 'rubber', rubberPhase: 'tapping', days: 90 })
  assert.equal(a.length, 10)
  assert.deepEqual(a.map((r) => r.ndvi_mean), b.map((r) => r.ndvi_mean))
})

test('satellite: mapSatelliteError maps 401/JWT, NO_GEOMETRY, 502, and Thai messages clearly', () => {
  assert.match(mapSatelliteError(new Error('Invalid JWT')), /เข้าสู่ระบบใหม่/)
  assert.match(mapSatelliteError(new Error('HTTP 401')), /เข้าสู่ระบบใหม่/)
  assert.match(mapSatelliteError(new Error('NO_GEOMETRY')), /ขอบเขตแปลง/)
  assert.match(mapSatelliteError(new Error('HTTP 502')), /Sentinel-2|สาธิต/)
  assert.equal(mapSatelliteError(new Error('ไม่พบแปลงเกษตรนี้')), 'ไม่พบแปลงเกษตรนี้')
  assert.match(
    mapSatelliteError(new Error('ยืนยันตัวตน Copernicus CDSE ไม่สำเร็จ')),
    /Copernicus CDSE/,
  )
})

test('satellite: preferRealCdseRows prioritizes real Sentinel-2 rows over earlier demo rows', () => {
  const mixed = [
    { id: 'd1', source_mode: 'demo_synthetic' },
    { id: 'r1', source_mode: 'cdse' },
    { id: 'd2', source_mode: 'demo_synthetic' },
  ]
  assert.deepEqual(
    preferRealCdseRows(mixed).map((r) => r.id),
    ['r1'],
  )
  const demoOnly = [{ id: 'd1', source_mode: 'demo_synthetic' }]
  assert.deepEqual(
    preferRealCdseRows(demoOnly).map((r) => r.id),
    ['d1'],
  )
})

test('satellite: selectSatelliteBundleBySource clears stale demo anomalies when real Sentinel-2 data arrives', () => {
  const res = selectSatelliteBundleBySource(
    [
      { id: 'd-idx', source_mode: 'demo_synthetic' },
      { id: 'r-idx', source_mode: 'cdse' },
    ],
    [
      { id: 'd-scene', source_mode: 'demo_synthetic' },
      { id: 'r-scene', source_mode: 'cdse' },
    ],
    [{ id: 'd-anom', source_mode: 'demo_synthetic' }],
  )
  assert.deepEqual(res.indices.map((i) => i.id), ['r-idx'])
  assert.deepEqual(res.scenes.map((s) => s.id), ['r-scene'])
  assert.deepEqual(res.anomalies, [])
})

test('satellite: buildLocalDemoIndices builds valid demo records for PlotAnalysisSection fallback', () => {
  const rows = buildLocalDemoIndices({
    plotId: 'plot-123',
    userId: 'user-1',
    cropType: 'rubber',
    rubberPhase: 'tapping',
    days: 90,
  })
  assert.ok(rows.length >= 6)
  assert.equal(rows[0].plot_id, 'plot-123')
  assert.equal(rows[0].is_demo, true)
})
