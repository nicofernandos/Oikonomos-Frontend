import { existsSync } from 'node:fs'
import { before, after } from 'node:test'
import { spawn } from 'node:child_process'
import { chromium } from 'playwright'

export function setupCrudTests() {
  let origin
  let browser
  let server
  before(async () => {
    // Let the OS choose a port so concurrent test runs cannot reuse another run's server.
    server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '0'], { stdio: ['ignore', 'pipe', 'pipe'] })
    origin = await new Promise((resolve, reject) => {
      let output = ''
      const timer = setTimeout(() => reject(new Error(`Frontend test server did not start: ${output}`)), 15000)
      const fail = (cause) => { clearTimeout(timer); reject(cause) }
      server.once('error', fail)
      server.once('exit', (code) => fail(new Error(`Frontend test server exited (${code}): ${output}`)))
      server.stderr.on('data', (chunk) => { output += chunk.toString() })
      server.stdout.on('data', (chunk) => {
        output += chunk.toString()
        const address = output.match(/http:\/\/127\.0\.0\.1:\d+/)
        if (address) { clearTimeout(timer); resolve(address[0]) }
      })
    })
    const executablePath = process.env.CHROME_PATH ?? (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : chromium.executablePath())
    browser = await chromium.launch({ headless: true, executablePath })
  })
  after(async () => { await browser?.close(); server?.kill() })
  return async function login(t, { role = 'admin', handle } = {}) {
    const context = await browser.newContext()
    t.after(() => context.close())
    const session = { access_token: 'mock-token-not-real', token_type: 'Bearer', expires_in: 28800, user: { id: 1, username: 'contoh', nama: 'Pengurus Contoh', peran: role, aktif: true } }
    const laporan = { id: 7, tanggal: '2026-11-15', terkunci: false }
    const kas = Object.fromEntries(['gereja', 'pusat', 'diakonia', 'pembangunan'].map((key) => [key, { saldo_lalu: '0', saldo_akhir: '0', total_penerimaan: '0', total_pengeluaran: '0', penerimaan: [], pengeluaran: [] }]))
    const state = { session, reports: [laporan], detail: { laporan, kas, persembahan_bulanan: [], total_persembahan: '0', total_saldo_lalu: '0', total_saldo_akhir: '0', rekonsiliasi: [] }, inventory: [], users: [session.user], loans: [], history: [] }
    const requests = []
    await context.route('**/*', async (route) => {
      const request = route.request()
      const url = new URL(request.url())
      if (url.pathname.startsWith('/api/')) {
        const path = url.pathname
        const method = request.method()
        const body = request.postData() ? request.postDataJSON() : undefined
        requests.push({ path, method, body, authorization: request.headers().authorization })
        if (handle && await handle({ route, path, method, body, state, requests })) return
        if (path === '/api/auth/login') return route.fulfill({ json: session })
        if (method === 'GET') {
          const data = {
            '/api/auth/me': session.user, '/api/laporan': state.reports,
            '/api/saldo/awal': { per_tanggal: '2026-11-08', lengkap: false, dapat_diisi: false, saldo: [] },
            '/api/laporan/7': state.detail, '/api/inventaris': state.inventory,
            '/api/users': state.users,
          }[path]
          if (data !== undefined) return route.fulfill({ json: data })
          if (path.endsWith('/riwayat-kondisi')) return route.fulfill({ json: state.history })
          if (path.endsWith('/peminjaman')) return route.fulfill({ json: state.loans })
          const item = state.inventory.find((row) => path === `/api/inventaris/${row.id}`)
          if (item) return route.fulfill({ json: { ...item, peminjaman_aktif: state.loans.find((row) => !row.tanggal_kembali) ?? null } })
          const user = state.users.find((row) => path === `/api/users/${row.id}`)
          if (user) return route.fulfill({ json: user })
        }
        return route.fulfill({ status: 500, json: { message: `Unexpected mock request: ${method} ${path}` } })
      }
      if (url.origin !== origin) return route.abort()
      return route.continue()
    })
    const page = await context.newPage()
    await page.goto(origin)
    await page.getByLabel('Username', { exact: true }).fill('contoh')
    await page.getByLabel('Password', { exact: true }).fill('password-contoh')
    await page.getByRole('button', { name: 'Login', exact: true }).click()
    await page.getByRole('heading', { name: 'Ringkasan pelayanan' }).waitFor()
    return { page, requests, state }
  }
}
