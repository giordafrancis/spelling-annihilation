import { useEffect, useMemo, useRef, useState } from 'react'
import { GameCanvas } from './components/GameCanvas'
import { Guide, type GuideStep } from './components/Guide'
import { Lobby } from './components/Lobby'
import { SpellingModal } from './components/SpellingModal'
import { WordListDialog } from './components/WordListDialog'
import { RIVALS, runBotMove, type RivalId } from './game/bot'
import { isOvertime, OVERTIME, getMaxTowerLevel, getTowerUpgradeChallenge, isBaseFootprintCell, isCellOnTeamSide, MONSTER_META, MONSTER_TYPES, TEAM_META, terrainAt, TOWER_META, TOWER_TYPES } from './game/config'
import { GameEngine } from './game/engine'
import { cleanCode, CODE_LENGTH, Match, type MatchView } from './game/match'
import { canSpeak, say } from './speech'
import { isReviewDue, LEVEL_NAMES, loadRecords, parseCustomWords, RECORDS_KEY, SpellingQuestionGenerator, WORD_LISTS, wordsFor } from './game/spelling'
import type { GameAction, GameSnapshot, MonsterType, PlayerProfile, SpellingQuestion, TeamId, TowerType, WordListId } from './game/types'
import { addProfile, loadProfiles, MAX_PROFILES, removeProfile, type Profiles } from './profiles'
import { loadSettings, saveSettings, SETTINGS_KEY, type Settings } from './settings'
import './styles.css'

interface PendingQuestion { title: string; question: SpellingQuestion; action: GameAction }
interface SpeltWord { word: string; clean: boolean }

function formatTime(ms: number) {
  const total = Math.floor(ms / 1000)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

const playerName = (settings: Settings) => settings.name.trim() || 'Commander'

function startBattle(name: string) {
  const players: PlayerProfile[] = [
    { id: 'player', name, teamId: 'solar', side: 'left' },
    { id: 'bot', name: 'Professor Byte', teamId: 'lunar', side: 'right', isBot: true },
  ]
  const engine = new GameEngine(players)
  engine.apply({ kind: 'upgradeSpawner', teamId: 'lunar', type: 'scout' })
  engine.apply({ kind: 'buildTower', teamId: 'lunar', type: 'bolt', col: 23, row: 3 })
  return engine
}

const createGenerator = (settings: Settings, profile: string) =>
  new SpellingQuestionGenerator(settings.wordList, parseCustomWords(settings.customWords), settings.tough ? 4 : settings.extraLetters ? 2 : 0, Math.random, profile)

export interface SavedBattle { snapshot: GameSnapshot; spelt: SpeltWord[]; profile: string }

export default function App({ saved }: { saved?: SavedBattle }) {
  const [profiles, setProfiles] = useState<Profiles>(() => ({ ...loadProfiles(), active: saved?.profile ?? null }))
  const [settings, setSettings] = useState<Settings>(() => loadSettings(profiles.active ?? undefined))
  const [engine, setEngine] = useState<GameEngine | null>(() => saved ? GameEngine.fromSnapshot(saved.snapshot) : null)
  const [snapshot, setSnapshot] = useState<GameSnapshot | null>(() => saved?.snapshot ?? null)
  const [generator, setGenerator] = useState(() => createGenerator(settings, profiles.active ?? ''))
  const [selectedTower, setSelectedTower] = useState<TowerType>('bolt')
  const [pendingQuestion, setPendingQuestion] = useState<PendingQuestion | null>(null)
  const [spelt, setSpelt] = useState<SpeltWord[]>(saved?.spelt ?? [])
  const [notice, setNotice] = useState('')
  /** The walk-through for new players. Never used in two-player battles. */
  const [guide, setGuide] = useState<'goal' | 'play' | null>(null)
  /** Set in two-player battles only. */
  const [match, setMatch] = useState<Match | null>(null)
  const [matchView, setMatchView] = useState<MatchView | null>(null)
  const localTeamId: TeamId = match?.teamId ?? 'solar'
  const opponentTeam: TeamId = localTeamId === 'solar' ? 'lunar' : 'solar'
  const matchClosed = matchView?.phase === 'closed'
  const pausedRef = useRef(false)
  // Two-player battles keep running while either player spells.
  const paused = match ? matchClosed : pendingQuestion !== null || guide !== null

  useEffect(() => { pausedRef.current = paused }, [paused])

  // Tells the other player straight away when this page is closed.
  useEffect(() => {
    if (!match) return
    const leaveMatch = () => match.leave()
    window.addEventListener('pagehide', leaveMatch)
    return () => window.removeEventListener('pagehide', leaveMatch)
  }, [match])

  // Keeps a battle in progress if the page is updated while it is open.
  useEffect(() => {
    window.claude?.hot?.snapshot(() => engine && !match && profiles.active !== null ? { snapshot: engine.snapshot(), spelt, profile: profiles.active } : {})
  }, [engine, match, spelt, profiles.active])

  useEffect(() => {
    if (!engine) return
    const moveMs = RIVALS.find((rival) => rival.value === settings.rival)!.moveMs
    let last = performance.now()
    let accumulator = 0
    let lastUiUpdate = 0
    let nextBotMove = engine.snapshot().elapsedMs + 4000
    const timer = window.setInterval(() => {
      const now = performance.now()
      const passed = Math.min(2000, now - last)
      last = now
      if (pausedRef.current) return
      accumulator += passed
      while (accumulator >= 40) {
        engine.step(40)
        accumulator -= 40
      }
      if (match) match.afterStep()
      else engine.drainMonsterDeliveries().forEach((action) => engine.apply(action))
      if (now - lastUiUpdate > 100) {
        const next = engine.snapshot()
        if (match) {
          if (next.status === 'ended') match.finish(next)
        } else if (next.status === 'playing' && next.elapsedMs >= nextBotMove) {
          runBotMove(engine, next)
          nextBotMove += moveMs
        }
        setSnapshot(next)
        lastUiUpdate = now
      }
    }, 32)
    return () => window.clearInterval(timer)
  }, [engine, match, settings.rival])

  const changeSettings = (change: Partial<Settings>) => {
    if (profiles.active === null) return
    const next = { ...settings, ...change }
    setSettings(next)
    saveSettings(next, profiles.active)
  }

  const changeProfiles = (next: Profiles) => {
    setProfiles(next)
    if (next.active !== null) setSettings(loadSettings(next.active))
  }

  const begin = (next: GameEngine) => {
    setGenerator(createGenerator(settings, profiles.active ?? ''))
    setSpelt([])
    setPendingQuestion(null)
    setSnapshot(next.snapshot())
    setEngine(next)
  }

  const start = (showGuide = false) => {
    if (match) match.start()
    else if (profiles.active !== null) {
      const isNew = !settings.guideSeen && Object.keys(loadRecords(profiles.active)).length === 0
      setGuide(showGuide || isNew ? 'goal' : null)
      begin(startBattle(playerName(settings)))
    }
  }

  const endGuide = () => {
    setGuide(null)
    changeSettings({ guideSeen: true })
  }

  /** Makes a match, or joins one if there is a code. */
  const openMatch = (code?: string) => {
    if (profiles.active === null) return
    const handlers = { onView: setMatchView, onStart: begin }
    const next = code ? Match.join(code, playerName(settings), handlers) : Match.host(playerName(settings), handlers)
    setMatchView(next.current)
    setMatch(next)
  }

  const leaveMatch = () => {
    match?.leave()
    setMatch(null)
    setMatchView(null)
  }

  const leave = () => {
    // Someone else may be next, so ask again.
    setProfiles({ ...profiles, active: null })
    leaveMatch()
    setGuide(null)
    setEngine(null)
    setSnapshot(null)
    setPendingQuestion(null)
  }

  const flashNotice = (message: string) => {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 2400)
  }

  if (match && matchView && !engine) return <Lobby match={match} view={matchView} onLeave={leaveMatch} />
  if (!engine || !snapshot) return <HomeScreen key={profiles.active ?? 'nobody'} profiles={profiles} onProfiles={changeProfiles} settings={settings} onChange={changeSettings} onStart={start} onMatch={openMatch} />

  const askForAction = (title: string, challenge: number, action: GameAction) => {
    setPendingQuestion({ title, question: generator.createQuestion(challenge), action })
  }

  const handleGridClick = (col: number, row: number) => {
    if (snapshot.status !== 'playing') return
    if (!isCellOnTeamSide(localTeamId, col)) {
      flashNotice('That half belongs to your opponent.')
      return
    }
    if (terrainAt(col, row) === 'tree') {
      flashNotice('Trees block construction on that square.')
      return
    }
    if (isBaseFootprintCell(col, row)) {
      flashNotice('The base occupies that square.')
      return
    }
    const existing = snapshot.towers.find((tower) => tower.col === col && tower.row === row)
    if (existing) {
      if (existing.teamId !== localTeamId) return
      if (existing.type === 'wall') {
        flashNotice('Walls can’t be upgraded.')
        return
      }
      if (existing.level >= getMaxTowerLevel(existing.type)) {
        flashNotice('That tower is already at maximum power.')
        return
      }
      const meta = TOWER_META[existing.type]
      askForAction(`Upgrade ${meta.name} to level ${existing.level + 1}`, getTowerUpgradeChallenge(existing.type, existing.level + 1), {
        kind: 'upgradeTower', teamId: localTeamId, towerId: existing.id,
      })
      return
    }
    const meta = TOWER_META[selectedTower]
    askForAction(`Build a ${meta.name}`, meta.challenge, { kind: 'buildTower', teamId: localTeamId, type: selectedTower, col, row })
  }

  const chooseSpawner = (type: MonsterType) => {
    const spawner = snapshot.spawners.find((item) => item.teamId === localTeamId && item.type === type)!
    if (spawner.level >= 5) {
      flashNotice('That generator is already at maximum speed.')
      return
    }
    const meta = MONSTER_META[type]
    askForAction(spawner.level ? `Speed up ${meta.name} production` : `Awaken the ${meta.name} generator`, Math.min(3, meta.challenge + Math.floor(spawner.level / 2)), {
      kind: 'upgradeSpawner', teamId: localTeamId, type,
    })
  }

  const finishWord = () => {
    if (!pendingQuestion) return
    const { question } = pendingQuestion
    generator.finish(question)
    setSpelt([...spelt, { word: question.word, clean: !question.helped }])
    if (match) match.play(pendingQuestion.action)
    else engine.apply(pendingQuestion.action)
    setSnapshot(engine.snapshot())
    setPendingQuestion(null)
  }

  const opponentName = snapshot.players.find((player) => player.teamId === opponentTeam)?.name
  const ended = snapshot.status === 'ended'
  const firstTime = spelt.filter((item) => item.clean).length
  const guideStep: GuideStep | null = !guide || ended ? null
    : guide === 'goal' ? 'goal'
      : !snapshot.towers.some((tower) => tower.teamId === localTeamId) ? 'tower'
        : !snapshot.spawners.some((spawner) => spawner.teamId === localTeamId && spawner.level > 0) ? 'monster' : 'ready'
  return (
    <main className={`game-shell local-${localTeamId} ${match ? 'is-match' : ''} ${guideStep ? `guide-${guideStep}` : ''}`}>
      <header className="game-header">
        <div className="mini-brand"><span>Sp</span><strong>Spelling<br />Annihilation</strong></div>
        <PlayerHud teamId={localTeamId} snapshot={snapshot} label="YOU" />
        <div className={isOvertime(snapshot) ? 'match-clock is-overtime' : 'match-clock'}><span>{formatTime(snapshot.elapsedMs)}</span><small>{spelt.length} {spelt.length === 1 ? 'word' : 'words'} spelt</small></div>
        <PlayerHud teamId={opponentTeam} snapshot={snapshot} label="RIVAL" />
        <div className="header-buttons">
          <button className="sound-button" aria-label="Monster sounds" title={`Monster sounds: ${settings.monsterSounds ? 'on' : 'off'}`} aria-pressed={settings.monsterSounds} onClick={() => changeSettings({ monsterSounds: !settings.monsterSounds })}>{settings.monsterSounds ? '🔊' : '🔇'}</button>
          <button className="exit-button" onClick={leave} aria-label="Leave the battle">×</button>
        </div>
      </header>

      {guideStep && <Guide step={guideStep} onNext={() => guideStep === 'goal' ? setGuide('play') : endGuide()} onSkip={endGuide} />}

      <div className="arena-layout">
        <MonsterLaunchRail teamId="solar" localTeamId={localTeamId} snapshot={snapshot} onChoose={chooseSpawner} />
        <section className="battle-stage">
          <GameCanvas snapshot={snapshot} localTeamId={localTeamId} selectedTower={selectedTower} monsterSounds={settings.monsterSounds} onGridClick={handleGridClick} />
        </section>
        <MonsterLaunchRail teamId="lunar" localTeamId={localTeamId} snapshot={snapshot} onChoose={chooseSpawner} />
      </div>

      <footer className="command-deck">
        <div className="tower-picker">
          <div className="deck-title"><strong>Choose a tower</strong><small>{selectedTower === 'wall' ? 'A wall blocks rival monsters. If there is no way round, they knock it down.' : 'then tap your half of the map. Tap a tower to upgrade it.'}</small></div>
          {TOWER_TYPES.map((type) => {
            const meta = TOWER_META[type]
            return <button key={type} aria-pressed={selectedTower === type} className={selectedTower === type ? 'tower-card is-selected' : 'tower-card'} onClick={() => setSelectedTower(type)}>
              <img src={meta.sprite} alt="" /><span><strong>{meta.shortName}</strong><small>{LEVEL_NAMES[meta.challenge]} word</small></span>
            </button>
          })}
        </div>
        <div className="battle-log"><p>{snapshot.events[0] || 'Build towers and send monsters to the rival base.'}</p></div>
      </footer>

      {isOvertime(snapshot) && !ended && !matchClosed && snapshot.elapsedMs < OVERTIME.startsAtMs + 8000 && <div className="rally-banner" role="status">OVERTIME! New monsters get tougher every minute</div>}
      {notice && <div className="toast" role="status">{notice}</div>}
      {pendingQuestion && !ended && !matchClosed && <SpellingModal key={pendingQuestion.question.word} title={pendingQuestion.title} question={pendingQuestion.question} flashScale={settings.tough ? .5 : settings.flashScale} secondLook={!settings.tough} hearOnly={settings.hearOnly && canSpeak} onHelped={() => generator.markHelped(pendingQuestion.question)} onMissed={() => generator.markMissed(pendingQuestion.question)} onCancel={() => setPendingQuestion(null)} onCorrect={finishWord} />}
      {(ended || matchClosed) && <div className="modal-backdrop">
        <section className="spelling-modal results" role="dialog" aria-modal="true" aria-labelledby="results-title">
          <h2 id="results-title">{!ended ? 'The battle has stopped' : snapshot.winner === localTeamId ? 'Victory!' : `${opponentName} wins this one`}</h2>
          {matchClosed && <p>{matchView.status}</p>}
          <p className="results-score">{spelt.length ? `You spelt ${firstTime} of ${spelt.length} words right first time.` : 'No words spelt this time.'}</p>
          {firstTime < spelt.length && <><h3>Words to practise</h3><WordChips words={[...new Set(spelt.filter((item) => !item.clean).map((item) => item.word))]} /></>}
          <div className="spelling-actions"><button onClick={leave}>{match ? 'Leave' : 'Change settings'}</button>{!matchClosed && match?.role !== 'guest' && <button className="check-button" onClick={() => start()}>Play again</button>}</div>
          {!matchClosed && match?.role === 'guest' && <p>{opponentName} can start another battle.</p>}
        </section>
      </div>}
    </main>
  )
}

function WordChips({ words }: { words: string[] }) {
  return <ul className="word-chips">{words.map((word) => <li key={word}>{word}</li>)}</ul>
}

function PlayerPicker({ profiles, name, onProfiles }: { profiles: Profiles; name: string; onProfiles: (profiles: Profiles) => void }) {
  const [removing, setRemoving] = useState(false)
  const nameOf = (id: string, index: number) => (id === profiles.active ? name : loadSettings(id).name).trim() || `Player ${index + 1}`
  const { active } = profiles
  const activeName = active === null ? '' : nameOf(active, profiles.ids.indexOf(active))
  return <div className="player-picker" role="group" aria-labelledby="player-picker-title">
    <h2 id="player-picker-title">Who is playing?</h2>
    <div className="player-buttons">
      {profiles.ids.map((id, index) => <button key={id} aria-pressed={id === profiles.active} onClick={() => onProfiles({ ...profiles, active: id })}>{nameOf(id, index)}</button>)}
      {profiles.ids.length < MAX_PROFILES && <button className="add-player" onClick={() => onProfiles(addProfile(profiles))}>+ Add player</button>}
    </div>
    {active !== null && profiles.ids.length > 1 && (removing
      ? <div className="remove-player" role="alert"><p>Remove {activeName} and all their word progress? This can’t be undone.</p>
        <button onClick={() => setRemoving(false)}>Keep</button>
        <button onClick={() => onProfiles(removeProfile(profiles, active, [SETTINGS_KEY, RECORDS_KEY]))}>Remove</button></div>
      : <button className="remove-link" onClick={() => setRemoving(true)}>Remove {activeName}</button>)}
  </div>
}

function HomeScreen({ profiles, onProfiles, settings, onChange, onStart, onMatch }: { profiles: Profiles; onProfiles: (profiles: Profiles) => void; settings: Settings; onChange: (change: Partial<Settings>) => void; onStart: (showGuide?: boolean) => void; onMatch: (code?: string) => void }) {
  const records = useMemo(() => profiles.active === null ? {} : loadRecords(profiles.active), [profiles.active])
  const practise = Object.keys(records).filter((word) => records[word].needs > 0).sort()
  const known = Object.values(records).filter((record) => record.clean > 0 && record.needs === 0).length
  const customWords = parseCustomWords(settings.customWords)
  const customCount = customWords.length
  const words = wordsFor(settings.wordList, customWords)
  const [showWords, setShowWords] = useState(false)
  const [code, setCode] = useState('')
  const reviews = words.filter((word) => isReviewDue(records[word])).length
  const chosen = profiles.active !== null
  const needsWords = settings.wordList === 'custom' && customCount === 0
  // The artifact page blocks the connection that two-player battles need.
  const canMatch = chosen && !needsWords && !window.claude && 'RTCPeerConnection' in window
  return (
    <main className="setup-shell">
      <section className="setup-card">
        <div className="brand-lockup">
          <span className="brand-mark">Sp</span>
          <h1>Spelling<br />Annihilation</h1>
        </div>
        <p className="setup-intro">A word flashes up. Spell it from the letters to build towers and send monsters. Knock out Professor Byte’s base before he gets yours. The battle waits while you spell.</p>
        <PlayerPicker profiles={profiles} name={settings.name} onProfiles={onProfiles} />
        {chosen && <div className="setup-fields">
          <label><span>Player name</span><input value={settings.name} placeholder="Commander" autoFocus={profiles.active !== '' && !settings.name} maxLength={18} onChange={(event) => onChange({ name: event.target.value })} /></label>
          <label><span>Words</span><select value={settings.wordList} onChange={(event) => onChange({ wordList: event.target.value as WordListId })}>
            {WORD_LISTS.map((list) => <option key={list.value} value={list.value}>{list.label}</option>)}
          </select></label>
          {settings.wordList === 'custom' && <label className="wide"><span>Type or paste words, with a space or comma between them ({customCount} so far)</span>
            <textarea rows={3} value={settings.customWords} onChange={(event) => onChange({ customWords: event.target.value })} /></label>}
          {!needsWords && <button className="see-words wide" onClick={() => setShowWords(true)}>See the {words.length === 1 ? 'word' : `${words.length} words`} and where they come from</button>}
          <label><span>Word stays up for</span><select value={settings.tough ? .5 : settings.flashScale} disabled={settings.tough || settings.hearOnly} onChange={(event) => onChange({ flashScale: Number(event.target.value) })}>
            {settings.tough && <option value={.5}>Half a split second</option>}
            <option value={1}>A split second</option><option value={2}>A bit longer</option><option value={4}>A few seconds</option>
          </select></label>
          <label><span>Professor Byte is</span><select value={settings.rival} onChange={(event) => onChange({ rival: event.target.value as RivalId })}>
            {RIVALS.map((rival) => <option key={rival.value} value={rival.value}>{rival.label}</option>)}
          </select></label>
          <label className="wide check-row"><input type="checkbox" checked={settings.extraLetters && !settings.tough} disabled={settings.tough} onChange={(event) => onChange({ extraLetters: event.target.checked })} /><span>Add two extra letters that don’t belong</span></label>
          <label className="wide check-row"><input type="checkbox" checked={settings.tough} onChange={(event) => onChange({ tough: event.target.checked })} /><span>Tough: a quicker flash, four extra letters and no second look</span></label>
          {canSpeak && <label className="wide check-row"><input type="checkbox" checked={settings.hearOnly} onChange={(event) => { onChange({ hearOnly: event.target.checked }); if (event.target.checked) say('Listen for the word') }} /><span>Hear the word instead of seeing it (turn the sound on)</span></label>}
        </div>}
        <button className="primary-action" disabled={!chosen || needsWords} onClick={() => onStart()}>{!chosen ? 'Choose who is playing first' : needsWords ? 'Add some words first' : 'Start the battle'}</button>
        {chosen && !needsWords && <button className="see-words how-to-play" onClick={() => onStart(true)}>Show me how to play</button>}
        {canMatch && <form className="friend" onSubmit={(event) => { event.preventDefault(); if (code.length === CODE_LENGTH) onMatch(code) }}>
          <h2>Or play against someone you know</h2>
          <button type="button" onClick={() => onMatch()}>Make a match</button>
          <input aria-label="Match code" placeholder="Code" autoComplete="off" autoCapitalize="characters" spellCheck={false} value={code} onChange={(event) => setCode(cleanCode(event.target.value))} />
          <button disabled={code.length !== CODE_LENGTH}>Join</button>
          <p>You need two devices. The other player will see your player name. The battle keeps going while you spell.</p>
        </form>}
        {(known > 0 || practise.length > 0) && <div className="progress-note">
          <p>{known} {known === 1 ? 'word' : 'words'} spelt right first time so far.{reviews > 0 && ` ${reviews} ready to check again today.`}{practise.length > 0 && ' These will come back for more practice:'}</p>
          {practise.length > 0 && <WordChips words={practise} />}
        </div>}
        <p className="credit">Based on <a href="https://github.com/RobinL/arithmetic_annihilation_multiplayer" target="_blank" rel="noreferrer">Arithmetic Annihilation</a> by Robin Linacre (<a href="./LICENSE.txt" target="_blank" rel="noreferrer">MIT licence</a>)</p>
      </section>
      {showWords && <WordListDialog list={settings.wordList} customWords={customWords} onClose={() => setShowWords(false)} />}
      <aside className="setup-art" aria-hidden="true">
        <img className="hero-monster hero-monster-left" src={MONSTER_META.brute.sprite} alt="" />
        <img className="hero-monster hero-monster-right" src={MONSTER_META.titan.sprite} alt="" />
        <div className="versus-badge">VS</div>
        <div className="word-bubble bubble-one">rhythm</div><div className="word-bubble bubble-two">necessary</div>
      </aside>
    </main>
  )
}

function PlayerHud({ teamId, snapshot, label }: { teamId: TeamId; snapshot: GameSnapshot; label: string }) {
  const player = snapshot.players.find((candidate) => candidate.teamId === teamId)
  const team = snapshot.teams[teamId]
  return <div className={`player-hud ${teamId}`}>
    <div className="player-hud-copy"><span>{label} · {TEAM_META[teamId].sideLabel}</span><strong>{player?.name || TEAM_META[teamId].name}</strong></div>
    <div className="base-health"><div><span style={{ width: `${team.baseHealth}%` }} /></div><strong>{Math.ceil(team.baseHealth)} HP</strong></div>
  </div>
}

function MonsterLaunchRail({ teamId, localTeamId, snapshot, onChoose }: { teamId: TeamId; localTeamId: TeamId; snapshot: GameSnapshot; onChoose: (type: MonsterType) => void }) {
  const isLocal = teamId === localTeamId
  return <aside className={`monster-launch-rail ${teamId} ${isLocal ? 'is-local' : 'is-rival'}`} aria-label={`${isLocal ? 'Your' : 'Rival'} monster spawners`}>
    <div className="launch-rail-heading"><strong>{isLocal ? 'SEND' : 'RIVAL'}</strong><span>{isLocal ? 'MONSTERS' : 'SPAWNS'}</span></div>
    <div className="launch-list">
    {MONSTER_TYPES.map((type) => {
      const meta = MONSTER_META[type]
      const spawner = snapshot.spawners.find((item) => item.teamId === teamId && item.type === type)!
      const label = `${meta.name}: ${spawner.level ? `level ${spawner.level}` : 'not active'}${isLocal ? '. Spell a word to upgrade.' : ''}`
      return <div className="monster-launch" key={type}>
        <button className="monster-launch-button" aria-label={label} title={label} disabled={!isLocal || snapshot.status !== 'playing'} onClick={() => onChoose(type)}>
          <img src={meta.sprite} className={`${teamId !== localTeamId ? 'opponent-sprite' : ''} ${teamId === 'lunar' ? 'faces-left' : ''}`} />
          <span className="launch-level">{spawner.level ? `L${spawner.level}` : 'OFF'}</span>
          <span className="launch-progress" aria-hidden="true"><span style={{ width: `${spawner.progress * 100}%` }} /></span>
        </button>
        <span className="launch-arrow" aria-hidden="true" />
      </div>
    })}
    </div>
    <p className="launch-help">{isLocal ? 'Tap to unlock or speed up' : 'Opponent attack rate'}</p>
  </aside>
}
