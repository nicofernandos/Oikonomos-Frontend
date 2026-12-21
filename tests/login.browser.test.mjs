import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { after, before, test } from 'node:test'
import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright'

const origin = process.env.TEST_BASE_URL ?? 'http://127.0.0.1:4174'
let browser
let server

before(async () => {
  if (!process.env.TEST_BASE_URL) {
    server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '4174', '--strictPort'], { stdio: 'ignore' })
    for (let attempt = 0; attempt < 100; attempt++) {
      try {
        if ((await fetch(origin)).ok) break
      } catch { /* Wait for the local frontend only. */ }
      if (attempt === 99) throw new Error('Frontend test server did not start')
      await delay(100)
    }
  }
  const executablePath = process.env.CHROME_PATH ?? (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : chromium.executablePath())
  browser = await chromium.launch({ headless: true, executablePath })
})

after(async () => {
  await browser?.close()
  server?.kill()
})

async function openPage(t, response) {
  const context = await browser.newContext()
  t.after(() => context.close())
  const requests = []
  await context.route('**/*', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.pathname.startsWith('/api/')) {
      requests.push(request)
      if (request.method() === 'GET') return route.fulfill({ json: [] })
      if (response) return response(route)
      return route.abort()
    }
    if (url.origin !== origin) return route.abort()
    return route.continue()
  })
  const page = await context.newPage()
  await page.goto(origin)
  return { page, requests }
}

async function credentials(page) {
  await page.getByLabel('Username', { exact: true }).fill('pengurus-contoh')
  await page.getByLabel('Password', { exact: true }).fill('password-contoh')
}

const session = { access_token: 'mock-token-not-real', user: { id: 1, username: 'pengurus-contoh', nama: 'Pengurus Contoh', peran: 'admin' } }

test('required fields prevent an empty login request', async (t) => {
  const { page, requests } = await openPage(t)
  await page.getByRole('button', { name: 'Login', exact: true }).click()
  assert.equal(await page.locator('#username').evaluate((input) => input.validity.valueMissing), true)
  assert.equal(requests.length, 0)
})

test('password visibility is accessible and does not submit the form', async (t) => {
  const { page, requests } = await openPage(t)
  assert.equal(await page.locator('#password').getAttribute('type'), 'password')
  await page.getByRole('button', { name: 'Tampilkan password' }).click()
  assert.equal(await page.locator('#password').getAttribute('type'), 'text')
  assert.equal(await page.getByRole('button', { name: 'Sembunyikan password' }).getAttribute('aria-pressed'), 'true')
  await page.getByRole('button', { name: 'Sembunyikan password' }).click()
  assert.equal(await page.locator('#password').getAttribute('type'), 'password')
  assert.equal(requests.length, 0)
})

test('mocked login preserves loading, session, remembered username and logout', async (t) => {
  let finish
  const waiting = new Promise((resolve) => { finish = resolve })
  const { page, requests } = await openPage(t, async (route) => {
    await waiting
    await route.fulfill({ json: session })
  })
  await credentials(page)
  await page.getByLabel('Ingat username').check()
  await page.getByRole('button', { name: 'Login', exact: true }).click()
  await page.getByRole('status').waitFor()
  assert.equal(await page.locator('#username').isDisabled(), true)
  finish()
  await page.getByText('Selamat datang, Pengurus Contoh.').waitFor()
  assert.equal(requests.filter((request) => request.method() === 'POST').length, 1)
  assert.equal(requests[0].method(), 'POST')
  assert.deepEqual(requests[0].postDataJSON(), { username: 'pengurus-contoh', password: 'password-contoh' })
  assert.equal(await page.evaluate(() => localStorage.getItem('username')), 'pengurus-contoh')
  await page.getByRole('button', { name: 'Keluar' }).click()
  assert.equal(await page.locator('#password').inputValue(), '')
  await page.reload()
  assert.equal(await page.locator('#username').inputValue(), 'pengurus-contoh')
  assert.equal(await page.getByLabel('Ingat username').isChecked(), true)
  await page.getByLabel('Ingat username').uncheck()
  await page.locator('#password').fill('password-contoh')
  await page.getByRole('button', { name: 'Login', exact: true }).click()
  await page.getByText('Selamat datang, Pengurus Contoh.').waitFor()
  assert.equal(await page.evaluate(() => localStorage.getItem('username')), null)
})

test('server errors remain visible and associated with fields', async (t) => {
  const { page } = await openPage(t, (route) => route.fulfill({ status: 401, json: { message: ['Username atau password salah', 'Silakan coba lagi'] } }))
  await credentials(page)
  await page.getByRole('button', { name: 'Login', exact: true }).click()
  await page.getByRole('alert').waitFor()
  assert.equal(await page.getByRole('alert').textContent(), 'Username atau password salah, Silakan coba lagi')
  assert.equal(await page.locator('#password').getAttribute('aria-describedby'), 'login-error')
  assert.equal(await page.getByRole('button', { name: 'Login', exact: true }).isEnabled(), true)
})

test('network failure restores the form without showing success', async (t) => {
  const { page } = await openPage(t)
  await credentials(page)
  await page.getByRole('button', { name: 'Login', exact: true }).click()
  await page.getByRole('alert').waitFor()
  assert.equal(await page.getByRole('button', { name: 'Login', exact: true }).isEnabled(), true)
  assert.equal(await page.getByRole('button', { name: 'Keluar' }).count(), 0)
})

test('non-JSON proxy failure shows a usable error instead of a JSON parser exception', async (t) => {
  const { page } = await openPage(t, (route) => route.fulfill({ status: 502, contentType: 'text/html', body: '<html>Bad Gateway</html>' }))
  await credentials(page)
  await page.getByRole('button', { name: 'Login', exact: true }).click()
  await page.getByRole('alert').waitFor()
  assert.equal(await page.getByRole('alert').textContent(), 'Request gagal (502). Silakan coba lagi.')
  assert.equal(await page.getByRole('button', { name: 'Login', exact: true }).isEnabled(), true)
})

test('layout fits phone through desktop, with church logo and keyboard focus', async (t) => {
  const { page } = await openPage(t)
  assert.equal(await page.getByRole('img', { name: 'Logo gereja' }).evaluate((image) => image.complete && image.naturalWidth > 0), true)
  for (const width of [320, 375, 414, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 800 })
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `Overflow at ${width}px`)
    if (width <= 760) {
      const form = await page.locator('.login-access').boundingBox()
      const introduction = await page.locator('.login-intro').boundingBox()
      assert.ok(form.y < introduction.y, `Login form should come first at ${width}px`)
    }
  }
  await page.setViewportSize({ width: 1280, height: 800 })
  const button = await page.getByRole('button', { name: 'Login', exact: true }).boundingBox()
  assert.ok(button.y + button.height <= 800, 'Login should fit the desktop fold')
  await page.keyboard.press('Tab')
  assert.equal(await page.locator('#username').evaluate((input) => input === document.activeElement), true)
  assert.equal(await page.locator('#username').evaluate((input) => getComputedStyle(input).outlineStyle), 'solid')
})

test('welcome message can pause and respects reduced motion', async (t) => {
  const { page } = await openPage(t)
  await page.getByRole('button', { name: 'Jeda pesan selamat datang' }).click()
  assert.equal(await page.getByRole('button', { name: 'Putar pesan selamat datang' }).getAttribute('aria-pressed'), 'true')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  assert.equal(await page.locator('.footer-marquee-item').first().evaluate((element) => getComputedStyle(element).animationName), 'none')
})
