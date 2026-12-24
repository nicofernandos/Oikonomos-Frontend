import { apiRequest } from './api'
import type {
  Barang, DetailBarang, DetailLaporan, HealthResponse, Kas, Kondisi, Laporan, LoginResponse,
  Peminjaman, Rekonsiliasi, RiwayatKondisi, SaldoAwalResponse, SaldoResponse, TambahPersembahanResponse,
  Transaksi, UbahKondisiResponse, User,
} from '@/types/api'

export type LoginInput = { username: string; password: string }
export type CreateUserInput = Pick<User, 'username' | 'nama' | 'peran'> & { password: string }
export type UpdateUserInput = Partial<Pick<User, 'nama' | 'peran' | 'aktif'>>
export type TransactionInput = Pick<Transaksi, 'kas' | 'jenis' | 'uraian' | 'nominal' | 'tanggal'> & { koreksi_dari?: string | null }
export type OfferingInput = { nama: string; bulan: string; tanggal: string; nominal: string }
export type ReconciliationInput = Pick<Rekonsiliasi, 'kas' | 'saldo_fisik'>
export type OpeningBalanceInput = { per_tanggal: '2026-11-08'; kas: Record<Kas, string>; dikonfirmasi: true; catatan: string }
export type InventoryMetadataInput = Pick<Barang, 'kode' | 'nama' | 'lokasi' | 'penanggung_jawab'> & { keterangan?: string | null; transaksi_id?: string | null }
export type CreateInventoryInput = InventoryMetadataInput & { kondisi?: Kondisi }
export type ConditionInput = { kondisi: Kondisi; catatan: string }
export type LoanInput = Pick<Peminjaman, 'peminjam' | 'tanggal_pinjam'> & { rencana_kembali?: string | null; catatan?: string | null }
export type ReturnInput = { tanggal_kembali: string; catatan?: string | null }

function numericId(id: number): number {
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) throw new Error('ID tidak valid')
  return id
}
function inventoryId(id: string): string {
  if (!/^[1-9]\d{0,18}$/.test(id) || BigInt(id) > 9223372036854775807n) throw new Error('ID tidak valid')
  return id
}

export const authApi = {
  login: (json: LoginInput) => apiRequest<LoginResponse>('/auth/login', { method: 'POST', json }),
  me: (token: string, signal?: AbortSignal) => apiRequest<User>('/auth/me', { token, signal }),
  changePassword: (token: string, json: { currentPassword: string; newPassword: string }) =>
    apiRequest<{ message: string }>('/auth/password', { method: 'PATCH', token, json }),
}

export const usersApi = {
  list: (token: string, signal?: AbortSignal) => apiRequest<User[]>('/users', { token, signal }),
  detail: async (token: string, id: number, signal?: AbortSignal) => apiRequest<User>(`/users/${numericId(id)}`, { token, signal }),
  create: (token: string, json: CreateUserInput) => apiRequest<User>('/users', { method: 'POST', token, json }),
  update: async (token: string, id: number, json: UpdateUserInput) => apiRequest<User>(`/users/${numericId(id)}`, { method: 'PATCH', token, json }),
  resetPassword: async (token: string, id: number, password: string) => apiRequest<User>(`/users/${numericId(id)}/reset-password`, { method: 'POST', token, json: { password } }),
}

export const financeApi = {
  openingBalance: (token: string, signal?: AbortSignal) => apiRequest<SaldoAwalResponse>('/saldo/awal', { token, signal }),
  setOpeningBalance: (token: string, json: OpeningBalanceInput) => apiRequest<SaldoAwalResponse>('/saldo/awal', { method: 'POST', token, json }),
  list: (token: string, signal?: AbortSignal) => apiRequest<Laporan[]>('/laporan', { token, signal }),
  create: (token: string, tanggal: string) => apiRequest<Laporan>('/laporan', { method: 'POST', token, json: { tanggal } }),
  detail: async (token: string, id: number, signal?: AbortSignal) => apiRequest<DetailLaporan>(`/laporan/${numericId(id)}`, { token, signal }),
  addTransaction: async (token: string, id: number, json: TransactionInput) => apiRequest<Transaksi>(`/laporan/${numericId(id)}/transaksi`, { method: 'POST', token, json }),
  addOffering: async (token: string, id: number, json: OfferingInput) => apiRequest<TambahPersembahanResponse>(`/laporan/${numericId(id)}/persembahan`, { method: 'POST', token, json }),
  reconcile: async (token: string, id: number, json: ReconciliationInput) => apiRequest<Rekonsiliasi>(`/laporan/${numericId(id)}/rekonsiliasi`, { method: 'POST', token, json }),
  lock: async (token: string, id: number) => apiRequest<Laporan>(`/laporan/${numericId(id)}/kunci`, { method: 'POST', token, json: {} }),
  balance: (token: string, tanggal: string, signal?: AbortSignal) => apiRequest<SaldoResponse>(`/saldo?${new URLSearchParams({ tanggal })}`, { token, signal }),
}

export const inventoryApi = {
  list: (token: string, signal?: AbortSignal) => apiRequest<Barang[]>('/inventaris', { token, signal }),
  create: (token: string, json: CreateInventoryInput) => apiRequest<Barang>('/inventaris', { method: 'POST', token, json }),
  detail: async (token: string, id: string, signal?: AbortSignal) => apiRequest<DetailBarang>(`/inventaris/${inventoryId(id)}`, { token, signal }),
  update: async (token: string, id: string, json: Partial<InventoryMetadataInput>) => apiRequest<Barang>(`/inventaris/${inventoryId(id)}`, { method: 'PATCH', token, json }),
  remove: async (token: string, id: string) => apiRequest<Barang>(`/inventaris/${inventoryId(id)}`, { method: 'DELETE', token }),
  restore: async (token: string, id: string) => apiRequest<Barang>(`/inventaris/${inventoryId(id)}/pulihkan`, { method: 'POST', token, json: {} }),
  history: async (token: string, id: string, signal?: AbortSignal) => apiRequest<RiwayatKondisi[]>(`/inventaris/${inventoryId(id)}/riwayat-kondisi`, { token, signal }),
  changeCondition: async (token: string, id: string, json: ConditionInput) => apiRequest<UbahKondisiResponse>(`/inventaris/${inventoryId(id)}/kondisi`, { method: 'POST', token, json }),
  loans: async (token: string, id: string, signal?: AbortSignal) => apiRequest<Peminjaman[]>(`/inventaris/${inventoryId(id)}/peminjaman`, { token, signal }),
  borrow: async (token: string, id: string, json: LoanInput) => apiRequest<Peminjaman>(`/inventaris/${inventoryId(id)}/peminjaman`, { method: 'POST', token, json }),
  returnLoan: async (token: string, id: string, loanId: string, json: ReturnInput) => apiRequest<Peminjaman>(`/inventaris/${inventoryId(id)}/peminjaman/${inventoryId(loanId)}/kembali`, { method: 'POST', token, json }),
}

export const systemApi = {
  health: (signal?: AbortSignal) => apiRequest<HealthResponse>('/health', { signal }),
  root: (token: string, signal?: AbortSignal) => apiRequest<string>('', { token, signal, responseType: 'text' }),
}
