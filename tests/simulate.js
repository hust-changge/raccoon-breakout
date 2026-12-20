// Reproducible gameplay probe. Run with node tests/simulate.js [runs] [project root] [waves].
'use strict'
const root = process.argv[3] || '..'
const { newRun, rollUpgrades, openShop, types } = require(root + '/js/model')
const { createBattle } = require(root + '/js/battle')
const count = +process.argv[2] || 12
const limit = +process.argv[4] || 8

function rngFor(seed) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647
}
function drive(b, style) {
  if (style === 'idle') return [0,0]
  // A loose circle (no knowledge of enemy positions).
  const angle = b.time*1.05
  const x = 380+119*Math.sin(angle)-b.player.x, y = 520-119*Math.cos(angle)-b.player.y
  return [x/14,y/14]
}
function spend(r, rng) {
  const shop = openShop(r,rng)
  if (r.maxHp-r.hp >= 6) shop.patch()
  for (let i=0;i<3;i++) if (r.guns.length<6) shop.buy(i)
  for (let level=1;level<4;level++) {
    for (let i=r.guns.length-1;i>=0;i--) if (r.guns[i].level === level) shop.improve(i)
  }
  for (let i=r.guns.length-1;i>=0;i--) shop.master(i)
  if (r.wave>=8) shop.supply((r.wave-8)%3)
}
function simulate(index, style, rows) {
  const rng=rngFor(10723*(index+1))
  const r=newRun(types[index%types.length])
  for (;r.wave<=limit;r.wave++) {
    const row=rows[r.wave-1]
    const b=createBattle(r,rng)
    const before=r.kills
    let live=0, close=0, empty=0, samples=0, shots=0, hits=0
    row.started++
    row.guns+=r.guns.length
    while (b.status==='active' && b.time<60) {
      const [x,y]=drive(b,style)
      b.step(1/60,x,y)
      samples++
      const visible=b.enemies.filter(e=>Math.abs(e.x-b.player.x)<192&&Math.abs(e.y-b.player.y)<288)
      live+=visible.length
      if (!visible.length) empty++
      if (visible.some(e=>Math.hypot(e.x-b.player.x,e.y-b.player.y)<80)) close++
      for (const event of b.events) {
        if (event.type==='hurt') {row.hurts+=event.value; hits++}
        if (event.type==='level') {
          const options=rollUpgrades(r,rng,event.value)
          const priority={ammo:9,bolt:8,shield:7,target:6,heal:5,magnet:4,boot:3}
          if (style==='build') options.sort((a,b)=>(priority[b[0]]||8)-(priority[a[0]]||8))
          options[0][3](r)
        }
        if (event.type==='shot') shots++
      }
      b.events.length=0
    }
    row.withDamage+=hits ? 1 : 0
    row.visible+=live/samples
    row.empty+=100*empty/samples
    row.near+=100*close/samples
    row.shots+=shots/b.time
    row.kills+=r.kills-before
    row.coins+=r.coins
    row.level+=r.level
    if (b.status!=='won') break
    row.won++
    if (r.wave!==limit) spend(r,rng)
  }
}
for(const style of ['idle','circle','build']) {
  const rows=Array.from({length:limit},()=>({started:0,won:0,visible:0,empty:0,near:0,withDamage:0,hurts:0,shots:0,kills:0,level:0,guns:0,coins:0}))
  for(let i=0;i<count;i++)simulate(i,style,rows)
  console.log(style,' wave  pass     avgVisible  empty%  near%  hit%   dmg   shots/s   kills   level  guns  coins')
  rows.forEach((row,i)=>{
    const n=row.started
    if(!n) return
    const metrics=[row.visible,row.empty,row.near,row.withDamage*100,row.hurts,row.shots,row.kills,row.level,row.guns,row.coins]
    console.log('        '+(i+1)+'   '+(row.won+'/'+n).padEnd(7,' '),metrics.map(v=>(v/n).toFixed(1).padStart(6,' ')).join(' '))
  })
}
