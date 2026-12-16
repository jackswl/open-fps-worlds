import * as T from 'three'
import {RoomClient} from './rooms'
import {unpack,type Snapshot} from './protocol'
import {area} from './area'
import {Scoreboard} from './scoreboard'
import {structure} from './layout'
import {AudioBus} from './audio'
import {TrainWindows} from './trainWindows'
import {breakAt,panes,type GlassState} from './glass'
import type {Cast} from './cast'
import {Match,control,clamp,step,eye,distance,goal,visible,player,teamSize,type Party,type Player} from './sim'
import {equipment,inaccuracy,weapons,viewAngles} from './handling'

const obstacles=structure()

type Mode='loading'|'menu'|'play'|'pause'|'end'
const el=(id:string)=>document.getElementById(id)!
const gameTitle=el('heading').textContent!
const put=(id:string,msg:string|number)=>{
  const node=el(id),s=String(msg)
  if(node.textContent!==s)node.textContent=s
}
const two=(num:number)=>String(num).padStart(2,'0')
const clock=(t:number)=>two(Math.floor(Math.ceil(t)/60))+':'+two(Math.ceil(t)%60)
const color=(p:Player)=>p.team?'red':'blue'
const unit=new T.Vector3()
const htmlName=(p:Player)=>p.name.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const inactive={...player(-1),dead:Infinity}
const occupants=Array.from({length:teamSize*2},(_,id)=>id)
export class Arena {
  private mode:Mode='loading'
  private match=new Match(obstacles)
  private id=0
  private get me(){return this.match.players[this.id]}
  private rooms:RoomClient
  private elapsed=0
  private correction=new T.Vector3()
  private initial=false
  private allyTags=Array.from({length:teamSize-1},()=>{
    const tag=document.createElement('div')
    tag.className='ally';tag.hidden=true
    el('allies').append(tag)
    return tag
  })
  private previous=occupants.map(player)
  private display=occupants.map(player)
  private actors:ReturnType<Cast['actor']>[]
  private view:ReturnType<Cast['view']>
  private camera:T.PerspectiveCamera
  private canvas:HTMLCanvasElement
  private audio=new AudioBus()
  private windows:TrainWindows
  private board=new Scoreboard(el('board'))
  private keys=new Set<string>()
  private input=control()
  private remainder=0
  private hit=0
  private notice=0
  private damage=0
  private mouse=false
  private locked=false
  private sensitivity=1
  private feed:{html:string,left:number}[]=[]
  private fallback=false
  private queuedClick=false
  private over=false
  get frozen(){return this.mode==='pause'||this.mode==='end'}
  constructor(scene:T.Scene,camera:T.PerspectiveCamera,canvas:HTMLCanvasElement,cast:Cast){
    this.camera=camera;this.canvas=canvas
    this.actors=occupants.map(id=>cast.actor(scene,!!(id%2)))
    this.windows=new TrainWindows(scene)
    this.rooms=new RoomClient((party,id,glass)=>this.startRoom(party,id,glass),s=>this.snapshot(s),(lost,text)=>{
      if(!lost){this.note(text,15);return}
      this.home()
      put('detail',text)
    })
    this.view=cast.view(scene,camera)
    this.bind()
  }
  ready(){this.mode='menu';document.body.dataset.mode=this.mode;el('play').removeAttribute('disabled');this.rooms.ready()}
  private home(){
    this.rooms.close()
    this.id=0
    this.match=new Match(obstacles)
    this.windows.reset(this.match.glass)
    document.body.dataset.team=''
    this.menu('menu')
  }
  private startRoom(party:Party,id:number,glass?:GlassState){
    this.match=new Match(obstacles,Math.random,false,party)
    if(glass)this.match.glass=glass
    this.windows.reset(this.match.glass)
    this.id=id;this.initial=true
    document.body.dataset.team=color(this.me)
    this.hit=this.notice=this.damage=this.remainder=this.elapsed=0
    this.feed=[];this.over=false
    this.input=control();this.clear()
    this.capturePose(true)
    document.body.dataset.explore='false'
    this.mode='play';document.body.dataset.mode='play'
    this.audio.start();this.canvas.focus()
    this.fallback=false
    el('capture').hidden=this.locked
    this.note((id%2?'RED':'BLUE')+' TEAM   /   '+(party.respawn?'FIRST TO '+goal:'ONE LIFE'),4)
  }
  private snapshot(s:Snapshot){
    const match=this.match
    if(!match.party)return
    const me=this.me
    for(const row of s.others){
      const p=match.players[row[0]]
      if(p===me)continue
      Object.assign(this.previous[p.id],p)
      unpack(p,row)
    }
    const spawn=!!me.dead&&!s.me.dead
    const correct=!this.initial&&!me.dead&&!s.me.dead&&this.mode==='play'
    const oldX=me.x,oldY=eye(me),oldZ=me.z
    Object.assign(me,s.me)
    match.scores=s.scores;match.time=s.time;match.ended=s.ended
    if(this.initial||spawn){
      this.input.yaw=me.yaw;this.input.pitch=me.pitch
      this.capturePose(true)
      this.initial=false
    }
    this.rooms.reconcile(s,me,match)
    if(correct)this.correction.add(unit.set(oldX-me.x,oldY-eye(me),oldZ-me.z))
    if(!correct||this.correction.lengthSq()>.09)this.correction.set(0,0,0)
    this.elapsed=0
    match.events=s.events
    this.events()
    if(s.ended){this.over=true;this.menu('end')}
    else if(this.mode==='pause')this.liveStatus()
  }
  private liveStatus(){
    const [a,b]=this.match.scores
    put('format','Blue   '+two(a)+'  –  '+two(b)+'   Red')
    put('detail','Match in progress   ·   '+clock(this.match.time)+' left   ·   '+this.me.frags+' eliminations')
  }
  private clear(keepScores=false){
    this.keys.clear()
    this.mouse=this.queuedClick=false
    this.input.switchTo=null
    this.input.jump=this.input.reload=this.input.trigger=false
    if(!keepScores)this.board.clear()
  }
  private menu(mode:Mode){
    this.clear()
    el('capture').hidden=true
    if(this.match.party)this.rooms.stop()
    this.mode=mode
    document.body.dataset.mode=mode
    this.canvas.ariaLabel=gameTitle+' · Kōenji Station'
    el('help').hidden=true;el('guide').setAttribute('aria-expanded','false')
    el('secondary').hidden=mode==='menu'
    el('explore').hidden=mode!=='menu'
    const [a,b]=this.match.scores
    const result=this.match.winner<0?'DRAW':this.match.winner===this.me.team?'VICTORY':'DEFEAT'
    put('heading',mode==='end'?result:mode==='pause'?'PAUSED':gameTitle)
    put('format',mode==='menu'?'2 vs 2   /   Team Deathmatch':'Blue   '+two(a)+'  –  '+two(b)+'   Red')
    const me=this.me
    put('detail',mode==='menu'?'First to '+goal+'   ·   3 minutes   ·   Play with bots':
      (mode==='end'?'Match over':clock(this.match.time)+' left')+'   ·   '+me.frags+' eliminations   ·   '+me.losses+' deaths')
    el('play').querySelector('span')!.textContent=mode==='pause'?'Resume':mode==='end'?'Play again':'Play match'
    put('secondary',mode==='end'?'Main menu':'Quit match')
    if(this.match.party){
      if(mode==='pause'){put('heading','LIVE');this.liveStatus()}
      if(mode==='end')el('play').querySelector('span')!.textContent='Find room'
    }
    if(this.match.exploring){
      put('format','Explore station')
      put('detail','Walk through the station')
      put('secondary','Main menu')
    }
    if(document.pointerLockElement)document.exitPointerLock()
    void this.audio.ctx?.suspend()
  }
  private play(explore=false){
    if(this.mode==='play'||this.mode==='loading')return
    if(this.mode==='end'&&this.match.party){this.home();this.rooms.open();return}
    if(this.mode!=='pause'){
      this.match=new Match(obstacles,Math.random,explore)
      this.windows.reset(this.match.glass)
      document.body.dataset.explore=String(explore)
      this.canvas.ariaLabel=gameTitle+' · Kōenji Station'
      this.capturePose(true)
      this.input=control()
      this.input.yaw=this.me.yaw
      this.hit=this.notice=this.damage=this.remainder=0
      this.feed=[];this.over=false
      this.hud(0,this.me)
      this.note(explore?'KŌENJI   /   FREE WALK':'BLUE TEAM   /   FIRST TO '+goal,explore?3:1.65)
    }
    this.clear()
    this.mode='play';document.body.dataset.mode='play'
    this.audio.start()
    this.canvas.focus()
    this.captureMouse()
  }
  private captureMouse(){
    this.fallback=false;el('capture').hidden=true
    try{
      if(!this.canvas.requestPointerLock) this.unlockFallback()
      else void this.canvas.requestPointerLock()?.catch(()=>this.unlockFallback())
    }catch{this.unlockFallback()}
  }
  private unlockFallback(){
    this.fallback=true
    this.note('Mouse capture unavailable · Arrow keys to look · F to fire',4)
  }
  private note(text:string,seconds:number){this.notice=seconds;put('notice',text)}
  private bind(){
    el('play').onclick=()=>this.play()
    el('explore').onclick=()=>this.play(true)
    el('secondary').onclick=()=>this.home()
    el('capture').onclick=()=>{this.audio.start();this.captureMouse()}
    el('guide').onclick=()=>{el('help').hidden=!el('help').hidden;el('guide').setAttribute('aria-expanded',String(!el('help').hidden))}
    el('close').onclick=()=>{el('help').hidden=true;el('guide').setAttribute('aria-expanded','false')}
    const mute=()=>{
      this.audio.mute();put('audio',this.audio.muted?'Sound off':'Sound on')
      if(this.mode==='play')this.note(this.audio.muted?'SOUND OFF':'SOUND ON',.75)
    }
    el('audio').onclick=mute
    el('sens').oninput=()=>{
      this.sensitivity=Number((el('sens') as HTMLInputElement).value)/100
      put('value',this.sensitivity.toFixed(2))
    }
    const pause=()=>{if(this.mode==='play')this.menu('pause')}
    window.addEventListener('blur',pause)
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
    document.addEventListener('pointerlockerror',()=>this.unlockFallback())
    document.addEventListener('pointerlockchange',()=>{
      const was=this.locked
      this.locked=document.pointerLockElement===this.canvas
      if(was&&!this.locked)pause()
      if(this.locked&&this.mode!=='play')document.exitPointerLock()
    })
    window.addEventListener('keydown',e=>{
      if(e.metaKey||e.altKey||el('rooms').hasAttribute('open'))return
      if(e.code==='KeyM'&&!e.repeat&&!e.ctrlKey)mute()
      if(e.code==='Escape'){pause();el('help').hidden=true;return}
      if(this.mode!=='play')return
      if(!/^(Key[WASDRCFQ]|Digit[123]|Arrow(Left|Right|Up|Down)|(Shift|Control)(Left|Right)|Tab|Space)$/.test(e.code))return
      e.preventDefault()
      this.keys.add(e.code)
      if(e.repeat)return
      if(e.code==='Tab'&&!this.match.exploring)this.board.key.press(e.timeStamp)
      if(e.code==='Space')this.input.jump=true
      if(e.code==='Digit1')this.input.switchTo='primary'
      if(e.code==='Digit2')this.input.switchTo='secondary'
      if(e.code==='Digit3')this.input.switchTo='knife'
      if(e.code==='KeyQ')this.input.switchTo=this.me.previousSlot
      if(e.code==='KeyR')this.input.reload=true
    })
    window.addEventListener('keyup',e=>{
      if(e.code==='Tab')this.board.key.release(e.timeStamp)
      this.keys.delete(e.code)
    })
    window.addEventListener('mousemove',e=>{
      if(this.mode!=='play'||this.me.dead||(!this.locked&&!this.fallback))return
      const sens=.00183*this.sensitivity
      this.input.yaw-=clamp(e.movementX,-480,480)*sens
      this.input.pitch=clamp(this.input.pitch-clamp(e.movementY,-480,480)*sens,-1.43,1.43)
    })
    this.canvas.oncontextmenu=e=>e.preventDefault()
    this.canvas.onmousedown=e=>{
      if(this.mode!=='play'||e.button!==0)return
      if(!el('capture').hidden){this.captureMouse();return}
      this.mouse=this.queuedClick=true
    }
    window.addEventListener('mouseup',e=>{if(e.button===0)this.mouse=false})
  }
  private events(){
    const all=this.match.players,me=this.me
    for(const e of this.match.events){
      const p=all[e.id],q=e.other===undefined?undefined:all[e.other]
      const pan=((p.x-me.x)*Math.cos(me.yaw)-(p.z-me.z)*Math.sin(me.yaw))/(1+distance(me,p))
      const strength=p===me?1:.44/(1+.086*distance(me,p))
      switch(e.kind){
        case 'step': this.audio.step(p,(p.walking?.11:.41)*strength,pan);break
        case 'land': this.audio.step(p,.68*strength,pan);break
        case 'shot':
          if(p.slot==='knife')this.audio.swish(strength,pan,!!q)
          else this.audio.effect(p.slot,strength,pan)
          if(e.glass){
            const {index,marks}=e.glass
            if(this.match.party)this.match.glass[index]=marks
            this.windows.strike(e.glass)
            const pane=panes[index],dx=pane.x-me.x,dz=pane.z-me.z
            const d=Math.hypot(dx,dz)
            this.audio.glass(marks.length===breakAt,1/(1+.15*d),(dx*Math.cos(me.yaw)-dz*Math.sin(me.yaw))/(1+d))
          }
          if(p===me){
            if(q){this.hit=.16;this.audio.tone(810,.16,.08,.02)}
          }
          if(q===me){this.damage=.42;this.audio.tone(95,.92,.22)}
          break
        case 'point':
          if(!q)break
          this.feed.unshift({html:'<div><span class="'+color(p)+'">'+htmlName(p)+'</span><em>›</em><span class="'+color(q)+'">'+htmlName(q)+'</span></div>',left:3.4})
          if(p===me){this.note((e.zone==='head'?'HEADSHOT   ':'ELIMINATED   ')+q.name+'   +1',1.05);this.audio.tone(1200,.21,.25,.08)}
          if(q===me){this.note('ELIMINATED BY   '+p.name,1.8);this.clear(true)}
          break
        case 'spawn':
          if(p===me){
            this.input.yaw=p.yaw;this.input.pitch=p.pitch
            this.note('RESPAWNED',.75)
          }
          break
        case 'draw':
        case 'in':
        case 'out':
        case 'slide': {
          const cue=e.kind==='slide'&&p.slot==='primary'?'draw':e.kind
          if(p.slot==='knife'){this.audio.swish(.36*strength,pan,false);break}
          this.audio.effect(p.slot+'_'+cue,.62*strength,pan)
          break
        }
      }
    }
    this.match.events.length=0
  }
  private hud(dt:number,p:Player){
    this.hit-=dt;this.notice-=dt;this.damage-=dt
    if(this.notice<=0)put('notice','')
    for(const item of this.feed)item.left-=dt
    this.feed=this.feed.filter(e=>e.left>0).slice(0,4)
    const html=this.feed.map(e=>e.html).join('')
    if(el('feed').innerHTML!==html)el('feed').innerHTML=html
    put('blue',two(this.match.scores[0]));put('red',two(this.match.scores[1]));put('clock',clock(this.match.time))
    const mode=this.match.elimination?'One life':'Respawn'
    put('teamMode',this.match.party?(this.me.team?'Red':'Blue')+'  ·  '+mode:'')
    put('hp',p.hp);el('life').style.width=p.hp+'%';el('health').style.color=p.hp<30?'#ff896a':'white'
    put('held',equipment[p.slot]);el('stock').dataset.melee=String(p.slot==='knife')
    put('count',p.ammo);put('reserve',p.spare)
    el('target').hidden=!!p.dead||!!p.draw||!!p.loading
    el('hit').style.opacity=String(clamp(this.hit*11,0,1))
    el('hurt').style.opacity=String(clamp(this.damage*2.5,0,1))
    const profile=weapons[p.slot]
    const projection=innerHeight/(2*Math.tan(this.camera.fov*Math.PI/360))
    const radius=clamp((inaccuracy(p)+profile.spread)*projection,3,innerHeight*.06)
    const diameter=(2*Math.round(radius)+10)+'px'
    const target=el('target')
    if(target.style.width!==diameter)target.style.width=target.style.height=diameter
    put('action',this.me.dead&&this.match.elimination?(p===this.me?'Eliminated':'Spectating   '+p.name):p.dead?'Respawning in '+p.dead.toFixed(1):p.slot==='knife'?'':p.loading?(p.spare?'Reloading   ':'Resupplying   ')+p.loading.toFixed(1):p.ammo===0&&!p.spare?'Out of ammo':p.ammo<=Math.ceil(profile.clip*.2)&&p.spare?'R   /   Reload':'')
    const friends=this.match.players.filter(q=>q.team===p.team&&q!==p)
    for(const [i,tag] of this.allyTags.entries()){
      const friend=friends[i]
      if(!friend||friend.dead){tag.hidden=true;continue}
      unit.set(friend.x,eye(friend)+.405,friend.z).project(this.camera)
      tag.hidden=unit.z<0||unit.z>1||Math.abs(unit.x)>.96||Math.abs(unit.y)>.92||!visible(p,friend,this.match.walls,this.match.glass)
      if(!tag.hidden){
        tag.textContent='◆  '+friend.name;tag.className='ally '+color(friend)
        tag.style.left=(50+unit.x*50)+'%';tag.style.top=(50-unit.y*50)+'%'
      }
    }
    this.board.render(this.match,this.me,clock(this.match.time))
    if(this.match.exploring){
      const stance=p.y>0?'Airborne':p.ducked?'Crouched':p.walking?'Walking':'Standing'
      this.canvas.ariaLabel=document.title+' · '+area(p)+' · '+stance
    }
  }
  private capturePose(all=false){
    for(const p of this.match.players)if(all||!this.match.party||p===this.me)Object.assign(this.previous[p.id],p)
  }
  private drawPose(p:Player,t:number){
    if(this.match.party&&p!==this.me)t=clamp(this.elapsed/.05,0,1)
    const last=this.previous[p.id],out=Object.assign(this.display[p.id],p)
    if(p.dead||last.dead||p.moveTime<last.moveTime)return out
    for(const key of ['x','z','y','floor','steps','viewHeight','duck','vy'] as const){
      out[key]=last[key]+(p[key]-last[key])*t
    }
    if(this.match.party&&p!==this.me){
      const delta=p.yaw-last.yaw
      out.yaw=last.yaw+Math.atan2(Math.sin(delta),Math.cos(delta))*t
      out.pitch=last.pitch+(p.pitch-last.pitch)*t
    }
    return out
  }
  frame(dt:number){
    if(this.frozen)return 0
    const play=this.mode==='play'
    const me=this.me
    const p=me.dead&&this.match.elimination?this.match.players.find(q=>q.team===me.team&&!q.dead)??me:me
    if(play){
      this.elapsed+=dt
      this.remainder+=dt
      const down=(key:string)=>Number(this.keys.has(key))
      const u=this.input
      u.yaw+=(down('ArrowLeft')-down('ArrowRight'))*dt*1.8
      u.pitch=clamp(u.pitch+(down('ArrowUp')-down('ArrowDown'))*dt*1.35,-1.43,1.43)
      u.forward=down('KeyW')-down('KeyS');u.side=down('KeyD')-down('KeyA')
      u.walk=!!(down('ShiftLeft')||down('ShiftRight'));u.duck=!!(down('KeyC')||down('ControlLeft')||down('ControlRight'))
      while(this.remainder>=step){
        if(this.remainder<2*step)this.capturePose()
        u.jump=u.jump||!!down('Space')
        u.trigger=this.queuedClick||this.mouse||!!down('KeyF')
        if(this.match.party)this.rooms.predict(u,me,this.match)
        else{this.match.tick(u);this.events()}
        this.queuedClick=u.jump=u.reload=false
        u.switchTo=null
        this.remainder-=step
      }
      this.audio.position(p)
      this.windows.update(dt)
    }
    const t=this.remainder/step
    const cameraPose=play?this.drawPose(p,t):p
    const look=this.camera,angles=viewAngles(cameraPose)
    if(play&&!p.dead&&p===me){
      angles.yaw+=this.input.yaw-p.yaw
      angles.pitch+=this.input.pitch-p.pitch
    }
    const landing=.046*Math.sin(Math.PI*p.land/.18)
    look.position.set(cameraPose.x,eye(cameraPose)-(p.dead?.64:landing),cameraPose.z)
    if(play&&this.match.party&&me===p){
      this.correction.multiplyScalar(Math.exp(-dt*20))
      look.position.add(this.correction)
    }
    look.rotation.set(angles.pitch,angles.yaw,p.dead?-.085:0,'YXZ')
    look.updateMatrixWorld()
    this.view(cameraPose,dt,play&&!this.match.exploring)
    for(let i=0;i<this.actors.length;i++){
      const actor=this.match.players[i]??inactive
      this.actors[i](play&&actor!==inactive?this.drawPose(actor,t):actor,dt,play&&!this.match.exploring,(hard,metal)=>{
        const pan=((actor.x-p.x)*Math.cos(p.yaw)-(actor.z-p.z)*Math.sin(p.yaw))/(1+distance(p,actor))
        const key=(metal?'metal_':'')+(hard?'hard':'soft')+(1+(actor.id+actor.losses)%(metal?3:hard?6:7))
        this.audio.effect(key,.65/(1+.13*distance(p,actor)),pan)
      },actor===p)
    }
    if(play){
      this.hud(dt,p)
      if(this.match.ended&&!this.over){this.over=true;this.menu('end')}
    }
    return Math.min(1,Math.hypot(p.vx,p.vz)*.17)
  }
}
