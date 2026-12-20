'use strict'
// Run with Node. This checks the actual game entry and event binding, not pixel output.
const assert = require('node:assert/strict')
const { existsSync } = require('node:fs')
const { join } = require('node:path')
const { newRun, rollUpgrades, openShop, records, finish } = require('../js/model')
const progress = require('../js/progress')

{
  const r = newRun()
  r.hp = 13
  const shop = openShop(r, () => 0)
  assert.equal(r.hp, 19)
  assert.equal(new Set(shop.offers.map(g => g.type)).size, 3)
  assert.ok(!shop.buy(0) && !shop.patch() && !shop.improve(0) && !shop.reroll())
  assert.equal(r.coins, 0)
  r.coins = 500
  assert.ok(shop.patch() && !shop.patch())
  assert.equal(r.hp, 29)
  assert.equal(r.coins, 491)
  const gun = shop.offers[0]
  assert.ok(shop.buy(0) && !shop.buy(0))
  assert.equal(r.guns[2], gun)
  assert.equal(r.coins, 491 - gun.cost)
  assert.ok(shop.buy(1) && shop.buy(2) && shop.reroll() && shop.buy(0))
  assert.equal(shop.refresh, 8)
  assert.equal(r.guns.length, 6)
  const balance = r.coins
  assert.ok(!shop.buy(1))
  assert.equal(r.coins, balance)
  const merge = shop.quote(1,3)
  assert.equal(merge.price,18)
  assert.equal(merge.gun.level,2)
  assert.ok(merge.merge)
  r.coins=17
  assert.ok(!shop.trade(1,3))
  assert.equal(r.guns[3].level,1)
  assert.equal(r.coins,17)
  r.coins=balance
  for (let i = 1; i <= 3; i++) assert.ok(shop.improve(0))
  assert.ok(!shop.improve(0))
  assert.equal(r.guns[0].level, 4)
  assert.equal(r.coins, balance - 24 - 39 - 54)
  const replacement = shop.quote(2,0)
  assert.equal(replacement.gun.level,4)
  assert.equal(replacement.price,shop.offers[2].cost-8)
  assert.equal(replacement.gun.cost,replacement.gun.base+117)
  assert.ok(shop.trade(1,3))
  assert.ok(!shop.trade(1,3))
  assert.equal(r.guns[3].level,2)
  assert.ok(shop.trade(2,0))
  assert.deepEqual(r.guns[0],replacement.gun)
  assert.ok(shop.sell(0))
  assert.equal(r.coins, balance-117-merge.price-replacement.price+Math.floor(replacement.gun.cost/2))
  while (r.guns.length > 1) assert.ok(shop.sell(0))
  assert.ok(!shop.sell(0))
}

{
  const r = newRun()
  Object.assign(r, { speed: 205, armor: 3, magnet: 210, crit: .95 })
  const choices = rollUpgrades(r, () => 0)
  assert.deepEqual(choices.map(u => u[0]).sort(), ['ammo', 'bolt', 'heal'])
  choices.forEach(u => u[3](r))
  assert.ok(r.damage > 1 && r.rate > 1)
  assert.equal(r.hp, r.maxHp)
  const stats = records({ muted: true })
  finish(stats, { wave: 8, kills: 500 }, true)
  finish(stats, { wave: 2, kills: 29 }, false)
  assert.deepEqual(stats, { muted: true, simple:false, starter:'pistol', games: 2, wins: 1, bestWave: 8, kills: 529, bestKills: 500 })
  assert.equal(records({ starter: 'unknown' }).starter, 'pistol')
}
console.log('Shop, upgrades and records passed')

const events = {}, store = {}, played = [], loading = []
const info = { windowWidth: 390, windowHeight: 844, pixelRatio: 2, safeArea: { top: 44, bottom: 810 } }
const checkAsset = src => assert.ok(existsSync(join(__dirname, '..', src)), 'Missing asset ' + src)
const noop = () => {}
const ctx = new Proxy({
  createLinearGradient: () => ({ addColorStop: noop }),
  createRadialGradient: () => ({ addColorStop: noop }),
  measureText: text => ({ width: String(text).length * 12 })
}, { get: (target, key) => key in target ? target[key] : noop })
const canvas = { getContext: () => ctx }
let frame, now = 0, app
global.requestAnimationFrame = callback => { frame = callback }
global.wx = {
  createCanvas: () => canvas,
  getWindowInfo: () => info,
  getMenuButtonBoundingClientRect: () => ({ top: 52, bottom: 84 }),
  createImage: () => ({
    width: 768, height: 768,
    set src(file) { checkAsset(file); loading.push(() => this.onload()) }
  }),
  createInnerAudioContext: () => ({
    play() { checkAsset(this.src); played.push(this.src) },
    pause: noop, stop: noop, seek: noop, onError: noop
  }),
  getStorageSync: key => store[key],
  setStorageSync: (key, value) => { store[key] = JSON.parse(JSON.stringify(value)) }
}
for (const name of ['TouchStart','TouchMove','TouchEnd','TouchCancel','Hide','Show','WindowResize']) {
  wx['on' + name] = callback => { events[name] = callback }
}

// Capture the instance for assertions. Drive every action through the registered wx callbacks.
const moduleApp = require('../js/app')
const start = moduleApp.start
moduleApp.start = host => (app = start(host))
require('../game.js')
moduleApp.start = start
const g = app.state
function tick(n = 1) {
  for (let i = 0; i < n; i++) {
    const callback = frame
    frame = null
    callback(now += 1000 / 60)
  }
}
function touch(name, x, y, identifier=0) {
  const points = [{ identifier, clientX: x, clientY: y }]
  events['Touch' + name]({ touches: name === 'End' ? [] : points, changedTouches: points })
}
function tap(id) {
  tick(10)
  const b = g.hitboxes.find(b => b.id === id)
  assert.ok(b, g.mode + ' missing control ' + id)
  assert.ok(b.y >= info.safeArea.top && b.y <= info.safeArea.bottom, id + ' outside safe area')
  touch('Start', b.x, b.y)
  touch('End', b.x, b.y)
}

tick()
assert.equal(g.mode, 'loading')
loading.forEach(load => load())
tick()
assert.equal(g.mode, 'home')
assert.equal(canvas.width, 780)
assert.equal(canvas.height, 1688)
assert.ok(g.top >= 84 && g.bottom <= info.safeArea.bottom)
events.WindowResize(info)
tap('sound')
assert.ok(g.stats.muted && Object.keys(store).length)
tap('sound')
assert.ok(!g.stats.muted)
for (const id of ['weapons', 'scores', 'guide']) {
  tap(id)
  assert.equal(g.mode, id)
  tap('home')
}
tap('start')
assert.equal(g.mode, 'battle')
assert.ok(played.includes('assets/audio/wave.wav'))
assert.ok(played.includes('assets/audio/music.mp3'))
const battle = g.battle
const x = battle.player.x
touch('Start', 100, 500)
touch('Move', 162, 500)
tick(16)
assert.ok(battle.player.x > x && played.includes('assets/audio/shot.wav'))
touch('Cancel', 162, 500)
tick()
assert.ok(!battle.player.moving)
touch('Start', 100, 500)
events.Hide()
const frozen = battle.time
tick(30)
events.Show()
tick(20)
assert.equal(g.mode, 'pause')
assert.equal(battle.time, frozen)
tap('battle')
tick(2)
assert.equal(battle.time,frozen)
tick(25)
assert.ok(battle.time > frozen && !battle.player.moving)
tap('pause')
assert.equal(g.mode, 'pause')
tap('battle')
const beforeMove = battle.time
touch('Start', 90, 440)
touch('Move', 90, 500)
tick()
assert.ok(battle.time > beforeMove && battle.player.moving)
touch('End',90,500)

// Let the next kill bring up the level overlay. Combat must freeze until a pick.
g.run.xp = g.run.next - 1
tick(120)
assert.equal(g.mode, 'level')
assert.equal(g.choices.length, 3)
const levelTime = battle.time
const readSave = () => Object.values(store)[0].checkpoint
assert.ok(progress.valid(readSave()))
assert.deepEqual(readSave().choices,g.choices.map(opt=>opt[0]))
tap('pick0')
assert.equal(g.mode, 'battle')
assert.equal(battle.time, levelTime)

// Skip the remainder of wave 1. Exercise the real shop, return to combat, then lose.
g.run.coins = 100
battle.time = battle.duration - .01
tick(30)
assert.equal(g.mode, 'shop')
assert.ok(progress.valid(readSave()))
tap('buy0')
assert.equal(g.run.guns.length, 3)
assert.equal(readSave().shop.offers[0],null)
tap('gun2')
tap('improve')
assert.equal(g.run.guns[2].level, 2)
assert.equal(g.mode, 'shop')
tap('gun2')
tap('sell')
assert.equal(g.run.guns.length, 2)
tap('next')
assert.equal(g.run.wave, 2)
assert.equal(g.mode, 'battle')
g.run.hp = 0
tick(2)
assert.equal(g.mode, 'lose')
assert.equal(readSave(),undefined)
assert.equal(g.stats.games, 1)
assert.equal(g.stats.bestWave, 2)
assert.ok(played.includes('assets/audio/lose.wav'))
tap('start')
assert.equal(g.run.wave, 1)
assert.equal(g.run.guns.length, 2)
tap('pause')
tap('quit')
tap('home')
assert.equal(g.mode, 'home')
assert.equal(g.stats.games, 1)
tap('weapons')
tap('equip4')
assert.equal(Object.values(store)[0].starter, 'frost')
tap('home')
tap('start')
assert.deepEqual(g.battle.guns.map(gun => gun.type), ['pistol', 'frost'])
app.key(' ', true)
assert.equal(g.mode, 'pause')
app.key(' ', true)
assert.equal(g.mode, 'battle')
tap('pause')
tap('camp')
assert.equal(g.mode,'home')
assert.ok(progress.valid(g.saved))
tap('restart')
tap('home')
assert.ok(g.saved)
tap('resume')
assert.equal(g.mode,'battle')
assert.equal(g.run.guns[1].type,'frost')
tick()
touch('Start',80,460,0)
touch('Move',140,460,0)
touch('Start',150,580,1)
touch('Move',130,620,1)
touch('End',130,620,1)
assert.equal(g.stick.dx,1)
const pauseButton = g.hitboxes.find(b=>b.id==='pause')
touch('Start',pauseButton.x,pauseButton.y,2)
touch('End',pauseButton.x,pauseButton.y,2)
touch('End',140,460,0)
assert.equal(g.mode,'pause')
assert.equal(g.stick,null)
console.log('WeChat entry, touch, storage, sound, pause and restart passed')

// Finish the last regular wave with one queued upgrade. Navigate with actual
// WeChat touch callbacks through both shop tabs and resume an ongoing night.
const baseline=Object.assign({},g.stats)
tap('effects')
assert.ok(g.stats.simple && Object.values(store)[0].simple)
tap('report')
assert.equal(g.mode,'report')
tap('back')
assert.equal(g.mode,'pause')
tap('battle')
Object.assign(g.run,{wave:8,kills:913,coins:320,level:18,next:168})
Object.assign(g.run.guns[0],{level:4,cost:133})
g.battle=require('../js/battle').createBattle(g.run)
g.battle.time=g.battle.duration-.001
g.pending=1
tick(45)
assert.equal(g.mode,'level')
assert.ok(progress.valid(readSave()))
tap('pick0')
assert.equal(g.mode,'win')
assert.equal(g.stats.games,baseline.games+1)
assert.equal(g.stats.wins,baseline.wins+1)
assert.ok(progress.valid(readSave()) && readSave().mode==='win')
tap('report')
tap('back')
tap('endless')
assert.equal(g.mode,'shop')
tap('stock')
assert.equal(g.supplies,false)
tap('gun0')
tap('master')
assert.ok(g.run.guns[0].master)
tap('supplies')
tap('supply2')
assert.equal(g.run.supply,'pulse')
assert.ok(progress.valid(readSave()))
tap('next')
assert.equal(g.run.wave,9)
assert.equal(g.battle.stage.night.icon,'ghost')
tap('pause')
tap('camp')
tap('resume')
assert.equal(g.battle.guns[0].master,true)
assert.equal(g.run.supply,'pulse')
g.run.kills+=80
g.battle.time=g.battle.duration-.001
tick(55)
assert.equal(g.mode,'shop')
assert.ok(!g.run.supply)
assert.equal(g.stats.kills,baseline.kills+g.run.kills)
tap('next')
g.run.hp=0
tick(5)
assert.equal(g.mode,'lose')
assert.ok(!readSave())
assert.equal(g.stats.games,baseline.games+1)
assert.equal(g.stats.wins,baseline.wins+1)
assert.equal(g.stats.kills,baseline.kills+g.run.kills)
assert.equal(g.stats.bestWave,10)
console.log('WeChat night shop, effects preference, settlement, reports and resumed run passed')
