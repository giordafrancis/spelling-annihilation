import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addProfile, loadProfiles, MAX_PROFILES, profileKey, removeProfile } from './profiles'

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
    expect(loadProfiles()).toEqual({ ids: [''], active: null })
    expect(profileKey('words', '')).toBe('words')
  })
  it('adds up to ten different players without remembering who is playing', () => {
    let profiles = loadProfiles()
    for (let turn = 0; turn < 15; turn += 1) profiles = addProfile(profiles)
    expect(new Set(profiles.ids).size).toBe(MAX_PROFILES)
    expect(loadProfiles()).toEqual({ ids: profiles.ids, active: null })
  })
  it('removes only the chosen player\'s data and never the last player', () => {
    const two = addProfile(loadProfiles())
    store.set('words', 'first')
    const second = two.active!
    store.set(profileKey('words', second), 'second')
    const one = removeProfile(two, second, ['words'])
    expect(one).toEqual({ ids: [''], active: null })
    expect(store.get('words')).toBe('first')
    expect(store.has(profileKey('words', second))).toBe(false)
    expect(removeProfile(one, '', ['words'])).toBe(one)
    expect(store.get('words')).toBe('first')
  })
  it('ignores the last player stored by the earlier version', () => {
    store.set('spelling-annihilation-profiles-v1', '{"ids":["","two"],"active":"two"}')
    expect(loadProfiles()).toEqual({ ids: ['', 'two'], active: null })
  })
  it('recovers from a damaged save', () => {
    for (const bad of ['{', 'null', '{"ids":[]}', '{"ids":5}']) {
      store.set('spelling-annihilation-profiles-v1', bad)
      expect(loadProfiles()).toEqual({ ids: [''], active: null })
    }
  })
})
