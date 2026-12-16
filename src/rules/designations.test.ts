import { describe, expect, test } from 'vitest'
import { DESIGNATIONS, designationNamed } from './designations'

describe('designations and their pay levels', () => {
  test('the office list, in order of seniority', () => {
    expect(DESIGNATIONS.map((d) => [d.name, d.level])).toEqual([
      ['Additional Director General', 14],
      ['Additional Director', 13],
      ['Joint Director', 12],
      ['Deputy Director', 11],
      ['Assistant Director', 10],
      ['Senior Intelligence Officer', 8],
      ['Additional Assistant Director', 8],
      ['Intelligence Officer', 7],
      ['Executive Assistant', 6],
      ['Tax Assistant', 4],
      ['Lower Division Clerk', 2],
      ['Head Havaldar', 2],
      ['Havaldar', 1],
      ['Multi-Tasking Staff', 1],
    ])
  })

  test('SIO and AAD are the same post (AAD is the old name): Level 8, or 9 for senior officers', () => {
    for (const name of ['Senior Intelligence Officer', 'Additional Assistant Director']) {
      const d = designationNamed(name)!
      expect(d.levels).toEqual([8, 9])
      expect(d.note).toMatch(/Level 9 for senior officers/)
    }
    expect(designationNamed('Additional Assistant Director')!.note).toMatch(/old name/i)
  })

  test('every level is confirmed by the office (Executive Assistant 6 and Head Havaldar 2 confirmed on 16.12.2026)', () => {
    expect(DESIGNATIONS.filter((d) => d.toConfirm)).toEqual([])
  })

  test('found by name ignoring case and spaces; anything else is not on the list', () => {
    expect(designationNamed(' intelligence officer ')?.level).toBe(7)
    expect(designationNamed('Superintendent')).toBeNull()
    expect(designationNamed('')).toBeNull()
  })
})
