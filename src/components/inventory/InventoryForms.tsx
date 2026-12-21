import { useState } from 'react'
import type { Barang, Session } from '@/lib/api'
import { inventoryApi } from '@/lib/services'
import { MutationForm } from '@/components/MutationForm'
import { inventoryMetadata } from '@/lib/inventory-form'

export function InventoryFields({ item }: { item?: Barang }) {
  return <>
    <label>Kode barang<input name="kode" required maxLength={100} pattern=".*\S.*" defaultValue={item?.kode} /></label>
    <label>Nama barang<input name="nama" required maxLength={200} pattern=".*\S.*" defaultValue={item?.nama} /></label>
    <label>Lokasi<input name="lokasi" required maxLength={200} pattern=".*\S.*" defaultValue={item?.lokasi} /></label>
    <label>Penanggung jawab<input name="penanggung_jawab" required maxLength={200} pattern=".*\S.*" defaultValue={item?.penanggung_jawab} /></label>
    <label>Keterangan<input name="keterangan" maxLength={2000} defaultValue={item?.keterangan ?? ''} /></label>
    <label>ID transaksi pembelian (opsional)<input name="transaksi_id" inputMode="numeric" pattern="[1-9][0-9]{0,18}" defaultValue={item?.transaksi_id ?? ''} /></label>
  </>
}

export function InventoryCreate({ session, onChanged, onLogout }: { session: Session; onChanged: () => void; onLogout: (expired?: boolean) => void }) {
  const [open, setOpen] = useState(false)
  if (session.user.peran !== 'admin') return null
  return <div className="crud-tools">
    <button type="button" className="dashboard-button" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Batal tambah barang' : 'Tambah barang'}</button>
    {open && <MutationForm title="Tambah barang" submitLabel="Simpan barang" onLogout={onLogout} onSubmit={async (data) => {
      await inventoryApi.create(session.access_token, { ...inventoryMetadata(data), kondisi: data.get('kondisi') as Barang['kondisi'] })
      onChanged()
      return 'Barang berhasil ditambahkan.'
    }}>
      <InventoryFields />
      <label>Kondisi awal<select name="kondisi" defaultValue="baik"><option value="baik">Baik</option><option value="rusak">Rusak</option><option value="hilang">Hilang</option></select></label>
    </MutationForm>}
  </div>
}
