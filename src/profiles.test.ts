import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addProfile, chooseProfile, loadProfiles, MAX_PROFILES, profileKey, removeProfile } from './profiles'

let store: Map<string, string>
beforeEach(() => {
  store = new Map()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
  })
})

describe('players', () => {
  it('starts with one player who uses the original keys', () => {
    expect(loadProfiles()).toEqual({ ids: [''], active: '' })
    expect(profileKey('words', '')).toBe('words')
  })
  it('adds up to ten different players and remembers who is playing', () => {
    let profiles = loadProfiles()
    for (let turn = 0; turn < 15; turn += 1) profiles = addProfile(profiles)
    expect(new Set(profiles.ids).size).toBe(MAX_PROFILES)
    profiles = chooseProfile(profiles, profiles.ids[3])
    expect(loadProfiles()).toEqual(profiles)
  })
  it('removes only the chosen player\'s data and never the last player', () => {
    const two = addProfile(loadProfiles())
    store.set('words', 'first')
    store.set(profileKey('words', two.active), 'second')
    const one = removeProfile(two, two.active, ['words'])
    expect(one).toEqual({ ids: [''], active: '' })
    expect(store.get('words')).toBe('first')
    expect(store.has(profileKey('words', two.active))).toBe(false)
    expect(removeProfile(one, '', ['words'])).toBe(one)
    expect(store.get('words')).toBe('first')
  })
  it('recovers from a damaged save', () => {
    for (const bad of ['{', 'null', '{"ids":[]}', '{"ids":5}']) {
      store.set('spelling-annihilation-profiles-v1', bad)
      expect(loadProfiles()).toEqual({ ids: [''], active: '' })
    }
  })
})
