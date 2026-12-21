import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import type { Session } from '@/lib/api'
import { Sidebar } from './Sidebar'
import type { DashboardView } from './navigation'
import { Navbar } from './Navbar'
import { DashboardFooter } from './DashboardFooter'

export function DashboardLayout({ view, session, href, onNavigate, onLogout, children }: {
  view: DashboardView
  session: Session
  href: (view: DashboardView) => string
  onNavigate: (view: DashboardView) => void
  onLogout: () => void
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const navigate = (next: DashboardView) => { dialog.current?.close(); onNavigate(next) }

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 70.001rem)')
    const close = () => { if (desktop.matches) dialog.current?.close() }
    desktop.addEventListener('change', close)
    return () => desktop.removeEventListener('change', close)
  }, [])

  return <div className="dashboard-shell">
    <a className="dashboard-skip" href="#dashboard-main">Lewati navigasi</a>
    <div className="app-desktop-sidebar"><Sidebar view={view} href={href} onNavigate={navigate} admin={session.user.peran === 'admin'} /></div>
    <dialog className="app-mobile-navigation" id="mobile-navigation" ref={dialog} aria-label="Navigasi aplikasi" onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close() }} onKeyDown={(event) => {
      if (event.key !== 'Tab') return
      const controls = event.currentTarget.querySelectorAll<HTMLElement>('button, a[href]')
      const first = controls[0]
      const last = controls[controls.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
    }}>
      <button type="button" className="dashboard-button app-menu-close" aria-label="Tutup menu navigasi" onClick={() => dialog.current?.close()}><X size={20} aria-hidden="true" /></button>
      <Sidebar view={view} href={href} onNavigate={navigate} admin={session.user.peran === 'admin'} />
    </dialog>
    <div className="app-workspace">
      <Navbar view={view} session={session} onLogout={onLogout} onOpenMenu={() => dialog.current?.showModal()} />
      <main id="dashboard-main" tabIndex={-1} className="dashboard-main">{children}</main>
      <DashboardFooter role={session.user.peran} />
    </div>
  </div>
}
