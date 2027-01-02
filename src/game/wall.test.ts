import { describe, expect, it } from 'vitest'
import { terrainAt, WALL_HEALTH, WORLD } from './config'
import { GameEngine } from './engine'
import type { MonsterType, PlayerProfile, TeamId } from './types'

const players: PlayerProfile[] = [
  { id: 'one', name: 'One', teamId: 'solar', side: 'left' },
  { id: 'two', name: 'Two', teamId: 'lunar', side: 'right' },
]
const buildWall = (engine: GameEngine, col: number, row: number) => engine.apply({ kind: 'buildTower', teamId: 'solar', type: 'wall', col, row })
const send = (engine: GameEngine, teamId: TeamId, type: MonsterType, lane = 2) => engine.apply({ kind: 'deliverMonster', teamId, type, lane })
/** Walls from top to bottom, leaving out any row named. */
function shut(engine: GameEngine, col = 14, open?: number) {
  for (let row = 0; row < WORLD.rows; row += 1) if (row !== open && terrainAt(col, row) !== 'tree') expect(buildWall(engine, col, row)).toBe(true)
}
const wallHealth = (engine: GameEngine) => engine.snapshot().towers.map((tower) => tower.health!)

describe('walls', () => {
  it('are built on your own half and cannot be upgraded', () => {
    const engine = new GameEngine(players)
    expect(buildWall(engine, 25, 2)).toBe(false)
    expect(buildWall(engine, 5, 1)).toBe(true)
    expect(engine.snapshot().towers[0].health).toBe(WALL_HEALTH)
    expect(engine.apply({ kind: 'upgradeTower', teamId: 'solar', towerId: engine.snapshot().towers[0].id })).toBe(false)
  })
  it.each([['scout', 15], ['runner', 6], ['brute', 2.5], ['titan', 2.5]] as const)('last one %s %s seconds, then let it through', (type, seconds) => {
    const engine = new GameEngine(players)
    shut(engine)
    const count = wallHealth(engine).length
    send(engine, 'lunar', type)
    while (wallHealth(engine).every((health) => health === WALL_HEALTH) && engine.tick < 5000) engine.step(40)
    const from = engine.tick
    while (wallHealth(engine).length === count && engine.tick < 10_000) engine.step(40)
    expect((engine.tick - from) * .04).toBeCloseTo(seconds, 0)
    while (engine.snapshot().teams.solar.baseHealth === 100 && engine.tick < 10_000) engine.step(40)
    expect(engine.snapshot().teams.solar.baseHealth).toBeLessThan(100)
    expect(wallHealth(engine)).toHaveLength(count - 1)
  })
  it('are left alone while there is a way round', () => {
    const engine = new GameEngine(players)
    shut(engine, 14, 1)
    for (const lane of [0, 2, 4]) for (const type of ['scout', 'runner', 'brute', 'titan'] as const) send(engine, 'lunar', type, lane)
    while (engine.snapshot().units.length && engine.tick < 20_000) engine.step(40)
    expect(engine.snapshot().units).toHaveLength(0)
    expect(wallHealth(engine).every((health) => health === WALL_HEALTH)).toBe(true)
  })
  it('do not stop your own monsters or any shots', () => {
    const engine = new GameEngine(players)
    shut(engine)
    send(engine, 'solar', 'scout')
    for (const row of [1, 5, 9]) expect(engine.apply({ kind: 'buildTower', teamId: 'solar', type: 'bolt', col: 13, row })).toBe(true)
    const count = wallHealth(engine).length
    for (let tick = 0; tick < 3000 && engine.snapshot().units.length; tick += 1) engine.step(40)
    expect(engine.snapshot().teams.lunar.baseHealth).toBeLessThan(100)
    send(engine, 'lunar', 'brute', 1)
    let shot = false
    for (let tick = 0; tick < 3000 && !shot; tick += 1) { engine.step(40); shot = engine.snapshot().units.some((unit) => unit.health < unit.maxHealth) }
    expect(shot).toBe(true)
    expect(wallHealth(engine)).toHaveLength(count)
  })
  it('do not trap a monster already standing there', () => {
    const engine = new GameEngine(players)
    send(engine, 'lunar', 'runner')
    while (engine.snapshot().units[0].x > WORLD.width / 2 - 150 && engine.tick < 5000) engine.step(40)
    const { x, y } = engine.snapshot().units[0]
    expect(buildWall(engine, Math.floor((x - WORLD.mapLeft) / ((WORLD.mapRight - WORLD.mapLeft) / WORLD.cols)), Math.floor((y - WORLD.mapTop) / ((WORLD.mapBottom - WORLD.mapTop) / WORLD.rows)))).toBe(true)
    for (let tick = 0; tick < 3000; tick += 1) engine.step(40)
    expect(engine.snapshot().teams.solar.baseHealth).toBeLessThan(100)
  })
})
