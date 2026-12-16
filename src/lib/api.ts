export type Session = {
  access_token: string
  user: { id: number; username: string; nama: string; peran: 'admin' | 'bendahara' | 'majelis' }
}

export const kasNames = {
  gereja: 'Kas Gereja', pusat: 'Kas Pusat', diakonia: 'Kas Diakonia', pembangunan: 'Kas Pembangunan',
} as const
export type Kas = keyof typeof kasNames
export const kasKeys = Object.keys(kasNames) as Kas[]
export type Laporan = { id: number; tanggal: string; terkunci: boolean }
export type Transaksi = {
  id: string; laporan_id: number; kas: Kas; jenis: 'masuk' | 'keluar'
  uraian: string; nominal: string; tanggal: string
}
export type DetailLaporan = {
  laporan: Laporan
  kas: Record<Kas, {
    saldo_lalu: string; saldo_akhir: string
    penerimaan: Transaksi[]; pengeluaran: Transaksi[]
    total_penerimaan: string; total_pengeluaran: string
  }>
  total_saldo_lalu: string; total_saldo_akhir: string
  total_persembahan: string
  rekonsiliasi: { kas: Kas; saldo_sistem: string; saldo_fisik: string; selisih: string }[]
}
export type Barang = {
  id: string; kode: string; nama: string; lokasi: string
  kondisi: 'baik' | 'rusak' | 'hilang'; penanggung_jawab: string
}

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export async function apiGet<T>(path: string, token: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(`${import.meta.env.VITE_API_ORIGIN ?? ''}/api${path}`, {
    headers: { Authorization: `Bearer ${token}` }, signal,
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const message = Array.isArray(data?.message) ? data.message.join(', ') : data?.message
    throw new ApiError(typeof message === 'string' ? message : 'Data belum dapat dimuat. Silakan coba lagi.', response.status)
  }
  if (data === null) throw new Error('Respons API tidak valid. Silakan coba lagi.')
  return data as T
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
