import { expect, test } from 'vitest'

test('test runner works', () => {
  expect(1 + 1).toBe(2)
})

test('browser-like environment and IndexedDB are available', () => {
  expect(typeof document.createElement).toBe('function')
  expect(typeof indexedDB.open).toBe('function')
})
