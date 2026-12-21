import { afterEach, expect, test, vi } from 'vitest'
import { ApiError, apiGet, apiRequest } from './api'

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

test('sends JSON and bearer token through the configured origin without losing precision', async () => {
  vi.stubEnv('VITE_API_ORIGIN', 'https://api.example.test///')
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: '9007199254740993' })))
  vi.stubGlobal('fetch', fetchMock)
  const controller = new AbortController()
  const result = await apiRequest('/laporan/7/transaksi', {
    method: 'POST', token: 'test-token', json: { nominal: '9007199254740993' }, signal: controller.signal,
  })
  expect(result).toEqual({ id: '9007199254740993' })
  const [url, init] = fetchMock.mock.calls[0]
  expect(url).toBe('https://api.example.test/api/laporan/7/transaksi')
  expect(init.method).toBe('POST')
  expect(init.headers.get('Authorization')).toBe('Bearer test-token')
  expect(init.headers.get('Content-Type')).toBe('application/json')
  expect(init.headers.get('Accept')).toBe('application/json')
  expect(init.body).toBe('{"nominal":"9007199254740993"}')
  expect(init.signal).toBe(controller.signal)
})

test.each([
  [400, { message: ['Nama wajib diisi', 'Peran tidak valid'] }, 'Nama wajib diisi, Peran tidak valid'],
  [401, { message: 'Token kedaluwarsa' }, 'Token kedaluwarsa'],
  [403, { message: 'Akses ditolak' }, 'Akses ditolak'],
  [409, { message: 'Laporan terkunci' }, 'Laporan terkunci'],
  [429, { message: 'Terlalu banyak percobaan' }, 'Terlalu banyak percobaan'],
  [502, '<html>Proxy failure</html>', 'Request gagal (502). Silakan coba lagi.'],
])('handles HTTP %s without retrying writes', async (status, payload, message) => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(typeof payload === 'string' ? payload : JSON.stringify(payload), { status, headers: { 'Retry-After': '60' } }))
  vi.stubGlobal('fetch', fetchMock)
  const error = await apiRequest('/laporan', { method: 'POST', json: {} }).catch((value: unknown) => value)
  expect(error).toBeInstanceOf(ApiError)
  expect(error).toMatchObject({ status, message, retryAfter: '60' })
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

test('supports the plain text root endpoint', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('Hello World!')))
  expect(await apiRequest('', { responseType: 'text' })).toBe('Hello World!')
})

test('rejects invalid successful JSON instead of treating it as data', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>Not JSON</html>')))
  await expect(apiRequest('/laporan')).rejects.toThrow('Respons API tidak valid')
})

test('public GET sends no credentials or content-type and supports cancellation', async () => {
  const fetchMock = vi.fn().mockRejectedValue(new DOMException('Aborted', 'AbortError'))
  vi.stubGlobal('fetch', fetchMock)
  const controller = new AbortController()
  controller.abort()
  await expect(apiGet('/health', '', controller.signal)).rejects.toMatchObject({ name: 'AbortError' })
  expect(fetchMock.mock.calls[0][1].headers.has('Authorization')).toBe(false)
  expect(fetchMock.mock.calls[0][1].headers.has('Content-Type')).toBe(false)
})
