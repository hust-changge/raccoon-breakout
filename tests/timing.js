// Measure draw API calls (not frame rate) while replaying the same inputs at several refresh rates.
'use strict'
const assert = require('node:assert/strict')
const { start } = require('../js/app')
const { createBattle } = require('../js/battle')
const noop = () => {}

function trial(hz, cache, simple=false) {
  let seed = 3053, calls = 0, frame, writes = 0, layers = 0, now = 0
  const random = Math.random
  Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const queue = []
  function count() { calls++ }
  function surface(width,height) {
    const ctx = new Proxy({createLinearGradient() { count(); return {addColorStop:count} }},
      {get(target,key) { return key in target ? target[key] : count }})
    return {width,height,getContext:()=>ctx}
  }
  const host = {
    canvas:surface(390,844),size:()=>({w:390,h:844,ratio:2}),still:true,
    layer:cache ? (w,h)=>{layers++;return surface(w,h)} : null,
    image:()=>({width:768,height:768,set src(value) { queue.push(()=>this.onload()) }}),
    read:()=>({muted:true,simple}),write() { writes++ },frame:fn=>{frame=fn},
    sound:noop,silence:noop,music:noop
  }
  try {
    const game=start(host), g=game.state
    queue.forEach(done=>done())
    frame(0)
    game.key('Enter',true)
    // A dense wave; keep XP and health from opening a popup during the sample.
    Object.assign(g.run,{ wave:7, hp:120, maxHp:120, next:9999, damage:1.4,
      guns:['pistol','pistol','gatling','ember','shotgun','rifle'].map(type=>({type,level:3,cost:79,base:16})) })
    g.battle=createBattle(g.run)
    calls=0
    for (const key of ['w','d','s','a','w','a']) {
      game.key(key,true)
      for(let i=0;i<hz;i++)frame(now+=1000/hz)
      game.key(key,false)
    }
    assert.equal(g.mode,'battle')
    assert.ok(Math.abs(g.battle.time-6)<1e-8)
    assert.ok(g.battle.events.length===0 && g.run.kills>0)
    assert.equal(writes,1,'no writes during steady combat')
    assert.equal(layers,cache?2:0)
    const drawCalls=calls
    game.key(' ',true)
    frame(now+=1000/hz)
    const afterPause=calls
    for(let i=0;i<hz;i++)frame(now+=1000/hz)
    assert.equal(calls,afterPause,'the pause panel is static')
    return { drawCalls, state:JSON.stringify([g.run,g.battle.snapshot()]) }
  } finally {
    Math.random=random
  }
}
const direct=trial(60,false)
for (const hz of [30,60,90,120]) {
  const cached=trial(hz,true)
  assert.equal(cached.state===direct.state,true,'combat diverged at '+hz+' Hz')
  if (hz===60) {
    const savings=(1-cached.drawCalls/direct.drawCalls)*100
    assert.ok(savings>0)
    console.log('60 Hz sample: '+direct.drawCalls+' direct vs '+cached.drawCalls+' cached Canvas calls ('+savings.toFixed(1)+'% fewer)')
    const compact=trial(60,true,true)
    assert.equal(compact.state===cached.state,true,'effects must not affect combat')
    assert.ok(compact.drawCalls<cached.drawCalls)
    console.log('Simple effects: '+compact.drawCalls+' calls ('+((1-compact.drawCalls/cached.drawCalls)*100).toFixed(1)+'% fewer than full effects)')
  }
}
console.log('Timing and state identical at 30/60/90/120 Hz')
