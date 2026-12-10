import { Loader } from 'lucide-react'

export function LoadingOverlay({ visible }: { visible: boolean }) {
  if (!visible) return null

  return (
    <div
      role="status"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-white"
    >
      <Loader
        aria-hidden="true"
        strokeWidth={2.5}
        className="size-8 animate-spin text-blue-500"
      />

      <span className="text-sm text-gray-500">
        Loading...
      </span>
    </div>
  )
}