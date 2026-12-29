import { beforeEach, describe, expect, it, vi } from 'vitest'
import { buildTiers, loadRecords, parseCustomWords, shuffleLetters, SpellingQuestionGenerator } from './spelling'
import { YEAR_3_4, YEAR_5_6 } from './words'

beforeEach(() => {
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value) })
})

describe('spelling words', () => {
  it('has no duplicates and only plain letters', () => {
    const all = [...YEAR_3_4, ...YEAR_5_6]
    expect(new Set(all).size).toBe(all.length)
    expect(all.every((word) => /^[A-Za-z]+$/.test(word))).toBe(true)
  })
  it('keeps every word across the four bands', () => {
    expect(buildTiers(YEAR_5_6).flat().sort()).toEqual([...YEAR_5_6].sort())
  })
  it('gives exactly the letters needed, plus any extras', () => {
    expect(shuffleLetters('rhythm').sort()).toEqual([...'rhythm'].sort())
    expect(shuffleLetters('rhythm', 2)).toHaveLength(8)
  })
  it('reads pasted lists', () => {
    expect(parseCustomWords("1. cat, dog\n don’t; cat a")).toEqual(['cat', 'dog', "don't"])
  })
})

describe('question order', () => {
  it('returns the same word when a question is closed', () => {
    const generator = new SpellingQuestionGenerator('mixed')
    expect(generator.createQuestion(1).word).toBe(generator.createQuestion(1).word)
  })
  it('remembers a mistake when a question is closed and opened again', () => {
    const generator = new SpellingQuestionGenerator('mixed')
    const { word } = generator.createQuestion(1)
    generator.markHelped(generator.createQuestion(1))
    generator.finish(generator.createQuestion(1))
    expect(loadRecords()[word]).toEqual({ seen: 1, clean: 0, needs: 2 })
  })
  it('brings a missed word back after three others', () => {
    const generator = new SpellingQuestionGenerator('year34')
    const missed = generator.createQuestion(0)
    generator.markHelped(missed)
    generator.finish(missed)
    for (let turn = 0; turn < 3; turn += 1) {
      const next = generator.createQuestion(0)
      expect(next.word).not.toBe(missed.word)
      generator.finish(next)
    }
    expect(generator.createQuestion(2).word).toBe(missed.word)
  })
  it('works with a single custom word', () => {
    const generator = new SpellingQuestionGenerator('custom', ['yacht'])
    generator.finish(generator.createQuestion(0))
    expect(generator.createQuestion(3).word).toBe('yacht')
  })
})
