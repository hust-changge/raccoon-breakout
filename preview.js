;(function () {
  'use strict'
  const canvas = document.querySelector('canvas')
  const storageKey = 'raccoon_frontier_v1'
  const resolve = path => embedded[path] || path
  if (embedded['assets/cover.jpg']) {
    document.documentElement.style.setProperty('--cover','url('+resolve('assets/cover.jpg')+')')
  }
  const audio = require('./audio.js').createAudio(() => new Audio(), true, resolve)
  const game = require('./app.js').start(Object.assign({
    canvas, resolve,
    layer(w,h) {
      const layer = document.createElement('canvas')
      layer.width = w
      layer.height = h
      return layer
    },
    image: () => new Image(),
    frame: fn => requestAnimationFrame(fn),
    mouse: matchMedia('(pointer:fine)').matches,
    still: matchMedia('(prefers-reduced-motion:reduce)').matches,
    size() {
      const css = getComputedStyle(document.documentElement)
      const inset = name => parseFloat(css.getPropertyValue(name)) || 0
      return { w:canvas.clientWidth, h:canvas.clientHeight, ratio:devicePixelRatio,
        top:inset('--top'), bottom:inset('--bottom') }
    },
    read() { try { return JSON.parse(localStorage.getItem(storageKey)) } catch (_) { return {} } },
    write(v) { try { localStorage.setItem(storageKey, JSON.stringify(v)) } catch (_) { return false } }
  }, audio))

  let finger = null
  function coords(e) {
    const rect = canvas.getBoundingClientRect()
    return [e.clientX-rect.left, e.clientY-rect.top]
  }
  function release() { finger = null; game.cancel() }
  canvas.addEventListener('pointerdown', e => {
    if (e.button || !game.down(...coords(e))) return
    finger = e.pointerId
    try { canvas.setPointerCapture(finger) } catch (_) {}
  })
  window.addEventListener('pointermove', e => {
    if (finger === e.pointerId) game.move(...coords(e))
    if (e.pointerType === 'mouse') canvas.style.cursor = game.over(...coords(e)) ? 'pointer' : 'default'
  })
  window.addEventListener('pointerup', e => {
    if (e.pointerId === finger) { finger = null; game.up(...coords(e)) }
  })
  window.addEventListener('pointercancel', e => { if (finger === e.pointerId) release() })
  canvas.addEventListener('contextmenu', e => e.preventDefault())
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.repeat && !/^(arrow|[wasd]$)/i.test(e.key))) return
    if (game.key(e.key, true)) e.preventDefault()
  })
  window.addEventListener('keyup', e => game.key(e.key, false))
  window.addEventListener('resize', () => { release(); game.resize() })
  window.addEventListener('blur', () => { release(); game.visibility(true) })
  window.addEventListener('focus', () => game.visibility(document.hidden))
  document.addEventListener('visibilitychange', () => { release(); game.visibility(document.hidden) })
})()
