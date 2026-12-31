import { useEffect } from 'react'
import { buildTiers, LEVEL_NAMES, wordsFor, WORD_LISTS } from '../game/spelling'
import type { WordListId } from '../game/types'
import { ADULT_SOURCES, CURRICULUM_URL } from '../game/words'

const SOURCES: Record<Exclude<WordListId, 'custom'>, string> = {
  common: 'The “common exception words” for Year 1 (page 44) and Year 2 (page 48). The one-letter words “a” and “I” are left out, because there is nothing to rebuild. Schools may add others.',
  year34: 'The statutory “Word list – years 3 and 4” (page 54).',
  year56: 'The statutory “Word list – years 5 and 6” (page 61).',
  mixed: 'The statutory word lists for years 3 and 4 (page 54) and years 5 and 6 (page 61), put together.',
  grownups: 'Chosen for this game, as there is no official list for adults. They are everyday words that people often misspell.',
  expert: 'The 200 grown-ups words and 50 harder ones, chosen for this game. There is no official list for adults.',
}

/** Shows every word in a list, and where the list came from. */
export function WordListDialog({ list, customWords, onClose }: { list: WordListId; customWords: string[]; onClose: () => void }) {
  const words = wordsFor(list, customWords)
  const tiers = buildTiers(words)
  // Short lists are not split, so every level holds the same words.
  const groups = tiers[0] === tiers[1] ? [{ name: 'Used at every level', words: tiers[0] }] : tiers.map((tier, index) => ({ name: LEVEL_NAMES[index], words: tier }))

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return <div className="modal-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="spelling-modal word-list" role="dialog" aria-modal="true" aria-labelledby="word-list-title">
      <button className="modal-close" autoFocus onClick={onClose} aria-label="Close the word list">×</button>
      <h2 id="word-list-title">{WORD_LISTS.find((item) => item.value === list)!.label}: {words.length} {words.length === 1 ? 'word' : 'words'}</h2>
      <h3>Where they come from</h3>
      {list === 'custom' ? <p>Typed or pasted in by this player. They are not checked against an official list, so look for spelling mistakes.</p> : <>
        <p>{SOURCES[list]}</p>
        {list === 'grownups' || list === 'expert' ? <p>Checked in December 2026 against a British English dictionary and three records of real misspellings: {ADULT_SOURCES.map((source, index) => <span key={source.url}>{index > 0 && (index === ADULT_SOURCES.length - 1 ? ' and ' : ', ')}<a href={source.url} target="_blank" rel="noreferrer">{source.name}</a></span>)}.{list === 'expert' && ' Three words are in none of those records: camaraderie, chrysanthemum and diaphragm.'}</p>
          : <p>Source: <a href={CURRICULUM_URL} target="_blank" rel="noreferrer">National curriculum in England, English programmes of study, Appendix 1</a> (Department for Education, September 2013). Compared with that document in December 2026.</p>}
      </>}
      {groups.length > 1 && <p>The four levels are the game’s own, based mostly on word length.</p>}
      {groups.map((group) => <div key={group.name}>
        <h3>{group.name} ({group.words.length})</h3>
        <ul className="word-chips">{[...group.words].sort((a, b) => a.localeCompare(b)).map((word) => <li key={word}>{word}</li>)}</ul>
      </div>)}
    </section>
  </div>
}
