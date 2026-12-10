import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { UserRound,LockKeyhole } from 'lucide-react'
import { useLoading } from '@/contexts/LoadingContext'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

type LoginResponse = {
  access_token: string
  user: {
    id: number
    username: string
    nama: string
    peran: string
  }
}

export default function LoginPage() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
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
    <main className="flex min-h-svh items-center justify-center bg-background p-6 text-foreground">
        <Card
            className="
                w-full max-w-sm text-left
                border border-blue-900 py-3 px-4 shadow-lg
                transition duration-200
                hover:bg-blue-100
                hover:border-blue-300
                hover:shadow-xl
                hover:-translate-y-1
            "
            >
        <CardHeader>
          <CardTitle className='text-center'>Oikonomos</CardTitle>
          <CardDescription className='text-shadow-xs text-shadow-blue-600'>
            Silahkan Login.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {session ? (
            <div className="space-y-4">
              <p>Selamat datang, {session.user.nama}.</p>
              <p>Peran: {session.user.peran}</p>

              <Button
                type="button"
                onClick={() => setSession(null)}
              >
                Keluar
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="username" className="text-sm font-medium">
                  Username
                </label>
                <div className="relative">
                  <UserRound
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                    />
                <Input
                  id="username"
                  name="username"
                  className="h-10 pl-10 pr-3 py-2 border-blue-300"
                  placeholder='Masukkan Username'
                  autoComplete="username"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  disabled={loading}
                  required
                />
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="password" className="text-sm font-medium">
                  Password
                </label>
                   <div className="relative">
                  <LockKeyhole
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                    />
                <Input
                  id="password"
                  name="password"
                  className='h-10 pl-10 pr-3 py-4 border-blue-300'
                  type="password"
                  placeholder='Masukkan Passowrd'
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  disabled={loading}
                  required
                />
                </div>
              </div>

              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}

            <Button
            type="submit"
            className="w-full h-10 gap-2 px-3 py-2 text-base hover:text-shadow-md text-shadow-white hover:text-shadow-blue-600 hover:text-blue-200"
            disabled={loading}
            aria-busy={loading}
            >

              {loading ? 'Sedang masuk…' : 'Login'}
            </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </main>
  )
}