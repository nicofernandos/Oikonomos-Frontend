import type { DetailLaporan, Kas, LoginResponse } from '@/types/api'

export type { Barang, DetailLaporan, Kas, Laporan, Transaksi } from '@/types/api'
export type Session = LoginResponse

export const kasNames = {
  gereja: 'Kas Gereja', pusat: 'Kas Pusat', diakonia: 'Kas Diakonia', pembangunan: 'Kas Pembangunan',
} as const
export const kasKeys = Object.keys(kasNames) as Kas[]

export class ApiError extends Error {
  status: number
  retryAfter: string | null
  constructor(message: string, status: number, retryAfter: string | null = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.retryAfter = retryAfter
  }
}

export type ApiOptions = Omit<RequestInit, 'body'> & { token?: string; json?: unknown; responseType?: 'json' | 'text' }

export async function apiRequest<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { token, json, responseType = 'json', ...init } = options
  const headers = new Headers(init.headers)
  headers.set('Accept', responseType === 'text' ? 'text/plain' : 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (json !== undefined) headers.set('Content-Type', 'application/json')
  const origin = (import.meta.env.VITE_API_ORIGIN ?? '').replace(/\/+$/, '')
  const response = await fetch(`${origin}/api${path}`, {
    ...init, headers, ...(json !== undefined ? { body: JSON.stringify(json) } : {}),
  })
  const raw = await response.text()
  let data: unknown = null
  try { data = JSON.parse(raw) } catch { /* Proxy errors may be HTML instead of JSON. */ }
  if (!response.ok) {
    let message = `Request gagal (${response.status}). Silakan coba lagi.`
    if (data && typeof data === 'object' && 'message' in data) {
      if (typeof data.message === 'string' && data.message) message = data.message
      if (Array.isArray(data.message)) {
        const messages = data.message.filter((item): item is string => typeof item === 'string' && item.length > 0)
        if (messages.length) message = messages.join(', ')
      }
    }
    throw new ApiError(message, response.status, response.headers.get('Retry-After'))
  }
  if (responseType === 'text') return raw as T
  if (data === null) throw new Error('Respons API tidak valid. Silakan coba lagi.')
  return data as T
}

export function apiGet<T>(path: string, token: string, signal: AbortSignal): Promise<T> {
  return apiRequest<T>(path, { token, signal })
}

const rupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })
export function formatMoney(value: string) {
  return rupiah.format(BigInt(value))
}
export function formatDate(value: string) {
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`))
}
export function reportTotals(detail: DetailLaporan) {
  return {
    masuk: kasKeys.reduce((total, key) => total + BigInt(detail.kas[key].total_penerimaan), 0n).toString(),
    keluar: kasKeys.reduce((total, key) => total + BigInt(detail.kas[key].total_pengeluaran), 0n).toString(),
  }
}
