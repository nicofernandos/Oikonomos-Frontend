export type DashboardView = 'ringkasan' | 'laporan' | 'inventaris'

export const viewLabels: Record<DashboardView, string> = {
  ringkasan: 'Ringkasan',
  laporan: 'Laporan',
  inventaris: 'Inventaris',
}
