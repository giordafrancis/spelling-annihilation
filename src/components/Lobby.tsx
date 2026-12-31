import { useState } from 'react'
import type { Match, MatchView } from '../game/match'

export function Lobby({ match, view, onLeave }: { match: Match; view: MatchView; onLeave: () => void }) {
  const [copied, setCopied] = useState(false)
  const isHost = match.role === 'host'
  const closed = view.phase === 'closed'
  const copy = () => { navigator.clipboard?.writeText(match.code).then(() => setCopied(true)).catch(() => undefined) }
  return <main className="lobby-shell">
    <section className="setup-card lobby">
      <h1>{closed ? 'Not connected' : isHost ? 'Your match' : 'Joining a match'}</h1>
      <p role="status">{view.status}</p>
      {!closed && isHost && view.phase !== 'connecting' && <>
        <p>Tell the other player this code:</p>
        <p className="match-code">{match.code}</p>
        {navigator.clipboard && <button className="see-words" onClick={copy}>{copied ? 'Copied' : 'Copy the code'}</button>}
      </>}
      {!closed && <ul className="lobby-players">
        {[0, 1].map((index) => <li key={index} className={index ? 'lunar' : 'solar'}>{view.players[index]?.name ?? 'Waiting…'}</li>)}
      </ul>}
      {!closed && isHost && <button className="primary-action" disabled={view.phase !== 'ready'} onClick={() => match.start()}>Start the battle</button>}
      <button className="see-words" onClick={onLeave}>{closed ? 'Back to the start' : 'Leave'}</button>
    </section>
  </main>
}
