export type GuideStep = 'goal' | 'tower' | 'monster' | 'ready'

const STEPS: Record<GuideStep, { title: string; text: string; button?: string }> = {
  goal: { title: 'Your goal', text: 'Your base is on the left. Professor Byte’s is on the right. Knock his down to 0 HP before he does it to yours.', button: 'Next' },
  tower: { title: 'Build a tower', text: 'Towers stop his monsters. Tap a clear square on your half of the map, then spell the word.' },
  monster: { title: 'Send a monster', text: 'Monsters attack his base. Tap the top monster on the left, then spell the word.' },
  ready: { title: 'You’re ready!', text: 'Build more towers and wake more monsters. Tap one you already have to make it stronger.', button: 'Start the battle' },
}
const ORDER = Object.keys(STEPS) as GuideStep[]

/** Walks a new player through their first tower and monster. The battle waits until it is finished. */
export function Guide({ step, onNext, onSkip }: { step: GuideStep; onNext: () => void; onSkip: () => void }) {
  const { title, text, button } = STEPS[step]
  return <section className="guide" aria-label="How to play">
    <span className="guide-count">{ORDER.indexOf(step) + 1} of {ORDER.length}</span>
    <div className="guide-copy" role="status"><h2>{title}</h2><p>{text}</p></div>
    <div className="guide-actions">
      {step !== 'ready' && <button onClick={onSkip}>Skip</button>}
      {button && <button className="check-button" onClick={onNext}>{button}</button>}
    </div>
  </section>
}
