// Checkpoint only at user interactions, wave boundaries and interruptions.
// Save active timers and pending choices, never inputs, closures, audio, or cosmetic particles.
;(function () {
  'use strict'
  const { types, badges, byIcon, supplies } = require('./model.js')
  const mobs = ['boss','snake','scorpion','bat','brute','cactus','ghost','shell']
  const point = p => p && Number.isFinite(p.x) && Number.isFinite(p.y)
  const list = (value,max,check) => Array.isArray(value) && value.length <= max && value.every(check)
  const integer = (x,lo,hi) => Number.isInteger(x) && x>=lo && x<=hi
  const gear = gun => gun && types.includes(gun.type) && integer(gun.level,1,4)
    && (gun.master==null || gun.master===false || (gun.master===true && gun.level===4))
  const purchase = gun => gear(gun) && integer(gun.base,1,100) && integer(gun.cost,gun.base,300)
  function pack(g) {
    const shop = ['shop','exchange','gun'].includes(g.mode)
    const data = {
      version:1, run:g.run, mode:shop ? 'shop' : ['level','win'].includes(g.mode) ? g.mode : 'battle',
      battle:g.battle.snapshot(), facing:g.facing, moved:g.hasMoved
    }
    if (shop) data.shop = { offers:g.shop.offers, refresh:g.shop.refresh, patched:g.shop.patched }
    if (data.mode==='level') {
      data.choices = g.choices.map(item => item[0])
      data.pending = g.pending
    }
    return data
  }

  function valid(data) {
    if (!data || data.version!==1 || !['shop','battle','level','win'].includes(data.mode)) return false
    const {run:r,battle:b,shop:s} = data
    if (!r || !b || !integer(r.wave,1,999999) || !integer(r.hp,1,r.maxHp) || !integer(r.maxHp,1,1000000)) return false
    if (!['speed','damage','rate','crit','magnet','armor','coins','kills','xp','next','level','fangs','powder','sparks']
      .every(k => Number.isFinite(r[k]) && r[k] >= 0) || !r.next || !r.rate || !r.speed) return false
    if (!list(r.guns,6,purchase) || !r.guns.length || !list(r.badges,3,id => badges.some(u=>u[0]===id))) return false
    const settled = r.wave>8 || r.wave===8 && ['win','shop'].includes(data.mode)
    if (settled ? !integer(r.credited,0,r.kills) : r.credited!=null) return false
    if (settled && (data.mode==='win'||data.mode==='shop') && r.credited!==r.kills) return false
    if (r.supply!=null && (!settled || !supplies.some(s=>s.id===r.supply))) return false
    if (r.damageLog!=null && (typeof r.damageLog!=='object' || Array.isArray(r.damageLog) ||
        Object.keys(r.damageLog).some(k=>(k!=='badge'&&!types.includes(k))||!integer(r.damageLog[k],0,Number.MAX_SAFE_INTEGER)))) return false
    if (!point(b.player) || !Number.isFinite(b.time) || !Number.isFinite(b.nextPack) ||
        !Number.isFinite(b.packAngle) || !Number.isFinite(b.id) || !Number.isFinite(b.nextDust)) return false
    if (!list(b.guns,6,x=>point(x)&&gear(x)) || !b.guns.length || !list(b.enemies,80,x=>point(x)&&mobs.includes(x.type))) return false
    if (!list(b.hostile,512,point) || !list(b.bullets,512,x=>point(x)&&types.includes(x.type)) ||
        !list(b.drops,1024,x=>point(x)&&['coin','heal'].includes(x.type))) return false
    const f=b.field
    if (!f || !['charges','blasts','blades','fire'].every(key=>list(f[key],64,point)) || f.chest && !point(f.chest)) return false
    if (r.supply && (!Number.isFinite(f.nextSupply) || typeof f.revived!=='boolean')) return false
    if (![0,2].includes(f.blades.length) || !['shield','nextBomb','chestAt','frenzy'].every(key=>Number.isFinite(f[key]))) return false
    if (data.mode==='win') return b.status==='won' && r.wave===8
    if (data.mode==='shop') {
      return b.status==='won' && s && list(s.offers,3,x=>x===null||purchase(x))
        && s.offers.length===3 && integer(s.refresh,5,10000)
    }
    if (data.mode==='level') {
      return ['active','won'].includes(b.status) && list(data.choices,3,byIcon)
        && data.choices.length===3 && integer(data.pending,0,10)
    }
    return b.status==='active'
  }
  module.exports = {pack,valid}
})()
