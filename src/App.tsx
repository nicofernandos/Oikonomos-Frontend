import LoginPage from '@/pages/LoginPage'
import { Footer } from '@/components/Footer'

function App() {
  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <LoginPage />
      < Footer />
    </div>
  )
}

export default App