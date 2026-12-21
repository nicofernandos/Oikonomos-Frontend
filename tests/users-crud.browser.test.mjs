import assert from 'node:assert/strict'
import test from 'node:test'
import { setupCrudTests } from './crud.helpers.mjs'

const login = setupCrudTests()
const otherUser = { id: 2, username: 'majelis', nama: 'Majelis Contoh', peran: 'majelis', aktif: true }

async function prepareMutation(page, kind) {
  if (kind === 'password') {
    const form = page.getByRole('form', { name: 'Ganti password', exact: true })
    await form.getByLabel('Password saat ini', { exact: true }).fill('password-lama')
    await form.getByLabel('Password baru', { exact: true }).fill('password-baru-aman')
    await form.getByLabel('Konfirmasi password baru', { exact: true }).fill('password-baru-aman')
    return { form, button: 'Ganti password' }
  }
  if (kind === 'create') {
    const form = page.getByRole('form', { name: 'Tambah pengguna' })
    await form.getByLabel('Username', { exact: true }).fill('baru')
    await form.getByLabel('Nama', { exact: true }).fill('Pengguna Baru')
    await form.getByLabel('Password', { exact: true }).fill('password-baru-aman')
    return { form, button: 'Buat pengguna' }
  }
  const edit = await editUser(page)
  if (kind === 'edit') {
    await edit.getByLabel('Nama', { exact: true }).fill('Nama Baru')
    return { form: edit, button: 'Simpan pengguna' }
  }
  const form = page.getByRole('form', { name: 'Reset password majelis', exact: true })
  await form.getByLabel('Password baru', { exact: true }).fill('password-reset-aman')
  page.once('dialog', (dialog) => dialog.accept())
  return { form, button: 'Reset password' }
}

for (const kind of ['create', 'edit', 'reset', 'password']) for (const status of [503, 401]) {
  test(`${kind} mutation handles HTTP ${status} without false success`, async (t) => {
    const { page, state } = await login(t, { handle: async ({ route, method }) => {
      if (method !== 'GET' && method !== 'POST') { await route.fulfill({ status, json: { message: 'Perubahan gagal' } }); return true }
      if (method === 'POST' && !route.request().url().endsWith('/auth/login')) { await route.fulfill({ status, json: { message: 'Perubahan gagal' } }); return true }
      return false
    } })
    state.users.push({ ...otherUser })
    await mount(page, state.session, kind === 'password' ? 'AccountPage' : 'UsersPage')
    const { form, button } = await prepareMutation(page, kind)
    await form.getByRole('button', { name: button, exact: true }).click()
    if (status === 401) {
      await page.waitForFunction(() => window.logoutCalls.length > 0)
      assert.deepEqual(await page.evaluate(() => window.logoutCalls), [true])
    } else {
      await form.getByRole('alert').filter({ hasText: 'Perubahan gagal' }).waitFor()
      assert.equal(await form.getByRole('button', { name: button, exact: true }).isEnabled(), true)
      assert.deepEqual(await page.evaluate(() => window.logoutCalls), [])
    }
    assert.equal(await form.getByRole('status').count(), 0)
  })
}

for (const component of ['UsersPage', 'AccountPage']) test(`${component} forms fit a mobile viewport`, async (t) => {
  const { page } = await login(t)
  await page.setViewportSize({ width: 390, height: 844 })
  page.setDefaultTimeout(4000)
  await page.evaluate((view) => {
    const params = new URLSearchParams({ view })
    window.history.pushState(null, '', `?${params}`)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, component === 'UsersPage' ? 'pengguna' : 'akun')
  const form = page.getByRole('form', { name: component === 'UsersPage' ? 'Tambah pengguna' : 'Ganti password', exact: true })
  await form.waitFor()
  const widths = await form.evaluate((node) => ({ viewport: window.innerWidth, left: node.getBoundingClientRect().left, right: node.getBoundingClientRect().right, client: node.clientWidth, scroll: node.scrollWidth, nestedGrids: node.querySelectorAll('.crud-fields .crud-fields').length }))
  assert.ok(widths.left >= 0 && widths.right <= widths.viewport, JSON.stringify(widths))
  assert.ok(widths.scroll <= widths.client + 1, JSON.stringify(widths))
  assert.equal(widths.nestedGrids, 0)
})

for (const role of ['bendahara', 'majelis']) test(`${role} cannot read or mutate admin users`, async (t) => {
  const { page, state, requests } = await login(t, { role })
  assert.equal(await page.getByRole('link', { name: 'Pengguna', exact: true }).count(), 0)
  await mount(page, state.session)
  await page.getByRole('alert').filter({ hasText: 'Hanya admin' }).waitFor()
  assert.equal(await page.getByRole('form').count(), 0)
  assert.equal(requests.filter((r) => r.path.startsWith('/api/users')).length, 0)
})

for (const [component, path] of [['UsersPage', '/api/users'], ['AccountPage', '/api/auth/me']]) {
  test(`${component} shows failed reads without fake data and retries`, async (t) => {
    let fail = true
    const { page, state } = await login(t, { handle: async ({ route, path: requested, method }) => {
      if (requested === path && method === 'GET' && fail) {
        await route.fulfill({ status: 503, json: { message: 'Layanan sementara gagal' } }); return true
      }
      return false
    } })
    await mount(page, state.session, component)
    await page.getByRole('alert').filter({ hasText: 'Layanan sementara gagal' }).waitFor()
    assert.equal(await page.getByText('Belum ada pengguna.', { exact: true }).count(), 0)
    fail = false
    await page.getByRole('button', { name: 'Coba lagi', exact: true }).click()
    await page.getByText('Pengurus Contoh', { exact: true }).last().waitFor()
  })
  test(`${component} logs out on an unauthorized read`, async (t) => {
    const { page, state } = await login(t, { handle: async ({ route, path: requested }) => {
      if (requested === path) { await route.fulfill({ status: 401, json: { message: 'Sesi kedaluwarsa' } }); return true }
      return false
    } })
    await mount(page, state.session, component)
    await page.waitForFunction(() => window.logoutCalls.length > 0)
    assert.deepEqual(await page.evaluate(() => window.logoutCalls), [true])
  })
}

test('pending password writes disable fields and suppress duplicate submits', async (t) => {
  let release
  const gate = new Promise((resolve) => { release = resolve })
  const { page, state, requests } = await login(t, { handle: async ({ route, path, method }) => {
    if (path === '/api/auth/password' && method === 'PATCH') {
      await gate
      await route.fulfill({ json: { message: 'Password berhasil diubah' } }); return true
    }
    return false
  } })
  t.after(() => release())
  await mount(page, state.session, 'AccountPage')
  const { form } = await prepareMutation(page, 'password')
  await form.evaluate((node) => { node.requestSubmit(); node.requestSubmit() })
  await form.getByRole('button', { name: 'Menyimpan…' }).waitFor()
  assert.equal(await form.getByLabel('Password baru', { exact: true }).isDisabled(), true)
  await page.waitForTimeout(100)
  assert.equal(requests.filter((r) => r.path === '/api/auth/password').length, 1)
  release()
  await form.getByRole('status').waitFor()
})

test('own password form enforces password length bounds without a request', async (t) => {
  const { page, state, requests } = await login(t)
  await mount(page, state.session, 'AccountPage')
  const { form, button } = await prepareMutation(page, 'password')
  await form.getByLabel('Password baru', { exact: true }).fill('short')
  await form.getByLabel('Konfirmasi password baru', { exact: true }).fill('short')
  await form.getByRole('button', { name: button, exact: true }).click()
  assert.equal(await form.getByLabel('Password baru', { exact: true }).evaluate((node) => node.validity.tooShort), true)
  assert.equal(await form.getByLabel('Password baru', { exact: true }).getAttribute('maxlength'), '128')
  assert.equal(requests.filter((r) => r.path === '/api/auth/password').length, 0)
})

test('deactivating own account logs out only after success', async (t) => {
  const { page, state } = await login(t, { handle: async ({ route, path, method, body, state }) => {
    if (path === '/api/users/1' && method === 'PATCH') { await route.fulfill({ json: { ...state.session.user, ...body } }); return true }
    return false
  } })
  await mount(page, state.session)
  const form = await editUser(page, 'contoh')
  await form.getByLabel('Akun aktif', { exact: true }).uncheck()
  page.once('dialog', (dialog) => dialog.accept())
  await form.getByRole('button', { name: 'Simpan pengguna' }).click()
  await page.waitForFunction(() => window.logoutCalls.length > 0)
  assert.deepEqual(await page.evaluate(() => window.logoutCalls), [false])
})

for (const status of [404, 401]) test(`user detail handles HTTP ${status} without stale editing`, async (t) => {
  let fail = true
  const { page, state } = await login(t, { handle: async ({ route, path, method }) => {
    if (fail && path === '/api/users/2' && method === 'GET') { await route.fulfill({ status, json: { message: 'Detail tidak tersedia' } }); return true }
    return false
  } })
  state.users.push({ ...otherUser })
  await mount(page, state.session)
  await editUser(page)
  if (status === 401) {
    await page.waitForFunction(() => window.logoutCalls.length > 0)
    assert.deepEqual(await page.evaluate(() => window.logoutCalls), [true])
  } else {
    await page.getByRole('alert').filter({ hasText: 'Detail tidak tersedia' }).waitFor()
    assert.equal(await page.getByRole('form', { name: 'Edit pengguna majelis', exact: true }).count(), 0)
    fail = false
    await page.getByRole('button', { name: 'Coba lagi detail' }).click()
    await page.getByRole('form', { name: 'Edit pengguna majelis', exact: true }).waitFor()
  }
})

test('empty users response is an explicit empty state', async (t) => {
  const { page, state } = await login(t)
  state.users = []
  await mount(page, state.session)
  await page.getByText('Belum ada pengguna.', { exact: true }).waitFor()
  assert.equal(await page.getByRole('table').count(), 0)
})

test('late user update preserves the newly selected user detail', async (t) => {
  let release
  const gate = new Promise((resolve) => { release = resolve })
  const { page, state } = await login(t, { handle: async ({ route, path, method, body, state }) => {
    if (path === '/api/users/2' && method === 'PATCH') {
      await gate
      Object.assign(state.users[1], body)
      await route.fulfill({ json: state.users[1] }); return true
    }
    return false
  } })
  t.after(() => release())
  state.users.push({ ...otherUser })
  await mount(page, state.session)
  const form = await editUser(page)
  await form.getByLabel('Nama', { exact: true }).fill('Nama Diperbarui')
  await form.getByRole('button', { name: 'Simpan pengguna' }).click()
  await form.getByRole('button', { name: 'Menyimpan…' }).waitFor()
  const nextForm = await editUser(page, 'contoh')
  await nextForm.waitFor()
  release()
  await page.getByRole('cell', { name: 'Nama Diperbarui', exact: true }).waitFor()
  assert.equal(await nextForm.isVisible(), true)
  assert.equal(await nextForm.getByLabel('Nama', { exact: true }).inputValue(), 'Pengurus Contoh')
  assert.equal(await page.getByText('Memuat detail pengguna…', { exact: true }).count(), 0)
  await page.getByRole('form', { name: 'Reset password contoh', exact: true }).waitFor()
})

test('switching reset target clears the previous target password', async (t) => {
  const { page, state } = await login(t)
  state.users.push({ ...otherUser })
  await mount(page, state.session)
  await editUser(page)
  await page.getByRole('form', { name: 'Reset password majelis', exact: true }).getByLabel('Password baru', { exact: true }).fill('password-rahasia')
  await editUser(page, 'contoh')
  const input = page.getByRole('form', { name: 'Reset password contoh', exact: true }).getByLabel('Password baru', { exact: true })
  await input.waitFor()
  assert.equal(await input.inputValue(), '')
})

for (const initial of ['pending', 'failed']) test(`creation refetches a ${initial} users list without accepting an older response`, async (t) => {
  let release
  let finishOldRead
  const gate = new Promise((resolve) => { release = resolve })
  const oldReadFinished = new Promise((resolve) => { finishOldRead = resolve })
  let reads = 0
  const { page, state } = await login(t, { handle: async ({ route, path, method, body, state }) => {
    if (path === '/api/users' && method === 'GET' && ++reads === 1) {
      const staleUsers = state.users.map((user) => ({ ...user }))
      if (initial === 'pending') {
        await gate
        await route.fulfill({ json: staleUsers })
        finishOldRead()
      } else await route.fulfill({ status: 503, json: { message: 'Daftar pengguna gagal' } })
      return true
    }
    if (path === '/api/users' && method === 'POST') {
      const user = { id: 2, username: body.username, nama: body.nama, peran: body.peran, aktif: true }
      state.users.push(user)
      await route.fulfill({ status: 201, json: user }); return true
    }
    return false
  } })
  t.after(() => release())
  await mount(page, state.session)
  if (initial === 'pending') await page.getByText('Memuat pengguna…', { exact: true }).waitFor()
  else await page.getByRole('alert').filter({ hasText: 'Daftar pengguna gagal' }).waitFor()
  const { form, button } = await prepareMutation(page, 'create')
  await form.getByRole('button', { name: button, exact: true }).click()
  await form.getByRole('status').filter({ hasText: 'Pengguna berhasil dibuat.' }).waitFor()
  const created = page.getByRole('cell', { name: 'Pengguna Baru', exact: true })
  await created.waitFor()
  assert.equal(reads, 2)
  if (initial === 'pending') {
    release()
    await oldReadFinished
    await page.waitForTimeout(100)
    assert.equal(await created.isVisible(), true)
  }
  assert.equal(await page.getByText('Memuat pengguna…', { exact: true }).count(), 0)
  assert.equal(await page.getByRole('alert').count(), 0)
  assert.equal(await form.getByLabel('Password', { exact: true }).inputValue(), '')
})

test('creation rejects usernames outside the API alphabet before sending a request', async (t) => {
  const { page, state, requests } = await login(t)
  await mount(page, state.session)
  const { form, button } = await prepareMutation(page, 'create')
  await form.getByLabel('Username', { exact: true }).fill('invalid+name')
  await form.getByRole('button', { name: button, exact: true }).click()
  assert.equal(await form.getByLabel('Username', { exact: true }).evaluate((node) => node.validity.patternMismatch), true)
  assert.equal(requests.filter((r) => r.path === '/api/users' && r.method === 'POST').length, 0)
})

test('parent navigation opens pengguna and akun views', async (t) => {
  const { page } = await login(t)
  page.setDefaultTimeout(4000)
  await page.getByRole('link', { name: 'Pengguna', exact: true }).click()
  await page.getByRole('cell', { name: 'Pengurus Contoh', exact: true }).waitFor()
  await page.getByRole('link', { name: 'Akun saya', exact: true }).click()
  await page.getByRole('form', { name: 'Ganti password', exact: true }).waitFor()
})

test('status changes require confirmation and use PATCH rather than DELETE', async (t) => {
  const { page, state, requests } = await login(t, { handle: async ({ route, path, method, body, state }) => {
    if (path === '/api/users/2' && method === 'PATCH') {
      Object.assign(state.users[1], body)
      await route.fulfill({ json: state.users[1] }); return true
    }
    return false
  } })
  state.users.push({ ...otherUser })
  await mount(page, state.session)
  const form = await editUser(page)
  await form.getByLabel('Akun aktif', { exact: true }).uncheck()
  page.once('dialog', (dialog) => dialog.dismiss())
  await form.getByRole('button', { name: 'Simpan pengguna' }).click()
  assert.equal(requests.filter((r) => r.method === 'PATCH').length, 0)
  assert.match(await form.getByRole('status').innerText(), /dibatalkan/)
  page.once('dialog', (dialog) => dialog.accept())
  await form.getByRole('button', { name: 'Simpan pengguna' }).click()
  await page.getByRole('cell', { name: 'Nonaktif', exact: true }).waitFor()
  await form.getByLabel('Akun aktif', { exact: true }).check()
  page.once('dialog', (dialog) => dialog.accept())
  await form.getByRole('button', { name: 'Simpan pengguna' }).click()
  await page.waitForFunction(() => document.querySelector('form[aria-label="Edit pengguna majelis"] [role="status"]')?.textContent.includes('berhasil'))
  assert.deepEqual(requests.filter((r) => r.method === 'PATCH').map((r) => r.body.aktif), [false, true])
  assert.equal(requests.filter((r) => r.method === 'DELETE').length, 0)
})
async function editUser(page, username = 'majelis') {
  await page.getByRole('button', { name: `Edit ${username}`, exact: true }).click()
  return page.getByRole('form', { name: `Edit pengguna ${username}`, exact: true })
}

test('changing own role logs out after successful update', async (t) => {
  const { page, state } = await login(t, { handle: async ({ route, path, method, body, state }) => {
    if (path === '/api/users/1' && method === 'PATCH') {
      await route.fulfill({ json: { ...state.session.user, ...body } }); return true
    }
    return false
  } })
  await mount(page, state.session)
  const form = await editUser(page, 'contoh')
  await form.getByLabel('Peran', { exact: true }).selectOption('majelis')
  await form.getByRole('button', { name: 'Simpan pengguna' }).click()
  await page.waitForFunction(() => window.logoutCalls.length === 1)
  assert.deepEqual(await page.evaluate(() => window.logoutCalls), [false])
})

test('admin loads user detail then edits allowed fields only', async (t) => {
  const { page, state, requests } = await login(t, { handle: async ({ route, path, method, body, state }) => {
    if (path === '/api/users/2' && method === 'PATCH') {
      Object.assign(state.users[1], body)
      await route.fulfill({ json: state.users[1] }); return true
    }
    return false
  } })
  state.users.push({ ...otherUser })
  await mount(page, state.session)
  const form = await editUser(page)
  await form.getByLabel('Nama', { exact: true }).fill('Nama Diperbarui')
  await form.getByLabel('Peran', { exact: true }).selectOption('bendahara')
  await form.getByRole('button', { name: 'Simpan pengguna' }).click()
  await page.getByRole('cell', { name: 'Nama Diperbarui' }).waitFor()
  assert.ok(requests.some((r) => r.path === '/api/users/2' && r.method === 'GET'))
  assert.deepEqual(requests.find((r) => r.path === '/api/users/2' && r.method === 'PATCH').body, { nama: 'Nama Diperbarui', peran: 'bendahara', aktif: true })
  assert.equal(await form.getByLabel('Username', { exact: true }).isEditable(), false)
})
async function mount(page, session, component = 'UsersPage') {
  page.setDefaultTimeout(4000)
  await page.evaluate(async ({ session, component }) => {
    const ReactModule = await import('/node_modules/.vite/deps/react.js')
    const React = ReactModule.default ?? ReactModule
    const ReactDOMModule = await import('/node_modules/.vite/deps/react-dom_client.js')
    const { createRoot } = ReactDOMModule.default ?? ReactDOMModule
    const { default: Page } = await import(`/src/pages/${component}.tsx`)
    document.getElementById('root').style.display = 'none'
    const target = document.createElement('main')
    document.body.append(target)
    window.logoutCalls = []
    createRoot(target).render(React.createElement(Page, { session, onLogout: (expired) => window.logoutCalls.push(expired ?? false) }))
  }, { session, component })
}

test('admin resets a password only after confirmation and clears the input', async (t) => {
  const { page, state, requests } = await login(t, { handle: async ({ route, path, method }) => {
    if (path === '/api/users/2/reset-password' && method === 'POST') {
      await route.fulfill({ json: otherUser }); return true
    }
    return false
  } })
  state.users.push({ ...otherUser })
  await mount(page, state.session)
  await editUser(page)
  const form = page.getByRole('form', { name: 'Reset password majelis', exact: true })
  await form.getByLabel('Password baru', { exact: true }).fill('password-reset-aman')
  page.once('dialog', (dialog) => dialog.dismiss())
  await form.getByRole('button', { name: 'Reset password', exact: true }).click()
  assert.equal(requests.filter((r) => r.path.endsWith('/reset-password')).length, 0)
  assert.match(await form.getByRole('status').innerText(), /dibatalkan/)
  page.once('dialog', (dialog) => dialog.accept())
  await form.getByRole('button', { name: 'Reset password', exact: true }).click()
  await form.getByRole('status').waitFor()
  assert.equal(await form.getByLabel('Password baru', { exact: true }).inputValue(), '')
  assert.deepEqual(requests.find((r) => r.path.endsWith('/reset-password')).body, { password: 'password-reset-aman' })
  assert.equal(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }).includes('password-reset-aman')), false)
})

test('own account shows the profile returned by auth me', async (t) => {
  const { page, state, requests } = await login(t)
  await mount(page, state.session, 'AccountPage')
  await page.getByRole('heading', { name: 'Akun saya', exact: true }).waitFor()
  await page.getByText('Pengurus Contoh', { exact: true }).last().waitFor()
  assert.ok(requests.some((r) => r.path === '/api/auth/me' && r.method === 'GET'))
})

test('own password change validates confirmation then clears credentials on success', async (t) => {
  const { page, state, requests } = await login(t, { role: 'majelis', handle: async ({ route, path, method }) => {
    if (path === '/api/auth/password' && method === 'PATCH') {
      await route.fulfill({ json: { message: 'Password berhasil diubah' } }); return true
    }
    return false
  } })
  await mount(page, state.session, 'AccountPage')
  const form = page.getByRole('form', { name: 'Ganti password', exact: true })
  await form.getByLabel('Password saat ini', { exact: true }).fill('password-lama')
  await form.getByLabel('Password baru', { exact: true }).fill('password-baru-aman')
  await form.getByLabel('Konfirmasi password baru', { exact: true }).fill('password-tidak-sama')
  await form.getByRole('button', { name: 'Ganti password', exact: true }).click()
  await form.getByRole('alert').filter({ hasText: 'Konfirmasi password tidak cocok.' }).waitFor()
  assert.equal(requests.filter((r) => r.path === '/api/auth/password').length, 0)
  await form.getByLabel('Konfirmasi password baru', { exact: true }).fill('password-baru-aman')
  await form.getByRole('button', { name: 'Ganti password', exact: true }).click()
  await form.getByRole('status').waitFor()
  assert.deepEqual(requests.find((r) => r.path === '/api/auth/password').body, { currentPassword: 'password-lama', newPassword: 'password-baru-aman' })
  for (const label of ['Password saat ini', 'Password baru', 'Konfirmasi password baru']) assert.equal(await form.getByLabel(label, { exact: true }).inputValue(), '')
  assert.deepEqual(await page.evaluate(() => window.logoutCalls), [])
  assert.match(await form.getByRole('status').innerText(), /tidak dibatalkan/)
})

test('admin reads users from the API', async (t) => {
  const { page, requests, state } = await login(t)
  await mount(page, state.session)
  await page.getByRole('heading', { name: 'Pengguna', exact: true }).waitFor()
  await page.getByRole('cell', { name: 'Pengurus Contoh', exact: true }).waitFor()
  assert.ok(requests.some((r) => r.path === '/api/users' && r.method === 'GET'))
})

test('admin creates a user and clears the password after success', async (t) => {
  const { page, state, requests } = await login(t, { handle: async ({ route, path, method, body, state }) => {
    if (path === '/api/users' && method === 'POST') {
      const row = { id: 2, username: body.username, nama: body.nama, peran: body.peran, aktif: true }
      state.users.push(row)
      await route.fulfill({ status: 201, json: row }); return true
    }
    return false
  } })
  await mount(page, state.session)
  const form = page.getByRole('form', { name: 'Tambah pengguna' })
  await form.getByLabel('Username', { exact: true }).fill('majelis_baru')
  await form.getByLabel('Nama', { exact: true }).fill('Majelis Baru')
  await form.getByLabel('Peran', { exact: true }).selectOption('majelis')
  await form.getByLabel('Password', { exact: true }).fill('password-baru-aman')
  await form.getByRole('button', { name: 'Buat pengguna' }).click()
  await page.getByRole('cell', { name: 'Majelis Baru', exact: true }).waitFor()
  assert.equal(await form.getByLabel('Password', { exact: true }).inputValue(), '')
  assert.deepEqual(requests.find((r) => r.method === 'POST' && r.path === '/api/users').body, { username: 'majelis_baru', nama: 'Majelis Baru', peran: 'majelis', password: 'password-baru-aman' })
})
