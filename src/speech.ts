export const canSpeak = 'speechSynthesis' in window

/** Reads a word aloud in the device's own voice, British if it has one. */
export function say(word: string) {
  const utterance = new SpeechSynthesisUtterance(word)
  utterance.lang = 'en-GB'
  utterance.rate = .85
  speechSynthesis.cancel()
  speechSynthesis.speak(utterance)
}
