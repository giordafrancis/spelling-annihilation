import { afterEach, beforeEach, expect, it, vi } from 'vitest'

class Utterance { onend?: () => void; voice?: unknown; lang = ''; rate = 1; text: string; constructor(text: string) { this.text = text } }
const british = { lang: 'en_GB', localService: true }
const synth = { speaking: false, pending: false, cancel: vi.fn(), speak: vi.fn(), getVoices: () => [{ lang: 'en-GB', localService: false }, { lang: 'en-US', localService: true }, british] }
let speech: typeof import('./speech')

beforeEach(async () => {
  vi.useFakeTimers()
  vi.resetModules()
  Object.assign(synth, { speaking: false, pending: false })
  synth.speak.mockReset().mockImplementation(() => { synth.speaking = true })
  synth.cancel.mockReset().mockImplementation(() => { synth.speaking = false })
  vi.stubGlobal('window', globalThis)
  vi.stubGlobal('speechSynthesis', synth)
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
  speech = await import('./speech')
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })
const spoken = () => synth.speak.mock.calls.map(([utterance]) => (utterance as Utterance).text)

it('starts at once, without a needless stop, in the British voice on the device', () => {
  speech.say('yacht')
  expect(spoken()).toEqual(['yacht'])
  expect(synth.cancel).not.toHaveBeenCalled()
  expect(synth.speak.mock.calls[0][0].voice).toBe(british)
})
it('lets a word finish when it is asked for again, then repeats it', () => {
  speech.say('yacht')
  speech.say('yacht')
  expect(spoken()).toEqual(['yacht'])
  synth.speaking = false
  synth.speak.mock.calls[0][0].onend()
  expect(speech.isSpeaking()).toBe(false)
  speech.say('yacht')
  expect(spoken()).toEqual(['yacht', 'yacht'])
})
it('leaves a gap before a different word', () => {
  speech.say('yacht')
  speech.say('gauge')
  expect(synth.cancel).toHaveBeenCalledOnce()
  expect(spoken()).toEqual(['yacht'])
  vi.advanceTimersByTime(200)
  expect(spoken()).toEqual(['yacht', 'gauge'])
})
it('does not say a word that was closed during the gap', () => {
  speech.say('yacht')
  speech.say('gauge')
  speech.stopSpeaking()
  vi.advanceTimersByTime(500)
  expect(spoken()).toEqual(['yacht'])
})
it('tries again if the browser never reports the end', () => {
  speech.say('yacht')
  vi.advanceTimersByTime(4000)
  speech.say('yacht')
  vi.advanceTimersByTime(200)
  expect(spoken()).toEqual(['yacht', 'yacht'])
})
