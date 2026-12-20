;(function () {
  'use strict'
  const { plan } = require('./waves.js')
  function createMenu(d, g, model) {
    const { c,images,rect,circle,poly,gradient,label,title,sprite,shine,face,speaker,ink,paper } = d
    const { weapons, types, firepower, byIcon, masteries, masterCost } = model
    const brown = '#834425'
    function button(id, text, x, y, width, h, tone = 'gold', font = 18) {
      const pressed = g.tap(id,x,y,width,h+9)
      if (pressed) y += 3
      face(x,y,width,h,id ? tone : 'gray',pressed)
      if (tone === 'wood' || tone === 'red' || tone === 'sea') title(text,x,y-1,font,paper,3)
      else label(text,x,y,font,ink)
    }

    function home() {
      const pad = g.bottom < g.height ? (g.height-g.bottom) : 0
      const top = Math.max(0,g.top-49,(g.bottom-844)*.52)
      const h = g.bottom-top
      // Keep the logo and cowboy clear of the system controls. Only stretch the outer sky and sand.
      const cover = images.cover, w = cover.width, full = cover.height
      const sky = Math.floor(full*.031), sand = Math.ceil(full*.86)
      const middle = top + sky/full*h, base = top + sand/full*h
      c.drawImage(cover,0,0,w,sky,0,0,390,middle+1)
      if (top > 0) rect(0,0,390,middle,0,gradient(0,middle,'#039dd5','rgba(3,159,219,0)'))
      c.drawImage(cover,0,sand,w,full-sand,0,base-1,390,g.bottom-base+pad+2)
      c.drawImage(cover,0,sky,w,sand-sky,0,middle,390,base-middle)
      const t = g.still ? 0 : g.clock
      if (!g.still) {
        for (const [x,y,phase] of [[.37,.052,1.2],[.74,.133,3.5],[.13,.169,5],[.552,.301,.1],[.83,.396,2]]) {
          const lift = Math.sin(phase+t*2.5)
          if (lift > .1) shine(x*390,top+h*y,9*lift*lift)
        }
      }
      if (g.mode !== 'home') return
      const soundY = top+Math.min(34,h*.046)
      const mute = g.tap('sound',33,soundY,52,50)
      const y = soundY + (mute ? 2 : 0)
      circle(33,y+2,19,'#63321d',ink,2.5)
      circle(33,y,18,gradient(y-18,36,'#bf7641','#703319'),ink,2.2)
      circle(33,y,15.5,null,'#f9bb70',1.5)
      speaker(33,y,g.stats.muted)
      const cy = top+h*.789
      if (g.saved) {
        const font = Math.min(23,h*.036)
        const pressed = g.tap('resume',150,cy,213,69)
        face(150,cy+(pressed?4:0),213,Math.min(62,h*.082),'gold',pressed)
        const saved = g.saved
        const caption = saved.mode==='win' ? '通关结算' : saved.mode==='shop' ? '返回补给站' : '继续第 '+saved.run.wave+' 波'
        title(caption,150,cy+(pressed?4:0),font,'#fff8e2',4.5)
        button('restart','新一局',310,cy,83,Math.min(53,h*.071),'wood',17)
      } else startButton(cy,h,t)
      const items = [['weapons','pair','武器库'],['scores','trophy','战绩'],['guide','book','玩法']]
      const size = Math.min(55,h*.069)
      items.forEach(([id,icon,text],i) => {
        const x = 195+(i-1)*103, y = top+h*.907
        const down = g.tap(id,x,y+8,88,size+35)
        c.save()
        c.translate(x,y+(down ? 4 : 0))
        c.scale(1,.24); circle(0,size*1.36,25,'rgba(113,47,12,.28)'); c.restore()
        sprite(icon,x,y+(down ? 4 : 0),size*(down ? .96 : 1),false,(i-1)*.09)
        title(text,x,y+size*.54,16,'#fff7dc',3.7)
      })
    }
    function startButton(cy,h,t) {
      const press = g.tap('start',195,cy,260,72)
      const bh = Math.min(64,h*.082)
      c.save()
      c.translate(195,cy+(press ? 5 : 0))
      const breathe = press ? .98 : 1+.012*Math.sin(t*3.2)
      c.scale(breathe,breathe)
      face(0,0,258,bh,'gold',press)
      for (const x of [-112,112]) {
        circle(x,0,4,'#e18c18','#964112',1.5)
        circle(x-1,-1,1.7,'#fff8b8')
      }
      poly([-81,-14,-81,14,-58,0],'#fff8d8',ink,4.6)
      title('开始突围',18,-1,Math.min(32,bh*.55),'#fffbe1',5.3)
      shine(98,-bh*.46,7+3*Math.sin(t*3))
      c.restore()
    }

    function panel(name, h, decor = 'star') {
      let y = g.mid-h/2
      rect(16,y+7,358,h,21,'#652710',ink,4)
      rect(16,y,358,h,21,gradient(y,h,'#c07b42','#ac5b2b','#8a431d'),ink,4)
      rect(22,y+6,346,h-12,16,null,'#f7b65a',2)
      rect(26,y+12,338,h-23,13,gradient(y,h,'#ffe49e','#ffeebf','#ffdc97'),'#5f2b14',2.5)
      rect(40,y-10,310,59,13,'#562410',ink,3.5)
      rect(40,y-14,310,57,13,gradient(y-14,57,'#bf713c','#96461f','#753013'),ink,3)
      rect(44,y-10,302,49,10,null,'#e1984a',2)
      for (const s of [-1,1]) {
        const x = 195+s*122
        sprite(decor,x,y+14,31,false,s*.14)
      }
      title(name,195,y+13,25,'#fff0b0',4.5)
      return y
    }
    function detailRow(y, icon, name, desc, x = 41, w = 308) {
      rect(x,y-30,w,60,12,'#ffeabb','#dd9f50',1.7)
      sprite(icon,x+36,y,48)
      label(name,x+73,y-10,17,ink,'left')
      label(desc,x+73,y+12,13,brown,'left',0,600)
    }
    function info() {
      const { mode, stats } = g
      if (mode === 'weapons') {
        const y = panel('武器库',574,'pair')
        label(g.saved ? '更换副武器只影响新开的一局' : '主武器为银星左轮，点选开局副武器',195,y+71,14,brown)
        types.forEach((key,i) => {
          const cy = y+121+i*66
          const pressed = g.tap('equip'+i,195,cy,308,60)
          const selected = key === stats.starter
          detailRow(cy,key,weapons[key].name,weapons[key].desc)
          if (selected) rect(41,cy-30,308,60,12,null,'#238979',2.4)
          face(310,cy+(pressed?2:0),58,30,selected ? 'sea' : 'gold',pressed)
          if (selected) title('已选',310,cy,14,paper,2.3)
          else label('选用',310,cy,14)
        })
        button('home','返回',195,y+522,200,44)
      } else if (mode === 'scores') {
        const y = panel('荒野战绩',464,'trophy')
        sprite('hero',195,y+107,89)
        const rows = [['最高到达', stats.bestWave ? '第 '+stats.bestWave+' 波' : '等待出发'],
          ['单局最多击败',stats.bestKills+' 只'],['累计击败',stats.kills+' 只'],
          ['通关次数',stats.wins+' 次'],['结算场次',stats.games+' 场']]
        rows.forEach(([name,value],i) => {
          const cy = y+179+i*43
          if (i%2===0) rect(52,cy-18,286,37,8,'#edba695c')
          label(name,70,cy,16,brown,'left')
          label(value,316,cy,18,ink,'right')
        })
        button('home','返回',195,y+406,200,45)
      } else {
        const y = panel('突围指南',556,'book')
        const rows = [
          ['hero','拖动走位，自动开火',g.mouse ? '也可用方向键或 WASD，空格暂停' : '按住屏幕任意位置，滑动控制方向'],
          ['chest','靠近宝箱，触发连射','每波出现一次，开箱后射速提升 4 秒'],
          ['coin','靠近吸取金币','没捡到的金币，过关时只收回一半'],
          ['spur','升级和徽章','达到 3、8、13 级时选一枚战斗徽章'],
          ['master','点武器强化，4 级可改造','满 6 把后，换枪保留等级和改造'],
          ['bull','闯过 8 波，解锁无尽挑战','带着全套装备进入月夜峡谷']
        ]
        rows.forEach((row,i) => detailRow(y+96+i*68,...row))
        button('home','知道了',195,y+501,200,44)
      }
    }

    function loadout(y, interactive) {
      const tier = ['#fff2c9','#a4ebbf','#8dd6fc','#d5a6ff']
      for (let i=0;i<6;i++) {
        const gun = g.run.guns[i], x = 65+i*52
        const down = interactive && gun && g.tap('gun'+i,x,y,48,53)
        const cy = down ? y+3 : y
        rect(x-23,cy-21,46,46,9,'#a05b28',ink,2)
        rect(x-23,cy-24,46,46,9,gun ? (gun.master?'#58c8b7':tier[gun.level-1]) : '#e0b570','#824222',2)
        if (!gun) { label('＋',x,cy,19,'#a3632e'); continue }
        sprite(gun.type,x,cy-4,36,false,-.29)
        if (gun.master) sprite('master',x,cy+13,27)
        else {
          label('Lv.'+gun.level,x+18,cy+15,11,'#ffed9e','right',3)
          if (interactive && gun.level===4 && g.run.coins>=masterCost) {
            circle(x-16,cy-17,9,'#ffbc1e',ink,1.5)
            label('↑',x-16,cy-17,14)
          }
        }
      }
    }
    function level() {
      const rank = g.run.level-g.pending
      const special = model.badgeLevels.includes(rank)
      const y = panel(special ? '荒野徽章' : '升级了！',447,special?'spur':'star')
      label('等级 '+rank+(special ? '   ·   选一枚徽章，本局生效' : '   ·   选择一项强化'),195,y+76,16,brown)
      g.choices.forEach(([icon,name,desc],i) => {
        const cy = y+147+i*105
        const down = g.tap('pick'+i,195,cy,304,96)
        const yy = down ? cy+3 : cy
        rect(43,yy-42,304,90,13,'#c97d37',ink,2.5)
        rect(43,yy-45,304,89,13,special ? gradient(yy-45,89,'#227777','#134b58') : gradient(yy-45,89,'#fff8dc','#ffe7ac'),ink,2.5)
        rect(47,yy-41,296,81,10,null,'#f7c363',1.7)
        circle(87,yy,31,'#ffc36c','#eba04c',1.6)
        sprite(icon,87,yy,52,false,-.09)
        label(name,132,yy-14,20,special?'#ffe484':ink,'left')
        label(desc,132,yy+15,13,special?'#fff6df':brown,'left',0,600)
        poly([315,yy-19,321,yy-13,315,yy-7],null,special?'#ffda7c':'#b75c1e',3.2)
      })
    }

    function shop() {
      const s = g.shop, r = g.run
      const full = r.guns.length === 6
      const next = plan(r.wave+1).night
      const y = panel(next ? '月夜补给站' : '荒野补给站',574,next ? next.icon : 'pair')
      const line = y+(next?69:78)
      label('第 '+r.wave+' 波完成',50,line,16,ink,'left')
      sprite('heal',172,line-1,22)
      label(r.hp+'/'+r.maxHp,188,line+1,16,ink,'left')
      sprite('coin',282,line-1,24)
      label(r.coins,348,line+1,r.coins>=10000?14:17,ink,'right')
      if (next) {
        button('supplies',r.supply?'单波补给  ✓':'单波补给',115,y+107,144,32,g.supplies?'sea':'wood',15)
        button('stock','武器商店',275,y+107,144,32,g.supplies?'wood':'sea',15)
      }
      if (next && g.supplies) model.supplies.forEach((item,i)=>{
        const cy = y+162+i*59, selected = r.supply===item.id
        const price = s.supplyPrice(i)
        const down = !r.supply && g.tap('supply'+i,195,cy,308,54)
        rect(41,cy-27,308,54,10,selected?'#c4edd4':'#fff0c4',selected?'#158472':'#d39346',selected?2.4:1.6)
        sprite(item.icon,67,cy,38)
        label(item.name,92,cy-10,15,ink,'left')
        label(item.desc,92,cy+11,11.5,brown,'left',0,600)
        if (r.supply) label(selected?'已备好':'—',308,cy,14,selected?'#115f52':brown)
        else {
          face(307,cy+(down?2:-1),66,34,r.coins>=price?'gold':'gray',down)
          sprite('coin',291,cy,19)
          label(price,319,cy,15)
        }
      })
      else s.offers.forEach((item,i) => {
        const cy = y+(next?162+i*59:135+i*70), h=next?54:62
        rect(41,cy-h/2,308,h,11,item ? '#fff0c4' : '#ebc384','#d39346',1.7)
        if (!item) {
          label('已装备',195,cy,17,brown)
          return
        }
        const {name,desc} = weapons[item.type]
        sprite(item.type,74,cy,51,false,-.28)
        label(name,110,cy-10,16,ink,'left')
        label(desc,110,cy+11,12,brown,'left',0,600)
        const down = g.tap('buy'+i,195,cy,308,h)
        if (full) {
          const canMerge = r.guns.some(gun=>gun.type===item.type && gun.level<4)
          face(299,cy+(down?2:-1),78,37,canMerge?'sea':'gold',down)
          if (canMerge) title('合成',299,cy,16,paper,2.6)
          else label('换装',299,cy,16)
        } else {
          face(299,cy+(down?2:-1),78,37,r.coins>=item.cost ? 'gold' : 'gray',down)
          sprite('coin',282,cy,21)
          label(item.cost,314,cy,17)
        }
      })
      const patch = !s.patched && r.hp < r.maxHp
      button(patch ? 'patch' : null,s.patched ? '已治疗' : !patch ? '生命已满' : '回血 10  ·  9 金',114,y+341,143,39,'sea',15)
      if (next && g.supplies) {
        label(r.supply?'补给已就绪':'每波限购一件',276,y+333,15,'#166258')
        label('仅下一波生效',276,y+353,13,brown)
      } else button('reroll','换一批  ·  '+s.refresh+' 金',276,y+341,143,39,'wood',15)
      label('已装备 '+r.guns.length+'/6',43,y+394,15,ink,'left')
      const canMaster = r.guns.some(gun=>gun.level===4 && !gun.master)
      label(canMaster ? '点 4 级武器改造  ·  '+masterCost+' 金' : full ? '同款合成 · 换枪保留等级' : '点武器强化或出售',346,y+394,13,canMaster?'#116359':brown,'right')
      loadout(y+440,true)
      if (next) button('next','第 '+(r.wave+1)+' 波  ·  '+next.name,195,y+516,273,51,'gold',20)
      else button('next','进入第 '+(r.wave+1)+' 波',195,y+516,261,51,'gold',21)
    }
    function gunStats(gun) {
      const stats = firepower(g.run,gun)
      return Math.round(stats.damage)+(stats.pellets>1?'×'+stats.pellets:'')+' 伤害   '+(1/stats.delay).toFixed(1)+' 发/秒'
    }
    function exchange() {
      const {run:r,shop:s,selected:i,offer} = g
      const q = s.quote(offer,i), old = r.guns[i]
      const y = panel('武器换装',545,'pair')
      label('选择装备位置',47,y+78,16,ink,'left')
      sprite('coin',283,y+78,24)
      label(r.coins,301,y+80,16,ink,'left')
      r.guns.forEach((gun,j)=>{
        const x = 93+(j%3)*102, cy = y+140+Math.floor(j/3)*84
        const option=s.quote(offer,j), selected=j===i
        const down=option && g.tap('slot'+j,x,cy,97,79)
        rect(x-47,cy-37,94,74,12,selected?'#1e716f':option?'#fff2ce':'#d1b494',selected?'#40311e':'#bc793e',selected?3:1.8)
        sprite(gun.type,x-9,cy-8+(down?2:0),46,false,-.25)
        if (gun.master) sprite('master',x+28,cy-21,29)
        else label('Lv.'+gun.level,x+39,cy-23,11,'#ffe694','right',2.6)
        label(!option?'已满级':option.merge?'合成升级':'换成新枪',x,cy+22,13,selected?'#fff4cb':brown)
      })
      const compare=(item,cy,tag,accent)=>{
        rect(45,cy-25,300,50,9,accent?'#ffefc0':'#e9bb72')
        label(tag,54,cy,13,brown,'left')
        sprite(item.type,108,cy,38,false,-.22)
        const name = item.master ? '  ·  '+masteries[item.type][0] : '  Lv.'+item.level
        label(weapons[item.type].name+name,139,cy-10,15,ink,'left')
        label(gunStats(item),139,cy+11,13,brown,'left')
      }
      compare(old,y+300,'当前',false)
      compare(q.gun,y+355,q.merge?'合成':'换装',true)
      label(q.merge?'同款强化 7.5 折，费用向上取整':'旧枪抵扣 '+q.credit+' 金，保留等级'+(old.master?'和改造':''),195,y+411,15,brown)
      button('shop','返回',99,y+475,106,49,'wood',17)
      button('trade',(q.merge?'合成':'换装')+'  ·  '+q.price+' 金',253,y+475,184,49,r.coins>=q.price?'gold':'gray',18)
    }
    function gun() {
      const { selected:i, shop:s, run:r } = g
      const item = r.guns[i], canUpgrade = item.level < 4, canSell = r.guns.length > 1
      const y = panel(weapons[item.type].name,513,canUpgrade?'ammo':'master')
      const [name,desc] = masteries[item.type]
      sprite(item.type,119,y+115,113,false,-.27)
      label('等级 '+item.level+' / 4',251,y+97,20)
      sprite('coin',219,y+134,26)
      label(r.coins,241,y+135,17,brown,'left')
      label('当前   '+gunStats(item),195,y+186,15,brown)
      const preview = canUpgrade ? {type:item.type,level:item.level+1} : {type:item.type,level:4,master:true}
      const gain = gunStats(preview)!==gunStats(item)
      label(gain ? (canUpgrade ? '强化后' : '改造后')+'   '+gunStats(preview) : '换枪可保留等级和改造',195,y+212,15,'#146b57')
      rect(43,y+239,304,74,12,canUpgrade?'#e8be78':'#18575a',canUpgrade?'#d19444':ink,1.8)
      sprite('master',74,y+261,34)
      label((canUpgrade?'4 级解锁':item.master?'已改造':'专属改造')+'  ·  '+name,101,y+262,17,canUpgrade?ink:'#ffdf75','left')
      label(desc,195,y+292,14,canUpgrade?brown:paper)
      const price = canUpgrade ? s.price(i) : masterCost
      button(item.master ? null : canUpgrade ? 'improve' : 'master',item.master ? '已完成改造' : (canUpgrade?'强化':'改造')+'  ·  '+price+' 金',
        195,y+352,265,43,r.coins>=price?'gold':'gray')
      button(canSell ? 'sell' : null,canSell ? '出售  +'+Math.floor(item.cost/2)+' 金' : '至少保留一把武器',195,y+410,265,42,'red',16)
      button('shop','返回补给站',195,y+462,200,35,'wood',15)
    }
    function pause() {
      const r = g.run, y = panel('暂停休整',559)
      label((r.wave>8?'无尽 ':'第 ')+r.wave+' 波   ·   等级 '+r.level+'   ·   击败 '+r.kills,195,y+83,17,brown)
      loadout(y+141,false)
      label('伤害 '+Math.round(r.damage*100)+'%     攻速 '+Math.round(r.rate*100)+'%     暴击 '+Math.round(r.crit*100)+'%',195,y+200,15)
      label('移速 '+r.speed+'      护甲 '+r.armor+'      拾取 '+r.magnet,195,y+232,15)
      for(let i=0;i<3;i++){
        const key=r.badges[i], x=94+101*i
        const down=key && g.tap('badge'+i,x,y+298,98,82)
        const cy=y+294+(down?3:0)
        rect(x-46,cy-35,92,77,10,key?'#216564':'#edc587',key?'#193d3b':'#d5934b',1.6)
        if (key) {
          sprite(key,x,cy-7,42)
          circle(x+33,cy-22,7,null,'#fff0c5',1.2)
          label('i',x+33,cy-21,11,'#fff0c5')
        } else sprite('star',x,cy-7,31)
        label(key?byIcon(key)[1]:model.badgeLevels[i]+' 级解锁',x,cy+25,13,key?'#ffedad':brown)
      }
      button('battle','继续突围',195,y+378,269,46,'gold',21)
      button('camp','存档回营',122,y+437,124,42,'sea',16)
      button('report','伤害统计',268,y+437,124,42,'sea',16)
      button('sound',g.stats.muted?'声音关':'声音开',93,y+500,94,39,g.stats.muted?'wood':'sea',14)
      button('effects',g.stats.simple?'精简特效':'完整特效',195,y+500,94,39,g.stats.simple?'wood':'sea',14)
      button('quit','结束本局',297,y+500,94,39,'red',14)
    }
    function restart() {
      const y = panel('重新开局？',233)
      label(g.saved.mode==='win' ? '放弃本次无尽挑战，通关记录会保留' : '将覆盖第 '+g.saved.run.wave+' 波的存档',195,y+104,16,brown)
      button('home','保留存档',120,y+170,132,48)
      button('start','重新开局',270,y+170,132,48,'red')
    }
    function report() {
      const log = g.run.damageLog || {}
      const list = Object.keys(log).filter(key=>log[key]>0).sort((a,b)=>log[b]-log[a])
      const total = list.reduce((sum,key)=>sum+log[key],0)
      const h = 246 + Math.max(1,list.length)*46
      const y = panel('伤害统计',h,'target')
      label('本局有效伤害  '+total,195,y+81,19)
      label('同款武器合并计算，徽章伤害单独统计',195,y+110,13,brown)
      if (!list.length) label('还没命中敌人',195,y+160,16,brown)
      list.forEach((key,i)=>{
        const cy = y+158+i*46, value = log[key], proportion = value/total
        sprite(key==='badge'?'spur':key,65,cy,38,false,-.15)
        label(key==='badge'?'战斗徽章':weapons[key].name,93,cy-7,14,ink,'left')
        label(value,279,cy-7,14,ink,'right')
        label(proportion<.005?'<1%':Math.round(proportion*100)+'%',343,cy-7,14,brown,'right')
        rect(93,cy+5,249,8,4,'#d9a85e')
        rect(93,cy+5,Math.max(3,249*proportion),8,4,i===0?'#13877c':'#c0652c')
      })
      button('back','返回',195,y+h-56,204,42)
    }
    function result() {
      if (g.mode === 'quit') {
        const y = panel('结束本局？',233)
        label(g.run.wave>8?'保留已结算的战绩，本波进度将丢失':'本局进度将丢失，不计入战绩',195,y+104,16,brown)
        button('pause','继续休整',120,y+170,132,48)
        button('home','确认退出',270,y+170,132,48,'red')
        return
      }
      const won = g.mode === 'win'
      const r = g.run, endless = r.wave>8
      const y = panel(won ? '突围成功！' : endless ? '无尽挑战结束' : '突围失败',won ? 571 : 466,won || endless ? 'trophy' : 'star')
      sprite(won ? 'trophy' : endless ? 'bull' : 'hero',195,y+100,83)
      label(won ? '击败仙人掌王，穿越了荒野！' : (endless?'已通关  ·  ':'')+'止步第 '+r.wave+' 波',195,y+162,20)
      label('击败 '+r.kills+' 只    ·    等级 '+r.level+'    ·    金币 '+r.coins,195,y+195,15,brown)
      loadout(y+245,false)
      if (r.badges.length) r.badges.forEach((key,i)=>{
        const x=195+(i-(r.badges.length-1)/2)*103
        sprite(key,x-30,y+303,32)
        label(byIcon(key)[1],x+17,y+303,13,ink)
      })
      else label('靠近宝箱，开启 4 秒极速连射',195,y+303,15,brown)
      button('report','查看伤害统计',195,y+351,191,35,'sea',15)
      if (won) {
        label('保留装备和金币，继续挑战第 9 波',195,y+406,15,brown)
        const down=g.tap('endless',195,y+452,286,57)
        const cy=y+452+(down?3:0)
        face(195,cy,286,50,'gold',down)
        sprite('bull',96,cy-3,53)
        label('进入无尽挑战',211,cy,21)
        poly([304,cy-8,312,cy,304,cy+8],null,ink,3.5)
      }
      const bottom = y+(won?517:411)
      button('home','返回营地',119,bottom,135,41,'wood',16)
      button('start','再来一局',271,bottom,135,41,won?'wood':'gold',16)
    }
    function modal() {
      rect(0,0,390,g.height,0,'rgba(44,18,11,.62)')
      if (g.mode === 'level') level()
      else if (g.mode === 'report') report()
      else if (g.mode === 'shop') shop()
      else if (g.mode === 'exchange') exchange()
      else if (g.mode === 'restart') restart()
      else if (g.mode === 'gun') gun()
      else if (g.mode === 'pause') pause()
      else if (g.battle) result()
      else info()
    }
    return { home, modal }
  }
  module.exports = { createMenu }
})()
