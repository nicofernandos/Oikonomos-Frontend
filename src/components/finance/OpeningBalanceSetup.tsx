import { useEffect, useState } from 'react'
import { MutationForm } from '@/components/MutationForm'
import { integerField } from '@/lib/finance-form'
import { ApiError, formatDate, formatMoney, kasKeys, kasNames, type Session } from '@/lib/api'
import { financeApi } from '@/lib/services'
import type { SaldoAwalResponse } from '@/types/api'

export function OpeningBalanceSetup({ session, revision, onChanged, onLogout }: {
  session: Session
  revision: number
  onChanged: () => void
  onLogout: (expired?: boolean) => void
}) {
  const [status, setStatus] = useState<SaldoAwalResponse>()
  const [error, setError] = useState('')
  const [conflict, setConflict] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [loaded, setLoaded] = useState('')
  const requestKey = `${session.access_token}:${revision}:${attempt}`
  useEffect(() => {
    if (session.user.peran !== 'admin') return
    const controller = new AbortController()
    financeApi.openingBalance(session.access_token, controller.signal).then(
      (data) => {
        if (controller.signal.aborted) return
        setStatus(data)
        setError('')
        setLoaded(requestKey)
      },
      (cause: unknown) => {
        if (controller.signal.aborted) return
        if (cause instanceof ApiError && cause.status === 401) { onLogout(true); return }
        setError(cause instanceof Error ? cause.message : 'Gagal memuat saldo awal.')
        setLoaded(requestKey)
      },
    )
    return () => controller.abort()
  }, [session.access_token, session.user.peran, requestKey, onLogout])
  if (session.user.peran !== 'admin') return null
  return <section className="dashboard-section" aria-label="Saldo awal">
    <h2>Saldo awal</h2>
    {conflict && <p role="alert">{conflict}</p>}
    {loaded !== requestKey ? <p role="status">Memuat saldo awal…</p> : error ? <div role="alert"><p>{error}</p><button type="button" className="dashboard-button" onClick={() => setAttempt((value) => value + 1)}>Coba lagi saldo awal</button></div> : status && <>
      <p>Per {formatDate(status.per_tanggal)}. Pengisian hanya sekali sebelum laporan pertama. Gunakan saldo asli yang telah diverifikasi, bukan data contoh.</p>
      <p>{status.lengkap ? 'Saldo awal lengkap.' : 'Saldo awal belum lengkap.'}</p>
      {(!status.dapat_diisi || status.lengkap || status.saldo.length > 0) && <p>Saldo awal tidak dapat ditimpa atau dilengkapi lewat pengisian ulang karena saldo awal (termasuk sebagian) atau laporan sudah ada. Hubungi pengelola untuk pemeriksaan data.</p>}
      {status.saldo.length > 0 && <div className="dashboard-table-wrap"><table><thead><tr><th>Kas</th><th>Nominal</th><th>Per tanggal</th></tr></thead><tbody>{status.saldo.map((row) => <tr key={row.kas}><th scope="row">{kasNames[row.kas]}</th><td>{formatMoney(row.nominal)}</td><td>{formatDate(row.per_tanggal)}</td></tr>)}</tbody></table></div>}
      {!conflict && status.dapat_diisi && !status.lengkap && status.saldo.length === 0 && <MutationForm title="Isi saldo awal terverifikasi" submitLabel="Simpan saldo awal permanen" onLogout={onLogout} onSubmit={async (data) => {
        const catatan = String(data.get('catatan') ?? '').trim()
        if (!catatan || catatan.length > 1000) throw new Error('Catatan verifikasi wajib diisi, maksimum 1000 karakter setelah trim.')
        if (data.get('dikonfirmasi') !== 'on') throw new Error('Konfirmasi verifikasi saldo asli wajib diberikan.')
        try {
          const result = await financeApi.setOpeningBalance(session.access_token, {
            per_tanggal: '2026-11-08',
            kas: { gereja: integerField(data, 'gereja', true), pusat: integerField(data, 'pusat', true), diakonia: integerField(data, 'diakonia', true), pembangunan: integerField(data, 'pembangunan', true) },
            dikonfirmasi: true, catatan,
          })
          setStatus(result)
          onChanged()
        } catch (cause) {
          if (cause instanceof ApiError && cause.status === 409) {
            setConflict(`Saldo awal tidak dapat ditimpa. ${cause.message} Periksa status terbaru dan hubungi pengelola jika data belum lengkap.`)
            setAttempt((value) => value + 1)
            return
          }
          throw cause
        }
      }}>
        <label>Per tanggal<input type="date" value="2026-11-08" disabled /></label>
        {kasKeys.map((kas) => <label key={kas}>{kasNames[kas]}<input name={kas} required inputMode="numeric" pattern="0|[1-9][0-9]*" /></label>)}
        <label>Catatan verifikasi<textarea name="catatan" required /></label>
        <label><input type="checkbox" name="dikonfirmasi" required />Saya telah memverifikasi saldo asli keempat kas dan memahami pengisian hanya sekali</label>
      </MutationForm>}
    </>}
  </section>
}
