import {hallY,hullRadius,nearStair,onTrain,stairEnd,stairStart,type Block} from './layout.ts'
import type {Input,Player} from './sim.ts'

export const footwork=()=>({
  next:0,jumpAfter:0,direction:0,forward:0,side:0,walk:false,duck:false,hurt:false
})

function onSteps(x:number,z:number){
  return nearStair(x)&&Math.abs(z)>stairStart-.6&&Math.abs(z)<stairEnd+.6
}

function clear(p:Player,walls:Block[],dx:number,dz:number){
  const x=p.x+dx,z=p.z+dz
  if(Math.abs(z)>(p.lower?27.4:53.2)||onSteps(x,z))return false
  for(const b of walls){
    if(b.rayOnly||!!b.lower!==p.lower)continue
    if(Math.abs(x-b.x)<b.w+hullRadius&&Math.abs(z-b.z)<b.d+hullRadius)return false
  }
  return true
}

export function shuffle(p:Player,u:Input,m:ReturnType<typeof footwork>,range:number,walls:Block[],random:()=>number){
  const now=p.moveTime
  const flinch=p.hurt>0&&!m.hurt
  m.hurt=p.hurt>0
  if(p.y>0)return
  if(onSteps(p.x,p.z)){
    u.forward=range>3?1:0
    u.walk=true
    m.next=0
    return
  }
  if(now>=m.next||flinch){
    const pause=!flinch&&m.side!==0&&random()<.29
    const run=flinch||random()<.43
    const side=m.direction&&random()<.76?-m.direction:random()<.5?-1:1
    const dx=Math.cos(u.yaw)*side,dz=-Math.sin(u.yaw)*side
    const room=run?.98:.63
    m.side=pause?0:clear(p,walls,room*dx,room*dz)?side:clear(p,walls,-room*dx,-room*dz)?-side:0
    if(m.side)m.direction=m.side
    m.forward=pause?0:range<4?-1:range>13?1:random()<.38?(random()<.5?-.55:.55):0
    m.walk=!run
    m.duck=!flinch&&range>7&&random()<(pause?.37:.06)
    m.next=now+(pause?.09+.15*random():.21+.33*random())
    if(!pause&&now>=m.jumpAfter&&!p.duck&&!p.land&&!p.burst&&!p.loading&&
       p.floor===(p.lower?hallY:0)&&(p.lower||!onTrain(p.x))&&Math.hypot(p.vx,p.vz)>1.4&&
       random()<(flinch?.28:.12)&&clear(p,walls,p.vx*.34,p.vz*.34)&&clear(p,walls,p.vx*.7,p.vz*.7)){
      u.jump=true
      m.duck=false
      m.jumpAfter=now+3.2+random()*3.4
      m.next=now+.72
    }
  }
  u.side=m.side
  u.forward=m.forward
  u.duck=m.duck
  u.walk=m.walk
}
