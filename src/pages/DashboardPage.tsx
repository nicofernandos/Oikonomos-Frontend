import { useEffect, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, BookOpen, Check, LogOut, Package, RefreshCw } from 'lucide-react'
import { apiGet, ApiError, formatDate, formatMoney, kasKeys, kasNames, reportTotals } from '@/lib/api'
import type { Barang, DetailLaporan, Laporan, Session } from '@/lib/api'
import churchLogo from '@/assets/church-logo.png'

function useResource<T>(path: string | null, session: Session, onLogout: (expired?: boolean) => void, revision: number) {
  const [state, setState] = useState<{ path: string | null; revision: number; data?: T; error?: string }>({ path: null, revision: -1 })
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    apiGet<T>(path, session.access_token, controller.signal).then(
      (data) => { if (!controller.signal.aborted) setState({ path, revision, data }) },
      (error: unknown) => {
        if (controller.signal.aborted) return
        if (error instanceof ApiError && error.status === 401) { onLogout(true); return }
        setState({ path, revision, error: error instanceof Error ? error.message : 'Koneksi gagal. Silakan coba lagi.' })
      },
    )
    return () => controller.abort()
  }, [path, session.access_token, onLogout, revision])
  return state.path === path && state.revision === revision ? { ...state, loading: false } : { loading: true, data: undefined, error: undefined }
}

function LoadingRows({ label }: { label: string }) {
  return <div className="dashboard-loading" role="status" aria-label={label}>
    <span>{label}</span><div className="dashboard-skeleton" /><div className="dashboard-skeleton" /><div className="dashboard-skeleton" />
  </div>
}
function ErrorMessage({ message, retry }: { message: string; retry: () => void }) {
  return <div className="dashboard-error" role="alert"><p>{message}</p><button type="button" className="dashboard-button" onClick={retry}>Coba lagi</button></div>
}

export default function DashboardPage({ session, onLogout }: { session: Session; onLogout: (expired?: boolean) => void }) {
  const [search, setSearch] = useState(() => window.location.search)
  const [revision, setRevision] = useState(0)
  const params = new URLSearchParams(search)
  const view = params.get('view') === 'inventaris' ? 'inventaris' : params.get('view') === 'laporan' ? 'laporan' : 'ringkasan'
  const query = params.get('transaksi') ?? ''
  const reports = useResource<Laporan[]>('/laporan', session, onLogout, revision)
  const inventory = useResource<Barang[]>('/inventaris', session, onLogout, revision)
  const selected = reports.data?.find((item) => String(item.id) === params.get('laporan')) ?? reports.data?.[0]
  const report = useResource<DetailLaporan>(selected ? `/laporan/${selected.id}` : null, session, onLogout, revision)
  const detail = report.data
  const totals = detail ? reportTotals(detail) : null
  const transactions = detail ? kasKeys.flatMap((key) => [...detail.kas[key].penerimaan, ...detail.kas[key].pengeluaran]).sort((a, b) => b.tanggal.localeCompare(a.tanggal) || (BigInt(a.id) < BigInt(b.id) ? 1 : BigInt(a.id) > BigInt(b.id) ? -1 : 0)) : []
  const inventoryQuery = params.get('q') ?? ''
  const items = inventory.data?.filter((item) => `${item.kode} ${item.nama} ${item.lokasi} ${item.penanggung_jawab}`.toLocaleLowerCase('id-ID').includes(inventoryQuery.toLocaleLowerCase('id-ID')))
  const busy = reports.loading || inventory.loading || (!!selected && report.loading)
  const refresh = () => setRevision((value) => value + 1)

  useEffect(() => {
    const sync = () => setSearch(window.location.search)
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])

  function href(updates: Record<string, string>) {
    const next = new URLSearchParams(search)
    for (const [key, value] of Object.entries(updates)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    return `${window.location.pathname}?${next}`
  }
  function navigate(updates: Record<string, string>, replace = false) {
    window.history[replace ? 'replaceState' : 'pushState'](null, '', href(updates))
    setSearch(window.location.search)
  }

  return <div className="dashboard-shell">
    <a className="dashboard-skip" href="#dashboard-main">Lewati navigasi</a>
    <header className="dashboard-topbar">
      <div className="dashboard-topbar-inner">
        <a className="dashboard-brand" href={href({ view: 'ringkasan' })} onClick={(event) => { event.preventDefault(); navigate({ view: 'ringkasan' }) }} aria-label="Beranda Oikonomos">
          <img src={churchLogo} width="40" height="40" alt="" /><span>Oikonomos</span>
        </a>
        <nav className="dashboard-nav" aria-label="Navigasi utama">
          {(['ringkasan', 'laporan', 'inventaris'] as const).map((key) => <a key={key} href={href({ view: key })} aria-current={view === key ? 'page' : undefined} onClick={(event) => { event.preventDefault(); navigate({ view: key }) }}>{key === 'ringkasan' ? 'Ringkasan' : key === 'laporan' ? 'Laporan' : 'Inventaris'}</a>)}
        </nav>
        <div className="dashboard-account"><span>{session.user.nama}<small>{session.user.peran}</small></span><button type="button" className="dashboard-button" onClick={() => onLogout()}><LogOut size={16} aria-hidden="true" />Keluar</button></div>
      </div>
    </header>

    <main id="dashboard-main" className="dashboard-main">
      <div className="dashboard-heading">
        <div><h1>{view === 'inventaris' ? 'Inventaris gereja' : view === 'laporan' ? 'Laporan mingguan' : 'Ringkasan pelayanan'}</h1><p>Selamat datang, {session.user.nama}.</p></div>
        <button className="dashboard-button" type="button" onClick={refresh} disabled={busy}><RefreshCw size={16} aria-hidden="true" />{busy ? 'Memuat data…' : 'Perbarui data'}</button>
      </div>

      {view !== 'inventaris' && <>
        <div className="dashboard-toolbar"><div><BookOpen size={18} aria-hidden="true" /><span>Periode laporan</span></div><label className="visually-hidden" htmlFor="report-period">Pilih laporan</label>
          <select id="report-period" value={selected?.id ?? ''} disabled={!reports.data?.length} onChange={(event) => navigate({ laporan: event.target.value })}>
            {!reports.data?.length && <option value="">Belum ada laporan</option>}
            {reports.data?.map((item) => <option key={item.id} value={item.id}>{formatDate(item.tanggal)}{item.terkunci ? ' (Terkunci)' : ' (Terbuka)'}</option>)}
          </select>
          {selected && <span className="dashboard-status">{selected.terkunci ? 'Terkunci' : 'Terbuka'}</span>}
        </div>
        {reports.loading ? <LoadingRows label="Memuat daftar laporan…" /> : reports.error ? <ErrorMessage message={reports.error} retry={refresh} /> : !reports.data?.length ? <div className="dashboard-empty"><BookOpen size={28} aria-hidden="true" /><h2>Belum ada laporan mingguan</h2><p>Bendahara perlu menyiapkan saldo awal terverifikasi dan membuat laporan melalui API keuangan.</p><button type="button" className="dashboard-button" onClick={refresh}>Periksa kembali</button></div> : <>
          {view === 'laporan' && <section className="dashboard-section" aria-labelledby="reports-title"><h2 id="reports-title">Daftar laporan</h2><div className="dashboard-table-wrap"><table><thead><tr><th>Tanggal laporan</th><th>Status</th><th>Detail</th></tr></thead><tbody>{reports.data.map((item) => <tr key={item.id}><th scope="row">{formatDate(item.tanggal)}</th><td>{item.terkunci ? 'Terkunci' : 'Terbuka'}</td><td><button type="button" className="dashboard-button" aria-label={`Lihat laporan ${formatDate(item.tanggal)}`} onClick={() => navigate({ laporan: String(item.id) })}>{item.id === selected?.id ? 'Dipilih' : 'Lihat laporan'}</button></td></tr>)}</tbody></table></div></section>}
          {report.loading ? <LoadingRows label="Memuat rincian keuangan…" /> : report.error ? <ErrorMessage message={report.error} retry={refresh} /> : detail && totals && <>
            <dl className="dashboard-stats">
              <div><dt>Total saldo akhir</dt><dd data-total-saldo>{formatMoney(detail.total_saldo_akhir)}</dd><span>Seluruh kas per {formatDate(detail.laporan.tanggal)}</span></div>
              <div><dt>Penerimaan periode ini</dt><dd data-total-masuk>{formatMoney(totals.masuk)}</dd><span>Termasuk persembahan bulanan</span></div>
              <div><dt>Pengeluaran periode ini</dt><dd>{formatMoney(totals.keluar)}</dd><span>Tercatat pada laporan terpilih</span></div>
            </dl>
            <section className="dashboard-section" aria-labelledby="cash-title">
              <div className="dashboard-section-heading"><h2 id="cash-title">Posisi empat kas</h2><span>Dalam rupiah</span></div>
              <div className="dashboard-table-wrap"><table className="dashboard-ledger"><thead><tr><th>Kas pelayanan</th><th className="amount">Saldo lalu</th><th className="amount">Penerimaan</th><th className="amount">Pengeluaran</th><th className="amount">Saldo akhir</th></tr></thead>
                <tbody>{kasKeys.map((key) => <tr key={key}><th scope="row">{kasNames[key]}</th><td className="amount">{formatMoney(detail.kas[key].saldo_lalu)}</td><td className="amount">{formatMoney(detail.kas[key].total_penerimaan)}</td><td className="amount">{formatMoney(detail.kas[key].total_pengeluaran)}</td><td className="amount ledger-balance">{formatMoney(detail.kas[key].saldo_akhir)}</td></tr>)}</tbody>
                <tfoot><tr><th scope="row">Total seluruh kas</th><td className="amount">{formatMoney(detail.total_saldo_lalu)}</td><td className="amount">{formatMoney(totals.masuk)}</td><td className="amount">{formatMoney(totals.keluar)}</td><td className="amount">{formatMoney(detail.total_saldo_akhir)}</td></tr></tfoot>
              </table></div>
            </section>
            <div className="dashboard-lower-grid">
              <section className="dashboard-section" aria-labelledby="transactions-title">
                <div className="dashboard-section-heading"><h2 id="transactions-title">Transaksi periode ini</h2><span>{transactions.length} transaksi</span></div>
                <form className="dashboard-search" onSubmit={(event) => event.preventDefault()}><label htmlFor="transaction-search">Cari transaksi</label><input id="transaction-search" name="transaksi" type="search" autoComplete="off" value={query} onChange={(event) => navigate({ transaksi: event.target.value }, true)} placeholder="Uraian atau nama kas" /></form>
                {transactions.filter((item) => `${item.uraian} ${kasNames[item.kas]}`.toLocaleLowerCase('id-ID').includes(query.toLocaleLowerCase('id-ID'))).length ? <ul className="dashboard-transactions">{transactions.filter((item) => `${item.uraian} ${kasNames[item.kas]}`.toLocaleLowerCase('id-ID').includes(query.toLocaleLowerCase('id-ID'))).map((item) => <li key={item.id}>
                  <span className="transaction-direction">{item.jenis === 'masuk' ? <ArrowDownLeft size={20} aria-hidden="true" /> : <ArrowUpRight size={20} aria-hidden="true" />}</span>
                  <div><strong>{item.uraian}</strong><span>{kasNames[item.kas]}</span><time dateTime={item.tanggal}>{formatDate(item.tanggal)}</time></div><div className="transaction-amount"><span>{item.jenis === 'masuk' ? 'Penerimaan' : 'Pengeluaran'}</span><strong>{formatMoney(item.nominal)}</strong></div>
                </li>)}</ul> : <p className="dashboard-inline-empty">{transactions.length ? 'Tidak ada transaksi yang cocok. Ubah kata pencarian.' : 'Belum ada transaksi pada laporan ini.'}</p>}
              </section>
              <aside className="dashboard-notes" aria-labelledby="reconciliation-title"><h2 id="reconciliation-title">Pemeriksaan kas</h2><p>Rekonsiliasi laporan {formatDate(detail.laporan.tanggal)}.</p><ul>{kasKeys.map((key) => {
                const entry = detail.rekonsiliasi.find((row) => row.kas === key)
                const fresh = entry?.saldo_sistem === detail.kas[key].saldo_akhir
                return <li key={key}><span>{kasNames[key]}</span><strong>{!entry ? 'Belum diperiksa' : !fresh ? 'Periksa ulang' : BigInt(entry.selisih) !== 0n ? 'Ada selisih' : <><Check size={14} aria-hidden="true" />Sesuai</>}</strong></li>
              })}</ul><p>{detail.laporan.terkunci ? 'Laporan terkunci tidak dapat diubah.' : 'Laporan terbuka. Penguncian mengikuti kewenangan dan validasi backend.'}</p></aside>
            </div>
          </>}
        </>}
      </>}

      {view === 'inventaris' ? <section className="dashboard-section" aria-labelledby="inventory-title"><div className="dashboard-section-heading"><h2 id="inventory-title">Daftar barang</h2>{inventory.data && <span>{inventory.data.length} barang tercatat</span>}</div>
        <form className="dashboard-search" onSubmit={(event) => event.preventDefault()}><label htmlFor="inventory-search">Cari inventaris</label><input id="inventory-search" name="q" type="search" autoComplete="off" placeholder="Nama, kode, lokasi, atau penanggung jawab" value={inventoryQuery} onChange={(event) => navigate({ q: event.target.value }, true)} /></form>
        {inventory.loading ? <LoadingRows label="Memuat inventaris…" /> : inventory.error ? <ErrorMessage message={inventory.error} retry={refresh} /> : items?.length ? <div className="dashboard-table-wrap"><table><thead><tr><th>Barang</th><th>Lokasi</th><th>Penanggung jawab</th><th>Kondisi</th></tr></thead><tbody>{items.map((item) => <tr key={item.id}><th scope="row">{item.nama}<small>{item.kode}</small></th><td>{item.lokasi}</td><td>{item.penanggung_jawab}</td><td><span className={item.kondisi === 'baik' ? 'inventory-good' : 'inventory-attention'}>{item.kondisi === 'baik' ? 'Baik' : item.kondisi === 'rusak' ? 'Rusak' : 'Hilang'}</span></td></tr>)}</tbody></table></div> : <div className="dashboard-empty"><Package size={28} aria-hidden="true" /><h2>{inventoryQuery ? 'Barang tidak ditemukan' : 'Belum ada inventaris'}</h2><p>{inventoryQuery ? 'Coba nama, kode, lokasi, atau penanggung jawab lain.' : 'Barang yang dicatat admin akan muncul di sini.'}</p><button className="dashboard-button" type="button" onClick={inventoryQuery ? () => navigate({ q: '' }) : refresh}>{inventoryQuery ? 'Hapus pencarian' : 'Periksa kembali'}</button></div>}
      </section> : <section className="dashboard-inventory-summary" aria-label="Ringkasan inventaris"><div><Package size={22} aria-hidden="true" /><h2>Inventaris gereja</h2></div>{inventory.loading ? <p role="status">Memuat inventaris…</p> : inventory.error ? <ErrorMessage message={inventory.error} retry={refresh} /> : <p>{inventory.data?.length ?? 0} barang tercatat, {inventory.data?.filter((item) => item.kondisi !== 'baik').length ?? 0} rusak atau hilang.</p>}<a href={href({ view: 'inventaris' })} onClick={(event) => { event.preventDefault(); navigate({ view: 'inventaris' }) }}>Lihat inventaris</a></section>}
      <footer className="dashboard-footer"><span>Oikonomos, untuk pelayanan gereja Anda.</span><span>Akses baca sebagai {session.user.peran}</span></footer>
    </main>
  </div>
}
