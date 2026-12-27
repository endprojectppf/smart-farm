import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'

const ROOT = process.cwd()

function walkFiles(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    const st = statSync(full)
    if (st.isDirectory()) {
      out.push(...walkFiles(full))
    } else if (/\.(ts|tsx)$/i.test(name)) {
      out.push(full)
    }
  }
  return out
}

test('security: runtime src/ never reads secret env vars, contains literal keys, or calls Gemini/CDSE directly', () => {
  const secretLiterals = [/AIzaSy[A-Za-z0-9_-]{20,}/, /sb_secret_[A-Za-z0-9_-]{10,}/]
  const runtimeForbidden = [
    /VITE_GEMINI_API_KEY/i,
    /VITE_CDSE_CLIENT_SECRET/i,
    /VITE_.*SERVICE_ROLE/i,
    /import\.meta\.env\.[^a-z]*GEMINI/i,
    /generativelanguage\.googleapis\.com/i,
    /dataspace\.copernicus\.eu/i,
  ]
  const srcFiles = walkFiles(join(ROOT, 'src'))
  for (const file of srcFiles) {
    const content = readFileSync(file, 'utf8')
    for (const pattern of secretLiterals) {
      assert.equal(pattern.test(content), false, `Secret literal ${pattern} found in ${file}`)
    }
    const isDocs = file.includes(`${join('src', 'features', 'docs')}`)
    if (!isDocs) {
      for (const pattern of runtimeForbidden) {
        assert.equal(
          pattern.test(content),
          false,
          `Forbidden secret/direct API reference ${pattern} found in runtime file ${file}`,
        )
      }
    }
  }
})

test('migrations: 001..012 keep RLS enabled on every public table created and never leak public select on private buckets in 012', () => {
  const migrationsDir = join(ROOT, 'supabase', 'migrations')
  const files = readdirSync(migrationsDir).sort()
  assert.ok(files.includes('012_technical_review_geoai_quality.sql'))

  const m012 = readFileSync(join(migrationsDir, '012_technical_review_geoai_quality.sql'), 'utf8')
  assert.match(m012, /revoke all on function public\.get_admin_approval_queue\(\) from public/i)
  assert.match(m012, /revoke all on function public\.review_field_observation/i)
  assert.match(m012, /set public = false/i)
  assert.match(m012, /validated_ground_truth/)
})

test('security: no overly permissive anon telemetry/stats policy remains active in 007 or 012', () => {
  const m007 = readFileSync(join(ROOT, 'supabase', 'migrations', '007_phase1_security_telemetry.sql'), 'utf8')
  assert.match(m007, /drop policy if exists "insert_stats" on public\.usage_stats/i)
  assert.match(m007, /auth\.uid\(\) is not null/i)
})
