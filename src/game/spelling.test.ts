import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildTiers, wordsFor, isReviewDue, loadRecords, parseCustomWords, shuffleLetters, SpellingQuestionGenerator } from './spelling'
import { COMMON_WORDS, EXPERT_EXTRAS, GROWN_UPS, YEAR_3_4, YEAR_5_6 } from './words'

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
  it('offers the common exception words as their own list', () => {
    expect(new Set(COMMON_WORDS).size).toBe(COMMON_WORDS.length)
    expect(COMMON_WORDS.every((word) => /^[A-Za-z]{2,}$/.test(word))).toBe(true)
    expect(COMMON_WORDS).toContain(new SpellingQuestionGenerator('common').createQuestion(0).word)
  })
  it('has 200 grown-ups words and 50 expert ones, none of them in the school lists', () => {
    const adult = wordsFor('expert')
    expect([GROWN_UPS.length, adult.length, new Set(adult).size]).toEqual([200, 250, 250])
    expect(adult.every((word) => /^[a-z]+$/.test(word))).toBe(true)
    const school = new Set([...YEAR_3_4, ...YEAR_5_6, ...COMMON_WORDS])
    expect(adult.filter((word) => school.has(word))).toEqual([])
  })
  it('keeps the expert extras for the hardest band', () => {
    expect(buildTiers(wordsFor('expert'))[3]).toEqual(expect.arrayContaining(EXPERT_EXTRAS))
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
    expect(loadRecords()[word]).toMatchObject({ seen: 1, clean: 0, needs: 2 })
  })
  it('saves a mistake even if the word is never finished', () => {
    const question = new SpellingQuestionGenerator('custom', ['yacht']).createQuestion(0)
    const generator = new SpellingQuestionGenerator('custom', ['yacht'])
    generator.markMissed(question)
    expect(loadRecords().yacht).toMatchObject({ clean: 0, needs: 2, box: 0 })
    generator.finish(question)
    expect(loadRecords().yacht).toMatchObject({ seen: 1, clean: 0, needs: 2 })
  })
  it('keeps each player\'s progress apart', () => {
    const generator = new SpellingQuestionGenerator('custom', ['yacht'], 0, Math.random, 'two')
    generator.finish(generator.createQuestion(0))
    expect(loadRecords('two').yacht.clean).toBe(1)
    expect(loadRecords()).toEqual({})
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

describe('spaced reviews', () => {
  const KEY = 'spelling-annihilation-records-v1'
  const day = (date: number, hour = 12) => vi.setSystemTime(new Date(2026, 0, date, hour))
  const spell = (clean = true) => {
    const generator = new SpellingQuestionGenerator('custom', ['yacht'])
    const question = generator.createQuestion(0)
    if (!clean) generator.markHelped(question)
    generator.finish(question)
    return loadRecords().yacht
  }
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it('waits longer each time a due word is right', () => {
    const gaps: number[] = []
    let date = 1
    for (let turn = 0; turn < 7; turn += 1) {
      day(date)
      const before = date
      spell()
      while (!isReviewDue(loadRecords().yacht)) day(date += 1)
      gaps.push(date - before)
    }
    expect(gaps).toEqual([1, 3, 7, 14, 30, 60, 60])
  })
  it('makes an evening word due the next morning', () => {
    day(1, 20)
    spell()
    day(2, 7)
    expect(isReviewDue(loadRecords().yacht)).toBe(true)
  })
  it('does not lengthen the gap for early practice', () => {
    day(1)
    const first = spell()
    expect(spell()).toMatchObject({ box: first.box, due: first.due })
  })
  it('starts again after a miss, once the word has been right twice', () => {
    day(1); spell()
    day(2); expect(spell().box).toBe(2)
    day(5); expect(spell(false)).toMatchObject({ box: 0, needs: 2 })
    expect(spell()).toMatchObject({ box: 0, needs: 1 })
    expect(spell()).toMatchObject({ box: 1, needs: 0 })
  })
  it('keeps older saves and treats their known words as due', () => {
    day(1)
    localStorage.setItem(KEY, JSON.stringify({ yacht: { seen: 4, clean: 3, needs: 0 } }))
    expect(isReviewDue(loadRecords().yacht)).toBe(true)
    expect(spell()).toMatchObject({ seen: 5, clean: 4, box: 1 })
  })
  it('prefers the longest overdue word in the band, and leaves out words not due yet', () => {
    day(20)
    const now = Math.round(Date.UTC(2026, 0, 20) / 86_400_000)
    const [first, second, third] = buildTiers(YEAR_3_4)[1]
    const record = { seen: 1, clean: 1, needs: 0, box: 1 }
    localStorage.setItem(KEY, JSON.stringify({ [first]: { ...record, due: now }, [second]: { ...record, due: now - 5 }, [third]: { ...record, due: now + 1 } }))
    expect(new SpellingQuestionGenerator('year34', [], 0, () => .1).createQuestion(1).word).toBe(second)
    const fresh = new SpellingQuestionGenerator('year34', [], 0, () => .9).createQuestion(1).word
    expect([first, second, third]).not.toContain(fresh)
  })
})
