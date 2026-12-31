import { expect, test } from 'vitest'
import { sectionOf } from './useSection'

test('sectionOf reads the tab and screen from the address', () => {
  expect(sectionOf('#/ltc')).toEqual(['ltc', 'form'])
  expect(sectionOf('#/ltc/form')).toEqual(['ltc', 'form'])
  expect(sectionOf('#/med/checker')).toEqual(['med', 'checker'])
  expect(sectionOf('#/ltc/nonsense')).toEqual(['ltc', 'form'])
  for (const ta of ['', '#/officer', '#/checker', '#/join/abc', '#/ltcx', '#/settings']) expect(sectionOf(ta)).toEqual(['ta', null])
})
