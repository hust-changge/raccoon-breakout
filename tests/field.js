'use strict'
const assert = require('node:assert/strict')
const { newRun, rollUpgrades, openShop, badgeLevels } = require('../js/model')
const { createBattle } = require('../js/battle')
const { createField } = require('../js/field')
const { valid, pack } = require('../js/progress')
const clone = obj => JSON.parse(JSON.stringify(obj))
const dt = 1/60
function scenario(badges=[]) {
  const r=newRun()
  r.badges=badges
  r.hp=21
  const state={player:{x:320,y:400},time:0,duration:20, enemies:[], events:[]}
  const hit = (enemy,shot) => { enemy.hp-=shot.damage }
  const harm = n => { r.hp-=n }
  const effects = createField(state,r,hit,harm)
  function tick(n=1) {
    while(n-->0) { state.time+=dt; effects.step(dt) }
  }
  const enemy = (dx,dy=0)=>{
    const mob={x:320+dx,y:400+dy,hp:100,r:10}
    state.enemies.push(mob)
    return mob
  }
  return {r,state,fx:state.field,effects,tick,enemy}
}
{
  const r=newRun()
  for (const n of badgeLevels) {
    const options=rollUpgrades(r,()=>0,n)
    assert.equal(new Set(options.map(item=>item[0])).size,3)
    assert.ok(options.every(item=>!r.badges.includes(item[0])))
    options[0][3](r)
  }
  assert.equal(r.badges.length,3)
}
{
  const {tick,fx,r,state}=scenario()
  tick(225)
  assert.equal(fx.blasts.length,1)
  assert.equal(r.hp,21)
  const x=state.player.x
  state.player.x+=60
  assert.equal(fx.blasts[0].x,x)
  tick(90)
  assert.equal(r.hp,21)
  assert.equal(fx.blasts.length,0)
  tick(62)
  assert.ok(fx.chest)
  state.player.x=fx.chest.x
  state.player.y=fx.chest.y
  tick()
  assert.equal(fx.frenzy,4)
  assert.equal(r.coins,7)
  assert.equal(fx.chest,null)
  tick(250)
  assert.equal(fx.frenzy,0)
  assert.equal(r.coins,7)
}
{
  const {tick,fx,r}=scenario()
  tick(375)
  assert.equal(r.hp,16)
  assert.ok(fx.chest)
  tick(490)
  assert.equal(fx.chest,null)
  assert.equal(r.coins,0)
}
{
  const {effects,enemy,state}=scenario(['arc'])
  const origin=enemy(10), first=enemy(80), second=enemy(209), tooFar=enemy(-200)
  for(let i=0;i<4;i++)effects.onHit(origin)
  assert.equal(first.hp,100)
  effects.onHit(origin)
  assert.ok(first.hp<100 && second.hp<100)
  assert.equal(origin.hp,100)
  assert.equal(tooFar.hp,100)
  assert.equal(state.events.filter(e=>e.type==='zap').length,2)
}
{
  const {tick,fx,enemy}=scenario(['spur'])
  const nearby=enemy(65), far=enemy(150)
  tick()
  assert.ok(nearby.hp<100)
  const hp=nearby.hp
  tick()
  assert.equal(nearby.hp,hp)
  assert.equal(far.hp,100)
  assert.equal(fx.blades.length,2)
}
{
  const {tick,fx,enemy,state}=scenario(['blaze'])
  state.player.moving=true
  const mob=enemy(0)
  tick()
  assert.equal(fx.fire.length,1)
  state.player.moving=false
  state.player.x+=90
  const hp=mob.hp
  tick(100)
  assert.equal(fx.fire.length,0)
  assert.ok(mob.hp<hp && hp<100)
}
{
  const {effects,tick,r}=scenario(['charm','fang'])
  assert.equal(effects.block(),true)
  assert.equal(effects.block(),false)
  tick(605)
  assert.equal(effects.block(),true)
  r.hp=29
  for(let i=0;i<19;i++)effects.onKill()
  assert.equal(r.hp,29)
  effects.onKill()
  assert.equal(r.hp,30)
  assert.equal(r.fangs,0)
}
{
  const {effects,tick,enemy,r,fx}=scenario(['tnt'])
  effects.onGold(9)
  tick()
  assert.equal(r.powder,9)
  const a=enemy(80), b=enemy(120), far=enemy(215)
  tick()
  assert.equal(fx.charges.length,1)
  assert.equal(r.powder,1)
  tick(20)
  assert.ok(a.hp<100 && b.hp<100 && far.hp===100)
}
{
  // Snapshot while the wave-four scorpion fires and the arena contains live effects.
  const r=newRun('frost')
  r.wave=4; r.hp=r.maxHp=400; r.badges=['spur','blaze','charm']
  const b=createBattle(r,()=>.47)
  for(let i=0;i<1100;i++){
    b.step(dt,Math.cos(b.time),Math.sin(b.time))
    if(b.boss && b.field.blasts.length===3)break
  }
  assert.equal(b.bossSprite,'king')
  assert.ok(b.boss && b.field.blasts.length===3)
  const data=clone(pack({battle:b,run:r,mode:'pause',facing:1,moved:true}))
  assert.ok(valid(data))
  const copy=createBattle(data.run,()=>.47,data.battle)
  assert.ok(copy.enemies.includes(copy.boss))
  assert.deepEqual(clone(copy.snapshot()),clone(b.snapshot()))
  for(let i=0;i<150;i++){
    b.step(dt,.2,.3); copy.step(dt,.2,.3)
  }
  assert.deepEqual(clone(copy.snapshot()),clone(b.snapshot()))
  assert.deepEqual(r,data.run)
  data.run.guns[0].type='unknown'
  assert.equal(valid(data),false)
  assert.equal(valid({version:1}),false)
}
{
  const r=newRun('rifle')
  r.hp=8
  r.coins=140
  const b=createBattle(r,()=>.4)
  b.status='won'
  const s=openShop(r,()=>.4)
  s.buy(1)
  const before=r.hp
  const data=clone(pack({battle:b,run:r,mode:'gun',shop:s}))
  assert.ok(valid(data))
  const restored=openShop(data.run,()=>.4,data.shop)
  assert.equal(before,data.run.hp)
  assert.ok(!restored.buy(1))
  assert.equal(data.run.coins,r.coins)
}
console.log('Badges, danger warnings, chest and mid-wave recovery passed')
