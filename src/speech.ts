export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window

/** Browsers can clip or drop a word that starts straight after another is stopped. */
const GAP_MS = 200
/** Some browsers never report that a word has ended, so stop waiting after this. */
const LONGEST_MS = 4000

/** Kept here because Chrome can cut off a word whose utterance has been cleaned up. */
let current: { word: string; since: number; utterance: SpeechSynthesisUtterance } | null = null
let timer = 0

/** Whether a word is being read out, so that other sounds can keep quiet. */
export const isSpeaking = () => current !== null && Date.now() - current.since < LONGEST_MS

/** A British voice stored on the device, as online ones can stall. Without one, the browser chooses. */
function britishVoice() {
  return speechSynthesis.getVoices().find((voice) => voice.localService && voice.lang.replace('_', '-').toLowerCase() === 'en-gb')
}

export function stopSpeaking() {
  window.clearTimeout(timer)
  current = null
  if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel()
}

/** Reads a word aloud in the device's own voice, British if it has one. */
export function say(word: string) {
  // Tapping again lets the word finish instead of chopping it up.
  if (isSpeaking() && current?.word === word) return
  const busy = speechSynthesis.speaking || speechSynthesis.pending
  stopSpeaking()
  const utterance = new SpeechSynthesisUtterance(word)
  const voice = britishVoice()
  if (voice) utterance.voice = voice
  utterance.lang = 'en-GB'
  utterance.rate = .85
  const speech = { word, since: Date.now(), utterance }
  utterance.onend = utterance.onerror = () => { if (current === speech) current = null }
  current = speech
  // With nothing to stop, start at once: some tablets only allow speech directly after a tap.
  if (busy) timer = window.setTimeout(() => speechSynthesis.speak(utterance), GAP_MS)
  else speechSynthesis.speak(utterance)
}

// Browsers load their voices late, so ask early.
if (canSpeak) speechSynthesis.getVoices()
