import { useState } from 'react'
import { MutationForm } from '@/components/MutationForm'
import { kasKeys, kasNames, type Session } from '@/lib/api'
import { financeApi } from '@/lib/services'
import type { DetailLaporan, Kas } from '@/types/api'

export interface FinanceActionsProps {
  session: Session
  report?: DetailLaporan
  onChanged: (reportId?: number) => void
  onLogout: (expired?: boolean) => void
}

function integerField(data: FormData, name: string, allowZero = false): string {
  const value = String(data.get(name) ?? '')
  if (!(allowZero ? /^(0|[1-9]\d*)$/ : /^[1-9]\d*$/).test(value) || value.length > 19 || BigInt(value) > 9223372036854775807n) {
    throw new Error('Nilai harus berupa bilangan bulat kanonik dalam batas 9223372036854775807.')
  }
  return value
}

export function FinanceActions({ session, report, onChanged, onLogout }: FinanceActionsProps) {
  const [notice, setNotice] = useState('')
  const canWrite = session.user.peran === 'bendahara || admin'
  const canLock = session.user.peran === (import.meta.env.VITE_REQUIRE_MAJELIS_APPROVAL === 'true' ? 'majelis' : 'bendahara')
  if (!canWrite && !canLock) return null
  return <section className="dashboard-section" aria-label="Tindakan keuangan">
    {notice && <p role="status">{notice}</p>}
    {canWrite && <MutationForm title="Buat laporan" submitLabel="Buat laporan" onLogout={onLogout} onSubmit={async (data) => {
      const created = await financeApi.create(session.access_token, String(data.get('tanggal')))
      onChanged(created.id)
      return 'Laporan berhasil dibuat.'
    }}>
      <p>Saldo awal harus terverifikasi. Laporan pertama 2026-11-15; berikutnya setiap Minggu setelah laporan sebelumnya terkunci.</p>
      <label>Tanggal laporan<input name="tanggal" type="date" required /></label>
    </MutationForm>}
    {canWrite && report && <MutationForm key={`offering-${report.laporan.id}`} title="Tambah persembahan" submitLabel="Simpan persembahan" onLogout={onLogout} disabled={report.laporan.terkunci} onSubmit={async (data) => {
      const result = await financeApi.addOffering(session.access_token, report.laporan.id, {
        nama: String(data.get('nama')), bulan: `${data.get('bulan')}-01`, tanggal: String(data.get('tanggal')), nominal: integerField(data, 'nominal'),
      })
      setNotice(['Persembahan berhasil disimpan.', ...result.peringatan].join(' '))
      onChanged(report.laporan.id)
      return 'Persembahan berhasil disimpan.'
    }}>
      <label>Nama jemaat<input name="nama" required maxLength={2000} /></label>
      <label>Bulan persembahan<input name="bulan" type="month" required /></label>
      <label>Tanggal persembahan<input name="tanggal" type="date" required defaultValue={report.laporan.tanggal} max={report.laporan.tanggal} /></label>
      <label>Nominal<input name="nominal" required inputMode="numeric" pattern="[1-9][0-9]*" /></label>
    </MutationForm>}
    {canWrite && report && <MutationForm key={`transaction-${report.laporan.id}`} title="Tambah transaksi" submitLabel="Simpan transaksi" onLogout={onLogout} disabled={report.laporan.terkunci} onSubmit={async (data) => {
      await financeApi.addTransaction(session.access_token, report.laporan.id, {
        kas: String(data.get('kas')) as Kas, jenis: String(data.get('jenis')) as 'masuk' | 'keluar',
        uraian: String(data.get('uraian')), nominal: integerField(data, 'nominal'), tanggal: String(data.get('tanggal')),
        koreksi_dari: data.get('koreksi_dari') ? integerField(data, 'koreksi_dari') : null,
      })
      onChanged(report.laporan.id)
      return 'Transaksi berhasil disimpan.'
    }}>
      <label>Kas<select name="kas" aria-label="Kas">{kasKeys.map((kas) => <option key={kas} value={kas}>{kasNames[kas]}</option>)}</select></label>
      <label>Jenis<select name="jenis"><option value="masuk">Penerimaan</option><option value="keluar">Pengeluaran</option></select></label>
      <label>Uraian<input name="uraian" required maxLength={2000} /></label>
      <label>Nominal<input name="nominal" required inputMode="numeric" pattern="[1-9][0-9]*" /></label>
      <label>Tanggal transaksi<input name="tanggal" type="date" required defaultValue={report.laporan.tanggal} max={report.laporan.tanggal} /></label>
      <label>ID transaksi asal<input name="koreksi_dari" inputMode="numeric" pattern="[1-9][0-9]*" /></label>
      <p>Koreksi mengacu pada transaksi laporan sebelumnya yang terkunci. Jelaskan alasannya pada uraian.</p>
    </MutationForm>}
    {canWrite && report && <MutationForm key={`reconcile-${report.laporan.id}`} title="Rekonsiliasi kas" submitLabel="Simpan rekonsiliasi" onLogout={onLogout} disabled={report.laporan.terkunci} onSubmit={async (data) => {
      await financeApi.reconcile(session.access_token, report.laporan.id, { kas: String(data.get('kas')) as Kas, saldo_fisik: integerField(data, 'saldo_fisik', true) })
      onChanged(report.laporan.id)
      return 'Rekonsiliasi berhasil disimpan.'
    }}>
      <label>Kas<select name="kas" aria-label="Kas">{kasKeys.map((kas) => <option key={kas} value={kas}>{kasNames[kas]}</option>)}</select></label>
      <label>Saldo fisik<input name="saldo_fisik" required inputMode="numeric" pattern="0|[1-9][0-9]*" /></label>
      <p>Rekonsiliasi keempat kas wajib sesuai saldo terbaru dan tanpa selisih sebelum penguncian.</p>
    </MutationForm>}
    {canLock && report && <MutationForm key={`lock-${report.laporan.id}`} title="Kunci laporan" submitLabel="Kunci laporan permanen" onLogout={onLogout} disabled={report.laporan.terkunci} onSubmit={async () => {
      await financeApi.lock(session.access_token, report.laporan.id)
      onChanged(report.laporan.id)
      return 'Laporan berhasil dikunci permanen.'
    }}>
      <p>Penguncian bersifat permanen. Pastikan rekonsiliasi keempat kas sudah sesuai.</p>
      <label><input type="checkbox" required name="konfirmasi" />Saya memahami penguncian bersifat permanen</label>
    </MutationForm>}
  </section>
}

export default FinanceActions
