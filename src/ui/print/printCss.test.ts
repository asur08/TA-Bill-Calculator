import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, test } from 'vitest'

/**
 * Chrome prints its own header and footer (date, title, web address) only in a page margin. The bill leaves no top or
 * bottom page margin, so there is no room for them; the page number is drawn by the bill itself in the right margin.
 * Checked in Chrome's print engine (the old 12 mm margins printed both lines, this setup prints none).
 */
const css = readFileSync(resolve(process.cwd(), 'src/ui/print/print.css'), 'utf8')
const pageRule = css.match(/@page\s*\{([^]*?)\n\}/)?.[1] ?? ''

test('the page has no top or bottom margin, so the browser has no room for its header and footer', () => {
  expect(pageRule).toMatch(/size:\s*A4/)
  expect(pageRule).toMatch(/margin:\s*0\s+12mm\s*;/)
})

test('the bill draws its own page number in the page margin', () => {
  expect(pageRule).toMatch(/@right-bottom\s*\{[^}]*counter\(page\)/)
})

test('every printed page keeps its own white space at the top and bottom', () => {
  expect(css).toMatch(/\.printable-bill\s*\{[^}]*padding:\s*12mm 0[^}]*box-decoration-break:\s*clone/)
})
