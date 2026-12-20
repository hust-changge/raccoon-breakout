// Only plain state lives on b.field so a mid-wave checkpoint can restore every timer.
;(function () {
  'use strict'
  const sq = x => x*x
  const distance2 = (a,b) => sq(a.x-b.x)+sq(a.y-b.y)
  function createField(b,run,hit,hurt) {
    const { player, enemies, events } = b
    const wave = run.wave
    const f = b.field = {
      shield:0, blades:[], fire:[], blasts:[], charges:[], frenzy:0,
      chest:null, chestAt:6.2, nextBomb:3.6,
      nextSupply:run.supply==='pulse'?6:0, revived:false
    }
    const has = id => run.badges.includes(id)
    function recover(n) {
      const value = Math.min(n,run.maxHp-run.hp)
      if (value > 0) {
        run.hp += value
        events.push({type:'heal',x:player.x,y:player.y,value})
      }
    }
    function block() {
      if (!has('charm') || f.shield > 0) return false
      f.shield = 10
      events.push({type:'block',x:player.x,y:player.y})
      return true
    }
    function onKill() {
      if (has('fang') && ++run.fangs >= 20) {
        run.fangs = 0
        recover(2)
      }
    }
    function onGold(value) { if (has('tnt')) run.powder += value }

    function supplies() {
      if (b.time < f.nextSupply) return
      if (run.supply==='burst') {
        f.frenzy = Math.max(f.frenzy,3)
        f.nextSupply += 8
      } else if (run.supply==='pulse') {
        b.hostile.length = 0
        f.blasts.length = 0
        f.nextSupply += 6
        events.push({type:'pulse',x:player.x,y:player.y})
      }
    }

    function nearest(source, range, skip) {
      let best = null, score = sq(range)
      for (const e of enemies) {
        if (e.hp <= 0 || e === source || e === skip) continue
        const d = distance2(e,source)
        if (d < score) { best=e; score=d }
      }
      return best
    }
    function strike(e,power) {
      hit(e,{ type:'badge', damage:(power+Math.min(wave,16)*1.6)*run.damage })
    }
    function onHit(source) {
      if (!has('arc') || ++run.sparks < 5) return
      const first = nearest(source,157)
      if (!first) { run.sparks = 4; return }
      run.sparks = 0
      const second = nearest(first,157,source)
      events.push({ type:'zap', x:source.x, y:source.y, tx:first.x, ty:first.y })
      strike(first,6)
      if (second) {
        events.push({ type:'zap', x:first.x, y:first.y, tx:second.x, ty:second.y })
        strike(second,6)
      }
    }
    function blades() {
      const a = b.time*4.2
      if (!f.blades.length) f.blades.push({}, {})
      const x = Math.cos(a)*65, y = Math.sin(a)*65
      f.blades[0].x = player.x+x; f.blades[0].y = player.y+y
      f.blades[1].x = player.x-x; f.blades[1].y = player.y-y
      for (const e of enemies) {
        if (e.hp <= 0 || e.cutUntil > b.time) continue
        if (distance2(e,f.blades[0]) < sq(e.r+12) || distance2(e,f.blades[1]) < sq(e.r+12)) {
          e.cutUntil = b.time+.32
          strike(e,8)
        }
      }
    }
    function trail(dt) {
      const fire = f.fire
      if (player.moving && (!fire.length || distance2(fire[fire.length-1],player) >= 18*18)) {
        fire.push({x:player.x,y:player.y,life:1.5})
      }
      for (const p of fire) p.life -= dt
      while (fire.length && fire[0].life<=0) fire.shift()
      for (const e of enemies) {
        if (e.hp <= 0 || e.burnUntil > b.time) continue
        for (const p of fire) {
          if (distance2(p,e) > sq(e.r+15)) continue
          e.burnUntil = b.time+.3
          strike(e,3)
          break
        }
      }
    }
    function dynamite(dt) {
      if (run.powder >= 8) {
        const target = nearest(player,310)
        if (target) {
          run.powder -= 8
          f.charges.push({ x:player.x, y:player.y, tx:target.x, ty:target.y, life:.24 })
        }
      }
      for (let i=f.charges.length-1;i>=0;i--) {
        const v = f.charges[i]
        v.life -= dt
        if (v.life>0) continue
        f.charges.splice(i,1)
        const pos = {x:v.tx,y:v.ty}
        events.push({type:'boom',x:pos.x,y:pos.y,value:87})
        for (const e of enemies) if (e.hp>0 && distance2(e,pos)<sq(e.r+87)) strike(e,21)
      }
    }
    // Hostile explosives always telegraph their fixed landing point, even during boss volleys.
    function bomb(x,y,delay,radius) {
      f.blasts.push({x,y,r:radius,time:delay,duration:delay})
    }
    function barrage() {
      const angle = Math.atan2(520-player.y,380-player.x)
      bomb(player.x,player.y,1.18,48)
      for (const side of [-1,1]) {
        const a = angle+side*1.06
        bomb(player.x+Math.cos(a)*96,player.y+Math.sin(a)*96,1.42,40)
      }
    }
    // Keep the impact warning at the clamped landing point, including near walls.
    function slam(e) {
      const x = Math.max(27,Math.min(733,e.x+Math.cos(e.angle)*e.range))
      const y = Math.max(27,Math.min(1013,e.y+Math.sin(e.angle)*e.range))
      bomb(x,y,e.dash+.56,71)
      if (e.hp < e.maxHp*.5) {
        for (const side of [-1,1]) {
          bomb(x+Math.sin(e.angle)*side*97,y-Math.cos(e.angle)*side*97,e.dash+.97,45)
        }
      }
    }
    function hazards(dt) {
      if (b.time >= f.nextBomb && b.time < b.duration-2 && !b.boss) {
        bomb(player.x,player.y,wave===1 ? 1.45 : 1.22,44)
        f.nextBomb = b.time + Math.max(3.6,9-wave*.43)
      }
      for (let i=f.blasts.length-1;i>=0;i--) {
        const p = f.blasts[i]
        if ((p.time-=dt) > 0) continue
        if (distance2(p,player) < sq(p.r)) hurt(5+Math.min(12,Math.floor(wave/3)))
        events.push({type:'boom',x:p.x,y:p.y,value:p.r})
        f.blasts.splice(i,1)
      }
    }
    function treasure(dt) {
      f.frenzy = Math.max(0,f.frenzy-dt)
      if (f.chestAt && b.time >= f.chestAt) {
        const dx = player.x < 380 ? 105 : -105
        const dy = player.y < 520 ? 109 : -109
        f.chest = { x:player.x+dx, y:player.y+dy, life:8 }
        f.chestAt = 0
        events.push({type:'chest'})
      }
      if (!f.chest) return
      if (distance2(player,f.chest) <= sq(36)) {
        const value = 6+wave
        run.coins += value
        f.frenzy = 4
        events.push({type:'rush',x:f.chest.x,y:f.chest.y,value})
        f.chest = null
      } else if ((f.chest.life-=dt) <= 0) f.chest = null
    }
    function step(dt) {
      if (f.shield>0) f.shield = Math.max(0,f.shield-dt)
      if (run.supply) supplies()
      hazards(dt)
      if (run.hp<=0) return
      treasure(dt)
      if (has('spur')) blades()
      if (has('blaze')) trail(dt)
      if (has('tnt')) dynamite(dt)
    }
    return { step, onKill, onHit, block, onGold, barrage, slam }
  }
  module.exports = { createField }
})()
