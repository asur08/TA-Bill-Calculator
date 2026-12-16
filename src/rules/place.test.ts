import { describe, expect, test } from 'vitest'
import { looksLikePlace, samePlace } from './place'

describe('samePlace: the same place written with different case, spaces or punctuation', () => {
  test('case, spaces, full stops and commas do not matter', () => {
    expect(samePlace('Kochi', ' kochi ')).toBe(true)
    expect(samePlace('Kochi.', 'KOCHI')).toBe(true)
    expect(samePlace('Kaloor, Kochi', 'kaloor  kochi')).toBe(true)
  })
  test('different places are different', () => {
    expect(samePlace('Kochi', 'Aluva')).toBe(false)
    expect(samePlace('Kochi', 'Kochi city')).toBe(false)
    expect(samePlace('', '')).toBe(false)
  })
})

describe('looksLikePlace: written differently, but probably meant to be the same place', () => {
  test('an extra word, the old name, or a small typing slip', () => {
    expect(looksLikePlace('Kochi city', 'Kochi')).toBe(true)
    expect(looksLikePlace('Kaloor, Kochi', 'Kochi')).toBe(true)
    expect(looksLikePlace('Kochi', 'Kaloor, Kochi')).toBe(true)
    expect(looksLikePlace('Cochin', 'Kochi')).toBe(true)
    expect(looksLikePlace('Kochin', 'Kochi')).toBe(true)
    expect(looksLikePlace('Kohci', 'Kochi')).toBe(true)
  })
  test('the very same place, or a different place, is not flagged', () => {
    expect(looksLikePlace('kochi.', 'Kochi')).toBe(false)
    expect(looksLikePlace('Aluva', 'Kochi')).toBe(false)
    expect(looksLikePlace('Delhi', 'Kochi')).toBe(false)
    expect(looksLikePlace('Bengaluru', 'Kochi')).toBe(false)
    expect(looksLikePlace('', 'Kochi')).toBe(false)
    expect(looksLikePlace('Kochi', '')).toBe(false)
  })
  test('short names need an exact word match: Goa is not Gaya', () => {
    expect(looksLikePlace('Gaya', 'Goa')).toBe(false)
  })
})
