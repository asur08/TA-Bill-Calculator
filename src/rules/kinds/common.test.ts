import { describe, expect, test } from 'vitest'
import { emptyResult, finishResult, type KindFlag, type KindLine } from './common'

const line = (id: string, allowed: number): KindLine => ({ id, group: 'fare', label: id, claimed: allowed, allowed, reason: '', rule: 'r' })
const flag = (o: Partial<KindFlag>): KindFlag => ({
  id: 'f', lineIds: ['a'], rule: 'r', question: 'q', options: [], provisional: 'allow', restricted: {}, ...o,
})
const base = { warnings: [], checklist: [], engineVersion: '1', ratesVersion: 'r' }

describe('finishResult', () => {
  test('sums lines and rounds only the total', () => {
    const r = finishResult({ ...base, lines: [line('a', 100050), line('b', 20000)], flags: [], advance: 50000, decisions: {} })
    expect(r.totalAllowedExact).toBe(120050)
    expect(r.totalAllowed).toBe(120100)
    expect(r.netPayable).toBe(70100)
    expect(r.totalClaimed).toBe(120050)
    expect(r.provisional).toBe(false)
  })

  test('a restricted flag lowers only its lines to the restricted amounts', () => {
    const r = finishResult({ ...base, lines: [line('a', 10000), line('b', 5000)], flags: [flag({ restricted: { a: 3000 } })], advance: 0, decisions: { f: 'restrict' } })
    expect(r.lines.map((l) => l.allowed)).toEqual([3000, 5000])
    expect(r.provisional).toBe(false)
    expect(r.flags[0].decided).toBe('restrict')
  })

  test('an undecided flag counts its provisional answer and marks the result provisional', () => {
    const r = finishResult({ ...base, lines: [line('a', 10000)], flags: [flag({ provisional: 'restrict', restricted: { a: 0 } })], advance: 0, decisions: {} })
    expect(r.lines[0].allowed).toBe(0)
    expect(r.provisional).toBe(true)
  })

  test("a whole-claim flag ('*') restricts every line to 0 when restricted is empty", () => {
    const r = finishResult({ ...base, lines: [line('a', 10000), line('b', 5000)], flags: [flag({ lineIds: '*' })], advance: 0, decisions: { f: 'restrict' } })
    expect(r.totalAllowed).toBe(0)
    expect(r.totalClaimed).toBe(15000)
  })

  test('a refund (advance above the total) is rounded on its size', () => {
    const r = finishResult({ ...base, lines: [line('a', 100040)], flags: [], advance: 200000, decisions: {} })
    expect(r.netPayable).toBe(-100000)
  })

  test('the empty result carries the errors and nothing else', () => {
    const r = emptyResult([{ field: 'x', message: 'm' }], '1', 'r')
    expect(r.lines).toEqual([])
    expect(r.totalAllowed).toBe(0)
    expect(r.errors).toHaveLength(1)
  })
})
