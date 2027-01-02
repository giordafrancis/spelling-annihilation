import { TOWER_TYPES as ALL_TOWER_TYPES, WORLD } from './config'
import type { GameEngine } from './engine'
import type { GameSnapshot } from './types'

/** Walls placed here and there would do nothing, so the computer does not use them. */
const TOWER_TYPES = ALL_TOWER_TYPES.filter((type) => type !== 'wall')

export type RivalId = 'gentle' | 'steady' | 'fierce'

/** Battle time between moves. The clock stops while the player is spelling. */
export const RIVALS: { value: RivalId; label: string; moveMs: number }[] = [
  { value: 'gentle', label: 'Gentle', moveMs: 16000 },
  { value: 'steady', label: 'Steady', moveMs: 10000 },
  { value: 'fierce', label: 'Fierce', moveMs: 6000 },
]

export function runBotMove(engine: GameEngine, snapshot: GameSnapshot) {
  const unlocked = snapshot.spawners.filter((item) => item.teamId === 'lunar' && item.level < 5)
  if (Math.random() < 0.48 && unlocked.length) {
    const target = unlocked[Math.floor(Math.random() * unlocked.length)]
    engine.apply({ kind: 'upgradeSpawner', teamId: 'lunar', type: target.type })
    return
  }
  const occupied = new Set(snapshot.towers.map((tower) => `${tower.col}:${tower.row}`))
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const col = WORLD.cols / 2 + 1 + Math.floor(Math.random() * (WORLD.cols / 2 - 3))
    const row = Math.floor(Math.random() * WORLD.rows)
    if (!occupied.has(`${col}:${row}`)) {
      const type = TOWER_TYPES[Math.floor(Math.random() * TOWER_TYPES.length)]
      engine.apply({ kind: 'buildTower', teamId: 'lunar', type, col, row })
      return
    }
  }
}
