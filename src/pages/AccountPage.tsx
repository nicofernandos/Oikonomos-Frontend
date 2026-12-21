import { useEffect, useState } from 'react'
import { ApiError } from '@/lib/api'
import type { Session } from '@/lib/api'
import { authApi } from '@/lib/services'
import type { User } from '@/types/api'
import { MutationForm } from '@/components/MutationForm'

export interface AccountPageProps { session: Session; onLogout: (expired?: boolean) => void }

export default function AccountPage({ session, onLogout }: AccountPageProps) {
  const [readState, setReadState] = useState<{ token?: string; revision?: number; data?: User; error?: string }>({})
  const [revision, setRevision] = useState(0)
  const current = readState.token === session.access_token && readState.revision === revision
  const profile = current ? readState.data : undefined
  const error = current ? readState.error : undefined
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    authApi.me(session.access_token, controller.signal).then((data) => {
      if (!controller.signal.aborted) setReadState({ token: session.access_token, revision, data })
    }).catch((failure: unknown) => {
      if (controller.signal.aborted) return
      if (failure instanceof ApiError && failure.status === 401) onLogout(true)
      else setReadState({ token: session.access_token, revision, error: failure instanceof Error ? failure.message : 'Gagal memuat profil.' })
    })
    return () => controller.abort()
  }, [session.access_token, onLogout, revision])
  return <section className="dashboard-section"><h2>Akun saya</h2>
    {error ? <div role="alert">{error}<button type="button" className="dashboard-button" onClick={() => setRevision((value) => value + 1)}>Coba lagi</button></div> : !profile ? <p role="status">Memuat profil…</p> : <dl><dt>Username</dt><dd>{profile.username}</dd><dt>Nama</dt><dd>{profile.nama}</dd><dt>Peran</dt><dd>{profile.peran}</dd><dt>Status</dt><dd>{profile.aktif ? 'Aktif' : 'Nonaktif'}</dd></dl>}
    {profile && <MutationForm title="Ganti password" submitLabel="Ganti password" onLogout={onLogout} onSubmit={async () => {
      if (newPassword !== confirmation) throw new Error('Konfirmasi password tidak cocok.')
      await authApi.changePassword(session.access_token, { currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmation('')
      return 'Password berhasil diubah. Token yang sudah terbit tidak dibatalkan.'
    }}>
      <label>Password saat ini<input type="password" required maxLength={128} autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></label>
      <label>Password baru<input type="password" required minLength={10} maxLength={128} autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label>
      <label>Konfirmasi password baru<input type="password" required minLength={10} maxLength={128} autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></label>
    </MutationForm>}
  </section>
}
