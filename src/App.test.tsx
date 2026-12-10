import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import App from './App'

test('renders the Oikonomos starter page', () => {
  const html = renderToStaticMarkup(<App />)

  expect(html).toContain('<h1>Oikonomos</h1>')
  expect(html).toContain('Frontend React siap dikembangkan.')
  expect(html).toContain('Count is 0')
})