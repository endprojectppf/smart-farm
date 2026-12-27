import assert from 'node:assert/strict'
import test from 'node:test'
import { calculateFertilizer, calculateTreeCount, calculateWaterUsage } from '../src/lib/calc.ts'
import {
  calculatePolygonAreaSqm,
  computeLatLonCentroid,
  createSquarePolygonAroundPoint,
  extractLatLonPoints,
  formatThaiRaiText,
  getBboxFromPoints,
  isLikelySouthernThailand,
  sqmToRai,
} from '../src/lib/geo.ts'
import { parseBoundaryImport, parseLatLonInput } from '../src/lib/geolocation.ts'
import { normalizeStorageRefForSave, parseStorageReference } from '../src/lib/storageUrl.ts'

test('calc: calculateTreeCount computes rai -> sqm -> floored trees cleanly', () => {
  const res = calculateTreeCount(2, 3, 7, 45)
  assert.ok(res)
  assert.equal(res.areaSqm, 3200)
  assert.equal(res.treeCount, Math.floor(3200 / 21))
  assert.equal(res.estimatedCost, res.treeCount * 45)
  assert.equal(calculateTreeCount(0, 3, 7, 45), null)
})

test('calc: calculateFertilizer and calculateWaterUsage respect positive inputs', () => {
  const fert = calculateFertilizer(150, 500, 900)
  assert.deepEqual(fert, { totalKg: 75, bags: 2, estimatedCost: 1800 })
  assert.equal(calculateFertilizer(0, 500, 900), null)

  const water = calculateWaterUsage(100, 20, 7)
  assert.deepEqual(water, { litersPerDay: 2000, totalLiters: 14000, tanks200L: 70 })
  assert.equal(calculateWaterUsage(100, 0, 7), null)
})

test('geo: polygon area matches ~1 rai when building a 1-rai square in Southern Thailand', () => {
  const poly = createSquarePolygonAroundPoint(8.15, 99.65, 1) // 1 rai square
  assert.ok(poly)
  const square = extractLatLonPoints(poly)
  const sqm = calculatePolygonAreaSqm(square)
  const rai = sqmToRai(sqm)
  assert.ok(rai > 0.9 && rai < 1.1, `Expected ~1 rai, got ${rai}`)

  const centroid = computeLatLonCentroid(square)
  assert.ok(centroid)
  assert.ok(Math.abs(centroid[0] - 8.15) < 0.001)
  assert.ok(Math.abs(centroid[1] - 99.65) < 0.001)

  const bbox = getBboxFromPoints(square)
  assert.ok(bbox)
  assert.equal(isLikelySouthernThailand(8.15, 99.65), true)
  assert.equal(isLikelySouthernThailand(18.79, 98.98), false)
  assert.match(formatThaiRaiText(4.25), /ไร่/)
})

test('geolocation: parseLatLonInput supports decimal and comma-separated pairs in valid range', () => {
  assert.deepEqual(parseLatLonInput('8.4304, 99.9631'), [8.4304, 99.9631])
  assert.deepEqual(parseLatLonInput('7.5567 99.6114'), [7.5567, 99.6114])
  assert.equal(parseLatLonInput('95.0, 99.0'), null)
  assert.equal(parseLatLonInput('not coordinates'), null)
})

test('geolocation: parseBoundaryImport parses GeoJSON, KML (lon,lat,alt), and multi-line pairs', () => {
  const geojson = JSON.stringify({
    type: 'Feature',
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [99.65, 8.15],
          [99.651, 8.15],
          [99.651, 8.149],
          [99.65, 8.149],
          [99.65, 8.15],
        ],
      ],
    },
  })
  const parsedGeo = parseBoundaryImport(geojson)
  assert.equal(parsedGeo.points.length, 4)
  assert.equal(parsedGeo.sourceFormat, 'geojson')

  const kml = `<Polygon><outerBoundaryIs><LinearRing><coordinates>99.65,8.15,0 99.651,8.15,0 99.651,8.149,0 99.65,8.15,0</coordinates></LinearRing></outerBoundaryIs></Polygon>`
  const parsedKml = parseBoundaryImport(kml)
  assert.equal(parsedKml.points.length, 3)
  assert.equal(parsedKml.sourceFormat, 'kml')
  assert.equal(parsedKml.points[0][0], 8.15)
  assert.equal(parsedKml.points[0][1], 99.65)

  const textCoords = '8.1500, 99.6500\n8.1505, 99.6500\n8.1505, 99.6505'
  const parsedText = parseBoundaryImport(textCoords)
  assert.equal(parsedText.points.length, 3)
  assert.equal(parsedText.sourceFormat, 'coords')
})

test('storageUrl: parses public, signed, and storage:// references safely without keeping signed tokens', () => {
  const ref = parseStorageReference(
    'https://demo.supabase.co/storage/v1/object/sign/garden-photos/user1/pic.jpg?token=secret123',
  )
  assert.deepEqual(ref, { bucket: 'garden-photos', path: 'user1/pic.jpg' })

  assert.equal(
    normalizeStorageRefForSave(
      'https://demo.supabase.co/storage/v1/object/public/garden-photos/user1/pic.jpg',
      'garden-photos',
    ),
    'storage://garden-photos/user1/pic.jpg',
  )
})
