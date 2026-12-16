import { Loader } from 'lucide-react'

export function LoadingOverlay({ visible }: { visible: boolean }) {
  if (!visible) return null

  return (
    <div
      role="status"
      className="login-loading-overlay"
      aria-live="polite"
    >
      <Loader
        aria-hidden="true"
        strokeWidth={2.5}
        className="login-loading-spinner"
      />

      <span>
        Sedang masuk…
      </span>
    </div>
  )
}