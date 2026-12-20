;(function () {
  'use strict'
  const { weapons, firepower } = require('./model.js')
  const { plan } = require('./waves.js')
  const { createField } = require('./field.js')
  const TAU = Math.PI * 2
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi))
  const sq = x => x * x
  const dist2 = (a, b) => sq(b.x - a.x) + sq(b.y - a.y)
  const angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x)
  const creatures = {
    cactus:   { r: 13, hp: 10, speed: 53, damage: 4, value: 1 },
    scorpion: { r: 14, hp: 14, speed: 69, damage: 5, value: 1 },
    bat:      { r: 11, hp: 5,  speed: 101, damage: 3, value: 1 },
    brute:    { r: 21, hp: 33, speed: 40, damage: 7, value: 3 },
    snake:    { r: 14, hp: 16, speed: 60, damage: 4, value: 2 },
    ghost:    { r: 13, hp: 11, speed: 76, damage: 4, value: 2 },
    shell:    { r: 16, hp: 23, speed: 62, damage: 6, value: 2 },
    boss:     { r: 38, hp: 0,  speed: 67, damage: 9, value: 10 }
  }

  function createBattle(run, rng = Math.random, saved = null) {
    const wave = run.wave
    const stage = plan(wave), duration = stage.duration
    const damageLog = run.damageLog || (run.damageLog = {})
    const player = { x: 380, y: 520, r: 12, invuln: 0, moving: false }
    const enemies = [], bullets = [], hostile = [], drops = [], events = []
    const guns = run.guns.slice(0, 6).map((w, i) => ({
      type: w.type, level: w.level, master:!!w.master, rounds:0, x: player.x, y: player.y,
      angle: i % 2 ? 0 : Math.PI, kick: 0, cooldown: .08 + i * .13
    }))
    const b = {
      player, guns, enemies, bullets, hostile, drops, events, step, duration, snapshot,
      stage, bossName: stage.bossName, bossSprite: stage.boss || 'boss',
      time: 0, status: 'active', boss: null, bossAt: stage.boss ? duration / 2 : null
    }
    let id = 0, nextPack = .85, nextDust = 0, packAngle = rng() * TAU
    const field = createField(b,run,hit,hurt)

    function spawn(type, x, y) {
      const spec = creatures[type]
      const hp = type === 'boss' ? stage.bossHp : Math.round(spec.hp * stage.hp)
      const e = {
        type, id: ++id, x, y, vx: 0, vy: 0, r: spec.r, hp, maxHp: hp,
        speed: spec.speed * (1 + .07 * (stage.pace - 1)) * (.95 + .1 * rng()),
        damage: spec.damage + stage.damage, flash: 0, slow: 0,
        angle: 0, dash: 0, warn: 0, cast: 0, windup: type === 'boss' ? .83 : type==='shell' ? .68 : .56,
        range: 0, cooldown: type==='ghost' || type==='shell' ? .14+rng()*.42 : .6 + rng() * .6,
        volley: type !== 'scorpion' && type !== 'shell'
      }
      if (type === 'boss') b.boss = e
      enemies.push(e)
    }

    function enemyType() {
      let roll = rng()
      if (stage.night && roll < .32) {
        const ghosts = stage.night.icon==='ghost' ? .26 : stage.night.icon==='shell' ? .06 : .16
        return roll < ghosts ? 'ghost' : 'shell'
      }
      if (stage.night) roll = (roll-.32)/.68
      if (wave >= 3 && roll < .11) return 'brute'
      if (roll < (wave >= 3 ? .21 : wave === 2 ? .07 : 0)) return 'snake'
      if (roll < (wave >= 2 ? .39 : .035)) return 'scorpion'
      return roll < (wave === 1 ? .30 : .59) ? 'bat' : 'cactus'
    }

    function spawnNear(type, a) {
      // Near a wall, reflect a spawn into the arena instead of pinning it against the player.
      const radius = 221 + rng() * 76
      const dx = Math.cos(a) * radius, dy = Math.sin(a) * radius
      const x = player.x + dx, y = player.y + dy
      spawn(type, x < 48 || x > 712 ? player.x - dx : x, y < 48 || y > 992 ? player.y - dy : y)
    }

    function spawnPack() {
      const count = 2 + Math.floor(rng() * (wave < 3 ? 3 : 4))
      packAngle += 2.4 + rng() * .6
      for (let i = 0; i < count && enemies.length < 72; i++) {
        // Packs alternate with pincers so circling is not a universal escape.
        spawnNear(enemyType(), packAngle + i * .36 + (wave > 1 && i%2 && id%5 < 3 ? Math.PI : 0))
      }
      const pressure = .85 + .35 * b.time / duration
      const support = b.boss ? (stage.boss === 'boss' ? .72 : .56) : 1
      nextPack += count / (stage.rate * pressure * support)
    }

    function kill(e) {
      const value = creatures[e.type].value
      if (e === b.boss) b.boss = null
      events.push({ type: 'kill', x: e.x, y: e.y, enemy: e.type })
      drops.push({ type: 'coin', value: e.type === 'boss' ? 10 : 1, x: e.x, y: e.y })
      if (rng() < .033 || e.type === 'boss') {
        drops.push({ type: 'heal', value: 4, x: e.x + 8, y: e.y })
      }
      run.kills++
      field.onKill()
      run.xp += value
      while (run.xp >= run.next) {
        run.xp -= run.next
        run.next += 9
        run.level++
        events.push({ type: 'level', x: player.x, y: player.y, value: run.level })
      }
    }

    function hit(e, shot, multiplier = 1) {
      const crit = rng() < run.crit
      const value = Math.max(1, Math.round(shot.damage * multiplier * (crit ? 2 : 1)))
      // Only count damage actually removed. An overkill would inflate slow, hard-hitting guns.
      damageLog[shot.type] = (damageLog[shot.type] || 0) + Math.min(e.hp,value)
      e.hp -= value
      e.flash = .08
      if (shot.type === 'frost') e.slow = 1.65
      events.push({ type: 'hit', target: e.id, x: e.x, y: e.y, value, crit })
      if (e.hp <= 0) kill(e)
      if (shot.type !== 'badge') field.onHit(e)
    }

    function hurt(damage) {
      if (player.invuln > 0) return
      if (field.block()) { player.invuln = .68; return }
      const value = Math.max(1, Math.round(damage - run.armor))
      run.hp = Math.max(0, run.hp - value)
      player.invuln = .68
      events.push({ type: 'hurt', x: player.x, y: player.y, value })
      if (!run.hp && run.supply==='revive' && !b.field.revived) {
        run.hp = Math.ceil(run.maxHp*.4)
        b.field.revived = true
        player.invuln = 1.45
        events.push({type:'revive',x:player.x,y:player.y,value:run.hp})
      }
    }

    function updateDrops(dt) {
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i]
        if (d.type === 'heal' && run.hp === run.maxHp) continue
        const d2 = dist2(player, d)
        if (!d.pulled && d2 > sq(run.magnet)) continue
        d.pulled = true
        if (d2 > sq(player.r + 4)) {
          const ratio = Math.min(1, 385 * dt / Math.sqrt(d2))
          d.x += (player.x - d.x) * ratio
          d.y += (player.y - d.y) * ratio
          continue
        }
        if (d.type === 'coin') { run.coins += d.value; field.onGold(d.value) }
        else {
          d.value = Math.min(run.maxHp - run.hp, d.value)
          run.hp += d.value
        }
        events.push(d)
        drops.splice(i, 1)
      }
    }

    function fire(g, w, distance) {
      const length = Math.min(15, distance)
      const x = g.x + length * Math.cos(g.angle), y = g.y + length * Math.sin(g.angle)
      const power = firepower(run,g), count = power.pellets
      const tracer = g.master && g.type==='gatling' && ++g.rounds % 5 === 0
      for (let i = 0; i < count; i++) {
        const spread = g.type === 'gatling' ? (rng() - .5) * .17 : (i - (count - 1) / 2) * (count===8 ? .095 : .16)
        const a = g.angle + spread
        bullets.push({
          type: g.type, x, y, r: tracer ? 5 : w.r, vx: w.speed * Math.cos(a), vy: w.speed * Math.sin(a),
          life: w.range / w.speed, damage: power.damage * (tracer ? 3 : 1),
          master:g.master, tracer, pierced: (w.pierce || tracer) ? [] : null
        })
      }
      g.kick = 1
      g.cooldown = power.delay / (b.field.frenzy > 0 ? 1.6 : 1)
      events.push({ type: 'shot', gun: g.type, x, y, angle: g.angle })
    }

    function updateGuns(dt) {
      for (let i = 0; i < guns.length; i++) {
        const g = guns[i], w = weapons[g.type]
        const slot = i < 2 ? .06 : i < 4 ? -1.02 : 1.08
        const side = i % 2 ? 1 : -1
        const offset = guns.length > 2 ? 36 : 28
        g.x = player.x + side * offset * Math.cos(slot)
        g.y = player.y + offset * Math.sin(slot)
        g.kick = Math.max(0, g.kick - dt * 9)
        g.cooldown -= dt
        let target = null, nearest = sq(w.range)
        for (const e of enemies) {
          const d = dist2(g, e)
          if (e.hp > 0 && d < nearest) { nearest = d; target = e }
        }
        if (!target) {
          g.angle = side === 1 ? -.18 : Math.PI + .18
          continue
        }
        const distance = Math.sqrt(nearest)
        const lead = Math.max(0, distance - 15) / w.speed * .8
        g.angle = Math.atan2(target.y + target.vy * lead - g.y, target.x + target.vx * lead - g.x)
        if (g.cooldown <= 0) fire(g, w, distance)
      }
    }

    function impact(e, shot) {
      const special = shot.master && (!shot.pierced || !shot.pierced.length) && shot.type
      hit(e,shot,special==='rifle' ? 2 : 1)
      // Secondary hits do not ricochet again or trigger another nova.
      if (special==='pistol') {
        let target = null, nearest = sq(165)
        for (const other of enemies) {
          if (other===e || other.hp<=0) continue
          const d = dist2(e,other)
          if (d < nearest) { target=other; nearest=d }
        }
        if (target) {
          events.push({type:'bounce',x:e.x,y:e.y,tx:target.x,ty:target.y})
          hit(target,shot)
        }
      } else if (special==='frost') {
        events.push({type:'ice',x:e.x,y:e.y,value:76})
        for (const other of enemies) {
          if (other!==e && other.hp>0 && dist2(other,e)<sq(76+other.r)) hit(other,shot,.55)
        }
      }
    }

    function updateBullets(dt) {
      for (let i = bullets.length - 1; i >= 0; i--) {
        const shot = bullets[i]
        shot.x += shot.vx * dt
        shot.y += shot.vy * dt
        shot.life -= dt
        for (const e of enemies) {
          if (e.hp <= 0 || dist2(shot, e) > sq(shot.r + e.r)) continue
          if (shot.pierced && shot.pierced.indexOf(e.id) >= 0) continue
          if (shot.type !== 'ember') impact(e, shot)
          if (shot.pierced) {
            shot.pierced.push(e.id)
            if (shot.pierced.length < (shot.tracer ? 3 : weapons[shot.type].pierce)) continue
          }
          shot.life = 0
          break
        }
        if (shot.life > 0) continue
        if (shot.type === 'ember') {
          const radius = shot.master ? 94 : 67
          events.push({ type: 'boom', x: shot.x, y: shot.y, value: radius })
          for (const e of enemies) {
            if (e.hp > 0 && dist2(shot, e) < sq(radius + e.r)) hit(e, shot)
          }
        }
        bullets.splice(i, 1)
      }
      for (let i = enemies.length - 1; i >= 0; i--) {
        if (enemies[i].hp <= 0) enemies.splice(i, 1)
      }
    }

    function volley(e) {
      const boss = e.type === 'boss'
      const scorpion = boss && stage.boss === 'king', bull = boss && stage.boss==='bull'
      const ghost = e.type==='ghost'
      const furious = boss && e.hp < e.maxHp*.5
      if (scorpion) field.barrage()
      const count = boss ? (scorpion ? 7 : bull ? (furious ? 12 : 8) : furious ? 18 : 14) : ghost ? 1 : wave >= 6 ? 3 : 1
      const speed = boss ? 157 + stage.pace * 5 : ghost ? 161 : 136 + stage.pace * 6
      for (let i = 0; i < count; i++) {
        const a = e.angle + (boss && !scorpion ? TAU * i / count : .27 * (i - (count - 1) / 2))
        const pace = furious && i%2 ? speed*.74 : speed
        hostile.push({
          type: e.type, x: e.x, y: e.y, r: boss || ghost ? 7 : 5, vx: pace * Math.cos(a),
          vy: pace * Math.sin(a), damage: boss ? e.damage - 3 : e.damage, life: 2.85
        })
      }
    }

    function moveEnemy(e, dt) {
      e.flash = Math.max(0, e.flash - dt)
      e.slow = Math.max(0, e.slow - dt)
      e.cooldown -= dt
      const boss = e.type === 'boss'
      const bull = boss && stage.boss==='bull', shell = e.type==='shell', ghost = e.type==='ghost'
      const dashSpeed = bull ? 475 : boss ? 415 : shell ? 395 : 345
      const d = Math.sqrt(dist2(e, player))
      const oldX = e.x, oldY = e.y
      if (e.dash > 0) {
        const delta = Math.min(dt, e.dash) * dashSpeed
        e.x += Math.cos(e.angle) * delta
        e.y += Math.sin(e.angle) * delta
        e.dash = Math.max(0, e.dash - dt)
      } else if (e.warn > 0) {
        e.warn = Math.max(0, e.warn - dt)
        if (!e.warn) {
          e.dash = e.range / dashSpeed
          e.cooldown = boss ? (stage.boss==='king' ? 1.5 : 1.12) : shell ? 2.15 : 2.7
          if (bull) field.slam(e)
          if (boss) e.volley = true
        }
      } else if (e.cast > 0) {
        e.cast = Math.max(0, e.cast - dt)
        if (!e.cast) {
          volley(e)
          e.cooldown = boss ? (stage.boss==='king' ? 1.2 : .85) : 2.3
          if (boss) e.volley = false
        }
      } else if (e.cooldown <= 0 && d < (boss ? 305 : shell || ghost ? 268 : 222)
          && (boss || ghost || shell || e.type === 'snake' || e.type === 'scorpion')) {
        e.angle = angle(e, player)
        if (e.volley) e.cast = .55
        else {
          e.warn = e.windup
          e.range = Math.min(boss ? 320 : shell ? 292 : 218, d + 55)
        }
      } else {
        const wobble = e.type === 'bat' ? .67 : .19
        let a = angle(e, player) + wobble * Math.sin(4 * b.time + e.id)
        if (e.type === 'snake' || ghost) {
          a += (e.id % 2 ? 1 : -1) * clamp((216 - d) / 65, 0, 2) * Math.PI / 2
        }
        const delta = e.speed * (e.slow ? (boss ? .78 : .44) : 1) * dt
        e.x += Math.cos(a) * delta
        e.y += Math.sin(a) * delta
      }
      e.x = clamp(e.x, 27, 733)
      e.y = clamp(e.y, 27, 1013)
      e.vx = (e.x - oldX) / dt
      e.vy = (e.y - oldY) / dt
    }

    // Resolve both sides of a pair at once. Telegraphing enemies must stay at their marked origins.
    function separate(dt) {
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i]
        const fixed = e.dash || e.warn || e.cast || e === b.boss
        for (let j=i+1;j<enemies.length;j++) {
          const other = enemies[j], spacing = (e.r + other.r)*.95
          let dx = e.x-other.x
          if (Math.abs(dx) >= spacing) continue
          const dy = e.y-other.y, d2 = dx*dx+dy*dy
          if (d2 >= spacing*spacing) continue
          if (!d2) dx = .01
          const d = Math.sqrt(d2) || .01
          const force = 10 * dt * (spacing-d) / d
          if (!fixed) { e.x += dx*force; e.y += dy*force }
          if (!other.dash && !other.warn && !other.cast && other!==b.boss) {
            other.x -= dx*force; other.y -= dy*force
          }
        }
      }
    }
    function updateEnemies(dt) {
      separate(dt)
      for (const e of enemies) {
        moveEnemy(e, dt)
        if (dist2(e, player) < sq(e.r + player.r)) hurt(e.damage)
      }
      for (let i = hostile.length - 1; i >= 0; i--) {
        const shot = hostile[i]
        // Wisps only steer for the first 0.7 s, then commit to a straight path.
        if (shot.type==='ghost' && shot.life>2.15) {
          const heading = Math.atan2(shot.vy,shot.vx)
          const delta = angle(shot,player)-heading
          const a = heading+clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-dt*1.9,dt*1.9)
          shot.vx = Math.cos(a)*161
          shot.vy = Math.sin(a)*161
        }
        shot.x += dt * shot.vx
        shot.y += dt * shot.vy
        shot.life -= dt
        if (dist2(shot, player) < sq(player.r + shot.r)) {
          hurt(shot.damage)
          shot.life = 0
        }
        if (shot.life <= 0) hostile.splice(i, 1)
      }
    }

    function step(dt, dx = 0, dy = 0) {
      if (b.status !== 'active' || dt <= 0) return
      const previous = b.time
      b.time += dt
      const speed = run.speed / Math.max(1, Math.sqrt(dx * dx + dy * dy))
      player.x = clamp(player.x + dx * speed * dt, 27, 733)
      player.y = clamp(player.y + dy * speed * dt, 27, 1013)
      player.moving = !!(dx || dy)
      player.invuln = Math.max(0, player.invuln - dt)
      if (player.moving && b.time >= nextDust) {
        events.push({ type: 'dust', x: player.x, y: player.y + player.r })
        nextDust = b.time + .09
      }
      if (b.bossAt && previous < b.bossAt && b.time >= b.bossAt) {
        spawnNear('boss', player.y < 520 ? Math.PI / 2 : -Math.PI / 2)
      }
      if (b.time < duration - .65 && b.time >= nextPack) spawnPack()
      field.step(dt)
      if (run.hp <= 0) { b.status = 'lost'; return }
      updateGuns(dt)
      updateBullets(dt)
      updateEnemies(dt)
      if (run.hp <= 0) {
        b.status = 'lost'
        return
      }
      updateDrops(dt)
      if (b.time >= duration && !b.boss) {
        let leftover = 0
        for (const d of drops) if (d.type === 'coin') leftover += d.value
        run.coins += Math.ceil(leftover / 2)
        drops.length = 0
        b.status = 'won'
      }
    }

    function snapshot() {
      return { time:b.time,status:b.status,player,guns,enemies,bullets,hostile,drops,field:b.field,
        id,nextPack,nextDust,packAngle }
    }
    if (saved) {
      Object.assign(player,saved.player)
      Object.assign(b.field,saved.field)
      for (const [key,list] of Object.entries({guns,enemies,bullets,hostile,drops})) {
        list.length = 0
        list.push(...saved[key])
      }
      b.time = saved.time
      b.status = saved.status
      b.boss = enemies.find(e => e.type === 'boss') || null
      id = saved.id; nextPack = saved.nextPack; nextDust = saved.nextDust; packAngle = saved.packAngle
      return b
    }
    // The opening ring reads at a glance on a narrow screen.
    const opening = [[-122, -107], [130, -67], [16, 173], [-147, 112, 'bat'], [63, -216, 'scorpion'],
      [-74, 242],[-51,-171],[147,174]]
    if (stage.night && !stage.boss) {
      opening[0][2] = stage.night.icon
      opening[2][2] = stage.night.icon
    }
    for (const [x, y, type] of opening) spawn(type || enemyType(), player.x + x, player.y + y)
    updateGuns(0)
    return b
  }
  module.exports = { createBattle }
})()
