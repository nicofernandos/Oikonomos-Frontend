import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { Eye, EyeOff, LockKeyhole, UserRound } from 'lucide-react'
import { useLoading } from '@/contexts/LoadingContext'

const logoFiles = import.meta.glob<string>(
  '/src/assets/church-logo.{svg,png,webp,jpg,jpeg}',
  { eager: true, query: '?url', import: 'default' },
)
const logoUrl = Object.values(logoFiles)[0]

type LoginResponse = {
  access_token: string
  user: {
    id: number
    username: string
    nama: string
    peran: string
  }
}

function readSavedUsername() {
  try {
    return localStorage.getItem('username') ?? ''
  } catch {
    return ''
  }
}

export default function LoginPage() {
  const [username, setUsername] = useState(readSavedUsername)
  const [rememberUsername, setRememberUsername] = useState(
    username !== '',
  )
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const { isLoading: loading, withLoading } = useLoading()
  const [error, setError] = useState('')
  const [session, setSession] = useState<LoginResponse | null>(null)

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()

    if (loading) return

    setError('')

    try {
      await withLoading(async () => {
        const apiOrigin = import.meta.env.VITE_API_ORIGIN ?? ''
        const response = await fetch(`${apiOrigin}/api/auth/login`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ username, password }),
        })

        const data = await response.json()

        if (!response.ok) {
          const message = Array.isArray(data.message)
            ? data.message.join(', ')
            : data.message

          throw new Error(message || 'Login gagal')
        }

        try {
          if (rememberUsername) {
            localStorage.setItem('username', username)
          } else {
            localStorage.removeItem('username')
          } // Menutup else
        } catch { // Menutup try, lalu membuka catch
          // Login tetap berlanjut jika penyimpanan browser tidak tersedia.
        }


        setSession(data)
        setPassword('')
      })
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Login gagal',
      )
    }
  }

  return (
    <main className="login-page">
      <header className="login-brand" aria-label="Oikonomos">
        <span className="church-logo" data-logo-placeholder={!logoUrl || undefined}>
          {logoUrl ? (
            <img src={logoUrl} width="56" height="56" alt="Logo gereja" />
          ) : (
            <span>Logo</span>
          )}
        </span>
        <span className="brand-name">Oikonomos</span>
      </header>

      <div className="login-layout">
        <section className="login-intro" aria-labelledby="intro-title">
          <div className="intro-copy">
            <h1 id="intro-title">Tata kelola gereja.<br />Ruang untuk melayani.</h1>
            <p>Kelola keuangan dan inventaris gereja dalam satu aplikasi.</p>
          </div>
          <dl className="ministry-areas">
            <div><dt>Keuangan gereja</dt><dd>Pengelolaan keuangan</dd></div>
            <div><dt>Inventaris gereja</dt><dd>Pengelolaan aset gereja</dd></div>
          </dl>
          <p className="intro-note">Oikonomos, untuk pelayanan gereja Anda.</p>
        </section>

        <section className="login-access" aria-labelledby="login-title">
          <div className="login-form-wrap">
            <h2 id="login-title">{session ? 'Selamat datang kembali.' : 'Masuk ke Oikonomos'}</h2>
            {session ? (
              <div className="login-session" role="status">
                <p>Selamat datang, {session.user.nama}.</p>
                <p>Peran: {session.user.peran}</p>
                <button className="login-submit" type="button" onClick={() => setSession(null)}>Keluar</button>
              </div>
            ) : (
              <>
                <p className="login-description">Gunakan akun Anda untuk melanjutkan pelayanan.</p>
                <form onSubmit={handleSubmit} className="login-form" aria-busy={loading}>
                  <p className="required-note">Username dan password wajib diisi.</p>
                  <div className="login-field">
                    <label htmlFor="username">Username</label>
                    <div className="input-wrap">
                      <UserRound aria-hidden="true" className="field-icon" size={18} />
                      <input id="username" name="username" autoComplete="username"
                        value={username} onChange={(event) => setUsername(event.target.value)}
                        disabled={loading} required aria-required="true"
                        aria-invalid={error ? true : undefined} aria-describedby={error ? 'login-error' : undefined} />
                    </div>
                  </div>
                  <div className="login-field">
                    <label htmlFor="password">Password</label>
                    <div className="input-wrap">
                      <LockKeyhole aria-hidden="true" className="field-icon" size={18} />
                      <input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password"
                        value={password} onChange={(event) => setPassword(event.target.value)}
                        disabled={loading} required aria-required="true"
                        aria-invalid={error ? true : undefined} aria-describedby={error ? 'login-error' : undefined} />
                      <button className="password-toggle" type="button" disabled={loading}
                        aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                        aria-pressed={showPassword} onClick={() => setShowPassword((value) => !value)}>
                        {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                      </button>
                    </div>
                  </div>
                  <label className="remember-username">
                    <input type="checkbox" checked={rememberUsername}
                      onChange={(event) => setRememberUsername(event.target.checked)} disabled={loading} />
                    <span>Ingat username</span>
                  </label>
                  <div className="login-feedback" aria-live="polite">
                    {error && <p id="login-error" role="alert">{error}</p>}
                  </div>
                  <button type="submit" className="login-submit" disabled={loading} aria-busy={loading}>
                    {loading ? 'Sedang masuk…' : 'Login'}
                  </button>
                </form>
                <p className="login-help">Belum memiliki akun atau kesulitan masuk?<br />Hubungi pengurus gereja Anda.</p>
              </>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}