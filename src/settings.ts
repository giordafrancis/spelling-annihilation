import type { RivalId } from './game/bot'
import type { WordListId } from './game/types'

export interface Settings {
  name: string
  wordList: WordListId
  customWords: string
  rival: RivalId
  flashScale: number
  extraLetters: boolean
}

const KEY = 'spelling-annihilation-settings-v1'
const DEFAULTS: Settings = { name: '', wordList: 'mixed', customWords: '', rival: 'gentle', flashScale: 1, extraLetters: false }

export function loadSettings(): Settings {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { return DEFAULTS }
}

export function saveSettings(settings: Settings) {
  try { localStorage.setItem(KEY, JSON.stringify(settings)) } catch { /* Settings just last for this visit. */ }
}
