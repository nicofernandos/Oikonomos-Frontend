import { useEffect, useRef, useState } from 'react'
import { ApiError, formatDate, type Session } from '@/lib/api'
import { inventoryApi } from '@/lib/services'
import type { DetailBarang, Peminjaman, RiwayatKondisi } from '@/types/api'
import { MutationForm } from '@/components/MutationForm'
import { InventoryFields } from './InventoryForms'
import { inventoryMetadata } from '@/lib/inventory-form'
import { InventoryLifecycle } from './InventoryLifecycle'

export function InventoryDetail({ id, session, onClose, onChanged, onLogout }: {
  id: string; session: Session; onClose: () => void; onChanged: () => void; onLogout: (expired?: boolean) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [item, setItem] = useState<DetailBarang>()
  const [history, setHistory] = useState<RiwayatKondisi[]>([])
  const [loans, setLoans] = useState<Peminjaman[]>([])
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => { dialog.current?.showModal() }, [])
  useEffect(() => {
    const controller = new AbortController()
    Promise.all([
      inventoryApi.detail(session.access_token, id, controller.signal),
      inventoryApi.history(session.access_token, id, controller.signal),
      inventoryApi.loans(session.access_token, id, controller.signal),
    ]).then(([data, conditions, lending]) => {
      if (!controller.signal.aborted) { setItem(data); setHistory(conditions); setLoans(lending); setError('') }
    }, (cause: unknown) => {
      if (controller.signal.aborted) return
      if (cause instanceof ApiError && cause.status === 401) onLogout(true)
      else setError(cause instanceof Error ? cause.message : 'Detail tidak dapat dimuat.')
    })
    return () => controller.abort()
  }, [id, session.access_token, revision, onLogout])
  return <dialog ref={dialog} className="crud-dialog" aria-label="Detail barang" onCancel={onClose} onClose={onClose}>
    <div className="dashboard-section-heading"><h2>Detail barang</h2><button className="dashboard-button" type="button" onClick={onClose}>Tutup detail</button></div>
    {error ? <div role="alert"><p>{error}</p><button className="dashboard-button" onClick={() => setRevision(revision + 1)}>Coba lagi</button></div> : !item ? <p role="status">Memuat detail barang…</p> : <>
      <p>{item.nama} ({item.kode})</p>
      <p>{item.lokasi} — {item.penanggung_jawab}</p>
      <p>Kondisi: {item.kondisi}</p><p>{item.keterangan ?? 'Tidak ada keterangan.'}</p>
      {session.user.peran === 'admin' && <MutationForm key={item.id} title="Ubah barang" submitLabel="Simpan perubahan" onLogout={onLogout} onSubmit={async (data) => {
        await inventoryApi.update(session.access_token, id, inventoryMetadata(data))
        setRevision((value) => value + 1)
        onChanged()
      }}><InventoryFields item={item} /></MutationForm>}
      <InventoryLifecycle item={item} session={session} onChanged={() => { setRevision((value) => value + 1); onChanged() }} onLogout={onLogout} />
      <h2>Riwayat kondisi</h2>
      {history.length ? <ul>{history.map((entry) => <li key={entry.id}><span>{entry.kondisi_lama ?? 'Awal'} → {entry.kondisi_baru}</span><p>{entry.catatan}</p></li>)}</ul> : <p>Belum ada riwayat kondisi.</p>}
      <h2>Riwayat peminjaman</h2>
      {loans.length ? <ul>{loans.map((entry) => <li key={entry.id}><p>{entry.peminjam} — {formatDate(entry.tanggal_pinjam)}</p><p>{entry.tanggal_kembali ? `Dikembalikan: ${formatDate(entry.tanggal_kembali)}` : 'Masih dipinjam'}</p>{entry.catatan && <p>{entry.catatan}</p>}</li>)}</ul> : <p>Belum ada peminjaman.</p>}
    </>}
  </dialog>
}
