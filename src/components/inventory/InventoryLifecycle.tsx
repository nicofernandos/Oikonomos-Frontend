import type { Session } from '@/lib/api'
import { inventoryApi } from '@/lib/services'
import type { DetailBarang, Kondisi } from '@/types/api'
import { MutationForm } from '@/components/MutationForm'

export function InventoryLifecycle({ item, session, onChanged, onLogout }: {
  item: DetailBarang; session: Session; onChanged: () => void; onLogout: (expired?: boolean) => void
}) {
  if (session.user.peran !== 'admin') return null
  const token = session.access_token
  const loan = item.peminjaman_aktif
  return <>
    <MutationForm title="Ubah kondisi" submitLabel="Simpan kondisi" onLogout={onLogout} onSubmit={async (data) => {
      await inventoryApi.changeCondition(token, item.id, { kondisi: data.get('kondisi') as Kondisi, catatan: String(data.get('catatan')).trim() })
      onChanged()
    }}>
      <label>Kondisi baru<select name="kondisi" defaultValue={item.kondisi}><option value="baik">Baik</option><option value="rusak">Rusak</option><option value="hilang">Hilang</option></select></label>
      <label>Catatan kondisi<input name="catatan" required maxLength={2000} pattern=".*\S.*" /></label>
    </MutationForm>
    {loan ? <MutationForm key={loan.id} title="Kembalikan barang" submitLabel="Simpan pengembalian" onLogout={onLogout} onSubmit={async (data) => {
      const catatan = String(data.get('catatan') ?? '').trim()
      await inventoryApi.returnLoan(token, item.id, loan.id, { tanggal_kembali: String(data.get('tanggal_kembali')), ...(catatan ? { catatan } : {}) })
      onChanged()
    }}>
      <p>Dipinjam oleh {loan.peminjam}</p>
      <label>Tanggal kembali<input name="tanggal_kembali" type="date" min={loan.tanggal_pinjam} required /></label>
      <label>Catatan pengembalian (kosong mempertahankan catatan lama)<input name="catatan" maxLength={2000} /></label>
    </MutationForm> : <MutationForm title="Pinjamkan barang" submitLabel="Simpan peminjaman" onLogout={onLogout} onSubmit={async (data) => {
      await inventoryApi.borrow(token, item.id, {
        peminjam: String(data.get('peminjam')).trim(), tanggal_pinjam: String(data.get('tanggal_pinjam')),
        rencana_kembali: String(data.get('rencana_kembali') ?? '') || null,
        catatan: String(data.get('catatan') ?? '').trim() || null,
      })
      onChanged()
    }}>
      <label>Peminjam<input name="peminjam" required maxLength={200} pattern=".*\S.*" /></label>
      <label>Tanggal pinjam<input name="tanggal_pinjam" type="date" required /></label>
      <label>Rencana kembali<input name="rencana_kembali" type="date" /></label>
      <label>Catatan peminjaman<input name="catatan" maxLength={2000} /></label>
    </MutationForm>}
  </>
}
