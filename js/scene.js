;(function () {
  'use strict'
  const { supplies } = require('./model.js')
  const clamp = (v,a,b) => Math.max(a,Math.min(b,v))
  const enemyColors = {cactus:'#77ae24',scorpion:'#974799',brute:'#da5a24',snake:'#1ea974',bat:'#53466f',boss:'#3fa843',
    shell:'#ffb32e',ghost:'#74ffda',bull:'#f33721',king:'#8438a8'}
  function createScene(d, g) {
    const { c, images, ink, paper, title, label, sprite, face, rect, circle, poly, meter, shine, gradient } = d
    const particles = []
    // Cosmetic choices must never consume combat randomness.
    let seed = 32087
    const random = () => (seed=seed*16807%2147483647)/2147483647
    let shake = 0, red = 0
    function reset() {
      particles.length = 0
      shake = red = 0
    }
    function effect(e) {
      if (g.stats.simple && ['shot','kill','hit','dust','coin','bounce','zap'].includes(e.type)) return
      function add(type,life,extra) {
        if (particles.length < 210) particles.push(Object.assign({x:e.x, y:e.y, type, life, ttl:life},extra))
      }
      if (e.type === 'shot') add('flash',.084,{angle:e.angle})
      if (e.type === 'boom') { add('blast',.26,{radius:e.value}); shake = Math.max(shake,1.6) }
      if (e.type === 'zap') add('zap',.16,{tx:e.tx,ty:e.ty})
      if (e.type === 'ice') add('ice',.29,{radius:e.value})
      if (e.type === 'bounce') add('bounce',.13,{tx:e.tx,ty:e.ty})
      if (e.type === 'block') add('guard',.34)
      if (e.type === 'pulse') add('pulse',.45,{radius:410})
      if (e.type === 'revive') {
        add('number',1.1,{value:'急救 +'+e.value,vy:-62,vx:0,big:true,color:'#7affb2'})
        red = 0
      }
      if (e.type === 'rush') add('number',.82,{value:'+'+e.value,vy:-49,vx:0,big:true,color:'#fff069'})
      if (e.type === 'dust') add('dust',.34,{vx:(random()-.5)*33,vy:-11})
      if (e.type === 'hurt') { shake = 6; red = .32 }
      if (e.type === 'kill') {
        for (let i=0;i<7;i++) {
          const angle = i*.9+random()*.5, speed = 36+random()*93
          add('bit',.24+random()*.2,{vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed-32,
            color:i%3 ? enemyColors[e.enemy==='boss'?g.battle.bossSprite:e.enemy] : '#fff3ad'})
        }
      }
      if (e.type === 'coin') add('glint',.24)
      if (['hit','hurt','heal'].includes(e.type)) {
        const big = e.type !== 'hit' || e.crit
        const prefix = e.type === 'heal' ? '+' : e.type === 'hurt' ? '−' : ''
        const color = e.type === 'heal' ? '#8aff84' : e.type === 'hurt' ? '#ff7265' : e.crit ? '#ffe336' : '#fff6dc'
        if (e.type === 'hit') {
          // A shotgun volley and other near-simultaneous hits share one number.
          const recent = particles.find(p => p.target === e.target && p.ttl-p.life < .14)
          if (recent) {
            recent.value += e.value
            if (big) { recent.big = true; recent.color = color }
            return
          }
        }
        add('number',big ? .58 : .41,{value:prefix ? prefix+e.value : e.value, target:e.target,
          x:e.x+(e.type==='hurt' ? 22 : e.type==='heal' ? -22 : 0), y:e.y-(prefix ? 24 : 0),
          vy:big ? -83 : -68, vx:(random()-.5)*62, big, color})
      }
    }
    function update(dt) {
      shake = Math.max(0,shake-dt*31)
      red = Math.max(0,red-dt)
      for (let i=particles.length-1;i>=0;i--) {
        const p = particles[i]
        p.life -= dt
        if (p.life <= 0) { particles.splice(i,1); continue }
        if (p.vy !== undefined) {
          p.x += p.vx*dt; p.y += p.vy*dt
          if (p.type === 'bit') p.vy += 278*dt
        }
      }
    }
    function paintEffects(cx,cy) {
      for (const p of particles) {
        if (p.type!=='zap' && p.type!=='bounce' && !visible(p,cx,cy,p.radius||30)) continue
        const t = p.life/p.ttl
        c.globalAlpha = Math.min(t*2.1,1)
        if (p.type === 'number') {
          label(p.value,p.x,p.y-16,p.big?21:14,p.color,'center',p.big?3.7:2.8)
        } else if (p.type === 'bit') {
          circle(p.x,p.y,1+t*2.6,p.color,'#78401d',.7)
        } else if (p.type === 'flash') {
          c.save(); c.translate(p.x,p.y); c.rotate(p.angle)
          c.scale(.52+t*.54,.55+t*.52)
          poly([-4,0,2,-7,5,-4,12,-7,10,-3,18,0,9,3,11,7,4,4,1,6],'#fff39e','#ff920f',1.6)
          shine(5,0,6)
          c.restore()
        } else if (p.type === 'blast') {
          circle(p.x,p.y,p.radius*(1-t*t),'rgba(255,107,7,.34)','#ffed94',3+5*t)
          circle(p.x,p.y,p.radius*(1-t)*.87,null,'#fe701a',2)
        } else if (p.type === 'ice') {
          const r = p.radius*(1-t*t)
          circle(p.x,p.y,r,'rgba(87,221,255,.18)','#67daff',2+4*t)
          circle(p.x,p.y,r*.94,null,'#eaffff',1.7)
          for (let i=0;i<6;i++) shine(p.x+Math.sin(i*1.047)*r,p.y+Math.cos(i*1.047)*r,8*t)
        } else if (p.type === 'bounce') {
          poly([p.x,p.y,p.tx,p.ty],null,'#ffba13',4*t)
          poly([p.x,p.y,p.tx,p.ty],null,'#fffad2',2*t)
          shine(p.tx,p.ty,12*t)
        } else if (p.type === 'zap') {
          const dx=p.tx-p.x, dy=p.ty-p.y, points=[p.x,p.y]
          for (let i=1;i<6;i++) {
            const offset = (i%2 ? -1 : 1)*.061*t
            points.push(p.x+dx*i/6-dy*offset,p.y+dy*i/6+dx*offset)
          }
          points.push(p.tx,p.ty)
          poly(points,null,'#0187e1',5)
          poly(points,null,'#eaffff',2.5)
        } else if (p.type === 'pulse') {
          const radius = 24+(1-t*t)*p.radius
          circle(p.x,p.y,radius,null,'#64fbc9',3+6*t)
          circle(p.x,p.y,radius*.94,null,'#fff7c4',2)
          title('净空',p.x,p.y-38-(1-t)*23,17,'#80ffdf',2.8)
        } else if (p.type === 'guard') {
          circle(p.x,p.y,34+(1-t)*19,null,'#5dfaff',t*6)
          title('格挡',p.x,p.y-35-(1-t)*16,16,'#9cfcff',2.5)
        } else if (p.type === 'glint') shine(p.x,p.y-10,14*t)
        else if (p.type === 'dust') circle(p.x,p.y,8-5*t,'rgba(255,242,181,.64)')
      }
      c.globalAlpha = 1
    }
    function shadow(x,y,size) {
      c.save(); c.translate(x,y); c.scale(1,.32)
      circle(0,0,size,g.battle.stage.night?'rgba(28,13,59,.34)':'rgba(122,53,22,.29)'); c.restore()
    }
    function warnings(e) {
      if (e.warn > 0) {
        c.save(); c.translate(e.x,e.y); c.rotate(e.angle)
        const r = e.r, end = e.range
        rect(0,-r,end,r*2,r,'rgba(213,38,16,.22)',g.battle.stage.night?'#ff9468':'#cf3919',1.5)
        rect(0,-r,end*(1-e.warn/e.windup),r*2,r,'rgba(239,57,26,.48)')
        for (let x=26;x<end-11;x+=28) poly([x,-7,x+8,0,x,7],null,'#fff4ab',3)
        c.restore()
      }
      if (e.cast > 0) {
        circle(e.x,e.y,e.r*1.3+(1-e.cast/.55)*13,'rgba(253,35,52,.24)','#d12e25',2.5)
        title('!',e.x,e.y-e.r*1.55-9,22,'#ff4633')
      }
    }
    function enemy(e,t,player) {
      const stride = t*(e.type==='bat'?18:10)+e.id
      const hop = Math.abs(Math.sin(stride))
      const rolling = e.type==='shell' && e.dash>0
      const jump = e.type==='bat' || e.type==='ghost' ? 6+hop*5 : hop*2
      const size = e.r*(e.type==='bat'?3.35:2.8)
      shadow(e.x,e.y+e.r*.8,e.r*(1.02-.14*hop))
      if (rolling) {
        circle(e.x,e.y,e.r+3,'#ffbc4988','#ffeab5',1.8)
        poly([e.x-e.vx*.12,e.y-e.vy*.12,e.x,e.y],null,'rgba(255,217,131,.52)',e.r)
      }
      if (e.slow > 0) circle(e.x,e.y,e.r*1.24,'rgba(68,192,255,.49)','#e7ffff',2)
      if (e.flash > 0) c.globalAlpha = .58
      const spin = rolling && !g.still && !g.stats.simple ? (e.vx>=0 ? 1 : -1)*t*18 : Math.sin(stride)*.065
      sprite(e.type==='boss'?g.battle.bossSprite:e.type,e.x,e.y-jump,size+(e.flash>0?3:0),e.x>player.x,spin)
      c.globalAlpha = 1
      if (e.hp < e.maxHp && e.type !== 'boss') {
        const w = e.r*2
        rect(e.x-w/2,e.y+e.r*1.15,w,3.7,2,ink)
        rect(e.x-w/2+1,e.y+e.r*1.15+1,(w-2)*e.hp/e.maxHp,1.7,1,'#ff6250')
      }
    }
    function hero(b) {
      const p = b.player, step = b.time*(p.moving?16:4)
      shadow(p.x,p.y+16,21)
      if (b.field.frenzy>0) {
        circle(p.x,p.y,31+Math.sin(b.time*8)*2,'rgba(255,238,39,.32)','#fffb9b',2)
        for (let i=0;i<5;i++) shine(p.x+Math.sin(step*.7+i*1.26)*37,p.y+Math.cos(step*.7+i*1.26)*37,5)
      }
      if (g.run.badges.includes('charm') && b.field.shield<=0) {
        circle(p.x,p.y,29,'rgba(67,224,255,.14)','#23b7dc',2.5)
        circle(p.x,p.y,27.5,null,'#dffffd',1.5)
      }
      for(const blade of b.field.blades) sprite('spur',blade.x,blade.y,27,false,b.time*8)
      if (p.invuln > 0) circle(p.x,p.y,25,'rgba(255,255,245,.19)','#fffbd7',1.8)
      if (p.invuln > 0 && Math.floor(p.invuln*14)%2) c.globalAlpha = .52
      sprite('hero',p.x,p.y-4-Math.abs(Math.sin(step))*(p.moving?4:1.3),51,g.facing<0,Math.sin(step)*(p.moving ? .072 : .02))
      c.globalAlpha = 1
      for (const gun of b.guns) {
        c.save()
        c.translate(gun.x,gun.y)
        c.rotate(gun.angle)
        if (Math.cos(gun.angle) < 0) c.scale(1,-1)
        c.rotate(-gun.kick*.15)
        sprite(gun.type,-gun.kick*4,2,gun.type==='pistol'?29:34)
        c.restore()
      }
      if (g.run.hp < g.run.maxHp) meter(p.x-16,p.y+(b.guns.length>4 ? 49 : 24),32,5,g.run.hp/g.run.maxHp,'#9bee59','#4baa31')
    }
    function visible(p,x,y,pad) {
      return p.x>=x-pad && p.x<=x+390+pad && p.y>=y-pad && p.y<=y+g.height+pad
    }
    function ground(b,cx,cy) {
      const {blasts,fire,chest} = b.field
      for (const p of fire) {
        c.globalAlpha = Math.min(.84,p.life*1.4)
        circle(p.x,p.y+7,14,'rgba(240,68,2,.58)')
        const h = 12 + Math.sin(p.life*12)*4
        poly([p.x-9,p.y+7,p.x-6,p.y-h,p.x-1,p.y-1,p.x+7,p.y-h-2,p.x+9,p.y+7,p.x,p.y+12],
          '#ff8615','#eb480b',1.5)
        circle(p.x,p.y+6,5,'#fff37a')
      }
      c.globalAlpha=1
      for (const p of blasts) {
        const progress = 1-p.time/p.duration
        circle(p.x,p.y,p.r,'rgba(202,18,24,.18)')
        circle(p.x,p.y,p.r*progress,'rgba(231,30,10,.29)')
        sprite('bomb',p.x,p.y-6+progress*6,23+progress*12,false,Math.sin(b.time*22)*.11)
      }
      if (chest && visible(chest,cx,cy,28)) {
        const {x,y,life}=chest
        shadow(x,y+14,22)
        circle(x,y,28,'rgba(255,235,85,.3)','#fff8ac',2)
        sprite('chest',x,y+Math.sin(b.time*5)*2,44)
        shine(x+12,y-14,8+Math.cos(b.time*5)*3)
        meter(x-18,y+25,36,6,life/8,'#ffed79','#ffa90a')
        if (g.run.wave===1) title('靠近开箱',x,y-36,13,'#ffef84',2.8)
      }
    }
    function danger(b) {
      // The warning rim remains visible when a group or the player's guns cover the bomb.
      for (const p of b.field.blasts) {
        const progress = 1-p.time/p.duration
        circle(p.x,p.y,p.r,null,b.stage.night?'#ff6548':'#c5171f',2.2)
        c.beginPath(); c.arc(p.x,p.y,p.r-3,-Math.PI/2,(2*progress-.5)*Math.PI)
        c.strokeStyle=progress>.75?'#fff':'#ffe893'; c.lineWidth=2.2; c.stroke()
        if (g.run.wave===1 && b.time<6) title('躲开红圈',p.x,p.y-p.r-15,15,'#ffdf9d',3)
      }
    }
    function projectile(p, hostile) {
      const angle = Math.atan2(p.vy,p.vx), r = p.r
      c.save()
      c.translate(p.x,p.y); c.rotate(angle)
      if (hostile) {
        if (p.type==='ghost' && p.life>2.15) {
          circle(0,0,r+3,null,'#dcfff1',1.8)
          poly([-r*3.8,-5,-r*2,-3,-r*4,3,0,0],'#79ffde')
        }
        poly([-r*2.9,0,0,-r,0,r],'rgba(225,14,52,.48)')
        circle(0,0,r+1,'#f0293b','#75102d',1.8)
        circle(.3,-1,r*.55,'#ffcf88')
      } else {
        const ice = p.type === 'frost', blast = p.type === 'ember'
        const color = ice ? '#4ce2ff' : blast ? '#ff6c1b' : p.tracer ? '#59ffab' : '#ffcc23'
        if (p.tracer) poly([-r*8,0,0,-r*1.3,0,r*1.3],'#73e8c8')
        poly([-r*5.2,0,-1,-r,-1,r],ice ? 'rgba(75,212,255,.55)' : 'rgba(255,243,141,.8)')
        rect(-r*1.6,-r,2.7*r,r*2,r,color,ice?'#126793':'#9c4310',1.4)
        rect(-r,-r*.54,r*1.5,r*.72,3,'#fffedc')
      }
      c.restore()
    }
    function marker(actor,icon,cx,cy) {
      const x = actor.x - cx, y = actor.y - cy
      if (x > 0 && x < 390 && y > g.top+74 && y < g.bottom-46) return
      const px = clamp(x,25,365), py = clamp(y,g.top+130,g.bottom-98)
      c.save()
      c.translate(px,py)
      c.rotate(Math.atan2(y-py,x-px))
      poly([11,-9,23,0,11,9],'#ff442d',ink,2)
      c.restore()
      circle(px,py,16,'#ffbf43',ink,2)
      sprite(icon,px,py,28)
    }
    let seconds = 0, pausePressed = false
    const status = d.cache(390,74,layer => {
      const {meter,sprite,label,title,rect,gradient,face} = layer
      const y = 12, r = g.run
      meter(24,y+5,122,21,r.hp/r.maxHp,'#ff7060','#d9202e')
      sprite('heal',24,y+15,31)
      label(r.hp+' / '+r.maxHp,90,y+16,14,'#fff','center',2.7)
      meter(46,y+37,100,11,r.xp/r.next,'#74ffe0','#159a90')
      title('Lv.'+r.level,30,y+42,14,'#fff3ce',3)
      rect(156,y-1,89,57,12,'#552613',ink,2.6)
      rect(158,y-2,85,55,11,gradient(y,55,'#b0622d','#773011'),'#f7b961',1.8)
      title(r.wave>8 ? '无尽 '+r.wave+' 波' : '第 '+r.wave+' / 8 波',200,y+11,14,'#ffecb1',2.8)
      const count = seconds ? '0:'+String(seconds).padStart(2,'0') : '决战'
      title(count,200,y+35,23,seconds<=5 ? '#ffad65' : '#fff',3.6)
      rect(258,y+10,70,30,13,'rgba(75,34,17,.86)',ink,2)
      sprite('coin',264,y+25,29)
      label(r.coins,302,y+26,r.coins>=10000?12:r.coins>=1000?15:17,paper)
      const py = y+23+(pausePressed?3:0)
      face(357,py,40,40,'gold',pausePressed)
      for (const x of [348,359]) rect(x,py-9,7,18,2,paper,ink,2.4)
    })
    const belt = d.cache(318,64,layer => {
      const {rect,sprite,label}=layer, bar=31
      rect(4,bar-27,310,55,15,'rgba(84,40,20,.86)',ink,2.8)
      rect(7,bar-24,304,49,13,null,'#d79449',1.5)
      for (let i=0;i<6;i++) {
        const gun = g.run.guns[i], x = 36+i*49.2
        rect(x-20,bar-19,40,40,8,gun?(gun.master?'#58c8b7':'#ffdb89'):'#5f2f1e',ink,1.8)
        if (gun) {
          sprite(gun.type,x,bar-2,33,false,-.35)
          if (gun.master) sprite('master',x,bar+13,24)
          else label('Lv.'+gun.level,x+17,bar+14,10,'#fffcd1','right',2.6)
        } else label('＋',x,bar+1,17,'#bb7746')
      }
    })
    function hud(b,cx,cy) {
      const y = g.top+12, r = g.run
      seconds = Math.max(0,Math.ceil(b.duration-b.time))
      pausePressed = !!g.tap('pause',357,y+25,50,53)
      rect(0,0,390,y+66,0,gradient(0,y+66,'rgba(83,35,10,.48)','rgba(143,74,29,0)'))
      status(0,g.top,g.pixel,[r.hp,r.maxHp,r.xp,r.level,r.wave,r.coins,seconds,pausePressed,g.layout].join(','))
      if (b.stage.night && b.time<2.7) {
        const {icon,name,hint} = b.stage.night
        c.globalAlpha = clamp((2.7-b.time)*2,0,1)
        rect(71,y+67,248,55,13,'rgba(32,24,68,.88)','#ffcb70',1.7)
        sprite(icon,102,y+94,44)
        label(name,219,y+84,17,'#ffdb7c')
        label(hint,219,y+106,13,'#fffaf2')
        c.globalAlpha=1
      } else if (b.boss) {
        marker(b.boss,b.bossSprite,cx,cy)
        meter(81,y+74,228,15,b.boss.hp/b.boss.maxHp,'#f65559','#be1640')
        sprite(b.bossSprite,82,y+79,35)
        title(b.bossName,195,y+80,13,'#fff9d3',2.6)
      } else if (b.bossAt && b.time < b.bossAt && b.bossAt-b.time < 3) {
        title(b.bossName+'即将出现',195,y+85,20,'#ff855c')
      }
      if (b.field.chest) marker(b.field.chest,'chest',cx,cy)
      if (b.field.frenzy>0) {
        const y2 = y+(b.boss || b.bossAt && b.time>b.bossAt-3 ? 118 : 78)
        sprite('bolt',147,y2,22)
        title('极速连射 '+Math.ceil(b.field.frenzy)+'s',203,y2,16,'#ffec5c',3)
      }
      const bar = g.bottom-39
      belt(36,bar-31,g.pixel,b.guns)
      for (let i=0;i<r.badges.length;i++) {
        const key=r.badges[i], x=59+i*38
        circle(x,bar-46,15,'#19595a',ink,2)
        sprite(key,x,bar-46,25)
        if (key==='charm' && b.field.shield>0) {
          circle(x,bar-46,14,'rgba(41,22,14,.64)')
          label(Math.ceil(b.field.shield),x,bar-46,14,paper)
        }
      }
      if (r.supply) {
        const supply = supplies.find(item=>item.id===r.supply)
        const used = b.field.revived, once = r.supply==='revive'
        const x = 325, py = bar-46
        const info = once ? (used?'已急救':'急救') : Math.ceil(Math.max(0,b.field.nextSupply-b.time))+'s'
        rect(x-51,py-13,61,26,10,'rgba(36,23,62,.82)',ink,1.5)
        label(info,x-30,py+1,12,used?'#eba992':paper)
        circle(x,py,15,'#89552c',ink,2)
        sprite(supply.icon,x,py,24)
        if (used) circle(x,py,14,'rgba(41,22,14,.54)')
      }
      const s = g.stick
      const hint = r.wave===1 && b.time<7 && !g.hasMoved && !s
      if (s || hint) {
        const x = s ? s.x : 195, y = s ? s.y : bar-111
        const dx = s ? s.dx*30 : g.still?0:Math.sin(b.time*4)*21
        const dy = s ? s.dy*30 : 0
        circle(x,y,42,'rgba(83,45,25,.19)','rgba(255,250,219,.74)',2.5)
        circle(x+dx,y+dy,17,'rgba(255,251,217,.77)','rgba(111,56,23,.52)',2.5)
        if (hint) title(g.mouse?'拖动或用方向键移动，自动开火':'拖动走位，自动开火',195,bar-53,16,'#fff6cf',3.3)
      }
    }
    // Beyond the arena use timber under the HUD. Repeating a stretched strip of
    // terrain here would duplicate the cacti and walkable floor at each edge.
    function timber(edge,sign,cx) {
      c.save()
      c.translate(cx-10,edge)
      c.scale(1,sign)
      for (let y=0;y<g.height;y+=36) {
        const screenY = edge+sign*y
        if ((sign<0 && screenY<-g.top-143) || (sign>0 && screenY>1190+g.height-g.bottom)) break
        rect(0,y,410,36,0,gradient(y,36,'#66321c','#834022','#5a2817'),'#431f15',2)
        for (let j=0;j<4;j++) {
          const x = j*114 - (cx+y*4)%114
          poly([x,y+13,x+36,y+11,x+86,y+14],null,'rgba(45,20,16,.32)',2)
          poly([x+30,y+27,x+108,y+25],null,'rgba(238,154,86,.14)',1.5)
        }
      }
      rect(0,-1,410,6,0,'#a86232','#421f15',1.6)
      c.restore()
    }
    function paint() {
      const b = g.battle, p = b.player, t = b.time
      const cx = clamp(p.x-195,-49,419), cy = clamp(p.y-g.mid,-g.top-130,1040-g.bottom+128)
      c.save()
      const k = g.still || g.stats.simple ? 0 : shake
      c.translate(-cx+Math.sin(93*t)*k, -cy+Math.cos(73*t)*k)
      c.drawImage(b.stage.night ? images.night : images.sand,-60,-74,880,1188)
      if (cy < -67) timber(-74,-1,cx)
      if (cy+g.height > 1107) timber(1114,1,cx)
      ground(b,cx,cy)
      for (const e of b.enemies) warnings(e)
      for (const item of b.drops) {
        if (!visible(item,cx,cy,18)) continue
        const size = item.type === 'heal' ? 23 : item.value >= 10 ? 28 : 16
        const y = g.stats.simple ? item.y : item.y+Math.sin(t*5+item.x)*1.7
        if (!g.stats.simple) shadow(item.x,item.y+7,size*.45)
        sprite(item.type,item.x,y,size)
        if (!g.stats.simple && Math.sin(t*3+item.x)>.93) shine(item.x+4,y-5,5)
      }
      for (const e of b.enemies) if (e!==b.boss && visible(e,cx,cy,e.r*2)) enemy(e,t,p)
      if (b.boss && visible(b.boss,cx,cy,85)) enemy(b.boss,t,p)
      hero(b)
      for (const shot of b.bullets) if (visible(shot,cx,cy,28)) projectile(shot,false)
      for (const v of b.field.charges) {
        const a=1-v.life/.24
        sprite('tnt',v.x+(v.tx-v.x)*a,v.y+(v.ty-v.y)*a-35*Math.sin(a*Math.PI),22,false,a*5)
      }
      paintEffects(cx,cy)
      // Critical warnings and incoming shots must remain legible over hit text and explosions.
      danger(b)
      for (const shot of b.hostile) if (visible(shot,cx,cy,16)) projectile(shot,true)
      c.restore()
      if (red > 0) rect(0,0,390,g.height,0,'rgba(222,16,11,'+red*.63+')')
      if (g.mode === 'battle') hud(b,cx,cy)
    }
    return { reset, effect, update, paint }
  }
  module.exports = { createScene }
})()
