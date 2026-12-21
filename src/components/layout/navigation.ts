export type DashboardView = 'ringkasan' | 'laporan' | 'inventaris' | 'pengguna' | 'akun'

export const viewLabels: Record<DashboardView, string> = {
  ringkasan: 'Ringkasan',
  laporan: 'Laporan',
  inventaris: 'Inventaris',
  pengguna: 'Pengguna',
  akun: 'Akun saya',
}
