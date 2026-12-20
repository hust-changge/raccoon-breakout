// 从项目目录运行 node tools/audio.cjs，需 PATH 中有 ffmpeg。运行游戏无需这些工具。
// 所有旋律和音色在本地合成，固定噪声种子便于复现。
const { execFileSync } = require('node:child_process')
const { mkdirSync } = require('node:fs')
const { join } = require('node:path')
const out = join(__dirname, '../assets/audio')
mkdirSync(out, {recursive: true})
const { sin, exp, min, max, abs, PI } = Math
const TAU = PI * 2
const rate = 22050
const freq = n => 440 * 2 ** ((n - 69) / 12)
let seed = 7281
const noise = () => ((seed = Math.imul(1664525, seed) + 1013904223 | 0) / 2147483648)

function track(name, seconds, arrange) {
  const data = new Float32Array(Math.round(seconds * rate))
  const loop = name === 'music'
  // 乐句的余响绕回起拍，其余音效短淡出。
  function add(at, len, sample, attack = .002, release = .017) {
    const onset = Math.round(at * rate)
    for (let i = 0; i < len * rate; i++) {
      const t = i / rate, idx = onset + i
      if (!loop && idx >= data.length) break
      data[idx % data.length] += sample(t) * min(1, t / attack, (len-t) / release)
    }
  }
  function bend(at, len, from, to, glide, volume, fade) {
    add(at, len, t => {
      const phase = TAU * (to * t + (from - to) * glide * (1 - exp(-t / glide)))
      return volume * exp(-t / fade) * (sin(phase) + .27 * sin(phase * 2))
    }, .001)
  }
  function grit(at, len, volume, fade, filter) {
    let low = 0
    add(at, len, t => {
      const n = noise()
      low += (n - low) * abs(filter)
      return volume * exp(-t / fade) * (filter < 0 ? n - low : low)
    }, .001)
  }
  function string(at, midi, len, vol, slide = 0) {
    const f = freq(midi)
    // 拨片触弦，略偏高的泛音提前衰减。
    grit(at, .025, vol * .36, .006, .75)
    for (let h = 1; h <= 8; h++) {
      const a = vol * sin(PI * .22 * h) / h ** 1.13
      const w = TAU * f * h * (1 + .00009 * h * h)
      add(at, len, t => {
        const pitch = t + (.00013 + slide) * (1 - exp(-34 * t))
        return a * exp(-t * (1.8 + .88 * h)) * sin(w * pitch)
      }, .002 + .001 / h, .037)
    }
  }
  function whistle(at, midi, len, vol, glide = -.08) {
    let phase = 0
    const step = TAU * freq(midi) / rate
    add(at, len, t => {
      const vib = sin(TAU * 5.3 * t) * min(1, 4 * t)
      phase += step * (1 + glide * exp(-t * 34) + .007 * vib + noise() * .003)
      return vol * (1 + .08 * vib) * (sin(phase) + .085 * sin(2*phase) + .032 * noise())
    }, .026, .080)
  }
  arrange({add, bend, grit, string, whistle})
  if (loop) {
    const dry = data.slice()
    for (const [delay, gain] of [[.052, .073], [.081, .048], [.19, .095], [.38, .041]]) {
      const offset = data.length - Math.round(rate * delay)
      for(let i = 0; i < data.length; i++) data[i] += dry[(i + offset) % data.length] * gain
    }
  }
  let peak = .001
  for (let i = 0; i < data.length; i++) {
    const fade = loop ? 1 : min(1, (data.length - i - 1) / (rate * .012))
    data[i] = Math.tanh(data[i] * 1.4) * fade
    peak = max(peak, abs(data[i]))
  }
  for (let i = 0; i < data.length; i++) data[i] *= .77 / peak
  const options = loop ? ['-c:a', 'libmp3lame', '-b:a', '64k'] : ['-c:a', 'pcm_s16le']
  execFileSync('ffmpeg', [
    '-v', 'error', '-y', '-f', 'f32le', '-ar', String(rate), '-ac', '1', '-i', '-',
    ...options, join(out, name + (loop ? '.mp3' : '.wav'))
  ], {input: Buffer.from(data.buffer)})
}

// 双枪小镇，D 小调，120 BPM。口哨与滑音吉他轮流领奏。
track('music', 32, ({string, whistle, bend, grit}) => {
  const chords = {
    d: [38, 45, 50, 57, 62, 65],
    b: [34, 41, 53, 58, 62, 65],
    a: [33, 40, 52, 57, 61, 67],
    g: [43, 38, 50, 55, 58, 67],
    f: [41, 36, 53, 57, 60, 65],
    c: [36, 43, 52, 55, 60, 64],
  }
  // 每组三个数分别为拍位、音高、时值（拍）
  const theme = [
    [0,74,.7, .8,77,.25, 1,81,1.38, 2.62,79,.29, 3,77,.45, 3.57,76,.35],
    [0,74,1.2, 1.6,69,.37, 2,74,.55],
    [.6,65,.36, 1,70,.55, 1.6,74,.37, 2,77,.76, 3,74,.72],
    [0,76,1.1, 1.62,73,.35, 2,69,1.26],
    [0,74,.75, .8,77,.21, 1,81,1.2, 2.6,84,.4, 3,81,.78],
    [0,82,.74, 1,79,.53, 1.6,77,.39, 2,74,1.4],
    [0,69,.58, 1,73,.52, 1.6,76,.35, 2,79,.66, 3,76,.66],
    [0,77,.37, .56,76,.33, 1,74,1.7],
    [0,77,.62, .66,79,.29, 1,81,1.4, 2.61,84,.36, 3,81,.64],
    [0,79,1.5, 1.61,76,.39, 2,72,.62, 3,76,.63],
    [0,79,.53, .61,82,.35, 1,86,1, 2,82,.62, 3,79,.63],
    [0,81,1.15, 1.6,77,.37, 2,74,1.42],
    [0,82,.58, 1,77,.48, 1.6,74,.33, 2,70,.84, 3,74,.59],
    [0,79,.58, .61,77,.35, 1,74,.67, 2,70,1.2],
    [0,69,.77, 1,73,.52, 1.6,76,.34, 2,79,.53, 2.6,81,.34, 3,85,.75],
    [0,81,1.65, 2,69,.48, 2.61,73,.34, 3,76,.53, 3.61,73,.33],
  ]
  Array.from('ddbadgadfcgdbgaa').forEach((ch, bar) => {
    const notes = chords[ch]
    const t = bar * 2
    for (let half = 0; half < 2; half++) {
      const pos = t + half
      string(pos, notes[half], .55, .54)
      bend(pos, .17, 126, 67, .027, .31, .064)
      grit(pos + .302, .072, .10, .036, -.6)
      const rest = half && bar % 4 === 3
      if (rest) continue
      for (let i = 2; i < 6; i++) {
        string(pos + .5 + .009*(i - 2), notes[i], .157, .181)
        if (bar % 3 !== 1) string(pos + .8 + .008*(6 - i), notes[i], .116, .084)
      }
      grit(pos + .51, .126, .118, .036, .83)
      bend(pos + .51, .067, 489, 290, .007, .096, .018)
      if (bar >= 8) grit(pos + .792, .067, .122, .024, -.48)
    }
    const lead = theme[bar]
    for (let j = 0; j < lead.length; j += 3) {
      const onset = t + lead[j]*.5
      const key = lead[j+1], len = lead[j+2]*.5
      if ([2,3,6,7,8,9,10,11,15].includes(bar)) {
        string(onset, key-12, len+.055, .447, !j ? -.0027 : 0)
        string(onset+.012, key, len, .185)
      } else whistle(onset, key, len+.043, .148, !j ? -.115 : -.034)
    }
  })
})

track('shot', .155, ({bend, grit}) => {
  grit(0, .089, .7, .016, .72)
  bend(0, .125, 524, 102, .009, .55, .031)
  bend(.018, .122, 220, 70, .015, .22, .037)
  grit(.051, .084, .27, .021, .31)
})
track('boom', .385, ({bend, grit}) => {
  bend(0, .36, 194, 52, .031, .54, .081)
  grit(0, .31, .69, .071, .6)
  grit(.043, .335, .64, .121, .12)
  grit(.125, .208, .38, .057, .18)
})
track('coin', .167, ({bend}) => {
  bend(0, .084, 744, 884, .004, .43, .026)
  bend(.048, .118, 1344, 1320, .009, .32, .036)
})
track('hurt', .32, ({bend, grit}) => {
  bend(0, .186, 301, 114, .046, .38, .091)
  bend(.092, .205, 243, 83, .064, .41, .092)
  grit(.003, .19, .55, .042, .42)
})
track('click', .084, ({bend, grit}) => {
  grit(0, .049, .49, .007, .95)
  bend(0, .079, 825, 448, .006, .25, .014)
})
track('buy', .48, ({string, bend}) => {
  string(0, 62, .216, .38)
  string(.08, 69, .183, .43)
  string(.16, 74, .31, .43)
  bend(.16, .31, 1160, 1175, .005, .19, .106)
})
track('wave', .89, ({string, whistle}) => {
  for (const [i, n] of [50,57,62,65,69].entries()) string(i*.037, n, .47, .46)
  whistle(.082, 69, .165, .24)
  whistle(.214, 74, .33, .28)
  whistle(.51, 69, .233, .16, .07)
})
track('level', .69, ({string, bend}) => {
  for (const [i, n] of [62,65,69,74].entries()) {
    string(.076*i, n, .32, .37)
    bend(.076*i, .36, freq(n), freq(n+12), .006, .169, .118)
  }
})
track('lose', 1.43, ({string, bend}) => {
  for (const [i, n] of [62,61,60,57].entries()) {
    string(.222*i, n-12, .517, .33)
    bend(.222*i, .56, freq(n+1), freq(n), .065, .18, .21)
    string(.222*i, n, .61, .39)
  }
})
track('win', 1.7, ({string, whistle, grit}) => {
  for (const [i, n] of [62,69,74,78,81,86].entries()) {
    string(.146*i, n-12, .76, .42)
    whistle(.146*i, n, i === 5 ? .56 : .159, .187)
  }
  for (const [i, n] of [50,57,62,66,69,74].entries()) string(.71 + i*.015, n, .92, .37)
  grit(.723, .89, .163, .24, -.66)
})

