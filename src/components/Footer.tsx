import { useState } from 'react'
import { Pause, Play } from 'lucide-react'

const year = new Date().getFullYear()

export function Footer() {
  const [paused, setPaused] = useState(false)

  const message =
    'Selamat datang di Oikonomos Pengelola keuangan dan inventaris gereja dalam satu aplikasi '

  return (
    <footer className="site-footer">
      <div className="footer-welcome">
        <div className="footer-marquee" style={{ animationPlayState: paused ? 'paused' : 'running' }}>
          <p className="sr-only">{message}</p>

          {[0, 1].map((copy) => (
            <span
              key={copy}
              aria-hidden="true"
              className="footer-marquee-item"
            >
              {message}
            </span>
          ))}
        </div>

        <button
          type="button"
          className="marquee-toggle"
          aria-label={paused ? 'Putar pesan selamat datang' : 'Jeda pesan selamat datang'}
          aria-pressed={paused}
          onClick={() => setPaused((value) => !value)}
        >
          {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
        </button>
      </div>

      <div className="footer-copyright">
        © {year} Oikonomos. Semua hak dilindungi.
      </div>
    </footer>
  )
}