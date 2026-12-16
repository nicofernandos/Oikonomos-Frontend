import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { after, before, test } from 'node:test'
import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright'

const origin = 'http://127.0.0.1:4175'
let browser
let server
const session = { access_token: 'mock-token-not-real', user: { id: 1, username: 'contoh', nama: 'Pengurus Contoh', peran: 'bendahara' } }
const laporan = { id: 7, tanggal: '2026-11-15', terkunci: false }
const transaction = { id: '9007199254740993', laporan_id: 7, kas: 'gereja', jenis: 'masuk', uraian: 'Persembahan contoh pengujian', nominal: '9007199254740993', tanggal: '2026-11-15' }
const kas = Object.fromEntries(['gereja', 'pusat', 'diakonia', 'pembangunan'].map((key) => [key, { saldo_lalu: '0', penerimaan: key === 'gereja' ? [transaction] : [], pengeluaran: [], total_penerimaan: key === 'gereja' ? transaction.nominal : '0', total_pengeluaran: '0', saldo_akhir: key === 'gereja' ? transaction.nominal : '0' }]))
const detail = { laporan, kas, persembahan_bulanan: [{ nominal: transaction.nominal }], total_persembahan: transaction.nominal, total_saldo_lalu: '0', total_saldo_akhir: transaction.nominal, rekonsiliasi: [] }
const inventory = [{ id: '9007199254740994', kode: 'UJI-01', nama: 'Kursi contoh pengujian', lokasi: 'Ruang pengujian', kondisi: 'rusak', penanggung_jawab: 'Petugas Contoh' }]

before(async () => {
  server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '4175', '--strictPort'], { stdio: 'ignore' })
  for (let attempt = 0; attempt < 100; attempt++) {
    try { if ((await fetch(origin)).ok) break } catch { /* Frontend only. */ }
    if (attempt === 99) throw new Error('Frontend test server did not start')
    await delay(100)
  }
  const executablePath = process.env.CHROME_PATH ?? (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : chromium.executablePath())
  browser = await chromium.launch({ headless: true, executablePath })
})
after(async () => { await browser?.close(); server?.kill() })

async function login(t, overrides = {}) {
  const context = await browser.newContext()
  t.after(() => context.close())
  const requests = []
  await context.route('**/*', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.pathname.startsWith('/api/')) {
      requests.push({ path: url.pathname, method: request.method(), authorization: request.headers().authorization })
      const custom = overrides[url.pathname]
      if (custom) return custom(route)
      const data = { '/api/auth/login': session, '/api/laporan': [laporan], '/api/laporan/7': detail, '/api/inventaris': inventory }[url.pathname]
      return data ? route.fulfill({ json: data }) : route.abort()
    }
    if (url.origin !== origin) return route.abort()
    return route.continue()
  })
  const page = await context.newPage()
  await page.goto(origin)
  await page.getByLabel('Username', { exact: true }).fill('contoh')
  await page.getByLabel('Password', { exact: true }).fill('password-contoh')
  await page.getByRole('button', { name: 'Login', exact: true }).click()
  return { page, requests }
}

test('login opens a dashboard using authenticated backend contracts and exact money', async (t) => {
  const { page, requests } = await login(t)
  await page.getByRole('heading', { name: 'Ringkasan pelayanan' }).waitFor({ timeout: 5000 })
  await page.getByText(transaction.uraian, { exact: true }).waitFor()
  assert.match(await page.locator('[data-total-saldo]').innerText(), /9\.007\.199\.254\.740\.993/)
  assert.match(await page.locator('[data-total-masuk]').innerText(), /9\.007\.199\.254\.740\.993/)
  await page.getByRole('link', { name: 'Inventaris', exact: true }).click()
  await page.getByRole('rowheader', { name: `${inventory[0].nama} ${inventory[0].kode}` }).waitFor()
  assert.equal(new URL(page.url()).searchParams.get('view'), 'inventaris')
  assert.ok(requests.filter((r) => r.path !== '/api/auth/login').every((r) => r.authorization === `Bearer ${session.access_token}` && r.method === 'GET'))
  await page.getByRole('button', { name: 'Keluar', exact: true }).click()
  await page.getByRole('button', { name: 'Login', exact: true }).waitFor()
  assert.equal(await page.evaluate(() => localStorage.getItem('access_token')), null)
})

test('transaction search survives navigation through URL state', async (t) => {
  const { page } = await login(t)
  await page.getByLabel('Cari transaksi', { exact: true }).fill('tidak cocok')
  assert.equal(new URL(page.url()).searchParams.get('transaksi'), 'tidak cocok')
  await page.getByText('Tidak ada transaksi yang cocok. Ubah kata pencarian.').waitFor()
  await page.getByRole('link', { name: 'Inventaris', exact: true }).click()
  await page.getByRole('link', { name: 'Ringkasan', exact: true }).click()
  assert.equal(await page.getByLabel('Cari transaksi', { exact: true }).inputValue(), 'tidak cocok')
})

test('empty reports and inventory do not invent a zero balance', async (t) => {
  const { page, requests } = await login(t, {
    '/api/laporan': (route) => route.fulfill({ json: [] }),
    '/api/inventaris': (route) => route.fulfill({ json: [] }),
  })
  await page.getByRole('heading', { name: 'Belum ada laporan mingguan' }).waitFor()
  assert.equal(await page.locator('[data-total-saldo]').count(), 0)
  assert.equal(requests.some((r) => /\/laporan\//.test(r.path)), false)
  await page.getByRole('link', { name: 'Inventaris', exact: true }).click()
  await page.getByRole('heading', { name: 'Belum ada inventaris' }).waitFor()
})

test('finance failure leaves inventory usable and retry recovers', async (t) => {
  let fail = true
  const { page } = await login(t, { '/api/laporan': (route) => fail ? route.fulfill({ status: 500, json: { message: ['Laporan gagal dimuat', 'Coba kembali'] } }) : route.fulfill({ json: [laporan] }) })
  await page.getByRole('alert').filter({ hasText: 'Laporan gagal dimuat, Coba kembali' }).waitFor()
  await page.getByRole('link', { name: 'Inventaris', exact: true }).click()
  await page.getByRole('rowheader', { name: `${inventory[0].nama} ${inventory[0].kode}` }).waitFor()
  await page.getByRole('link', { name: 'Ringkasan', exact: true }).click()
  fail = false
  await page.getByRole('button', { name: 'Coba lagi', exact: true }).click()
  await page.locator('[data-total-saldo]').waitFor()
})

test('expired token returns to login with an explanation', async (t) => {
  const { page } = await login(t, { '/api/laporan': (route) => route.fulfill({ status: 401, json: { message: 'Unauthorized' } }) })
  await page.getByText('Sesi Anda berakhir. Silakan login kembali.').waitFor()
  assert.equal(await page.getByRole('button', { name: 'Login', exact: true }).isVisible(), true)
  assert.equal(await page.locator('.dashboard-shell').count(), 0)
})

test('inventory search uses URL state and can clear empty results', async (t) => {
  const { page } = await login(t)
  await page.getByRole('link', { name: 'Inventaris', exact: true }).click()
  await page.getByLabel('Cari inventaris', { exact: true }).fill('tidak cocok')
  assert.equal(new URL(page.url()).searchParams.get('q'), 'tidak cocok')
  await page.getByRole('heading', { name: 'Barang tidak ditemukan' }).waitFor()
  await page.getByRole('button', { name: 'Hapus pencarian' }).click()
  await page.getByRole('rowheader', { name: `${inventory[0].nama} ${inventory[0].kode}` }).waitFor()
  await page.goBack()
  assert.equal(new URL(page.url()).searchParams.get('q'), 'tidak cocok')
  await page.goBack()
  await page.getByRole('heading', { name: 'Ringkasan pelayanan' }).waitFor()
})

test('loading regions become visible data and report selection follows its endpoint', async (t) => {
  let release
  const wait = new Promise((resolve) => { release = resolve })
  const older = { id: 6, tanggal: '2026-11-08', terkunci: true }
  const { page, requests } = await login(t, {
    '/api/laporan': async (route) => { await wait; return route.fulfill({ json: [laporan, older] }) },
    '/api/laporan/6': (route) => route.fulfill({ json: { ...detail, laporan: older } }),
  })
  await page.getByRole('status', { name: 'Memuat daftar laporan…' }).waitFor()
  release()
  await page.locator('[data-total-saldo]').waitFor()
  await page.getByLabel('Pilih laporan').selectOption('6')
  await page.getByText('Laporan terkunci tidak dapat diubah.').waitFor()
  assert.equal(new URL(page.url()).searchParams.get('laporan'), '6')
  assert.ok(requests.some((request) => request.path === '/api/laporan/6'))
})

test('dashboard fits mobile to wide desktop without hiding ledger values', async (t) => {
  const { page } = await login(t)
  await page.locator('[data-total-saldo]').waitFor()
  for (const view of ['Ringkasan', 'Laporan', 'Inventaris']) {
    await page.getByRole('link', { name: view, exact: true }).click()
    for (const width of [320, 375, 768, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 })
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${view} overflow at ${width}px`)
      if (width <= 375 && view === 'Ringkasan') {
        assert.equal(await page.locator('.dashboard-ledger thead').evaluate((el) => getComputedStyle(el).display !== 'none'), true, 'Headers remain in the accessibility tree')
        assert.equal(await page.getByRole('columnheader', { name: 'Kas pelayanan', exact: true }).count(), 1)
        const brokenAmounts = await page.locator('.dashboard-ledger td.amount').evaluateAll((cells) => cells.filter((cell) => {
          const range = document.createRange()
          range.selectNodeContents(cell)
          return range.getClientRects().length > 1
        }).length)
        assert.equal(brokenAmounts, 0, 'Each ledger amount stays on one readable line')
      }
      if (width === 375 && view === 'Inventaris') {
        assert.equal(await page.locator('tbody td').evaluateAll((cells) => cells.map((cell) => getComputedStyle(cell, '::before').content).join('|')), '"Lokasi: "|"Penanggung jawab: "|"Kondisi: "')
      }
    }
  }
  await page.getByRole('link', { name: 'Ringkasan', exact: true }).click()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.getByRole('button', { name: 'Perbarui data', exact: true }).focus()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  assert.equal(await page.getByRole('button', { name: 'Perbarui data', exact: true }).evaluate((el) => getComputedStyle(el).outlineStyle), 'solid')
  if (process.env.DASHBOARD_SCREENSHOTS) {
    await mkdir('.hallmark/dashboard', { recursive: true })
    const snapshot = await page.evaluate(() => {
      const html = document.documentElement.cloneNode(true)
      html.querySelectorAll('script').forEach((element) => element.remove())
      return '<!doctype html>' + html.outerHTML
    })
    await writeFile('.hallmark/dashboard/render.html', snapshot)
    for (const width of [375, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: width === 375 ? 812 : 900 })
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      await page.screenshot({ path: `.hallmark/dashboard/${width}.png`, fullPage: true })
    }
  }
})
