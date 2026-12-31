import { useEffect, useRef, useState } from 'react'
import type { SpellingQuestion } from '../game/types'
import { assetUrl } from '../game/config'
import { canSpeak, say } from '../speech'

interface Props {
  title: string
  question: SpellingQuestion
  /** Multiplies the time that the word stays on screen. */
  flashScale: number
  /** Whether the player may see the word again before making a mistake. */
  secondLook: boolean
  /** The word is read aloud and never flashed. */
  hearOnly: boolean
  /** Called after a second look at the word. */
  onHelped: () => void
  /** Called after each mistake. */
  onMissed: () => void
  onCorrect: () => void
  onCancel: () => void
}

type Phase = 'ready' | 'flash' | 'build' | 'study' | 'done'

const flashMs = (word: string, scale: number) => (400 + word.length * 50) * scale

export function SpellingModal({ title, question, flashScale, secondLook, hearOnly, onHelped, onMissed, onCorrect, onCancel }: Props) {
  const { word, letters } = question
  const [phase, setPhase] = useState<Phase>(hearOnly || (!secondLook && question.helped) ? 'build' : 'ready')
  /** For each space in the word, the index of the letter tile placed there. */
  const [slots, setSlots] = useState<(number | null)[]>(() => Array(word.length).fill(null))
  const [good, setGood] = useState<boolean[]>([])
  const [missed, setMissed] = useState<boolean[]>([])
  const [mistakes, setMistakes] = useState(0)
  const [helped, setHelped] = useState(question.helped ?? false)
  const [message, setMessage] = useState('')
  const onCorrectRef = useRef(onCorrect)
  useEffect(() => { onCorrectRef.current = onCorrect })

  useEffect(() => {
    if (phase === 'ready') {
      const timer = window.setTimeout(() => setPhase('flash'), 900)
      return () => window.clearTimeout(timer)
    }
    if (phase === 'flash') {
      const timer = window.setTimeout(() => setPhase('build'), flashMs(word, flashScale))
      return () => window.clearTimeout(timer)
    }
    if (phase === 'done') {
      const timer = window.setTimeout(() => onCorrectRef.current(), 750)
      return () => window.clearTimeout(timer)
    }
  }, [phase, word, flashScale])

  useEffect(() => {
    if (!hearOnly) return
    say(word)
    return () => speechSynthesis.cancel()
  }, [hearOnly, word])

  const full = slots.every((slot) => slot !== null)

  const place = (tile: number) => {
    const space = slots.indexOf(null)
    if (phase !== 'build' || space < 0 || slots.includes(tile)) return
    setSlots(slots.map((slot, index) => index === space ? tile : slot))
    setMessage('')
  }

  const remove = (space: number) => {
    if (phase !== 'build' || slots[space] === null) return
    setSlots(slots.map((slot, index) => index === space ? null : slot))
    setGood(good.map((value, index) => index === space ? false : value))
  }

  const close = () => {
    // Reopening flashes the word again, which is a second look. Without second looks, it goes straight to the letters.
    if (!hearOnly && phase !== 'ready' && phase !== 'done') onHelped()
    onCancel()
  }

  const check = () => {
    if (phase !== 'build' || !full) return
    const right = slots.map((slot, index) => letters[slot!] === word[index])
    if (right.every(Boolean)) {
      new Audio(assetUrl('audio/pop.mp3')).play().catch(() => undefined)
      setGood(right)
      setMessage(!helped ? 'Right first time!' : 'You got it!')
      setPhase('done')
      return
    }
    setMistakes(mistakes + 1)
    setHelped(true)
    onMissed()
    if (mistakes === 0) {
      const wrongCount = right.filter((value) => !value).length
      setGood(right)
      setSlots(slots.map((slot, index) => right[index] ? slot : null))
      setMessage(`Nearly. The green letters are right. Fix the other ${wrongCount}.`)
    } else {
      setMissed(right.map((value) => !value))
      setGood([])
      setSlots(Array(word.length).fill(null))
      setPhase('study')
    }
  }

  const lookAgain = () => {
    setHelped(true)
    onHelped()
    setMessage('')
    setPhase('ready')
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (event.key === 'Escape') { close(); return }
      if (phase !== 'build') return
      if (event.key === 'Enter' && full) { event.preventDefault(); check(); return }
      if (event.key === 'Backspace') {
        event.preventDefault()
        const last = slots.findLastIndex((slot, index) => slot !== null && !good[index])
        if (last >= 0) remove(last)
        return
      }
      if (event.key.length !== 1) return
      const tile = letters.findIndex((letter, index) => letter.toLowerCase() === event.key.toLowerCase() && !slots.includes(index))
      if (tile >= 0) { event.preventDefault(); place(tile) }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const showing = phase === 'ready' || phase === 'flash' || phase === 'study'
  return (
    <div className="modal-backdrop" role="presentation">
      <section className="spelling-modal" role="dialog" aria-modal="true" aria-labelledby="question-title">
        <button className="modal-close" onClick={close} aria-label="Close and go back to the battle">×</button>
        <h2 id="question-title">{title}</h2>
        <div className="word-window">
          {phase === 'ready' && <p className="get-ready">Eyes here…</p>}
          {phase === 'flash' && <p className="flash-word">{word}</p>}
          {phase === 'study' && <p className="flash-word" aria-label={word}>{[...word].map((letter, index) => <span key={index} className={missed[index] ? 'tricky' : ''}>{letter}</span>)}</p>}
          {!showing && <div className="letter-slots">
            {slots.map((slot, index) => <button key={index} disabled={slot === null || phase === 'done'} className={`letter-slot ${slot !== null ? 'is-filled' : ''} ${good[index] ? 'is-good' : ''}`}
              aria-label={slot === null ? `Space ${index + 1}, empty` : `Space ${index + 1}, ${letters[slot]}. Take it out`} onClick={() => remove(index)}>{slot === null ? '' : letters[slot]}</button>)}
          </div>}
        </div>

        {phase === 'study' ? <>
          <p className="spelling-message">Take your time. The orange letters are the tricky part.</p>
          <div className="spelling-actions">
            {canSpeak && <button onClick={() => say(word)}>Hear it</button>}
            <button className="check-button" onClick={() => { setMessage(''); setPhase('build') }}>Hide it and spell it</button>
          </div>
        </> : <>
          <div className={`letter-tiles ${showing ? 'is-waiting' : ''}`}>
            {letters.map((letter, index) => <button key={index} disabled={phase !== 'build' || slots.includes(index)} onClick={() => place(index)}>{showing ? '' : letter}</button>)}
          </div>
          <p className="spelling-message" role="status">{message || (phase === 'build' ? `${hearOnly ? 'Listen, then tap' : 'Tap'} the letters or type them.` : 'Remember how the word looks.')}</p>
          <div className="spelling-actions">
            {secondLook && !hearOnly && <button disabled={phase !== 'build'} onClick={lookAgain}>Look again</button>}
            {canSpeak && <button disabled={phase !== 'build'} onClick={() => say(word)}>Hear it</button>}
            <button className="check-button" disabled={phase !== 'build' || !full} onClick={check}>Check</button>
          </div>
        </>}
      </section>
    </div>
  )
}
