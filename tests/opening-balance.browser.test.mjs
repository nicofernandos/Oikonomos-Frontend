import test from 'node:test'
import assert from 'node:assert/strict'
import { setupCrudTests } from './crud.helpers.mjs'

const login = setupCrudTests()
const keys = ['gereja', 'pusat', 'diakonia', 'pembangunan']
const names = ['Kas Gereja', 'Kas Pusat', 'Kas Diakonia', 'Kas Pembangunan']
const empty = { per_tanggal: '2026-11-08', lengkap: false, dapat_diisi: true, saldo: [] }
const posts = (requests) => requests.filter((r) => r.path === '/api/saldo/awal' && r.method === 'POST')

for (const [label, status] of [
  ['partial', { ...empty, dapat_diisi: false, saldo: [{ kas: 'gereja', nominal: '9007199254740993', per_tanggal: '2026-11-08' }] }],
  ['complete', { ...empty, lengkap: true, dapat_diisi: false, saldo: keys.map((kas) => ({ kas, nominal: '0', per_tanggal: '2026-11-08' })) }],
  ['reports already exist', { ...empty, dapat_diisi: false }],
]) {
  test(`existing ${label} opening balance state cannot be overwritten`, async (t) => {
    const { page, requests } = await openSetup(t, { status })
    const section = page.getByRole('region', { name: 'Saldo awal' })
    await section.getByText(/tidak dapat ditimpa/i).waitFor({ timeout: 3000 })
    assert.equal(await section.getByRole('form').count(), 0)
    assert.equal(posts(requests).length, 0)
    assert.match(await section.innerText(), status.lengkap ? /Saldo awal lengkap/ : /Saldo awal belum lengkap/)
    if (label === 'partial') {
      assert.match(await section.innerText(), /9\.007\.199\.254\.740\.993/)
      assert.equal(await section.locator('tbody tr').count(), 1)
    }
  })
}

async function fillValid(page) {
  const form = page.getByRole('form', { name: 'Isi saldo awal terverifikasi' })
  for (const name of names) await form.getByLabel(name, { exact: true }).fill('0')
  await form.getByLabel('Catatan verifikasi').fill('Bukti asli telah diperiksa')
  await form.getByLabel('Saya telah memverifikasi saldo asli keempat kas dan memahami pengisian hanya sekali').check()
  return form
}

test('opening balance validates canonical strings, bigint bounds, trimmed notes and explicit confirmation before POST', async (t) => {
  const { page, requests } = await openSetup(t)
  const form = await fillValid(page)
  // Bypass native constraints so submit-handler validation is exercised as well.
  await form.evaluate((node) => { node.noValidate = true })
  for (const invalid of ['', '-1', '01', '+1', '1e3', '1.5', '9223372036854775808']) {
    await form.getByLabel('Kas Gereja', { exact: true }).fill(invalid)
    await form.getByRole('button').click()
    await form.getByRole('alert').waitFor()
    assert.equal(posts(requests).length, 0, invalid)
  }
  await form.getByLabel('Kas Gereja', { exact: true }).fill('0')
  for (const invalid of ['   ', 'x'.repeat(1001)]) {
    await form.getByLabel('Catatan verifikasi').fill(invalid)
    await form.getByRole('button').click()
    await form.getByRole('alert').waitFor()
    assert.equal(posts(requests).length, 0)
  }
  await form.getByLabel('Catatan verifikasi').fill('Terverifikasi')
  await form.getByRole('checkbox').uncheck()
  await form.getByRole('button').click()
  await form.getByRole('alert').filter({ hasText: 'Konfirmasi' }).waitFor()
  assert.equal(posts(requests).length, 0)
})

for (const role of ['bendahara', 'majelis']) {
  test(`${role} does not see or request admin opening setup`, async (t) => {
    const { page, requests } = await openSetup(t, { role })
    await page.getByRole('heading', { name: 'Laporan mingguan' }).waitFor()
    assert.equal(await page.getByRole('region', { name: 'Saldo awal' }).count(), 0)
    assert.equal(requests.filter((r) => r.path === '/api/saldo/awal').length, 0)
  })
}

for (const status of [401, 403, 500]) {
  test(`opening POST ${status} never retries automatically and keeps input unless session expires`, async (t) => {
    const { page, requests } = await openSetup(t, { handle: async ({ route, path, method }) => {
      if (path !== '/api/saldo/awal' || method !== 'POST') return false
      await route.fulfill({ status, json: { message: `Ditolak ${status}` } })
      return true
    } })
    const form = await fillValid(page)
    await form.getByRole('button').click()
    if (status === 401) await page.getByRole('heading', { name: 'Masuk ke Oikonomos' }).waitFor({ timeout: 3000 })
    else {
      await form.getByRole('alert').filter({ hasText: `Ditolak ${status}` }).waitFor()
      assert.equal(await form.getByLabel('Catatan verifikasi').inputValue(), 'Bukti asli telah diperiksa')
      assert.equal(await form.getByRole('button').isEnabled(), true)
    }
    assert.equal(posts(requests).length, 1)
  })
}

test('409 shows a cannot-overwrite error, rereads status, and never retries the one-time POST', async (t) => {
  const { page, requests } = await openSetup(t, { handle: async ({ route, path, method }, status) => {
    if (path !== '/api/saldo/awal' || method !== 'POST') return false
    Object.assign(status, { dapat_diisi: false, saldo: [{ kas: 'pusat', nominal: '100', per_tanggal: '2026-11-08' }] })
    await route.fulfill({ status: 409, json: { message: 'Saldo awal atau laporan sudah ada' } })
    return true
  } })
  const form = await fillValid(page)
  await form.getByRole('button').click()
  await page.getByRole('alert').filter({ hasText: /tidak dapat ditimpa/i }).waitFor({ timeout: 3000 })
  await page.getByRole('region', { name: 'Saldo awal' }).locator('tbody tr').waitFor({ timeout: 3000 })
  assert.equal(posts(requests).length, 1)
  assert.equal(await form.count(), 0)
  assert.ok(requests.filter((r) => r.path === '/api/saldo/awal' && r.method === 'GET').length >= 2)
})

for (const statusCode of [401, 403, 500]) {
  test(`opening GET ${statusCode} cannot expose an unverified setup form`, async (t) => {
    let denied = true
    const { page, requests } = await openSetup(t, { handle: async ({ route, path, method }) => {
      if (path !== '/api/saldo/awal' || method !== 'GET' || !denied) return false
      await route.fulfill({ status: statusCode, json: { message: `Tidak tersedia ${statusCode}` } })
      return true
    } })
    if (statusCode === 401) await page.getByRole('heading', { name: 'Masuk ke Oikonomos' }).waitFor()
    else {
      const section = page.getByRole('region', { name: 'Saldo awal' })
      await section.getByRole('alert').filter({ hasText: `Tidak tersedia ${statusCode}` }).waitFor()
      assert.equal(await section.getByRole('form').count(), 0)
      denied = false
      await section.getByRole('button', { name: 'Coba lagi saldo awal' }).click()
      await section.getByRole('form', { name: 'Isi saldo awal terverifikasi' }).waitFor()
    }
    assert.equal(posts(requests).length, 0)
  })
}

test('pending opening POST blocks duplicate submits and preserves a maximum-length trimmed note', async (t) => {
  let release
  const gate = new Promise((resolve) => { release = resolve })
  t.after(() => release())
  const { page, requests } = await openSetup(t, { handle: async ({ route, path, method }) => {
    if (path !== '/api/saldo/awal' || method !== 'POST') return false
    await gate
    await route.fulfill({ status: 503, json: { message: 'Belum tersimpan' } })
    return true
  } })
  const form = await fillValid(page)
  await form.getByLabel('Catatan verifikasi').fill(` ${'a'.repeat(1000)} `)
  const received = page.waitForRequest((r) => r.url().endsWith('/saldo/awal') && r.method() === 'POST')
  await form.evaluate((node) => { node.requestSubmit(); node.requestSubmit() })
  await received
  assert.equal(await form.getByRole('button').isDisabled(), true)
  assert.equal(posts(requests).length, 1)
  assert.equal(posts(requests)[0].body.catatan, 'a'.repeat(1000))
  release()
  await form.getByRole('alert').filter({ hasText: 'Belum tersimpan' }).waitFor()
  assert.equal(posts(requests).length, 1)
})

test('opening setup fits mobile and desktop', async (t) => {
  const { page } = await openSetup(t)
  await page.getByRole('form', { name: 'Isi saldo awal terverifikasi' }).waitFor()
  for (const width of [320, 375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `Opening setup overflow at ${width}`)
  }
})

async function openSetup(t, options = {}) {
  const status = options.status ?? structuredClone(empty)
  const result = await login(t, { role: options.role ?? 'admin', handle: async (args) => {
    if (options.handle && await options.handle(args, status)) return true
    if (args.path === '/api/saldo/awal' && args.method === 'GET') {
      await args.route.fulfill({ json: status })
      return true
    }
    return false
  } })
  result.state.reports = []
  await result.page.getByRole('link', { name: 'Laporan', exact: true }).click()
  return { ...result, status }
}

test('admin sees one-time verified opening balance setup with no fabricated amounts', async (t) => {
  const { page, requests } = await openSetup(t, { handle: async ({ route, path, method, body }, status) => {
    if (path !== '/api/saldo/awal' || method !== 'POST') return false
    Object.assign(status, { lengkap: true, dapat_diisi: false, saldo: keys.map((kas) => ({ kas, nominal: body.kas[kas], per_tanggal: body.per_tanggal })) })
    await route.fulfill({ status: 201, json: status })
    return true
  } })
  const form = page.getByRole('form', { name: 'Isi saldo awal terverifikasi' })
  await form.waitFor({ timeout: 3000 })
  assert.equal(await form.getByLabel('Per tanggal', { exact: true }).inputValue(), '2026-11-08')
  assert.equal(await form.getByLabel('Per tanggal', { exact: true }).isDisabled(), true)
  for (const name of names) assert.equal(await form.getByLabel(name, { exact: true }).inputValue(), '')
  assert.equal(posts(requests).length, 0)
  assert.equal(requests.find((r) => r.path === '/api/saldo/awal').authorization, 'Bearer mock-token-not-real')
  const amounts = ['9223372036854775807', '0', '9007199254740993', '1']
  for (const [i, name] of names.entries()) await form.getByLabel(name, { exact: true }).fill(amounts[i])
  await form.getByLabel('Catatan verifikasi').fill('  Sesuai bukti dan hitungan fisik  ')
  await form.getByLabel('Saya telah memverifikasi saldo asli keempat kas dan memahami pengisian hanya sekali').check()
  await form.getByRole('button', { name: 'Simpan saldo awal permanen' }).click()
  await page.getByText('Saldo awal lengkap.', { exact: true }).waitFor({ timeout: 3000 })
  assert.equal(await form.count(), 0)
  assert.equal(posts(requests).length, 1)
  assert.deepEqual(posts(requests)[0].body, { per_tanggal: '2026-11-08', kas: Object.fromEntries(keys.map((key, i) => [key, amounts[i]])), dikonfirmasi: true, catatan: 'Sesuai bukti dan hitungan fisik' })
  const section = page.getByRole('region', { name: 'Saldo awal' })
  assert.match(await section.innerText(), /9\.223\.372\.036\.854\.775\.807/)
})
