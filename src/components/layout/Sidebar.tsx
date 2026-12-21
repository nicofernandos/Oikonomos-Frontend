import { BookOpen, LayoutDashboard, Package, ShieldCheck, Users, UserRound } from 'lucide-react'
import churchLogo from '@/assets/church-logo.png'

import { viewLabels, type DashboardView } from './navigation'

export function Sidebar({ view, href, onNavigate, admin = false }: {
  view: DashboardView
  href: (view: DashboardView) => string
  onNavigate: (view: DashboardView) => void
  admin?: boolean
}) {
  const links = [
    { view: 'ringkasan', icon: LayoutDashboard },
    { view: 'laporan', icon: BookOpen },
    { view: 'inventaris', icon: Package },
    ...(admin ? [{ view: 'pengguna' as const, icon: Users }] : []),
    { view: 'akun', icon: UserRound },
  ] as const

  return <aside className="app-sidebar" aria-label="Menu aplikasi">
    <a className="app-brand" href={href('ringkasan')} onClick={(event) => { event.preventDefault(); onNavigate('ringkasan') }} aria-label="Beranda Oikonomos">
      <img src={churchLogo} width="40" height="40" alt="" />
      <span>Oikonomos<small>Administrasi gereja</small></span>
    </a>
    <div className="app-sidebar-content">
      <p className="app-nav-label">Ruang pelayanan</p>
      <nav className="app-nav" aria-label="Navigasi utama">
        {links.map(({ view: key, icon: Icon }) => <a key={key} href={href(key)} aria-current={view === key ? 'page' : undefined} onClick={(event) => { event.preventDefault(); onNavigate(key) }}><Icon size={19} aria-hidden="true" />{viewLabels[key]}</a>)}
      </nav>
    </div>
    <div className="app-sidebar-note"><ShieldCheck size={21} aria-hidden="true" /><p>Penatalayanan yang baik<small>Keuangan dan inventaris untuk mendukung pelayanan gereja.</small></p></div>
  </aside>
}
