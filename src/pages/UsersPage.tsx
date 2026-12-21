import { useEffect, useState } from 'react'
import { ApiError } from '@/lib/api'
import type { Session } from '@/lib/api'
import { usersApi } from '@/lib/services'
import type { User, PeranUser } from '@/types/api'
import { MutationForm } from '@/components/MutationForm'

export interface UsersPageProps { session: Session; onLogout: (expired?: boolean) => void }

export default function UsersPage({ session, onLogout }: UsersPageProps) {
  const [listState, setListState] = useState<{ token?: string; revision?: number; data?: User[]; error?: string }>({})
  const [revision, setRevision] = useState(0)
  const [password, setPassword] = useState('')
  const [resetPassword, setResetPassword] = useState('')
  const [selectedId, setSelectedId] = useState<number>()
  const [detailState, setDetailState] = useState<{ token?: string; id?: number; revision?: number; data?: User; error?: string }>({})
  const [detailRevision, setDetailRevision] = useState(0)
  const listCurrent = listState.token === session.access_token && listState.revision === revision
  const rows = listCurrent ? listState.data : undefined
  const error = listCurrent ? listState.error : undefined
  const detailCurrent = detailState.token === session.access_token && detailState.id === selectedId && detailState.revision === detailRevision
  const selected = detailCurrent ? detailState.data : undefined
  const detailError = detailCurrent ? detailState.error : undefined
  useEffect(() => {
    if (session.user.peran !== 'admin' || !selectedId) return
    const controller = new AbortController()
    usersApi.detail(session.access_token, selectedId, controller.signal).then((data) => {
      if (!controller.signal.aborted) setDetailState({ token: session.access_token, id: selectedId, revision: detailRevision, data })
    }).catch((failure: unknown) => {
      if (controller.signal.aborted) return
      if (failure instanceof ApiError && failure.status === 401) onLogout(true)
      else setDetailState({ token: session.access_token, id: selectedId, revision: detailRevision, error: failure instanceof Error ? failure.message : 'Gagal memuat detail pengguna.' })
    })
    return () => controller.abort()
  }, [selectedId, session.access_token, session.user.peran, onLogout, detailRevision])
  function replaceUser(user: User) {
    setListState((current) => ({ ...current, data: current.data?.map((row) => row.id === user.id ? user : row) }))
    setDetailState((current) => current.token === session.access_token && current.id === user.id && current.revision === detailRevision ? { ...current, data: user } : current)
  }
  useEffect(() => {
    if (session.user.peran !== 'admin') return
    const controller = new AbortController()
    usersApi.list(session.access_token, controller.signal).then((data) => {
      if (!controller.signal.aborted) setListState({ token: session.access_token, revision, data })
    }).catch((failure: unknown) => {
      if (controller.signal.aborted) return
      if (failure instanceof ApiError && failure.status === 401) onLogout(true)
      else setListState({ token: session.access_token, revision, error: failure instanceof Error ? failure.message : 'Gagal memuat pengguna.' })
    })
    return () => controller.abort()
  }, [session.access_token, session.user.peran, onLogout, revision])
  if (session.user.peran !== 'admin') return <section className="dashboard-section"><h2>Pengguna</h2><p role="alert">Hanya admin yang dapat mengelola pengguna.</p></section>
  return <section className="dashboard-section"><h2>Pengguna</h2>
    <MutationForm title="Tambah pengguna" submitLabel="Buat pengguna" onLogout={onLogout} onSubmit={async (data) => {
      const nama = String(data.get('nama')).trim()
      if (!nama) throw new Error('Nama wajib diisi.')
      await usersApi.create(session.access_token, { username: String(data.get('username')), nama, peran: data.get('peran') as PeranUser, password })
      setPassword('')
      setRevision((value) => value + 1)
      return 'Pengguna berhasil dibuat.'
    }}>
      <label>Username<input name="username" required minLength={3} maxLength={100} pattern="[A-Za-z0-9_.\-]+" autoComplete="off" /></label>
      <label>Nama<input name="nama" required maxLength={200} /></label>
      <div><label htmlFor="create-user-role">Peran</label><select id="create-user-role" name="peran" defaultValue="majelis"><option value="admin">Admin</option><option value="bendahara">Bendahara</option><option value="majelis">Majelis</option></select></div>
      <label>Password<input type="password" name="password" required minLength={10} maxLength={128} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
    </MutationForm>
    {error ? <div role="alert">{error}<button className="dashboard-button" onClick={() => setRevision((value) => value + 1)}>Coba lagi</button></div> : !rows ? <p role="status">Memuat pengguna…</p> : !rows.length ? <p>Belum ada pengguna.</p> : <div className="dashboard-table-wrap"><table><thead><tr><th>Username</th><th>Nama</th><th>Peran</th><th>Status</th><th>Tindakan</th></tr></thead><tbody>{rows.map((user) => <tr key={user.id}><th scope="row">{user.username}</th><td>{user.nama}</td><td>{user.peran}</td><td>{user.aktif ? 'Aktif' : 'Nonaktif'}</td><td><button type="button" className="dashboard-button" onClick={() => { setResetPassword(''); setSelectedId(user.id) }} aria-label={`Edit ${user.username}`}>Edit</button></td></tr>)}</tbody></table></div>}
    {selectedId && (detailError ? <div role="alert">{detailError}<button className="dashboard-button" onClick={() => setDetailRevision((value) => value + 1)}>Coba lagi detail</button></div> : !selected ? <p role="status">Memuat detail pengguna…</p> : <MutationForm key={selected.id} title={`Edit pengguna ${selected.username}`} submitLabel="Simpan pengguna" onLogout={onLogout} onSubmit={async (data) => {
      const nama = String(data.get('nama')).trim()
      if (!nama) throw new Error('Nama wajib diisi.')
      const aktif = data.get('aktif') === 'on'
      if (aktif !== selected.aktif && !window.confirm(`${aktif ? 'Aktifkan' : 'Nonaktifkan'} akun ${selected.username}?`)) return 'Perubahan dibatalkan.'
      const user = await usersApi.update(session.access_token, selected.id, { nama, peran: data.get('peran') as PeranUser, aktif })
      replaceUser(user)
      if (user.id === session.user.id && (user.peran !== session.user.peran || user.aktif !== session.user.aktif)) onLogout()
      return 'Pengguna berhasil diperbarui.'
    }}>
      <label>Username<input value={selected.username} readOnly /></label>
      <label>Nama<input name="nama" defaultValue={selected.nama} required maxLength={200} /></label>
      <div><label htmlFor="edit-user-role">Peran</label><select id="edit-user-role" name="peran" defaultValue={selected.peran}><option value="admin">Admin</option><option value="bendahara">Bendahara</option><option value="majelis">Majelis</option></select></div>
      <label><input type="checkbox" name="aktif" defaultChecked={selected.aktif} />Akun aktif</label>
    </MutationForm>)}
    {selected && <MutationForm key={`reset-${selected.id}`} title={`Reset password ${selected.username}`} submitLabel="Reset password" onLogout={onLogout} onSubmit={async () => {
      if (!window.confirm(`Reset password akun ${selected.username}? Token yang sudah terbit tetap berlaku.`)) return 'Reset password dibatalkan.'
      await usersApi.resetPassword(session.access_token, selected.id, resetPassword)
      setResetPassword('')
      return 'Password berhasil direset. Token yang sudah terbit tidak dibatalkan.'
    }}><label>Password baru<input type="password" required minLength={10} maxLength={128} autoComplete="new-password" value={resetPassword} onChange={(event) => setResetPassword(event.target.value)} /></label></MutationForm>}
  </section>
}
