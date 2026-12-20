// Source rectangles are measured on the 1254 px originals.
;(function () {
  'use strict'
  const actors = {
    hero:[25,12,386,399], cactus:[430,26,393,373], scorpion:[847,22,390,389],
    bat:[0,475,418,282], brute:[418,431,429,382], snake:[850,450,404,372],
    boss:[0,822,430,429], coin:[450,866,350,378], heal:[841,882,402,360]
  }
  const frontier = {
    king:[2,6,416,397], chest:[430,20,392,387], bomb:[890,4,357,405],
    arc:[14,482,391,294], spur:[432,427,386,393], blaze:[820,433,426,361],
    charm:[18,835,374,392], fang:[396,905,462,277], tnt:[859,839,355,410]
  }
  const moon = {
    bull:[15,36,604,580], ghost:[711,55,491,542],
    shell:[12,726,586,482], master:[626,709,626,464]
  }
  const objects = {
    pistol:[10,89,300,195], shotgun:[313,103,310,155], rifle:[627,91,314,171],
    ember:[942,69,309,220], frost:[7,346,301,258], gatling:[313,367,315,202],
    trophy:[635,348,299,264], book:[961,340,272,279], pair:[13,650,292,278],
    star:[329,646,282,266], ammo:[650,654,267,265], bolt:[994,646,220,286],
    boot:[5,958,308,275], shield:[338,948,263,294], magnet:[640,959,273,283],
    target:[935,959,318,283]
  }
  const ink = '#391c18', paper = '#fff0c5'
  const shades = {
    gold: ['#ffe776','#ffbf1c','#ff9610','#ce5409','#fff8bc'],
    red: ['#ff8a59','#fa4c26','#db321c','#971e16','#ffcca1'],
    sea: ['#8aefdd','#35c8b2','#179d97','#136674','#d4fff0'],
    wood:['#d08a50','#ae5e31','#924121','#602612','#ffc17c'],
    gray:['#dbc6ab','#bea58d','#ac9078','#76533b','#f0e3cd']
  }
  function createDraw(ctx, images, makeSurface) {
    const c = ctx
    function paint(fill, border, line = 2) {
      if (fill) { c.fillStyle = fill; c.fill() }
      if (border) { c.strokeStyle = border; c.lineWidth = line; c.stroke() }
    }
    function rect(x, y, w, h, radius, fill, stroke, line) {
      const r = Math.min(radius, w / 2, h / 2)
      c.beginPath()
      c.moveTo(x+r, y)
      c.lineTo(x+w-r, y); c.quadraticCurveTo(x+w,y,x+w,y+r)
      c.lineTo(x+w,y+h-r); c.quadraticCurveTo(x+w,y+h,x+w-r,y+h)
      c.lineTo(x+r,y+h); c.quadraticCurveTo(x,y+h,x,y+h-r)
      c.lineTo(x,y+r); c.quadraticCurveTo(x,y,x+r,y)
      c.closePath()
      paint(fill, stroke, line)
    }
    function circle(x, y, r, fill, stroke, line) {
      c.beginPath()
      c.arc(x, y, r, 0, Math.PI * 2)
      paint(fill, stroke, line)
    }
    function poly(points, fill, stroke, width) {
      c.beginPath()
      c.moveTo(points[0], points[1])
      for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i+1])
      if (fill) c.closePath()
      paint(fill, stroke, width)
    }
    function gradient(y, h, ...colors) {
      const g = c.createLinearGradient(0, y, 0, y+h)
      colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
      return g
    }
    function label(str, x, y, size, color = ink, align = 'center', outline = 0, weight = 800) {
      c.textAlign = align
      c.textBaseline = 'middle'
      c.font = weight + ' ' + size + 'px Arial, "PingFang SC", "Microsoft YaHei", sans-serif'
      if (outline) {
        c.strokeStyle = ink
        c.lineWidth = outline
        c.strokeText(String(str), x, y)
      }
      c.fillStyle = color
      c.fillText(String(str), x, y)
    }
    function title(str, x, y, size, color = '#fff9e5', line = size * .18) {
      label(str, x, y+size*.07, size, ink, 'center', line, 900)
      label(str, x, y, size, color, 'center', line, 900)
      c.strokeStyle = color; c.lineWidth = size * .033
      c.strokeText(str,x,y)
    }
    function sprite(name, x, y, size, flip = false, rotate = 0) {
      const src = actors[name] ? images.sprites : frontier[name] ? images.frontier : moon[name] ? images.moon : images.gear
      const [u, v, w, h] = actors[name] || frontier[name] || moon[name] || objects[name]
      const s = size / Math.max(w,h), k = src.width / 1254
      if (flip || rotate) {
        c.save()
        c.translate(x,y)
        if (rotate) c.rotate(rotate)
        if (flip) c.scale(-1,1)
        x = y = 0
      }
      c.drawImage(src, u*k, v*k, w*k, h*k, x-w*s/2, y-h*s/2, w*s, h*s)
      if (flip || rotate) c.restore()
    }
    function shine(x,y,r) {
      const a = r * .2
      poly([x,y-r,x+a,y-a,x+r*.85,y,x+a,y+a,x,y+r,x-a,y+a,x-r*.85,y,x-a,y-a], '#ffffed')
    }
    // Raised enamel with a darker base and a reflective top edge.
    function face(cx,cy,w,h,tone = 'gold',pressed = false) {
      const [a,b,d,e,f] = shades[tone]
      const x = cx-w/2, y = cy-h/2, r = h*.28, edge = h > 50 ? 3.5 : 2.5
      const depth = pressed ? 1 : Math.ceil(h*.105)
      rect(x,y+depth+3,w,h,r,'rgba(60,21,8,.33)',null)
      rect(x,y+depth,w,h,r,e,ink,edge)
      rect(x,y,w,h,r,gradient(y,h,a,b,d),ink,edge)
      rect(x+3,y+3,w-6,h-6,r-2,null,f,1.7)
      rect(x+8,y+5,w-16,h*.34,r*.68,'rgba(255,255,255,.12)')
      rect(x+12,y+6,Math.min(31,w*.2),2.7,2,'rgba(255,255,255,.75)')
    }
    function meter(x,y,w,h,value,top,bottom) {
      rect(x,y,w,h,h/2,'#482120',ink,2.4)
      if (value <= 0) return
      const width = Math.max(2,(w-3)*Math.min(1,value))
      rect(x+1.5,y+1.5,width,h-3,h/2,gradient(y,h,top,bottom))
      if (width > 6) rect(x+3.5,y+2.4,width-4,Math.max(1,h*.18),h/2,'rgba(255,255,255,.42)')
    }
    function speaker(x,y,muted) {
      poly([x-11,y-4,x-6,y-4,x,y-10,x,y+10,x-6,y+4,x-11,y+4],paper,ink,2)
      if (muted) {
        poly([x+4,y-4,x+11,y+4],null,'#ffd7ac',2.7)
        poly([x+4,y+4,x+11,y-4],null,'#ffd7ac',2.7)
      } else {
        for (const r of [6,11]) {
          c.beginPath(); c.arc(x,y,r,-.76,.76)
          paint(null,paper,2.4)
        }
      }
    }
    // Only allocate small HUD strips, never a second full-resolution screen.
    function cache(width,height,paintLayer) {
      let surface,layer,scale,token,disabled = !makeSurface
      return (x,y,ratio,key) => {
        if (!disabled) {
          if (!surface || scale!==ratio) {
            try {
              scale = ratio
              surface = makeSurface(Math.ceil(width*scale),Math.ceil(height*scale))
              const context = surface.getContext('2d')
              if (!context || context===c) disabled = true
              else {
                layer = createDraw(context,images)
                context.setTransform(scale,0,0,scale,0,0)
                context.lineCap = context.lineJoin = 'round'
                token = null
              }
            } catch (_) { disabled = true }
          }
          if (!disabled) {
            if (token!==key) {
              layer.c.clearRect(0,0,width+1,height+1)
              paintLayer(layer)
              token = key
            }
            try {
              c.drawImage(surface,x,y,surface.width/scale,surface.height/scale)
              return
            } catch (_) { disabled = true }
          }
        }
        c.save()
        c.translate(x,y)
        paintLayer(draw)
        c.restore()
      }
    }
    const draw = { c, images, rect, circle, poly, gradient, label, title, sprite, shine, face, meter, speaker, ink, paper, cache }
    return draw
  }
  module.exports = { createDraw }
})()
