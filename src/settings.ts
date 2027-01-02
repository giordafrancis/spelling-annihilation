import type { RivalId } from './game/bot'
import type { WordListId } from './game/types'
import { profileKey } from './profiles'

export interface Settings {
  name: string
  wordList: WordListId
  customWords: string
  rival: RivalId
  flashScale: number
  extraLetters: boolean
  /** A quicker flash, four extra letters and no second look. Replaces the two settings above. */
  tough: boolean
  /** The word is read aloud instead of flashed. */
  hearOnly: boolean
  /** The walk-through has been finished or skipped. */
  guideSeen: boolean
  /** The noises monsters make when they are hit. */
  monsterSounds: boolean
}

export const SETTINGS_KEY = 'spelling-annihilation-settings-v1'
const DEFAULTS: Settings = { name: '', wordList: 'mixed', customWords: '', rival: 'gentle', flashScale: 1, extraLetters: false, tough: false, hearOnly: false, guideSeen: false, monsterSounds: true }

export function loadSettings(profile = ''): Settings {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(profileKey(SETTINGS_KEY, profile)) || '{}') } } catch { return DEFAULTS }
}

export function saveSettings(settings: Settings, profile = '') {
  try { localStorage.setItem(profileKey(SETTINGS_KEY, profile), JSON.stringify(settings)) } catch { /* Settings just last for this visit. */ }
}
