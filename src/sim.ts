import {clamp,handling,kick,profile,recover,shotDirection,unit,weapons,type Slot} from './handling.ts'
export {clamp}
import {hallY,localX,platforms,type Block} from './layout.ts'
import {movePlayer,movementState} from './movement.ts'
import {navigation} from './navigation.ts'
import {footwork,shuffle} from './botMovement.ts'
import {breakAt,freshGlass,windowContact,type GlassHit,type GlassState,type Ray} from './glass.ts'
export type {Block}
export const step=1/120, goal=12, duration=180, clip=profile.clip
export const control=()=>({forward:0,side:0,yaw:.046,pitch:-.03,walk:false,duck:false,jump:false,trigger:false,reload:false,switchTo:null as Slot|null})
export type Input=ReturnType<typeof control>
export const teamSize=5
export type Seat={name:string}
export type Party={roster:Seat[],respawn:boolean}
export function player(id:number){
  return {id,team:id%2,name:id===0?'YOU':id>0?'Bot '+id:'Guest',left:false,x:0,y:0,z:0,floor:0,lower:false,vx:0,vy:0,vz:0,yaw:0,pitch:0,
    hp:100,ping:-1,slot:'primary' as Slot,previousSlot:'secondary' as Slot,draw:0,pressed:false,
    inventory:{primary:{ammo:clip,spare:profile.reserve},secondary:{ammo:weapons.secondary.clip,spare:weapons.secondary.reserve}},
    ammo:clip,spare:profile.reserve,delay:0,loading:0,guard:0,aim:handling(),
    ...movementState(),land:0,
    dead:0,frags:0,assists:0,losses:0,steps:0,wait:0,focus:-1,hurt:0,
    burst:0,errorYaw:0,errorPitch:0}
}
export type Player=ReturnType<typeof player>
export const eye=(p:Player)=>p.floor+p.y+p.viewHeight
export const distance=(a:Player,b:Player)=>Math.hypot(a.x-b.x,a.z-b.z)
const gap=(n:number)=>n>1e-9?n:0
const crossed=(remaining:number,total:number,cycle:number)=>
  remaining>total*(1-cycle)-step && remaining<=total*(1-cycle)

function equip(p:Player,slot:Slot){
  if(p.slot!=='knife')p.inventory[p.slot]={ammo:p.ammo,spare:p.spare}
  const stored=slot==='knife'?{ammo:0,spare:0}:p.inventory[slot]
  p.previousSlot=p.slot
  p.slot=slot;p.ammo=stored.ammo;p.spare=stored.spare
  p.loading=p.delay=p.burst=0
  p.draw=weapons[slot].draw
  p.aim=handling()
}

export function advance(p:Player,u:Input,walls:Block[],dt=step){
  p.yaw=u.yaw;p.pitch=u.pitch
  p.land=gap(p.land-dt)
  const impact=movePlayer(p,u,walls,dt)
  if(impact>0){
    p.land=.18
    const penalty=Math.min(1,impact*profile.landing)
    p.aim.penalty+=penalty
    p.aim.pitch-=.2*Math.asin(penalty)
  }
  recover(p,dt)
}

function box(r:Ray,x:number,y:number,z:number,w:number,h:number,d:number){
  const dx=x-r.x,dy=y-r.y,dz=z-r.z
  const a=r.a||1e-10,b=r.b||1e-10,c=r.c||1e-10
  const near=Math.max(0,dx/a-Math.abs(w/a),dy/b-Math.abs(h/b),dz/c-Math.abs(d/c))
  const far=Math.min(dx/a+Math.abs(w/a),dy/b+Math.abs(h/b),dz/c+Math.abs(d/c))
  return far>=near?near:Infinity
}
function barrier(r:Ray,walls:Block[],glass?:GlassState){
  let limit=Infinity
  let pane:ReturnType<typeof windowContact>
  for(const b of walls){
    if(b.walkOnly)continue
    const height=b.h??3.5
    const d=box(r,b.x,(b.y??0)+height/2,b.z,b.w,height/2,b.d)
    if(d>=limit)continue
    const contact=b.trainSide&&glass?windowContact(r,b):undefined
    if(contact&&glass![contact.index].length>=breakAt)continue
    limit=d;pane=contact
  }
  return {limit,pane}
}
export function visible(p:Player,q:Player,walls:Block[],glass?:GlassState){
  return barrier({x:p.x,y:eye(p),z:p.z,a:q.x-p.x,b:eye(q)-.17-eye(p),c:q.z-p.z},walls,glass).limit>=1
}
type Zone='head'|'torso'|'legs'
function resolveImpact(p:Player,others:Player[],walls:Block[],random:()=>number,glass?:GlassState){
  const r={x:p.x,y:eye(p),z:p.z,...shotDirection(p,random)}
  const {limit,pane}=barrier(r,walls,glass)
  let d=limit,hit:{target:Player,zone:Zone,damage:number}|undefined
  for(const q of others){
    if(q.team===p.team||q.dead||q.guard>0)continue
    const neck=eye(q)-.12,waist=q.floor+q.y+.8-.4*q.duck
    const head=box(r,q.x,neck+.155,q.z,.15,.155,.15)
    const torso=box(r,q.x,(waist+neck)/2,q.z,.26,(neck-waist)/2,.22)
    const legs=box(r,q.x,(q.floor+q.y+waist)/2,q.z,.21,(waist-q.floor-q.y)/2,.19)
    const near=Math.min(head,torso,legs)
    if(near>=d||(p.slot==='knife'&&near>1.65))continue
    d=near
    const zone=near===head?'head':near===legs?'legs':'torso'
    const scale=p.slot==='knife'?1:zone==='head'?4:zone==='legs'?.75:1
    const gear=weapons[p.slot]
    const damage=Math.floor(gear.damage*scale*gear.rangeModifier**(d/(500*unit)))
    hit={target:q,zone,damage}
  }
  return {hit,pane:hit||p.slot==='knife'?undefined:pane}
}
export function impact(p:Player,others:Player[],walls:Block[],random:()=>number=()=>0,glass?:GlassState){
  return resolveImpact(p,others,walls,random,glass).hit
}
export function trace(p:Player,others:Player[],walls:Block[]){
  return impact(p,others,walls)?.target
}
export type Event={kind:'shot'|'point'|'spawn'|'load'|'ready'|'step'|'land'|'draw'|'out'|'in'|'slide',id:number,other?:number,zone?:Zone,glass?:GlassHit}
export class Match{
  glass=freshGlass()
  players=[0,1,2,3].map(player)
  scores=[0,0]
  time=duration
  ended=false
  events:Event[]=[]
  walls:Block[]
  private route?:ReturnType<typeof navigation>
  private motions=new Map<number,ReturnType<typeof footwork>>()
  private paths=new Map<number,{target:number,until:number,points:ReturnType<ReturnType<typeof navigation>>}>()
  private contributions=new Map<Player,Map<Player,number>>()
  private station:boolean
  random:()=>number
  exploring:boolean
  party?:Party
  get elimination(){return this.party?.respawn===false}
  get winner(){
    if(this.party)for(const team of [0,1]){
      if(!this.players.some(p=>p.team===team&&!p.left&&(!this.elimination||!p.dead)))return 1-team
    }
    const [a,b]=this.scores
    return a===b?-1:a>b?0:1
  }
  constructor(walls:Block[],random=Math.random,exploring=false,party?:Party){
    if(party){
      if(party.roster.length!==teamSize*2)throw Error('Incomplete teams')
      this.party=party
      this.players=party.roster.map((_,id)=>player(id))
    }
    this.exploring=exploring
    this.walls=walls
    this.random=random
    this.station=walls.some(b=>b.lower)
    this.players.forEach(p=>this.spawn(p,true))
    if(exploring)for(const bot of this.players.slice(1))bot.dead=Infinity
  }
  private resetDamage(p:Player){
    this.contributions.delete(p)
    for(const hits of this.contributions.values())hits.delete(p)
  }
  private recordDamage(victim:Player,attacker:Player,amount:number){
    const hits=this.contributions.get(victim)??new Map<Player,number>()
    if(victim.hp>0){
      hits.set(attacker,(hits.get(attacker)??0)+amount)
      this.contributions.set(victim,hits)
      return
    }
    let helper:Player|undefined,best=0
    for(const [candidate,damage] of hits){
      if(candidate===attacker||candidate.left||damage<=best)continue
      helper=candidate;best=damage
    }
    if(helper)helper.assists++
    if(this.elimination)this.contributions.delete(victim)
    else this.resetDamage(victim)
  }
  spawn(p:Player,initial=false){
    this.resetDamage(p)
    const side=p.team?-1:1
    this.paths.delete(p.id)
    this.motions.delete(p.id)
    let x=0,z=0,lower=false,best=-Infinity
    if(initial&&this.party){
      const row=Math.floor(p.id/2)
      x=platforms[p.team]+(row%2?-2.05:2.05)*side
      z=(30+4*row)*side
    }else if(initial){
      const spots=this.station?
        [[-1.82,12.76],[localX+2.05,-30],[-2.21,6.92],[localX-2.05,-38]]:
        [[2.36,10.26],[1.75,-6],[1.24,5.7],[-2.15,-9.25]]
      ;[x,z]=spots[p.id]
    }else{
      const foes=this.players.filter(t=>t.team!==p.team&&!t.dead)
      const transfer=this.station&&p.id!==0&&this.random()<.23
      for(const sx of transfer?[-6]:this.station?[2.26,-2.26,localX+2.05,localX-2.05,-6]:[2.26,-2.26]){
        for(const sz of [13,20,30,40,49,-13,-20,-30,-40,-49]){
          const downstairs=sx===-6
          if(downstairs&&Math.abs(sz)!==20)continue
          const spacing=Math.min(25,...foes.map(t=>Math.hypot(sx-t.x,sz-t.z)))
          const crowded=this.players.some(t=>t!==p&&!t.dead&&Math.hypot(sx-t.x,sz-t.z)<3)
          const grade=Math.min(20,spacing)-Math.abs(sz)*.18+(sz*side>0?5:0)-(crowded?20:0)+this.random()*9
          if(grade>best){best=grade;x=sx;z=sz;lower=downstairs}
        }
      }
    }
    const yaw=initial&&!this.party&&p.id===0?(this.station?.39:.046):Math.atan2(.25*(x+6),z)
    Object.assign(p,player(p.id),{ping:p.ping,frags:p.frags,assists:p.assists,losses:p.losses,x,z,lower,floor:lower?hallY:0,yaw,pitch:-.03,
      guard:initial?0:1.25,wait:initial?1.1+this.random()*.8:.48})
    const seat=this.party?.roster[p.id]
    if(seat)p.name=seat.name
    if(!initial)this.events.push({kind:'spawn',id:p.id})
  }
  bot(p:Player){
    const u=control()
    const foes=this.players.filter(q=>q.team!==p.team&&!q.dead)
    const seen=foes.filter(q=>visible(p,q,this.walls,this.glass)&&q.guard<=0)
    const cost=(a:Player)=>distance(p,a)+(p.lower===a.lower?0:9)
    const nearest=(a:Player,b:Player)=>cost(a)-cost(b)
    const q=seen.sort(nearest)[0]||foes.sort(nearest)[0]
    if(!q){p.burst=0;p.focus=-1;u.yaw=p.yaw;u.pitch=p.pitch;return u}
    const range=distance(p,q),inSight=seen.length>0
    if(!p.draw&&!p.loading){
      if(p.slot==='primary'&&!p.ammo&&p.inventory.secondary.ammo&&inSight)u.switchTo='secondary'
      if(p.slot==='secondary'&&(!inSight||!p.ammo))u.switchTo='primary'
      if(!inSight&&p.slot==='primary'&&p.ammo<clip/3)u.reload=true
    }
    if(!inSight||p.focus!==q.id){
      p.burst=0;p.errorYaw=p.errorPitch=0
      p.focus=inSight?q.id:-1
      if(inSight)p.wait=Math.max(.47+this.random()*.4,p.wait)
    }
    if(inSight&&!p.loading&&!p.draw&&p.ammo&&p.wait<=0&&!p.burst){
      p.burst=p.slot==='secondary'?1:range>18?2:3
      p.errorYaw=(this.random()-.5)*(.045+.25/Math.max(3,range))
      p.errorPitch=(this.random()-.5)*.034
    }
    let targetX=q.x,targetZ=q.z
    if(!inSight){
      let path=this.paths.get(p.id)
      if(!path||path.target!==q.id||this.time<path.until){
        this.route??=navigation(this.walls)
        path={target:q.id,until:this.time-.42,points:this.route(p,q)}
        this.paths.set(p.id,path)
      }
      const points=path.points
      while(points.length&&Math.hypot(points[0].x-p.x,points[0].z-p.z)<.39)points.shift()
      if(points.length){
        const next=points[0]
        targetX=next.x;targetZ=next.z
        for(let i=1;i<Math.min(5,points.length);i++){
          const point=points[i]
          if(Math.abs((point.x-p.x)*(next.z-p.z)-(point.z-p.z)*(next.x-p.x))>.095)break
          targetX=point.x;targetZ=point.z
        }
      }
    }else this.paths.delete(p.id)
    const heading=Math.atan2(p.x-targetX,p.z-targetZ)+p.errorYaw
    let angle=heading-p.yaw
    angle=Math.atan2(Math.sin(angle),Math.cos(angle))
    u.yaw=p.yaw+clamp(angle,-.068,.068)
    const pitch=inSight?Math.atan2(eye(q)-.36-eye(p),range)+p.errorPitch:0
    u.pitch=p.pitch+clamp(pitch-p.pitch,-.04,.04)
    if(!inSight){
      u.forward=Math.cos(heading-u.yaw)
      u.side=-Math.sin(heading-u.yaw)
    }else{
      let motion=this.motions.get(p.id)
      if(!motion){
        motion=footwork()
        this.motions.set(p.id,motion)
      }
      shuffle(p,u,motion,range,this.walls,this.random)
    }
    if(p.burst){
      if(u.walk||u.duck)u.forward=u.side=0
      u.trigger=Math.abs(angle)<.04&&Math.abs(pitch-p.pitch)<.04
    }
    return u
  }
  disconnect(id:number){
    const p=this.players[id]
    if(!this.party||p.left||this.ended)return
    if(this.elimination&&!p.dead)this.scores[1-p.team]++
    this.resetDamage(p)
    p.left=true;p.dead=2.35;p.hp=0
    if(!this.players.some(q=>q.team===p.team&&!q.left&&(!this.elimination||!q.dead)))this.ended=true
  }
  tick(input:Input,controls?:readonly Input[]){
    if(this.ended)return
    if(!this.exploring)this.time=gap(this.time-step)
    for(const p of this.players){
      if(p.dead){
        if(this.elimination||p.left)continue
        p.dead=gap(p.dead-step)
        if(!p.dead)this.spawn(p)
        continue
      }
      for(const key of ['guard','hurt','wait'] as const)p[key]=gap(p[key]-step)
      p.delay=p.delay>0?p.delay-step:0
      const u=this.party?controls?.[p.id]??control():p.id===0?input:this.bot(p)
      const pressed=u.trigger&&!p.pressed
      p.pressed=u.trigger
      if(!this.exploring&&u.switchTo&&u.switchTo!==p.slot)equip(p,u.switchTo)
      const gear=weapons[p.slot]
      const foot=Math.floor(p.steps/.94),airborne=p.y>0
      advance(p,u,this.walls)
      if(airborne&&!p.y)this.events.push({kind:'land',id:p.id})
      else if(!p.duck&&Math.floor(p.steps/.94)!==foot)this.events.push({kind:'step',id:p.id})
      if(this.exploring)continue
      if(p.draw>0){
        if(crossed(p.draw,gear.draw,gear.cues.draw))this.events.push({kind:'draw',id:p.id})
        p.draw=gap(p.draw-step)
        continue
      }
      if(p.loading>0){
        const length=p.spare?gear.reload:gear.resupply
        const cue=(fraction:number)=>crossed(p.loading,length,fraction)
        if(cue(gear.cues.clipout))this.events.push({kind:'out',id:p.id})
        if(cue(gear.cues.clipin))this.events.push({kind:'in',id:p.id})
        if(cue(gear.cues.slideback))this.events.push({kind:'slide',id:p.id})
        p.loading=gap(p.loading-step)
        if(!p.loading){
          if(p.spare===0)p.spare=gear.reserve
          const amount=Math.min(gear.clip-p.ammo,p.spare)
          p.ammo+=amount;p.spare-=amount
          this.events.push({kind:'ready',id:p.id})
        }
        continue
      }
      const melee=p.slot==='knife'
      if(!melee&&((u.reload&&p.ammo<gear.clip&&p.spare)||(!p.ammo&&p.delay<=0))){
        p.burst=0
        p.loading=p.spare?gear.reload:gear.resupply
        this.events.push({kind:'load',id:p.id});continue
      }
      if(!u.trigger||(p.slot==='secondary'&&!pressed)||p.delay>1e-9||(!melee&&p.ammo<=0))continue
      p.guard=0;p.delay+=gear.cycle
      if(!melee)p.ammo--
      const {hit,pane}=resolveImpact(p,this.players,this.walls,this.random,this.glass)
      let glass:GlassHit|undefined
      if(pane){
        const marks=this.glass[pane.index]
        marks.push(pane.mark)
        glass={index:pane.index,marks:marks.slice(),direction:pane.direction}
      }
      kick(p.aim,p.slot)
      if(p.burst>0&&--p.burst===0)p.wait=.55+this.random()*.5
      this.events.push({kind:'shot',id:p.id,other:hit?.target.id,zone:hit?.zone,glass})
      if(!hit)continue
      const victim=hit.target
      victim.hp=gap(victim.hp-hit.damage);victim.hurt=.36
      this.recordDamage(victim,p,hit.damage)
      if(!victim.hp){
        victim.dead=2.35;victim.losses++;p.frags++;this.scores[p.team]++
        this.events.push({kind:'point',id:p.id,other:victim.id,zone:hit.zone})
        if(this.elimination?!this.players.some(q=>q.team===victim.team&&!q.dead):this.scores[p.team]===goal){this.ended=true;break}
      }
    }
    if(!this.time)this.ended=true
  }
}
