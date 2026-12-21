import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setupCrudTests } from './crud.helpers.mjs'

const login = setupCrudTests()
const item = { id: '9007199254740993', kode: 'K-01', nama: 'Kursi aula', lokasi: 'Aula', penanggung_jawab: 'Petugas', kondisi: 'baik', keterangan: null, transaksi_id: null, is_deleted: false }

test('admin creates an inventory item through the form and reads the refreshed list', async (t) => {
  const { page, requests } = await login(t, { handle: async ({ route, path, method, body, state }) => {
    if (path !== '/api/inventaris' || method !== 'POST') return false
    assert.deepEqual(body, { kode: 'K-01', nama: 'Kursi aula', lokasi: 'Aula', penanggung_jawab: 'Petugas', kondisi: 'baik', keterangan: null, transaksi_id: null })
    state.inventory.push(item)
    await route.fulfill({ status: 201, json: item })
    return true
  } })
  await page.getByRole('link', { name: 'Inventaris', exact: true }).click()
  await page.getByRole('button', { name: 'Tambah barang', exact: true }).click({ timeout: 3000 })
  const form = page.getByRole('form', { name: 'Tambah barang' })
  await form.getByLabel('Kode barang').fill('K-01')
  await form.getByLabel('Nama barang').fill('Kursi aula')
  await form.getByLabel('Lokasi', { exact: true }).fill('Aula')
  await form.getByLabel('Penanggung jawab').fill('Petugas')
  await form.getByRole('button', { name: 'Simpan barang' }).click()
  await page.getByRole('rowheader', { name: 'Kursi aula K-01' }).waitFor()
  assert.equal(requests.filter((r) => r.method === 'POST' && r.path === '/api/inventaris').length, 1)
  assert.ok(requests.filter((r) => r.path !== '/api/auth/login').every((r) => r.authorization === 'Bearer mock-token-not-real'))
})

test('admin reads details, edits metadata, confirms deletion and restores the known item', async (t) => {
  const { page, requests } = await login(t, { handle: async ({ route, path, method, body, state }) => {
    if (path === '/api/inventaris' && method === 'GET' && !state.seeded) { state.inventory = [{ ...item }]; state.seeded = true }
    if (path === `/api/inventaris/${item.id}` && method === 'PATCH') {
      assert.equal(body.nama, 'Kursi baru')
      assert.equal(body.kondisi, undefined)
      Object.assign(state.inventory[0], body)
      await route.fulfill({ json: state.inventory[0] }); return true
    }
    if (path === `/api/inventaris/${item.id}` && method === 'DELETE') {
      state.deleted = state.inventory.pop()
      await route.fulfill({ json: { ...state.deleted, is_deleted: true } }); return true
    }
    if (path === `/api/inventaris/${item.id}/pulihkan` && method === 'POST') {
      state.inventory.push(state.deleted)
      await route.fulfill({ status: 201, json: state.deleted }); return true
    }
    return false
  } })
  await page.getByRole('link', { name: 'Inventaris', exact: true }).click()
  await page.getByRole('button', { name: 'Detail Kursi aula' }).click({ timeout: 3000 })
  const dialog = page.getByRole('dialog', { name: 'Detail barang' })
  const form = dialog.getByRole('form', { name: 'Ubah barang' })
  await form.getByLabel('Nama barang').fill('Kursi baru')
  await form.getByRole('button', { name: 'Simpan perubahan' }).click()
  await dialog.getByRole('status').filter({ hasText: 'Perubahan berhasil disimpan' }).waitFor()
  await dialog.getByRole('button', { name: 'Tutup detail' }).click()
  await page.getByRole('rowheader', { name: 'Kursi baru K-01' }).waitFor()
  page.once('dialog', (confirmation) => confirmation.dismiss())
  await page.getByRole('button', { name: 'Hapus Kursi baru' }).click()
  assert.equal(requests.some((r) => r.method === 'DELETE'), false)
  page.once('dialog', (confirmation) => confirmation.accept())
  await page.getByRole('button', { name: 'Hapus Kursi baru' }).click()
  await page.getByRole('heading', { name: 'Belum ada inventaris' }).waitFor()
  await page.getByRole('button', { name: 'Pulihkan Kursi baru' }).click()
  await page.getByRole('rowheader', { name: 'Kursi baru K-01' }).waitFor()
  assert.equal(requests.filter((r) => r.method === 'DELETE').length, 1)
  assert.equal(requests.filter((r) => r.path.endsWith('/pulihkan')).length, 1)
})

test('admin records condition history, a loan and its return using string IDs', async (t) => {
  const { page, requests } = await login(t, { handle: async ({ route, path, method, body, state }) => {
    if (path === '/api/inventaris' && method === 'GET' && !state.seeded) { state.inventory = [{ ...item }]; state.seeded = true }
    if (path.endsWith('/kondisi') && method === 'POST') {
      assert.deepEqual(body, { kondisi: 'rusak', catatan: 'Sandaran patah' })
      state.inventory[0].kondisi = 'rusak'
      const history = { id: '9007199254740994', kondisi_lama: 'baik', kondisi_baru: 'rusak', catatan: body.catatan }
      state.history.push(history)
      await route.fulfill({ status: 201, json: { barang: state.inventory[0], riwayat: history } }); return true
    }
    if (path.endsWith('/peminjaman') && method === 'POST') {
      assert.deepEqual(body, { peminjam: 'Pemuda', tanggal_pinjam: '2026-11-15', rencana_kembali: '2026-11-18', catatan: null })
      const loan = { id: '9007199254740995', barang_id: item.id, ...body, tanggal_kembali: null }
      state.loans.push(loan)
      await route.fulfill({ status: 201, json: loan }); return true
    }
    if (path.endsWith('/9007199254740995/kembali') && method === 'POST') {
      assert.deepEqual(body, { tanggal_kembali: '2026-11-18' })
      state.loans[0].tanggal_kembali = body.tanggal_kembali
      await route.fulfill({ status: 201, json: state.loans[0] }); return true
    }
    return false
  } })
  await page.getByRole('link', { name: 'Inventaris', exact: true }).click()
  await page.getByRole('button', { name: 'Detail Kursi aula' }).click()
  const dialog = page.getByRole('dialog', { name: 'Detail barang' })
  const condition = dialog.getByRole('form', { name: 'Ubah kondisi' })
  await condition.getByLabel('Kondisi baru').selectOption('rusak', { timeout: 3000 })
  await condition.getByLabel('Catatan kondisi').fill('Sandaran patah')
  await condition.getByRole('button', { name: 'Simpan kondisi' }).click()
  await dialog.getByText('Sandaran patah', { exact: true }).waitFor()
  const loan = dialog.getByRole('form', { name: 'Pinjamkan barang' })
  await loan.getByLabel('Peminjam', { exact: true }).fill('Pemuda')
  await loan.getByLabel('Tanggal pinjam').fill('2026-11-15')
  await loan.getByLabel('Rencana kembali').fill('2026-11-18')
  await loan.getByRole('button', { name: 'Simpan peminjaman' }).click()
  const returned = dialog.getByRole('form', { name: 'Kembalikan barang' })
  await returned.getByLabel('Tanggal kembali').fill('2026-11-18')
  await returned.getByRole('button', { name: 'Simpan pengembalian' }).click()
  await dialog.getByText('Dikembalikan: 18 November 2026').waitFor()
  assert.ok(requests.some((r) => r.path.endsWith('/riwayat-kondisi')))
  assert.equal(requests.filter((r) => r.method === 'POST' && r.path !== '/api/auth/login').length, 3)
})

test('inventory writes preserve form values on conflicts, block duplicates and expire the session on 401', async (t) => {
  let finish
  const waiting = new Promise((resolve) => { finish = resolve })
  let status = 409
  const { page, requests } = await login(t, { handle: async ({ route, path, method }) => {
    if (path !== '/api/inventaris' || method !== 'POST') return false
    await waiting
    await route.fulfill({ status, json: { message: status === 409 ? 'Kode barang sudah digunakan' : 'Token kedaluwarsa' } })
    return true
  } })
  await page.getByRole('link', { name: 'Inventaris', exact: true }).click()
  await page.getByRole('button', { name: 'Tambah barang', exact: true }).click()
  const form = page.getByRole('form', { name: 'Tambah barang' })
  for (const [label, value] of [['Kode barang', 'K-01'], ['Nama barang', 'Kursi'], ['Lokasi', 'Aula'], ['Penanggung jawab', 'Petugas']]) await form.getByLabel(label, { exact: true }).fill(value)
  await form.getByRole('button', { name: 'Simpan barang' }).click()
  assert.equal(await form.getByRole('button', { name: 'Menyimpan…' }).isDisabled(), true)
  await form.evaluate((element) => element.requestSubmit())
  finish()
  await form.getByRole('alert').waitFor()
  assert.equal(await form.getByRole('alert').textContent(), 'Kode barang sudah digunakan')
  assert.equal(await form.getByLabel('Nama barang').inputValue(), 'Kursi')
  assert.equal(requests.filter((r) => r.path === '/api/inventaris' && r.method === 'POST').length, 1)
  status = 401
  await form.getByRole('button', { name: 'Simpan barang' }).click()
  await page.getByRole('button', { name: 'Login', exact: true }).waitFor()
  await page.getByText('Sesi Anda berakhir. Silakan login kembali.').waitFor()
})

for (const role of ['bendahara', 'majelis']) test(`${role} can read inventory details but cannot mutate`, async (t) => {
  const { page, requests } = await login(t, { role, handle: async ({ path, method, state }) => {
    if (path === '/api/inventaris' && method === 'GET') state.inventory = [{ ...item }]
    return false
  } })
  await page.getByRole('link', { name: 'Inventaris', exact: true }).click()
  assert.equal(await page.getByRole('button', { name: 'Tambah barang', exact: true }).count(), 0)
  assert.equal(await page.getByRole('button', { name: 'Hapus Kursi aula' }).count(), 0)
  await page.getByRole('button', { name: 'Detail Kursi aula' }).click()
  const dialog = page.getByRole('dialog', { name: 'Detail barang' })
  await dialog.getByText('Belum ada peminjaman.').waitFor()
  assert.equal(await dialog.getByRole('form').count(), 0)
  assert.equal(requests.filter((r) => r.method !== 'GET' && r.path !== '/api/auth/login').length, 0)
})

test('inventory forms fit mobile and desktop and detail dialog supports Escape', async (t) => {
  const { page } = await login(t, { handle: async ({ path, method, state }) => {
    if (path === '/api/inventaris' && method === 'GET') state.inventory = [{ ...item }]
    return false
  } })
  await page.getByRole('link', { name: 'Inventaris', exact: true }).click()
  await page.getByRole('button', { name: 'Tambah barang', exact: true }).click()
  for (const width of [320, 375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `Inventory form overflow at ${width}`)
  }
  if (process.env.CRUD_SCREENSHOTS) await page.screenshot({ path: `${process.env.TMPDIR}/oikonomos-inventory-desktop.png`, fullPage: true })
  await page.getByRole('button', { name: 'Detail Kursi aula' }).click()
  const dialog = page.getByRole('dialog', { name: 'Detail barang' })
  await dialog.getByRole('form', { name: 'Ubah barang' }).waitFor()
  await page.setViewportSize({ width: 375, height: 812 })
  assert.equal(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth), true)
  await dialog.getByRole('button', { name: 'Tutup detail' }).focus()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Shift+Tab')
  assert.equal(await dialog.getByRole('button', { name: 'Tutup detail' }).evaluate((element) => getComputedStyle(element).outlineStyle), 'solid')
  if (process.env.CRUD_SCREENSHOTS) await page.screenshot({ path: `${process.env.TMPDIR}/oikonomos-inventory-mobile.png` })
  await page.keyboard.press('Escape')
  assert.equal(await page.getByRole('dialog', { name: 'Detail barang' }).count(), 0)
})
