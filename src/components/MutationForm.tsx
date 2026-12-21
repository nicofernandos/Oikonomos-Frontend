import { useRef, useState, type ReactNode } from 'react'
import { ApiError } from '@/lib/api'

export function MutationForm({ title, submitLabel, onSubmit, onLogout, disabled = false, children }: {
  title: string
  submitLabel: string
  onSubmit: (data: FormData) => Promise<string | void>
  onLogout: (expired?: boolean) => void
  disabled?: boolean
  children: ReactNode
}) {
  const locked = useRef(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  return <form className="crud-form" aria-label={title} onSubmit={async (event) => {
    event.preventDefault()
    if (locked.current || disabled) return
    const data = new FormData(event.currentTarget)
    locked.current = true
    setPending(true)
    setError('')
    setSuccess('')
    try {
      const message = await onSubmit(data)
      setSuccess(message ?? 'Perubahan berhasil disimpan.')
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) onLogout(true)
      else setError(cause instanceof Error ? cause.message : 'Koneksi gagal. Silakan coba lagi.')
    } finally {
      locked.current = false
      setPending(false)
    }
  }}>
    <fieldset disabled={pending || disabled}>
      <legend>{title}</legend>
      <div className="crud-fields">{children}</div>
      <button className="dashboard-button dashboard-primary" type="submit">{pending ? 'Menyimpan…' : submitLabel}</button>
    </fieldset>
    {error && <p role="alert" className="crud-error">{error}</p>}
    {success && <p role="status">{success}</p>}
  </form>
}
