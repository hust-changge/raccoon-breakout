'use strict'
const assert = require('node:assert/strict')
const { newRun, types, openShop, masterCost, firepower, records, finish } = require('../js/model')
const { createBattle } = require('../js/battle')
const { plan } = require('../js/waves')
const { pack, valid } = require('../js/progress')
const clone = data => JSON.parse(JSON.stringify(data))
const dt = 1/60
const rng = () => .5

function night(wave=9) {
  const r = newRun()
  Object.assign(r,{ wave, credited:1111, kills:1111, hp:60, maxHp:60, coins:600 })
  return r
}
function checkpoint(run,battle,mode='battle',shop) {
  const data = clone(pack({run,battle,mode,shop,facing:1}))
  assert.ok(valid(data), 'restore '+mode+' at wave '+run.wave)
  return data
}

// Exercise real shots against a fixed line of targets, including a fifth tracer.
function fire(type, positions, rounds=0) {
  const run=newRun()
  run.crit=0
  run.guns=[{type,level:4,master:true,base:16,cost:231}]
  const b=createBattle(run,rng), g=b.guns[0]
  Object.assign(g,{rounds,cooldown:0})
  b.enemies.length=positions.length
  b.enemies.forEach((e,i)=>{
    const [dx,dy,hp=500]=positions[i]
    Object.assign(e,{type:'cactus',r:10,speed:0,hp,maxHp:hp,x:g.x+dx,y:g.y+dy,cooldown:2})
  })
  b.step(dt)
  const shots=b.bullets.length
  g.cooldown=5
  for(let i=0;i<32;i++) b.step(dt)
  return {b,run,shots,damage:b.enemies.map(e=>e.maxHp-e.hp)}
}
{
  const line = [[66,0],[108,0],[150,0],[190,0]]
  assert.deepEqual(fire('pistol',line).damage,[13,13,0,0])
  assert.equal(fire('shotgun',line).shots,8)
  assert.deepEqual(fire('rifle',line).damage,[73,36,36,36])
  assert.deepEqual(fire('gatling',line,3).damage,[9,0,0,0])
  assert.deepEqual(fire('gatling',line,4).damage,[26,26,26,0])
  const ice=fire('frost',[[66,0],[66,59],[66,100]])
  assert.deepEqual(ice.damage,[19,11,0])
  assert.ok(ice.b.enemies[1].slow>0 && !ice.b.enemies[2].slow)
  assert.equal(ice.b.events.filter(e=>e.type==='ice').length,1)
  const blast=fire('ember',[[66,0],[66,89],[66,113]])
  assert.deepEqual(blast.damage,[33,33,0])
  const kill=fire('rifle',[[66,0,1]])
  assert.equal(kill.run.damageLog.rifle,1)
  assert.equal(kill.run.kills,1)
}
{
  const r=night(22), s=openShop(r,rng)
  assert.ok(!s.master(0))
  r.guns=types.map(type=>({type,level:4,cost:133,base:16}))
  r.coins=masterCost-1
  assert.ok(!s.master(0))
  r.coins++
  assert.ok(s.master(0))
  assert.equal(r.coins,0)
  r.coins=1000
  assert.ok(!s.master(0) && s.trade(0,0))
  assert.equal(r.guns[0].master,true)
  assert.equal(r.guns[0].type,'ember')
  assert.equal(r.guns[0].cost,297)
  assert.ok(firepower(r,r.guns[0]).damage>33)
  const b=createBattle(r,rng)
  b.status='won'
  const data=checkpoint(r,b,'shop',s)
  data.run.guns[0].level=3
  assert.ok(!valid(data))
}

{
  const stats=records(), r=night(8)
  delete r.credited
  const b=createBattle(r,rng)
  b.status='won'
  finish(stats,r,true)
  const data=checkpoint(r,b,'win')
  assert.equal(data.run.credited,r.kills)
  const shop=openShop(r,rng)
  assert.ok(shop.supply(1))
  assert.ok(!shop.supply(2))
  const saved=checkpoint(r,b,'shop',shop)
  const resumed=openShop(saved.run,rng,saved.shop)
  assert.ok(!resumed.supply(0))
  assert.equal(saved.run.coins,455)
  r.wave=9
  r.kills+=120
  finish(stats,r,false)
  finish(stats,r,false)
  r.wave++
  r.kills+=75
  finish(stats,r,false)
  assert.deepEqual([stats.games,stats.wins,stats.kills,stats.bestKills,stats.bestWave],[1,1,r.kills,r.kills,10])
  openShop(r,rng)
  assert.ok(!r.supply)
  const first=newRun(), early=openShop(first,rng)
  first.coins=500
  assert.ok(!early.supply(1))
}
{
  const r=night()
  r.supply='revive'
  r.hp=1
  const b=createBattle(r,rng)
  function fatal(battle) {
    const {x,y}=battle.player
    battle.player.invuln=0
    battle.hostile.push({x,y,r:4,life:1,damage:100,vx:0,vy:0})
    battle.step(dt)
  }
  fatal(b)
  assert.equal(r.hp,24)
  const save=checkpoint(r,b)
  const invalid=clone(save)
  invalid.run.credited=invalid.run.kills+1
  assert.ok(!valid(invalid))
  const copy=createBattle(save.run,rng,save.battle)
  fatal(copy)
  assert.equal(copy.status,'lost')
}
// A previous-version checkpoint has no mastery counters, field supplies or damage log.
// Load while bullets are already in flight and compare subsequent combat against a new save.
{
  const run=newRun('gatling')
  run.wave=7
  const b=createBattle(run,rng)
  for (let i=0;i<9;i++) b.step(dt)
  const old=checkpoint(run,b)
  delete old.run.damageLog
  delete old.battle.field.nextSupply
  delete old.battle.field.revived
  for(const gun of old.battle.guns) { delete gun.rounds; delete gun.master }
  for(const shot of old.battle.bullets) { delete shot.tracer; delete shot.master }
  assert.ok(valid(old) && old.battle.bullets.length)
  const copy=createBattle(old.run,rng,old.battle)
  for(let i=0;i<90;i++){ copy.step(dt); b.step(dt) }
  assert.deepEqual(old.run,run)
  assert.deepEqual(copy.enemies,b.enemies)
  assert.ok(Object.keys(old.run.damageLog).length)
  checkpoint(old.run,copy)
  assert.equal(records({games:2,wins:1}).simple,false)
}
// The fifth round still pierces after closing and reopening the game.
{
  const run=night()
  run.guns=[{type:'gatling',level:4,master:true,base:16,cost:231}]
  const b=createBattle(run,rng)
  Object.assign(b.guns[0],{rounds:4,cooldown:.01})
  const save=checkpoint(run,b)
  const copy=createBattle(save.run,rng,save.battle)
  copy.step(dt)
  assert.equal(copy.guns[0].rounds,5)
  assert.ok(copy.bullets.some(shot=>shot.tracer))
}
{
  const r=night()
  r.supply='pulse'
  const b=createBattle(r,rng)
  b.time=5.999
  b.field.nextBomb=9
  b.field.blasts.push({x:380,y:520,time:.01,duration:1,r:44})
  b.hostile.push({x:380,y:520,r:8,vx:0,vy:0,life:2,damage:20})
  b.step(dt)
  assert.equal(r.hp,60)
  assert.equal(b.hostile.length+b.field.blasts.length,0)
  assert.equal(b.field.nextSupply,12)
  r.supply='burst'
  const burst=createBattle(r,rng)
  burst.step(dt)
  assert.ok(burst.field.frenzy>2.9)
  assert.equal(burst.field.nextSupply,8)
}

for (const wave of [9,10,11,14,38]) {
  const r=night(wave), b=createBattle(r,rng)
  const stage=plan(wave)
  assert.equal(b.duration,32)
  r.hp=r.maxHp=2000
  for (const gun of b.guns) gun.cooldown=100
  if (!stage.boss) assert.ok(b.enemies.some(e=>e.type===stage.night.icon))
  let saw=false
  for (let i=0;i<60*36;i++) {
    b.step(dt)
    if (b.hostile.some(p=>p.type==='ghost') && wave===9) saw=true
    if (b.enemies.some(e=>e.type==='shell'&&e.dash>0) && wave===10) saw=true
    if (stage.boss && b.boss && b.field.blasts.some(p=>p.r===71)) saw=true
    if (saw) break
  }
  assert.ok(saw,'night pattern '+wave)
  const save=checkpoint(r,b)
  const copy=createBattle(save.run,rng,save.battle)
  for(let i=0;i<110;i++) { b.step(dt,.8,.4); copy.step(dt,.8,.4) }
  assert.deepEqual(clone(copy.snapshot()),clone(b.snapshot()))
  assert.deepEqual(save.run,r)
  if (stage.boss) {
    b.time=b.duration
    b.step(dt)
    assert.equal(b.status,'active')
    assert.equal(b.bossSprite,'bull')
  }
}
console.log('Masteries, night waves, supplies, score settlement and recovery passed')
