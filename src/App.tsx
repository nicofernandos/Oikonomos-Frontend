import { useState } from 'react'
import LoginPage from '@/pages/LoginPage'
import DashboardPage from '@/pages/DashboardPage'
import { Footer } from '@/components/Footer'
import type { Session } from '@/lib/api'

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [notice, setNotice] = useState('')
  function logout(expired = false) {
    setSession(null)
    setNotice(expired ? 'Sesi Anda berakhir. Silakan login kembali.' : '')
  }
  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      {session ? <DashboardPage session={session} onLogout={logout} /> : (
        <>
          <LoginPage notice={notice} onLogin={(value) => { setNotice(''); setSession(value) }} />
          <Footer />
        </>
      )}
    </div>
  )
}

export default App