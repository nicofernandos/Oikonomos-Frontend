import test from 'node:test'
import assert from 'node:assert/strict'
import { setupCrudTests } from './crud.helpers.mjs'

const login = setupCrudTests()
const writes = (requests) => requests.filter((r) => r.method === 'POST' && r.path !== '/api/auth/login')

test('formulir keuangan pada dashboard tetap terbaca di mobile dan desktop', async (t) => {
  const { page } = await login(t, { role: 'bendahara' })
  await page.getByRole('link', { name: 'Laporan', exact: true }).click()
  await page.getByRole('form', { name: 'Tambah transaksi' }).waitFor()
  for (const width of [320, 375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `Finance overflow at ${width}`)
    if (process.env.CRUD_SCREENSHOTS && [375, 1440].includes(width)) await page.screenshot({ path: `${process.env.TMPDIR}/oikonomos-finance-${width}.png`, fullPage: true })
  }
})

test('Dashboard menampilkan peringatan persembahan setelah refresh laporan selesai', async (t) => {
  const { page, requests } = await login(t, { role: 'bendahara', handle: async ({ route, path, method }) => {
    if (path.endsWith('/persembahan') && method === 'POST') {
      await route.fulfill({ status: 201, json: { persembahan: {}, transaksi: {}, peringatan: ['Nama dan bulan persembahan sudah tercatat'] } })
      return true
    }
    return false
  } })
  await page.locator('.app-sidebar a[href*="view=laporan"]').first().click()
  const form = page.getByRole('form', { name: 'Tambah persembahan' })
  await form.getByLabel('Nama jemaat').fill('Jemaat Contoh')
  await form.getByLabel('Bulan persembahan').fill('2026-11')
  await form.getByLabel('Nominal').fill('50000')
  const before = requests.filter((r) => r.path === '/api/laporan/7' && r.method === 'GET').length
  const response = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/laporan/7' && r.request().method() === 'GET')
  await form.getByRole('button', { name: 'Simpan persembahan' }).click()
  await response
  await page.getByRole('status').filter({ hasText: 'Nama dan bulan persembahan sudah tercatat' }).waitFor()
  await page.getByRole('form', { name: 'Tambah persembahan' }).waitFor()
  assert.ok(requests.filter((r) => r.path === '/api/laporan/7' && r.method === 'GET').length > before)
  assert.equal(writes(requests).length, 1)
})

for (const role of ['admin', 'majelis', 'bendahara']) {
  test(`hak akses formulir keuangan untuk ${role}`, async (t) => {
    const { page, requests, state } = await login(t, { role })
    await openFinance(page, state)
    const write = role === 'admin' || role === 'bendahara'
    const lock = role === 'admin' || role === (process.env.VITE_REQUIRE_MAJELIS_APPROVAL === 'true' ? 'majelis' : 'bendahara')
    assert.equal(await page.getByRole('form', { name: 'Buat laporan', exact: true }).count(), write ? 1 : 0)
    assert.equal(await page.getByRole('form', { name: 'Tambah transaksi', exact: true }).count(), write ? 1 : 0)
    assert.equal(await page.getByRole('form', { name: 'Kunci laporan', exact: true }).count(), lock ? 1 : 0)
    assert.equal(writes(requests).length, 0)
  })
}

test('admin is told permanent locking still requires backend approval integrity', async (t) => {
  const { page, state } = await login(t, { role: 'admin' })
  await openFinance(page, state)
  const form = page.getByRole('form', { name: 'Kunci laporan', exact: true })
  assert.match(await form.innerText(), /termasuk admin/i)
  assert.match(await form.innerText(), /bukan penginput transaksi terakhir/i)
})

for (const status of [401, 403, 409]) {
  test(`HTTP ${status}: tidak mengulangi POST dan mempertahankan input kecuali sesi berakhir`, async (t) => {
    const { page, requests, state } = await login(t, { role: 'bendahara', handle: async ({ route, path, method }) => {
      if (path.endsWith('/transaksi') && method === 'POST') {
        await route.fulfill({ status, json: { message: `Ditolak ${status}` } })
        return true
      }
      return false
    } })
    await openFinance(page, state)
    const form = page.getByRole('form', { name: 'Tambah transaksi', exact: true })
    await form.getByLabel('Uraian').fill('Jangan hilang')
    await form.getByLabel('Nominal', { exact: true }).fill('100')
    await form.getByRole('button', { name: 'Simpan transaksi' }).click()
    if (status === 401) await page.getByRole('alert').filter({ hasText: 'Sesi berakhir' }).waitFor()
    else {
      await form.getByRole('alert').filter({ hasText: `Ditolak ${status}` }).waitFor()
      assert.equal(await form.getByLabel('Uraian').inputValue(), 'Jangan hilang')
      assert.equal(await form.getByLabel('Nominal', { exact: true }).inputValue(), '100')
      assert.equal(await form.getByRole('button').isEnabled(), true)
    }
    assert.equal(writes(requests).length, 1)
  })
}

test('submit ganda ketika request tertunda hanya mengirim satu transaksi', async (t) => {
  let release
  const gate = new Promise((resolve) => { release = resolve })
  const { page, requests, state } = await login(t, { role: 'bendahara', handle: async ({ route, path, method }) => {
    if (path.endsWith('/transaksi') && method === 'POST') {
      await gate
      await route.fulfill({ status: 409, json: { message: 'Konflik uji' } })
      return true
    }
    return false
  } })
  await openFinance(page, state)
  const form = page.getByRole('form', { name: 'Tambah transaksi', exact: true })
  await form.getByLabel('Uraian').fill('Satu transaksi')
  await form.getByLabel('Nominal', { exact: true }).fill('100')
  const received = page.waitForRequest((r) => r.url().endsWith('/transaksi') && r.method() === 'POST')
  await form.evaluate((node) => { node.requestSubmit(); node.requestSubmit() })
  await received
  assert.equal(writes(requests).length, 1)
  assert.equal(await form.getByRole('button').isDisabled(), true)
  release()
  await form.getByRole('alert').waitFor()
})

test('tanpa laporan tersedia pembuatan laporan tetapi bukan transaksi', async (t) => {
  const { page, state } = await login(t, { role: 'bendahara' })
  state.reports = []
  await openFinance(page, state)
  await page.getByRole('form', { name: 'Buat laporan', exact: true }).waitFor()
  assert.equal(await page.getByRole('form', { name: 'Tambah transaksi', exact: true }).count(), 0)
})

test('nominal dan koreksi menolak nilai nonkanonik serta di atas batas BIGINT', async (t) => {
  const { page, requests, state } = await login(t, { role: 'bendahara' })
  await openFinance(page, state)
  const form = page.getByRole('form', { name: 'Tambah transaksi', exact: true })
  await form.getByLabel('Uraian').fill('Uji batas')
  for (const invalid of ['0', '01', '+1', '1e3', '9223372036854775808']) {
    await form.getByLabel('Nominal', { exact: true }).fill(invalid)
    await form.getByRole('button', { name: 'Simpan transaksi' }).click()
    assert.equal(writes(requests).length, 0, invalid)
  }
  await form.getByLabel('Nominal', { exact: true }).fill('1')
  await form.getByLabel('ID transaksi asal').fill('9223372036854775808')
  await form.getByRole('button', { name: 'Simpan transaksi' }).click()
  assert.equal(writes(requests).length, 0)
})

for (const actor of ['standard', 'admin']) {
test(`penguncian ${actor} memerlukan konfirmasi permanen dan menonaktifkan formulir setelah sukses`, async (t) => {
  const approval = process.env.VITE_REQUIRE_MAJELIS_APPROVAL === 'true'
  const { page, requests, state } = await login(t, { role: actor === 'admin' ? 'admin' : approval ? 'majelis' : 'bendahara', handle: async ({ route, path, method, state }) => {
    if (path.endsWith('/kunci') && method === 'POST') {
      state.detail.laporan.terkunci = true
      await route.fulfill({ status: 201, json: state.detail.laporan })
      return true
    }
    return false
  } })
  await openFinance(page, state)
  const form = page.getByRole('form', { name: 'Kunci laporan', exact: true })
  await form.getByRole('button', { name: 'Kunci laporan permanen' }).click({ timeout: 3000 })
  assert.equal(writes(requests).length, 0)
  await form.getByLabel('Saya memahami penguncian bersifat permanen').check()
  await form.getByRole('button', { name: 'Kunci laporan permanen' }).click()
  await page.waitForFunction(() => window.__financeRefreshed === true)
  assert.deepEqual(writes(requests)[0].body, {})
  assert.equal(await form.getByRole('button').isDisabled(), true)
  if (actor === 'admin' || !approval) {
    for (const name of ['Tambah transaksi', 'Tambah persembahan', 'Rekonsiliasi kas']) {
      assert.equal(await page.getByRole('form', { name, exact: true }).getByRole('button').isDisabled(), true)
    }
  }
  assert.equal(await page.getByRole('button', { name: /buka kunci|hapus laporan/i }).count(), 0)
})
}

test('rekonsiliasi menerima nol tanpa mengirim saldo sistem', async (t) => {
  const { page, requests, state } = await login(t, { role: 'bendahara', handle: async ({ route, path, method, body }) => {
    if (path.endsWith('/rekonsiliasi') && method === 'POST') {
      await route.fulfill({ status: 201, json: { ...body, id: '1', selisih: '0' } })
      return true
    }
    return false
  } })
  await openFinance(page, state)
  const form = page.getByRole('form', { name: 'Rekonsiliasi kas' })
  await form.getByLabel('Saldo fisik').fill('0', { timeout: 3000 })
  await form.getByLabel('Kas', { exact: true }).selectOption('pusat')
  await form.getByRole('button', { name: 'Simpan rekonsiliasi' }).click()
  await form.getByRole('status').waitFor()
  assert.deepEqual(writes(requests)[0].body, { kas: 'pusat', saldo_fisik: '0' })
})

test('persembahan mengirim bulan hari pertama dan peringatan sukses tanpa transaksi kedua', async (t) => {
  const { page, requests, state } = await login(t, { role: 'bendahara', handle: async ({ route, path, method }) => {
    if (path.endsWith('/persembahan') && method === 'POST') {
      await route.fulfill({ status: 201, json: { persembahan: {}, transaksi: {}, peringatan: ['Nama dan bulan persembahan sudah tercatat'] } })
      return true
    }
    return false
  } })
  await openFinance(page, state)
  const form = page.getByRole('form', { name: 'Tambah persembahan' })
  await form.getByLabel('Nama jemaat').fill('Jemaat Contoh', { timeout: 3000 })
  await form.getByLabel('Bulan persembahan').fill('2026-11')
  await form.getByLabel('Nominal').fill('50000')
  await form.getByRole('button', { name: 'Simpan persembahan' }).click()
  await page.getByRole('status').filter({ hasText: 'Nama dan bulan persembahan sudah tercatat' }).waitFor()
  assert.equal(await form.getByRole('alert').count(), 0)
  assert.equal(writes(requests).length, 1)
  assert.deepEqual(writes(requests)[0].body, { nama: 'Jemaat Contoh', bulan: '2026-11-01', tanggal: '2026-11-15', nominal: '50000' })
})

test('admin mempertahankan nominal dan ID koreksi BIGINT serta menyegarkan rincian transaksi', async (t) => {
  const { page, requests, state } = await login(t, { role: 'admin', handle: async ({ route, path, method, body, state }) => {
    if (path.endsWith('/transaksi') && method === 'POST') {
      const transaction = { ...body, id: '9007199254740999', laporan_id: 7 }
      state.detail.kas.diakonia.pengeluaran.push(transaction)
      await route.fulfill({ status: 201, json: transaction })
      return true
    }
    return false
  } })
  await openFinance(page, state)
  const form = page.getByRole('form', { name: 'Tambah transaksi', exact: true })
  await form.getByLabel('Uraian').fill('Koreksi bantuan', { timeout: 3000 })
  await form.getByLabel('Kas', { exact: true }).selectOption('diakonia')
  await form.getByLabel('Jenis').selectOption('keluar')
  await form.getByLabel('Nominal', { exact: true }).fill('9007199254740993')
  await form.getByLabel('ID transaksi asal').fill('9007199254740997')
  await form.getByRole('button', { name: 'Simpan transaksi' }).click()
  await form.getByRole('status').waitFor()
  assert.deepEqual(writes(requests)[0].body, { kas: 'diakonia', jenis: 'keluar', uraian: 'Koreksi bantuan', nominal: '9007199254740993', tanggal: '2026-11-15', koreksi_dari: '9007199254740997' })
  assert.equal(writes(requests)[0].authorization, 'Bearer mock-token-not-real')
  await page.waitForFunction(() => window.__financeRefreshed === true)
})
async function openFinance(page, state) {
  // Isolated component harness; every API request is intercepted before navigation.
  await page.evaluate(async ({ session, detail }) => {
    const ReactModule = await import('/node_modules/.vite/deps/react.js')
    const React = ReactModule.default ?? ReactModule
    const DOM = await import('/node_modules/.vite/deps/react-dom_client.js')
    const { createRoot } = DOM.default ?? DOM
    const { FinanceActions } = await import('/src/components/finance/FinanceActions.tsx')
    const { financeApi } = await import('/src/lib/services.ts')
    document.getElementById('root').remove()
    const target = document.createElement('div')
    document.body.append(target)
    function Harness() {
      React.useEffect(() => { window.__financeMounted = true }, [])
      const [report, setReport] = React.useState(detail)
      const [expired, setExpired] = React.useState(false)
      if (expired) return React.createElement('p', { role: 'alert' }, 'Sesi berakhir')
      return React.createElement(FinanceActions, {
        session, report,
        onLogout: () => setExpired(true),
        onChanged: async (id) => {
          const reports = await financeApi.list(session.access_token)
          if (reports.length) setReport(await financeApi.detail(session.access_token, id ?? report?.laporan.id ?? reports[0].id))
          window.__financeRefreshed = true
        },
      })
    }
    createRoot(target).render(React.createElement(Harness))
  }, { session: state.session, detail: state.reports.length ? state.detail : undefined })
  await page.waitForFunction(() => window.__financeMounted === true)
}

test('bendahara membuat laporan dengan tanggal bisnis dan memuat ulang daftar', async (t) => {
  const { page, requests, state } = await login(t, { role: 'bendahara', handle: async ({ route, path, method, body, state }) => {
    if (path === '/api/laporan' && method === 'POST') {
      const report = { ...state.detail.laporan, tanggal: body.tanggal }
      state.reports = [report]
      state.detail.laporan = report
      await route.fulfill({ status: 201, json: report })
      return true
    }
    return false
  } })
  await openFinance(page, state)
  const form = page.getByRole('form', { name: 'Buat laporan' })
  await form.getByLabel('Tanggal laporan', { exact: true }).fill('2026-11-22', { timeout: 3000 })
  const before = requests.filter((r) => r.method === 'GET' && r.path === '/api/laporan').length
  await form.getByRole('button', { name: 'Buat laporan', exact: true }).click()
  await form.getByRole('status').waitFor()
  const post = requests.find((r) => r.method === 'POST' && r.path === '/api/laporan')
  assert.deepEqual(post.body, { tanggal: '2026-11-22' })
  assert.equal(post.authorization, 'Bearer mock-token-not-real')
  assert.ok(requests.filter((r) => r.method === 'GET' && r.path === '/api/laporan').length > before)
})
