;(function () {
  'use strict'
  const model = require('./model.js')
  const progress = require('./progress.js')
  const { createBattle } = require('./battle.js')
  const { createDraw } = require('./draw.js')
  const { createScene } = require('./scene.js')
  const { createMenu } = require('./menu.js')
  const clamp = (x,min,max) => Math.max(min, Math.min(max,x))

  function start(host) {
    const { canvas } = host, c = canvas.getContext('2d')
    const stored = host.read() || {}
    const images = {}, files = ['cover.jpg','sand.jpg','sprites.png','gear.png','frontier.png','night.jpg','moon.png']
    const g = {
      mode: 'loading', stats: model.records(stored), hitboxes: [], elapsed: 0,
      saved: progress.valid(stored.checkpoint) ? stored.checkpoint : null, pending: 0,
      clock: 0, run: null, battle: null, stick: null, toast: '', selected: -1,
      still: host.still, keys: {}, mouse: host.mouse, loaded: 0
    }
    const draw = createDraw(c, images, host.layer)
    const scene = createScene(draw, g)
    const menu = createMenu(draw, g, model)
    let scale, offset, pixel, last, hidden = false, pressed = null, accumulator = 0
    let dirty = true, paintedAt = -1
    let music = false, lastCue = {}
    const sound = name => {
      if (g.stats.muted || hidden) return
      const cooldown = name === 'coin' || name === 'shot' ? .075 : .04
      if (g.clock - (lastCue[name] || -1) < cooldown) return
      lastCue[name] = g.clock
      host.sound(name)
    }
    function syncMusic() {
      const active = !hidden && !g.stats.muted && ['battle','level','shop','gun','exchange'].includes(g.mode)
      if (music !== active) { music = active; host.music(active) }
    }
    function cancel() { pressed = null; g.stick = null; g.keys = {}; dirty = true }
    function change(mode) {
      cancel()
      if (mode === 'pause') g.battle.player.moving = false
      accumulator = 0
      g.hitboxes.length = 0
      g.mode = mode
      g.elapsed = 0
      g.toast = ''
      syncMusic()
    }
    function message(str,seconds=1.4) { g.toast = str; g.until = g.clock + seconds }
    function save() {
      const data = Object.assign({},g.stats)
      if (g.saved) data.checkpoint = g.saved
      if (g.battle && g.mode!=='lose') data.checkpoint = progress.pack(g)
      if (host.write(data) === false) message('设备存储不可用，本次进度仅临时保留')
    }
    function resume() {
      const stored = g.saved
      g.saved = null
      g.run = stored.run
      g.facing = stored.facing
      g.hasMoved = stored.moved
      g.pending = stored.pending || 0
      g.battle = createBattle(g.run,Math.random,stored.battle)
      g.battle.player.moving = false
      scene.reset()
      if (stored.mode === 'level') g.choices = stored.choices.map(model.byIcon)
      if (stored.mode === 'shop') {
        g.shop = model.openShop(g.run,Math.random,stored.shop)
        g.supplies = g.run.wave>=8
      }
      change(stored.mode)
      if (stored.mode==='battle') g.ready = .65
    }
    function resize() {
      const { w, h, ratio, top = 0, bottom = 0 } = host.size()
      if (!w || !h) return
      const dpr = Math.min(ratio || 1, 2.5)
      scale = Math.min(w / 390, (h-top-bottom)/596)
      offset = (w - 390*scale) / 2
      pixel = dpr*scale
      g.pixel = pixel
      g.layout = (g.layout || 0)+1
      g.height = h / scale
      g.top = top / scale
      g.bottom = (h-bottom) / scale
      g.mid = (g.top + g.bottom) / 2
      canvas.width = Math.round(w*dpr)
      canvas.height = Math.round(h*dpr)
      g.left = offset / scale
      cancel()
    }
    function beginWave() {
      g.pending = 0
      g.ready = 0
      g.battle = createBattle(g.run)
      g.facing = 1
      g.hasMoved = false
      scene.reset()
      change('battle')
      save()
      sound('wave')
    }
    function finish(won) {
      model.finish(g.stats, g.run, won)
      change(won ? 'win' : 'lose')
      save()
      sound(won ? 'win' : 'lose')
    }
    function restock() {
      g.shop = model.openShop(g.run)
      g.supplies = g.run.wave>=8
      change('shop')
      sound('buy')
    }
    function advance() {
      if (g.battle.status === 'lost') return finish(false)
      const clear = g.battle.status === 'won'
      if (g.pending > 0) {
        g.pending--
        g.choices = model.rollUpgrades(g.run,Math.random,g.run.level-g.pending)
        change('level')
        sound('level')
      } else if (clear) {
        if (g.run.wave === 8) return finish(true)
        if (g.run.wave > 8) model.finish(g.stats,g.run,false)
        restock()
      } else {
        change('battle')
        g.ready = .4
      }
      save()
    }
    function action(id) {
      if (!id) return
      dirty = true
      const r = g.run, shop = g.shop, i = +id.slice(-1)
      if (id === 'sound') {
        g.stats.muted = !g.stats.muted
        save()
        syncMusic()
        if (g.stats.muted) host.silence()
      }
      if (id !== 'start' && id !== 'next') sound('click')
      if (id === 'effects') {
        g.stats.simple = !g.stats.simple
        scene.reset()
        save()
      } else if (id.startsWith('equip')) {
        g.stats.starter = model.types[i]
        save()
      } else if (id === 'resume') {
        resume()
      } else if (id === 'endless' && g.mode==='win') {
        restock()
        save()
      } else if (id === 'report') {
        g.reportBack = g.mode
        change('report')
      } else if (id === 'back') {
        change(g.reportBack)
      } else if (id === 'home' || id === 'camp') {
        const quitting = g.mode === 'quit' || g.mode === 'win'
        if (id === 'camp') g.saved = progress.pack(g)
        if (quitting) g.saved = null
        g.battle = g.run = g.shop = null
        change('home')
        if (quitting || id === 'camp') save()
      } else if (id === 'start') {
        g.saved = null
        g.run = model.newRun(g.stats.starter)
        beginWave()
      } else if (id === 'next') {
        r.wave++
        beginWave()
      } else if (id.startsWith('pick')) {
        g.choices[i][3](r)
        advance()
      } else if (id.startsWith('badge')) {
        message(model.byIcon(r.badges[i])[2],2.6)
      } else if (id === 'stock' || id === 'supplies') {
        g.supplies = id==='supplies'
        g.toast = ''
        g.hitboxes.length = 0
      } else if (id.startsWith('supply')) {
        if (r.supply) return message('本次已备好补给')
        if (!shop.supply(i)) return message('金币不足')
        save()
        sound('buy')
      } else if (id.startsWith('gun')) {
        g.selected = i
        change('gun')
      } else if (id.startsWith('slot')) {
        g.selected = i
      } else if (id === 'trade') {
        if (!shop.trade(g.offer,g.selected)) return message('金币不足')
        change('shop')
        save()
        sound('buy')
      } else if (/^(buy|patch|reroll|improve|master|sell)/.test(id)) {
        if (id.startsWith('buy') && !shop.offers[i]) return
        if (id.startsWith('buy') && r.guns.length >= 6) {
          g.offer = i
          g.selected = r.guns.findIndex(gun => gun.type===shop.offers[i].type && gun.level<4)
          if (g.selected < 0) g.selected = r.guns.findIndex((_,slot) => shop.quote(i,slot))
          if (g.selected < 0) return message('同款武器均已满级')
          change('exchange')
          return
        }
        const fn = id.startsWith('buy') ? 'buy' : id
        const result = shop[fn](fn === 'buy' ? i : g.selected)
        if (!result) return message('金币不足')
        if (id === 'sell' || id === 'improve' || id === 'master') change('shop')
        if (id === 'master') message('改造完成  ·  '+model.masteries[r.guns[g.selected].type][0])
        save()
        sound('buy')
      } else if (id !== 'sound') {
        change(id)
        if (id === 'pause') save()
        if (id === 'battle') g.ready = .4
      }
    }
    function hit(x,y) {
      return g.hitboxes.find(b => Math.abs(x-b.x) <= b.w/2 && Math.abs(y-b.y) <= b.h/2)
    }
    g.tap = (id,x,y,w,h) => {
      if (!id) return false
      g.hitboxes.push({id,x,y,w,h})
      return pressed && pressed.id === id && pressed.inside
    }
    function down(clientX,clientY) {
      if (hidden || pressed || (g.mode !== 'battle' && g.elapsed < .12)) return false
      const x = (clientX-offset)/scale, y = clientY/scale, button = hit(x,y)
      // A second finger may take the pause button but must not relocate the stick.
      if (g.stick && (!button || button.id !== 'pause')) return false
      if (button) { g.stick = null; pressed = { id: button.id, inside: true }; dirty = true }
      else if (g.mode === 'battle') g.stick = {x, y, dx:0, dy:0}
      else return false
      return true
    }
    function move(clientX,clientY) {
      const x = (clientX-offset)/scale, y = clientY/scale, b = hit(x,y)
      if (pressed) { pressed.inside = !!b && pressed.id === b.id; dirty = true }
      const s = g.stick
      if (!s) return
      const dx = x-s.x, dy = y-s.y, len = Math.sqrt(dx*dx+dy*dy)
      // Floating joystick follows long drags, so reversing doesn't require retracing.
      if (len > 47) { s.x = x-dx/len*47; s.y = y-dy/len*47 }
      s.dx = len < 3 ? 0 : dx/Math.max(31,len)
      s.dy = len < 3 ? 0 : dy/Math.max(31,len)
    }
    function up(x,y) {
      move(x,y)
      const id = pressed && pressed.inside && pressed.id
      pressed = g.stick = null
      action(id)
    }
    function key(name, held) {
      const k = name.toLowerCase()
      if (['a','s','d','w','arrowup','arrowdown','arrowleft','arrowright'].includes(k)) {
        g.keys[k] = held
        return true
      }
      if (!held) return false
      // Keyboard events can arrive between a mode change and the next painted frame.
      const mode = g.mode
      let id
      if (['escape','p','enter',' '].includes(k)) {
        const confirm = k === 'enter' || k === ' '
        if (mode === 'battle') id = 'pause'
        else if (mode === 'pause') id = 'battle'
        else if (mode === 'quit') id = 'pause'
        else if (mode === 'report') id = 'back'
        else if (mode === 'gun' || mode === 'exchange') id = 'shop'
        else if (mode === 'shop' && confirm) id = 'next'
        else if (mode === 'home' && confirm) id = g.saved ? 'resume' : 'start'
        else if (mode === 'restart') id = 'home'
        else if (mode === 'win') id = confirm ? 'endless' : 'home'
        else if (mode === 'lose') id = confirm ? 'start' : 'home'
        else if (['weapons','guide','scores'].includes(mode)) id = 'home'
      } else if (['1','2','3'].includes(k)) {
        if (mode === 'level') id = 'pick'+(k-1)
        if (mode === 'shop' && g.supplies) id = 'supply'+(k-1)
        else if (mode === 'shop' && g.shop.offers[k-1]) id = 'buy'+(k-1)
      } else if (mode==='shop' && g.run.wave>=8 && k==='q') {
        id = g.supplies ? 'stock' : 'supplies'
      }
      if (id) action(id)
      return !!id
    }
    function tick(dt) {
      const s = g.stick, k = g.keys
      const dx = s ? s.dx : Number(!!(k.d || k.arrowright)) - Number(!!(k.a || k.arrowleft))
      const dy = s ? s.dy : Number(!!(k.s || k.arrowdown)) - Number(!!(k.w || k.arrowup))
      if (dx || dy) { g.hasMoved = true; g.ready = 0 }
      if (g.ready > 0) { g.ready -= dt; return }
      if (Math.abs(dx) > .05) g.facing = Math.sign(dx)
      const b = g.battle
      // Identical simulation time steps across 30, 60, 90 and 120 Hz displays.
      const step = 1/60
      accumulator += dt
      while (accumulator+1e-9 >= step && g.mode === 'battle') {
        dirty = true
        accumulator -= step
        b.step(step, dx, dy)
        scene.update(step)
        for (const e of b.events) {
          scene.effect(e)
          if (e.type === 'level') g.pending++
          if (['rush','block','pulse','revive'].includes(e.type)) sound('buy')
          if (['shot','boom','coin','hurt','heal'].includes(e.type)) sound(e.type === 'heal' ? 'buy' : e.type)
        }
        b.events.length = 0
        if (b.status !== 'active' || g.pending) advance()
      }
    }

    function render() {
      c.setTransform(pixel,0,0,pixel,g.left*pixel,0)
      c.lineCap = c.lineJoin = 'round'
      g.hitboxes.length = 0
      if (g.left > .01) {
        c.fillStyle = '#301c19'
        c.fillRect(-g.left-1,0,392+g.left*2,g.height+1)
      }
      c.save()
      c.beginPath(); c.rect(0,0,390,g.height); c.clip()
      if (g.mode === 'loading') {
        c.fillStyle = '#572d20'; c.fillRect(0,0,390,g.height)
        draw.title(g.error ? '画面加载失败，请重新打开' : '正在装填…',195,g.mid-22,18)
        draw.meter(115,g.mid+10,160,12,g.loaded/files.length,'#ffdc5c','#ff8e25')
      } else {
        if (g.battle) scene.paint()
        else menu.home()
        if (g.mode !== 'battle' && g.mode !== 'home') menu.modal()
        if (g.toast && g.clock < g.until) {
          const cy = g.mode==='pause' ? g.mid-58 : g.mid
          draw.rect(35,cy-24,320,48,12,'rgba(53,21,12,.96)')
          draw.label(g.toast,195,cy,15,'#fff4d5')
        }
      }
      c.restore()
    }
    function frame(now) {
      if (!hidden) {
        now = typeof now === 'number' ? now : Date.now()
        const dt = last == null ? 0 : clamp((now-last)/1000,0,.1)
        last = now
        g.clock += dt
        g.elapsed += dt
        if (g.mode === 'battle') tick(dt)
        // Popups are static. Don't redraw the map underneath them every frame.
        if (g.toast && g.clock >= g.until) { g.toast = ''; dirty = true }
        if (dirty || g.mode === 'loading' ||
            (g.mode === 'home' && !g.still && g.clock-paintedAt >= 1/32)) {
          render()
          dirty = false
          paintedAt = g.clock
        }
      }
      host.frame(frame)
    }
    function visibility(hide) {
      cancel()
      hidden = hide
      last = null
      if (hide) {
        if (g.mode === 'battle') { change('pause'); save() }
        host.silence()
      } else resize()
      syncMusic()
    }
    resize()
    files.forEach(file => {
      const image = host.image()
      images[file.split('.')[0]] = image
      image.onload = () => { if (++g.loaded === files.length) change('home') }
      image.onerror = () => { g.error = true }
      const path = 'assets/' + file
      image.src = host.resolve ? host.resolve(path) : path
    })
    host.frame(frame)
    return {
      down, move, up, key, resize, cancel, visibility,
      over: (x,y) => !!hit((x-offset)/scale,y/scale),
      state: g
    }
  }
  module.exports = { start }
})()
