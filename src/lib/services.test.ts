import { afterEach, expect, test, vi } from 'vitest'
import { authApi, financeApi, inventoryApi, systemApi, usersApi } from './services'

afterEach(() => vi.unstubAllGlobals())

const token = 'test-token'
const id = '9007199254740993'
const credentials = { username: 'contoh', password: 'test-password' }
const user = { ...credentials, nama: 'Contoh', peran: 'admin' as const }
const transaction = { kas: 'gereja' as const, jenis: 'masuk' as const, uraian: 'Uji', nominal: id, tanggal: '2026-11-15' }
const offering = { nama: 'Contoh', bulan: '2026-11-01', tanggal: '2026-11-15', nominal: id }
const item = { kode: 'UJI-1', nama: 'Kursi', lokasi: 'Aula', penanggung_jawab: 'Contoh' }
const loan = { peminjam: 'Contoh', tanggal_pinjam: '2026-11-16' }
const returned = { tanggal_kembali: '2026-11-18', catatan: null }
const password = { currentPassword: 'test-password', newPassword: 'new-test-password' }
const condition = { kondisi: 'rusak' as const, catatan: 'Perlu diperbaiki' }
const reconciliation = { kas: 'gereja' as const, saldo_fisik: '0' }
const cases: [string, string, () => Promise<unknown>, unknown?, boolean?][] = [
  ['POST', '/auth/login', () => authApi.login(credentials), credentials, true],
  ['GET', '/auth/me', () => authApi.me(token)],
  ['PATCH', '/auth/password', () => authApi.changePassword(token, password), password],
  ['GET', '/users', () => usersApi.list(token)],
  ['GET', '/users/7', () => usersApi.detail(token, 7)],
  ['POST', '/users', () => usersApi.create(token, user), user],
  ['PATCH', '/users/7', () => usersApi.update(token, 7, { aktif: false }), { aktif: false }],
  ['POST', '/users/7/reset-password', () => usersApi.resetPassword(token, 7, 'new-test-password'), { password: 'new-test-password' }],
  ['GET', '/laporan', () => financeApi.list(token)],
  ['POST', '/laporan', () => financeApi.create(token, '2026-11-15'), { tanggal: '2026-11-15' }],
  ['GET', '/laporan/7', () => financeApi.detail(token, 7)],
  ['POST', '/laporan/7/transaksi', () => financeApi.addTransaction(token, 7, transaction), transaction],
  ['POST', '/laporan/7/persembahan', () => financeApi.addOffering(token, 7, offering), offering],
  ['POST', '/laporan/7/rekonsiliasi', () => financeApi.reconcile(token, 7, reconciliation), reconciliation],
  ['POST', '/laporan/7/kunci', () => financeApi.lock(token, 7), {}],
  ['GET', '/saldo?tanggal=2026-11-15', () => financeApi.balance(token, '2026-11-15')],
  ['GET', '/inventaris', () => inventoryApi.list(token)],
  ['POST', '/inventaris', () => inventoryApi.create(token, item), item],
  ['GET', `/inventaris/${id}`, () => inventoryApi.detail(token, id)],
  ['PATCH', `/inventaris/${id}`, () => inventoryApi.update(token, id, { keterangan: null }), { keterangan: null }],
  ['DELETE', `/inventaris/${id}`, () => inventoryApi.remove(token, id)],
  ['POST', `/inventaris/${id}/pulihkan`, () => inventoryApi.restore(token, id), {}],
  ['GET', `/inventaris/${id}/riwayat-kondisi`, () => inventoryApi.history(token, id)],
  ['POST', `/inventaris/${id}/kondisi`, () => inventoryApi.changeCondition(token, id, condition), condition],
  ['GET', `/inventaris/${id}/peminjaman`, () => inventoryApi.loans(token, id)],
  ['POST', `/inventaris/${id}/peminjaman`, () => inventoryApi.borrow(token, id, loan), loan],
  ['POST', `/inventaris/${id}/peminjaman/${id}/kembali`, () => inventoryApi.returnLoan(token, id, id, returned), returned],
  ['GET', '/health', () => systemApi.health(), undefined, true],
  ['GET', '', () => systemApi.root(token)],
]

test.each(cases)('%s %s uses the documented request contract', async (method, path, call, body, publicEndpoint) => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(path === '' ? 'Hello World!' : JSON.stringify({ id })))
  vi.stubGlobal('fetch', fetchMock)
  const result = await call()
  expect(result).toEqual(path === '' ? 'Hello World!' : { id })
  const [url, init] = fetchMock.mock.calls[0]
  expect(url).toBe(`/api${path}`)
  expect(init.method ?? 'GET').toBe(method)
  expect(init.headers.get('Authorization')).toBe(publicEndpoint ? null : `Bearer ${token}`)
  expect(init.body).toBe(body === undefined ? undefined : JSON.stringify(body))
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

test('opening balance status uses authenticated GET and passes cancellation', async () => {
  const status = { per_tanggal: '2026-11-08', lengkap: false, dapat_diisi: true, saldo: [] }
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(status)))
  vi.stubGlobal('fetch', fetchMock)
  const controller = new AbortController()
  expect(await financeApi.openingBalance(token, controller.signal)).toEqual(status)
  const [url, init] = fetchMock.mock.calls[0]
  expect(url).toBe('/api/saldo/awal')
  expect(init.method ?? 'GET').toBe('GET')
  expect(init.headers.get('Authorization')).toBe(`Bearer ${token}`)
  expect(init.signal).toBe(controller.signal)
})

test('list requests pass their abort signal to fetch', async () => {
  const controller = new AbortController()
  const fetchMock = vi.fn().mockResolvedValue(new Response('[]'))
  vi.stubGlobal('fetch', fetchMock)
  await inventoryApi.list(token, controller.signal)
  expect(fetchMock.mock.calls[0][1].signal).toBe(controller.signal)
})

test.each(['01', '1/loans', '1?deleted=true', '9223372036854775808'])('rejects noncanonical inventory ID %s before sending requests', async (value) => {
  const fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  await expect(inventoryApi.detail(token, value)).rejects.toThrow('ID tidak valid')
  expect(fetchMock).not.toHaveBeenCalled()
})
