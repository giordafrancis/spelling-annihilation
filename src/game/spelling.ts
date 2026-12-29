import type { SpellingQuestion, WordListId } from './types'
import { YEAR_3_4, YEAR_5_6 } from './words'

export const WORD_LISTS: { value: WordListId; label: string }[] = [
  { value: 'mixed', label: 'Years 3 to 6, mixed' },
  { value: 'year34', label: 'Years 3 and 4' },
  { value: 'year56', label: 'Years 5 and 6' },
  { value: 'custom', label: 'My own words' },
]

export interface WordRecord {
  /** Times the word has been finished. */
  seen: number
  /** Times it was right first go, without a second look. */
  clean: number
  /** First-go successes still needed before the word stops coming back. */
  needs: number
}
export type WordRecords = Record<string, WordRecord>

const STORE_KEY = 'spelling-annihilation-records-v1'
const TURNS_BEFORE_RETRY = 3

export function loadRecords(): WordRecords {
  try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') as WordRecords } catch { return {} }
}

function saveRecords(records: WordRecords) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(records)) } catch { /* Progress just lasts for this visit. */ }
}

/** Accepts words separated by commas, spaces or new lines. */
export function parseCustomWords(text: string) {
  const words = text.replace(/[’‘]/g, "'").split(/[\s,;]+/).map((word) => word.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, ''))
  return [...new Set(words.filter((word) => /^[A-Za-z][A-Za-z'-]{0,16}[A-Za-z]$/.test(word)))]
}

const hardYears = new Set(YEAR_5_6)
const difficulty = (word: string) => word.length + (hardYears.has(word) ? 2 : 0)

/** Four equal bands, easiest first, matching the four challenge levels in the original game. */
export function buildTiers(words: string[]) {
  const sorted = [...words].sort((a, b) => difficulty(a) - difficulty(b) || a.localeCompare(b))
  if (sorted.length < 8) return [sorted, sorted, sorted, sorted]
  return [0, 1, 2, 3].map((tier) => sorted.slice(Math.floor(sorted.length * tier / 4), Math.floor(sorted.length * (tier + 1) / 4)))
}

export function shuffleLetters(word: string, extraLetters = 0, random = Math.random) {
  const letters = [...word]
  const decoys = 'aeioucslrnt'
  for (let index = 0; index < extraLetters; index += 1) letters.push(decoys[Math.floor(random() * decoys.length)])
  for (let attempt = 0; attempt < 10; attempt += 1) {
    for (let index = letters.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(random() * (index + 1))
      ;[letters[index], letters[swap]] = [letters[swap], letters[index]]
    }
    if (!letters.join('').startsWith(word)) break
  }
  return letters
}

export class SpellingQuestionGenerator {
  private readonly tiers: string[][]
  private readonly words: Set<string>
  private readonly records: WordRecords
  private readonly waiting = new Map<string, number>()
  private readonly unfinished = new Map<number, SpellingQuestion>()
  private lastWord = ''
  private readonly extraLetters: number
  private readonly random: () => number

  constructor(list: WordListId, customWords: string[] = [], extraLetters = 0, random: () => number = Math.random) {
    this.extraLetters = extraLetters
    this.random = random
    const words = list === 'custom' && customWords.length ? customWords
      : list === 'year34' ? YEAR_3_4 : list === 'year56' ? YEAR_5_6 : [...YEAR_3_4, ...YEAR_5_6]
    this.words = new Set(words)
    this.tiers = buildTiers(words)
    this.records = loadRecords()
  }

  createQuestion(challenge: number): SpellingQuestion {
    // Closing a question brings the same word back, so hard words cannot be skipped.
    const open = this.unfinished.get(challenge)
    if (open) return open
    const word = this.chooseWord(challenge)
    const question = { word, letters: shuffleLetters(word, this.extraLetters, this.random), challenge }
    this.unfinished.set(challenge, question)
    return question
  }

  private chooseWord(challenge: number) {
    const inProgress = new Set([...this.unfinished.values()].map((question) => question.word))
    const free = (word: string) => word !== this.lastWord && !inProgress.has(word)
    const due = Object.keys(this.records).filter((word) => this.words.has(word) && free(word)
      && this.records[word].needs > 0 && (this.waiting.get(word) ?? 0) <= 0)
    // Words missed in this battle return as soon as they are due; older ones are mixed in.
    const recent = due.filter((word) => this.waiting.has(word))
    if (recent.length) return this.pick(recent)
    if (due.length && this.random() < .4) return this.pick(due)
    const tier = this.tiers[Math.max(0, Math.min(3, challenge))]
    const candidates = tier.filter(free)
    if (!candidates.length) return this.pick(tier)
    const fewest = Math.min(...candidates.map((word) => this.records[word]?.seen ?? 0))
    return this.pick(candidates.filter((word) => (this.records[word]?.seen ?? 0) === fewest))
  }

  private pick(words: string[]) { return words[Math.floor(this.random() * words.length)] }

  /** Remembered on the question, so closing and reopening it does not give a fresh start. */
  markHelped(question: SpellingQuestion) { question.helped = true }

  finish(question: SpellingQuestion) {
    const clean = !question.helped
    const record = this.records[question.word] ?? { seen: 0, clean: 0, needs: 0 }
    record.seen += 1
    if (clean) record.clean += 1
    record.needs = clean ? Math.max(0, record.needs - 1) : 2
    this.records[question.word] = record
    this.lastWord = question.word
    this.unfinished.delete(question.challenge)
    for (const [word, turns] of this.waiting) this.waiting.set(word, turns - 1)
    if (record.needs > 0) this.waiting.set(question.word, TURNS_BEFORE_RETRY)
    else this.waiting.delete(question.word)
    saveRecords(this.records)
  }
}
