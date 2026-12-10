import { useCallback, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { LoadingContext } from '@/contexts/LoadingContext'
import { LoadingOverlay } from '@/components/LoadingOverlay'

export function LoadingProvider({ children }: { children: ReactNode }) {
  const [pendingCount, setPendingCount] = useState(0)

  const withLoading = useCallback(async function withLoading<T>(
    operation: () => Promise<T>,
  ): Promise<T> {
    setPendingCount((count) => count + 1)

    try {
      return await operation()
    } finally {
      setPendingCount((count) => count - 1)
    }
  }, [])

  const isLoading = pendingCount > 0

  const value = useMemo(
    () => ({ isLoading, withLoading }),
    [isLoading, withLoading],
  )

  return (
    <LoadingContext value={value}>
      {children}
      <LoadingOverlay visible={isLoading} />
    </LoadingContext>
  )
}