import { ChevronRight, LogOut, Menu } from 'lucide-react'
import type { Session } from '@/lib/api'
import { viewLabels, type DashboardView } from './navigation'

export function Navbar({ view, session, onLogout, onOpenMenu }: {
  view: DashboardView
  session: Session
  onLogout: () => void
  onOpenMenu: () => void
}) {
  return <header className="app-navbar">
    <div className="app-navbar-location">
      <button className="dashboard-button app-menu-toggle" type="button" onClick={onOpenMenu} aria-label="Buka menu navigasi" aria-haspopup="dialog" aria-controls="mobile-navigation"><Menu size={20} aria-hidden="true" /></button>
      <span className="app-breadcrumb-root">Ruang pelayanan</span><ChevronRight className="app-breadcrumb-root" size={15} aria-hidden="true" /><span>{viewLabels[view]}</span>
    </div>
    <div className="app-account">
      <span className="app-avatar" aria-hidden="true">{session.user.nama.trim().slice(0, 1).toLocaleUpperCase('id-ID')}</span>
      <span className="app-account-name"><span>{session.user.nama}</span><small>{session.user.peran}</small></span>
      <button type="button" className="dashboard-button app-logout" onClick={onLogout}><LogOut size={17} aria-hidden="true" /><span>Keluar</span></button>
    </div>
  </header>
}
