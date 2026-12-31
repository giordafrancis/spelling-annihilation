import type { DataConnection, Peer } from 'peerjs'
import { GameEngine } from './engine'
import type { GameAction, GameSnapshot, PlayerProfile, ScheduledAction } from './types'

/**
 * Two-player battles, adapted from Robin Linacre's Arithmetic Annihilation: multiplayer.
 * Both browsers run the whole battle. The host puts every move in order and sends it to the guest a few
 * steps ahead, so both play it at the same moment. The battle keeps running while either player spells.
 */
export type MatchPhase = 'connecting' | 'waiting' | 'ready' | 'playing' | 'closed'
export interface MatchView { phase: MatchPhase; status: string; players: PlayerProfile[] }

type WireMessage =
  | { kind: 'join'; name: string }
  | { kind: 'lobby'; players: PlayerProfile[] }
  | { kind: 'start'; snapshot: GameSnapshot }
  | { kind: 'action'; action: GameAction }
  | { kind: 'command'; command: ScheduledAction }
  | { kind: 'checksum'; tick: number; checksum: string }
  | { kind: 'resyncRequest' }
  | { kind: 'resync'; snapshot: GameSnapshot }
  | { kind: 'error'; message: string }

export type PeerFactory = (id?: string) => Promise<Peer>
// Loaded only when needed, so one-player battles do not download it.
const createPeer: PeerFactory = async (id) => {
  const { Peer } = await import('peerjs')
  return id ? new Peer(id) : new Peer()
}

export const CODE_LENGTH = 6
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const createCode = () => [...crypto.getRandomValues(new Uint8Array(CODE_LENGTH))].map((value) => CODE_LETTERS[value % CODE_LETTERS.length]).join('')
export const cleanCode = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH)
const peerId = (code: string) => `spelling-annihilation-${code.toLowerCase()}`

const COMMAND_DELAY_TICKS = 12
const DELIVERY_DELAY_TICKS = 4
const CHECKSUM_TICKS = 50
const JOIN_TIMEOUT_MS = 20_000

interface Handlers { onView: (view: MatchView) => void; onStart: (engine: GameEngine) => void }

export class Match {
  readonly role: 'host' | 'guest'
  readonly code: string
  private readonly name: string
  private readonly handlers: Handlers
  private view: MatchView
  private peer: Peer | null = null
  private connection: DataConnection | null = null
  private engine: GameEngine | null = null
  private nextCommand = 1
  private lastChecksumTick = -1
  private sentResult = false
  private readonly expected = new Map<number, string>()
  private joinTimer: ReturnType<typeof setTimeout> | undefined

  private constructor(role: 'host' | 'guest', code: string, name: string, handlers: Handlers) {
    this.role = role
    this.code = code
    this.name = name
    this.handlers = handlers
    this.view = {
      phase: 'connecting', status: role === 'host' ? 'Getting a code…' : 'Looking for the match…',
      players: role === 'host' ? [{ id: 'host', name, teamId: 'solar', side: 'left' }] : [],
    }
  }

  get teamId() { return this.role === 'host' ? 'solar' as const : 'lunar' as const }
  get current() { return this.view }

  static host(name: string, handlers: Handlers, factory = createPeer) {
    const match = new Match('host', createCode(), name, handlers)
    void match.open(factory)
    return match
  }

  static join(code: string, name: string, handlers: Handlers, factory = createPeer) {
    const match = new Match('guest', cleanCode(code), name, handlers)
    void match.open(factory)
    return match
  }

  private show(change: Partial<MatchView>) {
    if (this.view.phase === 'closed') return
    this.view = { ...this.view, ...change }
    this.handlers.onView(this.view)
  }

  private send(message: WireMessage) { if (this.connection?.open) this.connection.send(message) }

  private async open(factory: PeerFactory) {
    try {
      const peer = await factory(this.role === 'host' ? peerId(this.code) : undefined)
      if (this.view.phase === 'closed') { peer.destroy(); return }
      this.peer = peer
      peer.on('error', (error) => {
        // Losing the matchmaking service does not matter once the two browsers are talking.
        if (this.connection?.open) return
        this.close(error.type === 'peer-unavailable' ? 'No match was found with that code. Check it and try again.' : 'Could not connect. Check the internet and try again.')
      })
      peer.on('disconnected', () => {
        // The code only works while the host stays in touch with the matchmaking service.
        setTimeout(() => { if (this.view.phase === 'waiting' && peer.disconnected && !peer.destroyed) peer.reconnect() }, 2000)
      })
      if (this.role === 'host') this.openHost(peer)
      else this.openGuest(peer)
    } catch { this.close('Could not connect. Check the internet and try again.') }
  }

  private openHost(peer: Peer) {
    peer.on('open', () => { if (this.view.phase === 'connecting') this.show({ phase: 'waiting', status: 'Waiting for the other player…' }) })
    peer.on('connection', (connection) => {
      if (this.connection) {
        connection.on('open', () => {
          void connection.send({ kind: 'error', message: 'That match already has two players.' } satisfies WireMessage)
          setTimeout(() => connection.close(), 500)
        })
        return
      }
      this.connection = connection
      connection.on('data', (data) => this.fromGuest(data as WireMessage))
      connection.on('close', () => {
        if (this.connection !== connection) return
        this.connection = null
        if (this.view.phase === 'playing') this.close('The other player has left.')
        else this.show({ phase: 'waiting', status: 'The other player left. Waiting for someone to join…', players: this.view.players.slice(0, 1) })
      })
    })
  }

  private openGuest(peer: Peer) {
    this.joinTimer = setTimeout(() => {
      if (this.view.phase === 'connecting') this.close('Could not reach the other player. Try with both devices on the same Wi-Fi.')
    }, JOIN_TIMEOUT_MS)
    peer.on('open', () => {
      if (this.connection) return
      const connection = peer.connect(peerId(this.code), { reliable: true, serialization: 'json' })
      this.connection = connection
      connection.on('open', () => this.send({ kind: 'join', name: this.name }))
      connection.on('data', (data) => this.fromHost(data as WireMessage))
      connection.on('close', () => this.close('The other player has left.'))
      connection.on('error', () => this.close('The connection was lost.'))
    })
  }

  private fromGuest(message: WireMessage) {
    if (message.kind === 'join' && this.view.phase !== 'playing') {
      const guest: PlayerProfile = { id: 'guest', name: String(message.name).slice(0, 18), teamId: 'lunar', side: 'right' }
      const players = [this.view.players[0], guest]
      this.show({ phase: 'ready', status: 'Both players are here.', players })
      this.send({ kind: 'lobby', players })
    }
    // The guest may only make moves for their own side.
    if (message.kind === 'action' && message.action.kind !== 'deliverMonster' && message.action.teamId === 'lunar') this.schedule('guest', message.action)
    if (message.kind === 'resyncRequest' && this.engine) this.send({ kind: 'resync', snapshot: this.engine.snapshot() })
  }

  private fromHost(message: WireMessage) {
    const engine = this.engine
    if (message.kind === 'lobby') this.show({ phase: 'ready', status: 'Connected. The other player will start the battle.', players: message.players })
    if (message.kind === 'start') this.begin(GameEngine.fromSnapshot(message.snapshot))
    if (message.kind === 'error') this.close(message.message)
    if (!engine) return
    if (message.kind === 'command' && !engine.schedule(message.command)) this.send({ kind: 'resyncRequest' })
    if (message.kind === 'checksum') {
      // A device that has been asleep would otherwise stay behind for the rest of the battle.
      if (message.tick > engine.tick + CHECKSUM_TICKS) this.send({ kind: 'resyncRequest' })
      else if (message.tick > engine.tick) this.expected.set(message.tick, message.checksum)
      else this.compare(message.tick, message.checksum)
    }
    if (message.kind === 'resync') {
      engine.restore(message.snapshot)
      this.expected.clear()
    }
  }

  private compare(tick: number, checksum: string) {
    const actual = this.engine?.checksumAt(tick)
    if (actual && actual !== checksum) this.send({ kind: 'resyncRequest' })
  }

  private begin(engine: GameEngine) {
    this.engine = engine
    this.lastChecksumTick = -1
    this.sentResult = false
    this.expected.clear()
    this.show({ phase: 'playing', status: '' })
    this.handlers.onStart(engine)
  }

  /** Starts a battle, or another one. Only the host can. */
  start() {
    if (this.role !== 'host' || this.view.players.length !== 2 || !this.connection?.open) return
    const engine = new GameEngine(this.view.players, undefined, true)
    this.send({ kind: 'start', snapshot: engine.snapshot() })
    this.begin(engine)
  }

  play(action: GameAction) {
    if (this.role === 'host') this.schedule('host', action)
    else this.send({ kind: 'action', action })
  }

  private schedule(playerId: string, action: GameAction, delay = COMMAND_DELAY_TICKS) {
    if (!this.engine) return
    const command: ScheduledAction = { id: `${this.engine.tick.toString(36)}-${(this.nextCommand++).toString(36)}`, tick: this.engine.tick + delay, playerId, action }
    if (this.engine.schedule(command)) this.send({ kind: 'command', command })
  }

  /** Call after moving the battle on, to keep both sides the same. */
  afterStep() {
    const { engine } = this
    if (!engine) return
    const deliveries = engine.drainMonsterDeliveries()
    if (this.role === 'guest') {
      for (const [tick, checksum] of this.expected) {
        if (tick > engine.tick) continue
        this.expected.delete(tick)
        this.compare(tick, checksum)
      }
      return
    }
    deliveries.forEach((action) => this.schedule('system', action, DELIVERY_DELAY_TICKS))
    // A slow device takes several steps at once, so use the last step that the engine kept a checksum for.
    const tick = engine.tick - engine.tick % CHECKSUM_TICKS
    const checksum = engine.checksumAt(tick)
    if (tick > this.lastChecksumTick && checksum) {
      this.lastChecksumTick = tick
      this.send({ kind: 'checksum', tick, checksum })
    }
  }

  /** Sends the final result once, so both players always see the same winner. */
  finish(snapshot: GameSnapshot) {
    if (this.role !== 'host' || this.sentResult) return
    this.sentResult = true
    this.send({ kind: 'resync', snapshot })
  }

  private close(status: string) {
    this.show({ phase: 'closed', status })
    clearTimeout(this.joinTimer)
    const { connection, peer } = this
    this.connection = null
    this.peer = null
    connection?.close()
    peer?.destroy()
  }

  leave() { this.close('') }
}
