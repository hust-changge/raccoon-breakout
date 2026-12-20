;(function () {
  'use strict'
  function createAudio(make, web, resolve = path => path) {
    const pool = {}, volume = {music:.30,shot:.29,boom:.42,coin:.32}
    let channel = 0
    function play(id) {
      try {
        const key = id === 'shot' ? id + (channel++ % 3) : id
        const loop = id === 'music'
        let audio = pool[key]
        if (!audio) {
          audio = pool[key] = make()
          audio.loop = loop
          audio.volume = volume[id] || .63
          audio.src = resolve('assets/audio/' + id + (loop ? '.mp3' : '.wav'))
        } else if (!loop) {
          if (web) audio.currentTime = 0
          else audio.stop()
        }
        const result = audio.play()
        if (result && result.catch) result.catch(() => {})
      } catch (_) { /* System sound can be unavailable while a call is active. */ }
    }
    function pause(key) {
      try { if (pool[key]) pool[key].pause() } catch (_) {}
    }
    return {
      sound: play,
      silence: () => Object.keys(pool).forEach(pause),
      music: active => active ? play('music') : pause('music')
    }
  }
  module.exports = { createAudio }
})()
