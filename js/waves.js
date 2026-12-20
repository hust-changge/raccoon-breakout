// One description drives the shop preview, the wave banner and combat.
;(function () {
  'use strict'
  const health = [1, 1.32, 1.94, 2.60, 4.25, 5.68, 7.12, 8.4]
  const rates = [2.38, 3.35, 4.02, 4.42, 5.4, 6.13, 7.15, 7.8]
  const nights = [
    { icon:'ghost', name:'幽灵夜袭', hint:'绕开幽灵射出的追踪弹' },
    { icon:'shell', name:'铁甲狂奔', hint:'横移避开犰狳的滚动冲锋' },
    { icon:'bull', name:'赤角牛王', hint:'躲开冲锋，远离落地爆炸' }
  ]
  function plan(wave) {
    const depth = Math.max(0,wave-8)
    const night = depth ? nights[(depth-1)%nights.length] : null
    const boss = wave === 4 ? 'king' : wave === 8 ? 'boss' : night && night.icon==='bull' ? 'bull' : null
    return {
      depth, night, boss,
      bossName: boss==='king' ? '铁甲蝎王' : boss==='bull' ? '赤角牛王' : '仙人掌王',
      bossHp: boss==='king' ? 760 : boss==='bull' ? 3900+650*depth+56*depth*depth : 3450,
      duration: depth ? 32 : 18+wave*2,
      hp: depth ? 8.4+1.9*depth+.37*depth*depth : health[wave-1],
      rate: depth ? Math.min(11,7.8+.31*depth) : rates[wave-1],
      // Raise durability over time, keeping projectiles and warnings dodgeable.
      pace: Math.min(wave,12),
      damage: Math.min(12,Math.floor(wave/3))
    }
  }
  module.exports = { plan }
})()
