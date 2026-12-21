import { useRef, useState } from 'react'
import { Package } from 'lucide-react'
import { ApiError, type Barang, type Session } from '@/lib/api'
import { inventoryApi } from '@/lib/services'
import { InventoryCreate } from './InventoryForms'
import { InventoryDetail } from './InventoryDetail'

export function InventoryPanel({ session, items, count, loading, error, query, onQueryChange, onRefresh, onLogout }: {
  session: Session; items?: Barang[]; count?: number; loading: boolean; error?: string; query: string
  onQueryChange: (query: string, replace?: boolean) => void; onRefresh: () => void; onLogout: (expired?: boolean) => void
}) {
  const [selected, setSelected] = useState<string | null>(null)
  const [deleted, setDeleted] = useState<Barang | null>(null)
  const [message, setMessage] = useState('')
  const [mutationError, setMutationError] = useState('')
  const [pending, setPending] = useState(false)
  const locked = useRef(false)
  const admin = session.user.peran === 'admin'
  async function mutate(action: () => Promise<void>) {
    if (locked.current) return
    locked.current = true; setPending(true); setMutationError(''); setMessage('')
    try { await action(); onRefresh() } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) onLogout(true)
      else setMutationError(cause instanceof Error ? cause.message : 'Koneksi gagal. Silakan coba lagi.')
    } finally { locked.current = false; setPending(false) }
  }
  return <section className="dashboard-section" aria-labelledby="inventory-title">
    <div className="dashboard-section-heading"><h2 id="inventory-title">Daftar barang</h2>{count !== undefined && <span>{count} barang tercatat</span>}</div>
    <InventoryCreate session={session} onChanged={onRefresh} onLogout={onLogout} />
    {message && <p role="status">{message}</p>}
    {mutationError && <p role="alert" className="crud-error">{mutationError}</p>}
    {admin && deleted && <div className="crud-actions"><p>Barang dihapus. Riwayat tetap tersimpan.</p><button type="button" className="dashboard-button" disabled={pending} onClick={() => void mutate(async () => {
      await inventoryApi.restore(session.access_token, deleted.id)
      setDeleted(null); setMessage('Barang berhasil dipulihkan.')
    })}>Pulihkan {deleted.nama}</button></div>}
    <form className="dashboard-search" onSubmit={(event) => event.preventDefault()}><label htmlFor="inventory-search">Cari inventaris</label><input id="inventory-search" name="q" type="search" autoComplete="off" placeholder="Nama, kode, lokasi, atau penanggung jawab" value={query} onChange={(event) => onQueryChange(event.target.value, true)} /></form>
    {loading ? <p role="status">Memuat inventaris…</p> : error ? <div className="dashboard-error" role="alert"><p>{error}</p><button type="button" className="dashboard-button" onClick={onRefresh}>Coba lagi</button></div> : items?.length ? <div className="dashboard-table-wrap"><table><thead><tr><th>Barang</th><th>Lokasi</th><th>Penanggung jawab</th><th>Kondisi</th><th>Tindakan</th></tr></thead><tbody>{items.map((item) => <tr key={item.id}><th scope="row">{item.nama}<small>{item.kode}</small></th><td>{item.lokasi}</td><td>{item.penanggung_jawab}</td><td><span className={item.kondisi === 'baik' ? 'inventory-good' : 'inventory-attention'}>{item.kondisi === 'baik' ? 'Baik' : item.kondisi === 'rusak' ? 'Rusak' : 'Hilang'}</span></td><td><div className="crud-actions">
      <button type="button" className="dashboard-button" onClick={() => setSelected(item.id)}>Detail {item.nama}</button>
      {admin && <button type="button" className="dashboard-button" disabled={pending} onClick={() => {
        if (!window.confirm(`Hapus ${item.nama}? Barang dapat dipulihkan setelah dihapus.`)) return
        void mutate(async () => { await inventoryApi.remove(session.access_token, item.id); setDeleted(item); setMessage('Barang berhasil dihapus.') })
      }}>Hapus {item.nama}</button>}
    </div></td></tr>)}</tbody></table></div> : <div className="dashboard-empty"><Package size={28} aria-hidden="true" /><h2>{query ? 'Barang tidak ditemukan' : 'Belum ada inventaris'}</h2><p>{query ? 'Coba nama, kode, lokasi, atau penanggung jawab lain.' : 'Barang yang dicatat admin akan muncul di sini.'}</p><button className="dashboard-button" type="button" onClick={query ? () => onQueryChange('') : onRefresh}>{query ? 'Hapus pencarian' : 'Periksa kembali'}</button></div>}
    {selected && <InventoryDetail key={selected} id={selected} session={session} onClose={() => setSelected(null)} onChanged={onRefresh} onLogout={onLogout} />}
  </section>
}
