import { createContext, useContext } from 'react'

type LoadingContextValue = {
  isLoading: boolean
  withLoading: <T>(operation: () => Promise<T>) => Promise<T>
}

export const LoadingContext =
  createContext<LoadingContextValue | null>(null)

export function useLoading() {
  const context = useContext(LoadingContext)

  if (context === null) {
    throw new Error('useLoading harus dipakai di dalam LoadingProvider')
  }

  return context
}