'use strict'
const { createBattle } = require('../js/battle')
const { newRun, types } = require('../js/model')

function check(ok, message) {
  if (!ok) throw new Error(message)
}

function seeded(seed) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647
}

const dt = 1 / 60

{
  const r = newRun(), b = createBattle(r, seeded(42))
  check(b.enemies.length >= 5 && b.duration === 20, 'opening wave')
  const x = b.player.x, y = b.player.y
  b.step(dt, 1, -1)
  check(Math.abs(Math.hypot(b.player.x - x, b.player.y - y) - r.speed * dt) < 1e-8, 'diagonal speed')
  for (let i = 0; i < 300; i++) b.step(dt, 1, -1)
  check(b.player.x === 733 && b.player.y === 27, 'arena bounds')
  for (let i = 0; i < 1000; i++) b.step(dt)
  check(b.status === 'won' && r.kills > 20 && r.coins > 10, 'survival and wave payout')
  check(r.level > 1 && r.xp < r.next, 'level thresholds')
  check(b.events.filter(e => e.type === 'level').length === r.level - 1, 'one event per level')
  const settled = [r.coins, r.kills, b.time].join()
  b.step(dt, -1, 1)
  check([r.coins, r.kills, b.time].join() === settled, 'wave pays only once')
}

{
  const r = newRun(), b = createBattle(r, seeded(5))
  const { x, y } = b.player
  b.drops.push({ type: 'coin', value: 1, x: x + 65, y }, { type: 'heal', value: 4, x, y })
  for (let i = 0; i < 12; i++) b.step(dt)
  check(r.coins === 1 && b.drops.length === 1, 'full health preserves healing drops')
  r.hp -= 2
  b.step(dt)
  check(r.hp === r.maxHp && !b.drops.length, 'healing clamps to max health')
  r.hp = 1
  b.hostile.push({ x, y, vx: 0, vy: 0, r: 4, damage: 4, life: 1 })
  b.step(dt)
  check(r.hp === 0 && b.status === 'lost', 'fatal projectile')
  b.step(dt, 1, 1)
  check(b.player.x === x && b.player.y === y, 'loss freezes play')
}

{
  // One shot through two stationary targets distinguishes piercing and splash from a single hit.
  for (const type of types) {
    const r = newRun()
    r.guns = [{ type, level: 1 }]
    r.crit = 0
    const b = createBattle(r, seeded(2))
    b.enemies.length = 2
    b.enemies.forEach((e, i) => Object.assign(e, {
      x: b.guns[0].x + 72 + i * 40, y: b.guns[0].y, speed: 0, hp: 100, maxHp: 100
    }))
    for (let i = 0; i < 40; i++) {
      b.step(dt)
      if (b.guns[0].kick) b.guns[0].cooldown = 1
    }
    const [a, z] = b.enemies
    check(a.hp < 100, type + ' auto-aim')
    const multi = ['rifle', 'frost', 'ember'].includes(type)
    check((z.hp < 100) === multi, type + ' secondary damage')
    if (type === 'frost') check(a.slow > 0 && z.slow > 0, 'frost slows both targets')
    if (type === 'ember') check(b.events.some(e => e.type === 'boom'), 'blast feedback')
    if (type === 'rifle') check(a.hp === 83 && z.hp === 83, 'one hit per target')
  }
}

for (const wave of [4, 8]) {
  const r = newRun()
  r.wave = wave
  r.hp = r.maxHp = 1000
  r.guns = [{ type: 'rifle', level: 4 }]
  const b = createBattle(r, seeded(wave))
  b.guns[0].cooldown = 100
  let cast = false, warned = false, charge = false
  for (let i = 0; i < 60 * (b.duration + 1); i++) {
    b.step(dt)
    if (!b.boss) continue
    if (b.boss.cast > 0) cast = true
    if (b.boss.warn > 0) warned = true
    if (b.boss.dash > 0 && warned) charge = true
  }
  check(cast && charge, 'boss casts and telegraphs charges')
  check(b.status === 'active' && b.boss, 'overtime while boss lives')
  r.damage = 1000
  r.rate = 10
  b.guns[0].cooldown = 0
  for (let i = 0; i < 600; i++) b.step(dt)
  check(b.status === 'won' && !b.boss, 'overtime ends on boss defeat')
}
console.log('Battle checks passed')
