import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import App from './App'
import { LoadingProvider } from './components/LoadingProvider'

test('renders login before an authenticated dashboard', () => {
  const html = renderToStaticMarkup(<LoadingProvider><App /></LoadingProvider>)

  expect(html).toContain('Masuk ke Oikonomos')
  expect(html).toContain('Username dan password wajib diisi.')
  expect(html).not.toContain('Ringkasan pelayanan')
})