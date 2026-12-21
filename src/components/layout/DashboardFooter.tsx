const year = new Date().getFullYear()

export function DashboardFooter({ role }: { role: string }) {
  return <footer className="dashboard-footer">
    <span>© {year} Oikonomos. Untuk pelayanan gereja.</span>
    <span>Peran: {role}</span>
  </footer>
}
