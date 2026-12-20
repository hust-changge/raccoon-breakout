// Native WeChat Mini Game. Keep the first canvas as the display surface.
const surface = wx.createCanvas()
const { start } = require('./js/app.js')
const { createAudio } = require('./js/audio.js')
const recordKey = 'raccoon_frontier_v1'
function windowSize() {
  const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
  const w = info.windowWidth, h = info.windowHeight
  const safe = info.safeArea || {top:0, bottom:h}
  let top = safe.top || 0
  try {
    const capsule = wx.getMenuButtonBoundingClientRect()
    if (capsule && capsule.bottom) top = Math.max(top, capsule.bottom + 4)
  } catch (_) {}
  return { w, h, top, ratio: info.pixelRatio, bottom: Math.max(0, h-(safe.bottom || h)) }
}
const game = start(Object.assign({
  canvas: surface,
  layer(w,h) {
    const layer = wx.createCanvas()
    if (layer === surface) return null
    layer.width = w
    layer.height = h
    return layer
  },
  size: windowSize,
  frame: callback => requestAnimationFrame(callback),
  image: () => wx.createImage(),
  read() { try { return wx.getStorageSync(recordKey) || {} } catch (_) { return {} } },
  write(value) { try { wx.setStorageSync(recordKey, value) } catch (_) { return false } }
}, createAudio(() => wx.createInnerAudioContext(), false)))

let finger = null
function input(action, event) {
  const touches = event.changedTouches && event.changedTouches.length ? event.changedTouches : event.touches
  for (const t of touches) {
    if (action === 'down') {
      if (game.down(t.clientX,t.clientY)) { finger = t.identifier; return }
      continue
    }
    if (finger !== t.identifier) continue
    game[action](t.clientX, t.clientY)
    if (action === 'up') finger = null
    return
  }
}
wx.onTouchStart(e => input('down', e))
wx.onTouchMove(e => input('move', e))
wx.onTouchEnd(e => input('up', e))
wx.onTouchCancel(() => { finger = null; game.cancel() })
wx.onHide(() => { finger = null; game.visibility(true) })
wx.onShow(() => game.visibility(false))
if (wx.onWindowResize) wx.onWindowResize(() => { finger = null; game.resize() })
