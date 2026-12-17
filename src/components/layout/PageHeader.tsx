import { RefreshCw } from 'lucide-react'

export function PageHeader({ title, description, busy, onRefresh }: {
  title: string
  description: string
  busy: boolean
  onRefresh: () => void
}) {
  return <div className="dashboard-heading">
    <div><h1>{title}</h1><p>{description}</p></div>
    <button className="dashboard-button dashboard-primary" type="button" onClick={onRefresh} disabled={busy}><RefreshCw size={16} aria-hidden="true" />{busy ? 'Memuat data…' : 'Perbarui data'}</button>
  </div>
}
