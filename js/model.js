// Shared weapon data keeps the shop previews and the simulation in sync.
;(function () {
  'use strict'
  const weapons = {
    pistol:  { name:'银星左轮', desc:'射速均衡，近身自卫', cost:16, damage:6,  delay:.36, range:225, speed:540, r:4 },
    shotgun: { name:'双管霰弹', desc:'扇形齐射，近战爆发', cost:21, damage:5,  delay:.77, range:173, speed:465, r:4, pellets:5 },
    rifle:   { name:'鹰眼步枪', desc:'远程贯穿，清理纵队', cost:23, damage:17, delay:.78, range:340, speed:710, r:4, pierce:4 },
    ember:   { name:'烈焰火炮', desc:'命中爆炸，范围伤害', cost:27, damage:13, delay:.86, range:252, speed:355, r:7 },
    frost:   { name:'冰晶枪',   desc:'穿透敌人并使其减速', cost:22, damage:9,  delay:.49, range:244, speed:445, r:5, pierce:2 },
    gatling: { name:'响尾机枪', desc:'高速连发，持续压制', cost:25, damage:4,  delay:.16, range:215, speed:585, r:3 }
  }
  const masterCost = 98
  const masteries = {
    pistol:  ['跳弹', '子弹命中后弹向附近另一名敌人'],
    shotgun: ['密集火力', '每次齐射从 5 枚弹丸增至 8 枚'],
    rifle:   ['破阵', '每发子弹对首个命中目标造成双倍伤害'],
    ember:   ['重磅炮弹', '爆炸半径扩大 40%，伤害提升 20%'],
    frost:   ['冰霜新星', '首次命中释放冰环，减速并伤害周围敌人'],
    gatling: ['曳光弹', '每 5 发中有 1 发三倍伤害，最多穿透 3 人']
  }
  const supplies = [
    { id:'burst', icon:'bolt', name:'闪电弹匣', desc:'每 8 秒触发 3 秒极速连射', base:160 },
    { id:'revive', icon:'heal', name:'急救药箱', desc:'濒死时恢复 40% 生命，限一次', base:145 },
    { id:'pulse', icon:'shield', name:'净空脉冲', desc:'每 6 秒清除敌方弹幕和炸弹', base:125 }
  ]
  function firepower(r, gun) {
    const w = weapons[gun.type], rank = gun.level-1
    const master = gun.master && gun.type
    return { damage: w.damage * r.damage * (1 + .38 * rank) * (master==='ember' ? 1.2 : 1),
      delay: w.delay / (r.rate * (1 + .12 * rank)), pellets: master==='shotgun' ? 8 : w.pellets || 1 }
  }
  const types = Object.keys(weapons)
  const upgrades = [
    ['ammo', '重装弹头', '武器伤害 +14%', r => { r.damage += .14 }],
    ['bolt', '快手装填', '射击速度 +14%', r => { r.rate += .14 }],
    ['target', '精准打击', '暴击率 +9%，暴击造成双倍伤害', r => { r.crit += .09 }, r => r.crit < .91],
    ['heal', '荒野补给', '生命上限 +8，立即恢复 10 点', r => { r.maxHp += 8; heal(r, 10) }],
    ['shield', '铁皮背心', '每次受到的伤害减少 1 点', r => { r.armor++ }, r => r.armor < 3],
    ['boot', '追风快靴', '移动速度 +20', r => { r.speed += 20 }, r => r.speed < 205],
    ['magnet', '淘金磁铁', '拾取范围 +45，立即获得 10 金币', r => { r.magnet += 45; r.coins += 10 }, r => r.magnet < 210]
  ]
  const badgeLevels = [3,8,13]
  const badges = [
    ['arc', '雷鸣弹', '每命中 5 次，电击周围 2 个敌人'],
    ['spur', '回旋马刺', '两枚飞刃绕身旋转，切割近敌'],
    ['blaze', '烈焰快靴', '走过的路燃烧 1.5 秒，灼伤追兵'],
    ['charm', '幸运蹄铁', '抵挡一次伤害，10 秒后恢复'],
    ['fang', '夜蝠之心', '每击败 20 个敌人，恢复 2 点生命'],
    ['tnt', '赏金炸药', '每捡 8 枚金币，向敌人投出炸药']
  ].map(([key,name,desc]) => [key,name,desc,r => {
    if (!r.badges.includes(key)) r.badges.push(key)
  }])
  const byIcon = key => badges.concat(upgrades).find(item => item[0] === key)

  function heal(r, amount) { r.hp = Math.min(r.hp + amount, r.maxHp) }

  function sample(pool, n, rng) {
    const bag = pool.slice(), result = []
    while (result.length < n && bag.length) {
      result.push(bag.splice(Math.floor(rng() * bag.length), 1)[0])
    }
    return result
  }

  function newRun(starter = 'pistol') {
    return {
      wave: 1, hp: 30, maxHp: 30, speed: 145, damage: 1, rate: 1, crit: .08, armor: 0,
      magnet: 75, coins: 0, kills: 0, level: 1, xp: 0, next: 10,
      badges: [], fangs: 0, powder: 0, sparks: 0,
      guns: ['pistol', starter].map(type => ({ type, level: 1, cost: 16, base: 16 }))
    }
  }

  function rollUpgrades(r, rng = Math.random, level = r.level) {
    if (badgeLevels.includes(level)) return sample(badges.filter(u => !r.badges.includes(u[0])),3,rng)
    return sample(upgrades.filter(u => !u[4] || u[4](r)), 3, rng)
  }

  function openShop(r, rng = Math.random, saved = null) {
    const shop = saved || { offers: [], refresh: 5, patched: false }
    function stock() {
      shop.offers = sample(types, 3, rng).map(type => {
        const cost = weapons[type].cost + 5 * (Math.min(r.wave,12) - 1)
        return { type, level: 1, cost, base:cost }
      })
    }
    if (!saved) {
      heal(r,6)
      stock()
      delete r.supply
    }
    function pay(price) {
      if (r.coins < price) return false
      r.coins -= price
      return true
    }
    shop.buy = i => {
      const g = shop.offers[i]
      if (!g || r.guns.length >= 6 || !pay(g.cost)) return false
      r.guns.push(g)
      shop.offers[i] = null
      return true
    }
    shop.reroll = () => {
      if (!pay(shop.refresh)) return false
      shop.refresh += 3
      stock()
      return true
    }
    shop.supplyPrice = i => supplies[i].base + Math.min(160,Math.max(0,r.wave-8)*22)
    shop.supply = i => {
      if (r.wave<8 || !supplies[i] || r.supply || !pay(shop.supplyPrice(i))) return false
      r.supply = supplies[i].id
      return true
    }
    shop.patch = () => {
      if (shop.patched || r.hp >= r.maxHp || !pay(9)) return false
      shop.patched = true
      heal(r, 10)
      return true
    }
    shop.price = i => 24 + 15 * (r.guns[i].level - 1)
    shop.improve = i => {
      const g = r.guns[i]
      if (!g || g.level >= 4) return false
      const cost = shop.price(i)
      if (!pay(cost)) return false
      g.level++
      g.cost += cost
      return true
    }
    shop.master = i => {
      const g = r.guns[i]
      if (!g || g.level !== 4 || g.master || !pay(masterCost)) return false
      g.master = true
      g.cost += masterCost
      return true
    }
    shop.sell = i => {
      if (r.guns.length <= 1 || !r.guns[i]) return false
      r.coins += Math.floor(r.guns.splice(i, 1)[0].cost / 2)
      return true
    }
    // The base weapon is traded in, while its paid upgrades stay in this slot.
    shop.quote = (offer,slot) => {
      const old = r.guns[slot], item = shop.offers[offer]
      if (!old || !item || r.guns.length !== 6) return null
      if (old.type === item.type) {
        if (old.level === 4) return null
        const price = Math.ceil(.75 * shop.price(slot))
        return { merge:true, price, gun:Object.assign({},old,{level:old.level+1,cost:old.cost+price}) }
      }
      const credit = Math.floor(old.base/2)
      const gun = Object.assign({},item,{ level:old.level, cost:item.cost + old.cost - old.base })
      if (old.master) gun.master = true
      return { merge:false, price:item.cost-credit, credit, gun }
    }
    shop.trade = (offer,slot) => {
      const quote = shop.quote(offer,slot)
      if (!quote || !pay(quote.price)) return false
      r.guns[slot] = quote.gun
      shop.offers[offer] = null
      return true
    }
    return shop
  }

  function records(saved) {
    const data = { muted: !!(saved && saved.muted), simple: !!(saved && saved.simple), starter:'pistol' }
    if (saved && types.includes(saved.starter)) data.starter = saved.starter
    for (const key of ['games','wins','kills','bestWave','bestKills']) {
      data[key] = saved && Number.isSafeInteger(saved[key]) && saved[key] > 0 ? saved[key] : 0
    }
    return data
  }
  // Completing the campaign settles one game. Each subsequent night only
  // credits kills made since the last settled wave, including resumed runs.
  function finish(stats, r, won) {
    if (r.credited == null) {
      stats.games++
      if (won) stats.wins++
    }
    stats.kills += r.kills - (r.credited || 0)
    r.credited = r.kills
    stats.bestWave = Math.max(stats.bestWave, r.wave)
    stats.bestKills = Math.max(stats.bestKills, r.kills)
  }
  module.exports = { weapons, firepower, masteries, masterCost, supplies, types, badgeLevels, badges, byIcon, newRun, rollUpgrades, openShop, records, finish }
})()
