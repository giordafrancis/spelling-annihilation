import type { Peer } from 'peerjs'
import { describe, expect, it } from 'vitest'
import type { GameEngine } from './engine'
import { cleanCode, CODE_LENGTH, Match, type MatchView, type PeerFactory } from './match'

type Listener = (value?: unknown) => void
class Emitter {
  private listeners = new Map<string, Listener[]>()
  on(name: string, listener: Listener) { this.listeners.set(name, [...this.listeners.get(name) ?? [], listener]) }
  emit(name: string, value?: unknown) { this.listeners.get(name)?.forEach((listener) => listener(value)) }
}
class FakeConnection extends Emitter {
  open = true
  other!: FakeConnection
  /** Messages are copied as JSON, as they are over the real connection. */
  send(message: unknown) { if (this.open) this.other.emit('data', JSON.parse(JSON.stringify(message))) }
  close() { if (this.open) { this.open = false; this.other.close(); this.emit('close') } }
}
class FakePeer extends Emitter {
  destroyed = false
  private readonly network: Map<string, FakePeer>
  constructor(network: Map<string, FakePeer>) { super(); this.network = network }
  connect(id: string) {
    const [mine, theirs] = [new FakeConnection(), new FakeConnection()]
    mine.other = theirs
    theirs.other = mine
    queueMicrotask(() => {
      const host = this.network.get(id)
      if (!host) { mine.open = false; this.emit('error', { type: 'peer-unavailable' }); return }
      host.emit('connection', theirs)
      theirs.emit('open')
      mine.emit('open')
    })
    return mine
  }
  destroy() { this.destroyed = true }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 5))

function setUp() {
  const network = new Map<string, FakePeer>()
  const factory: PeerFactory = async (id) => {
    const peer = new FakePeer(network)
    if (id) network.set(id, peer)
    setTimeout(() => peer.emit('open'))
    return peer as unknown as Peer
  }
  const player = (make: (handlers: { onView: (view: MatchView) => void; onStart: (engine: GameEngine) => void }) => Match) => {
    const result = { match: null as unknown as Match, engine: null as unknown as GameEngine, step: (count: number) => {
      for (let index = 0; index < count; index += 1) { result.engine.step(40); result.match.afterStep() }
    } }
    result.match = make({ onView: () => undefined, onStart: (engine) => { result.engine = engine } })
    return result
  }
  const host = player((handlers) => Match.host('Host', handlers, factory))
  const join = (code: string, name = 'Guest') => player((handlers) => Match.join(code, name, handlers, factory))
  return { host, join }
}

async function startBattle() {
  const { host, join } = setUp()
  await settle()
  const guest = join(host.match.code.toLowerCase())
  await settle()
  host.match.start()
  return { host, guest, join }
}

describe('two-player matches', () => {
  it('makes codes that can be typed back in', () => {
    const { host } = setUp()
    expect(host.match.code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/)
    expect(cleanCode(` ${host.match.code.toLowerCase()}-x`)).toBe(host.match.code)
    expect(host.match.code).toHaveLength(CODE_LENGTH)
  })
  it('connects two players and keeps their battles the same', async () => {
    const { host, guest } = await startBattle()
    expect(host.match.teamId).toBe('solar')
    expect(guest.match.teamId).toBe('lunar')
    expect([host.engine.snapshot().overtime, guest.engine.snapshot().overtime]).toEqual([true, true])
    host.match.play({ kind: 'upgradeSpawner', teamId: 'solar', type: 'scout' })
    guest.match.play({ kind: 'upgradeSpawner', teamId: 'lunar', type: 'runner' })
    guest.match.play({ kind: 'buildTower', teamId: 'lunar', type: 'bolt', col: 23, row: 3 })
    for (let turn = 0; turn < 1500; turn += 1) { host.step(1); guest.step(1) }
    expect(host.engine.snapshot().units.length).toBeGreaterThan(0)
    expect(host.engine.snapshot().towers).toHaveLength(1)
    expect(guest.engine.latestChecksum()).toEqual(host.engine.latestChecksum())
  })
  it('keeps walls, and the damage to them, the same on both sides', async () => {
    const { host, guest } = await startBattle()
    for (let row = 0; row < 12; row += 1) host.match.play({ kind: 'buildTower', teamId: 'solar', type: 'wall', col: 14, row })
    guest.match.play({ kind: 'upgradeSpawner', teamId: 'lunar', type: 'brute' })
    for (let turn = 0; turn < 1500; turn += 1) { host.step(1); guest.step(1) }
    const walls = host.engine.snapshot().towers
    expect(walls.length).toBeGreaterThan(0)
    expect(walls.length < 8 || walls.some((wall) => wall.health! < 30)).toBe(true)
    expect(guest.engine.latestChecksum()).toEqual(host.engine.latestChecksum())
    expect(guest.engine.snapshot().towers).toEqual(walls)
  })
  it('catches up a device that fell behind', async () => {
    const { host, guest } = await startBattle()
    host.match.play({ kind: 'upgradeSpawner', teamId: 'solar', type: 'scout' })
    host.step(500)
    expect(guest.engine.tick).toBeGreaterThan(400)
  })
  it('puts right a battle that has drifted', async () => {
    const { host, guest } = await startBattle()
    guest.engine.apply({ kind: 'buildTower', teamId: 'lunar', type: 'bolt', col: 23, row: 3 })
    for (let turn = 0; turn < 120; turn += 1) { host.step(1); guest.step(1) }
    expect(guest.engine.snapshot().towers).toHaveLength(0)
  })
  it('does not let the guest play for the other side', async () => {
    const { host, guest } = await startBattle()
    guest.match.play({ kind: 'buildTower', teamId: 'solar', type: 'bolt', col: 8, row: 3 })
    host.step(30)
    expect(host.engine.snapshot().towers).toHaveLength(0)
  })
  it('turns away a third player without disturbing the battle', async () => {
    const { host, guest, join } = await startBattle()
    const third = join(host.match.code, 'Third')
    await settle()
    expect(third.match.current).toMatchObject({ phase: 'closed', status: 'That match already has two players.' })
    expect(host.match.current.phase).toBe('playing')
    expect(guest.match.current.phase).toBe('playing')
  })
  it('explains a wrong code', async () => {
    const guest = setUp().join('ABCDEF')
    await settle()
    expect(guest.match.current.status).toContain('No match was found')
  })
  it('tells a player when the other one leaves, and lets someone else join a match that has not started', async () => {
    const { host, guest } = await startBattle()
    guest.match.leave()
    expect(host.match.current).toMatchObject({ phase: 'closed', status: 'The other player has left.' })

    const lobby = setUp()
    await settle()
    const first = lobby.join(lobby.host.match.code)
    await settle()
    first.match.leave()
    expect(lobby.host.match.current.phase).toBe('waiting')
    lobby.join(lobby.host.match.code, 'Second')
    await settle()
    expect(lobby.host.match.current.players[1].name).toBe('Second')
  })
  it('ends with the same winner on both sides, even if one device is behind', async () => {
    const { host, guest } = await startBattle()
    for (let level = 0; level < 5; level += 1) host.match.play({ kind: 'upgradeSpawner', teamId: 'solar', type: 'brute' })
    while (host.engine.snapshot().status === 'playing' && host.engine.tick < 20_000) host.step(10)
    host.match.finish(host.engine.snapshot())
    expect(host.engine.snapshot()).toMatchObject({ status: 'ended', winner: 'solar' })
    expect(guest.engine.snapshot()).toMatchObject({ status: 'ended', winner: 'solar' })
  })
  it('can play again', async () => {
    const { host, guest } = await startBattle()
    host.step(10); guest.step(10)
    host.match.start()
    expect(host.engine.tick).toBe(0)
    expect(guest.engine.tick).toBe(0)
  })
})
