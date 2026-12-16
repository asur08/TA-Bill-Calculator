import { expect, test } from 'vitest'

// Keeps every rate in src/rules/rates.ts: a rupee figure from the rate tables
// appearing in any other non-test source file is a hard-coded rate.
const files = import.meta.glob('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

const RATE_LITERAL = /(?<![\d.])(93750|281250|7500|4500|2250|1\.25|2400|1200)(?![\d])/
const ALLOWED = ['/src/rules/rates.ts', '/src/rules/fixtures.ts']

test('no rate figure is written outside rates.ts', () => {
  const offenders = Object.entries(files)
    .filter(([path]) => !/\.test\.tsx?$/.test(path) && !ALLOWED.includes(path))
    .filter(([, text]) => RATE_LITERAL.test(text))
    .map(([path]) => path)
  expect(offenders).toEqual([])
})

test('the guard really scans the source files', () => {
  expect(Object.keys(files)).toContain('/src/rules/rates.ts')
})
