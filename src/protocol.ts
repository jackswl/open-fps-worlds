import {clamp,control,type Event,type Input,type Party,type Player} from './sim.ts'
import type {GlassState} from './glass.ts'

export const batch=6
export type Listing={code:string,host:string,respawn:boolean,count:number}
export type RoomInfo=Listing&{listed:boolean,names:(string|null)[],id:number}
export type Snapshot={
  type:'frame',me:Player,ack:number,others:number[][],time:number,scores:number[],ended:boolean,
  events:Event[]
}
export type Message=Snapshot|{type:'probe',id:number}|{type:'list',rooms:Listing[]}|{type:'lobby',room:RoomInfo}|
  {type:'error',message:string}|{type:'start',id:number,party:Party,token:string,glass?:GlassState}


export function encode(u:Input){
  return [u.forward,u.side,u.yaw,u.pitch,Number(u.walk)+2*Number(u.duck)+4*Number(u.jump)+
    8*Number(u.trigger)+16*Number(u.reload),u.switchTo==='primary'?1:u.switchTo==='secondary'?2:u.switchTo==='knife'?3:0]
}
export function decode(a:unknown):Input|undefined{
  if(!Array.isArray(a)||a.length!==6||!a.every(Number.isFinite))return
  const [f,s,yaw,pitch,b,slot]=a
  return {...control(),forward:clamp(f,-1,1),side:clamp(s,-1,1),yaw:clamp(yaw,-1e4,1e4),pitch:clamp(pitch,-1.43,1.43),
    walk:!!(b&1),duck:!!(b&2),jump:!!(b&4),trigger:!!(b&8),reload:!!(b&16),
    switchTo:slot===1?'primary':slot===2?'secondary':slot===3?'knife':null}
}

const keys=['x','z','floor','y','vx','vy','vz','yaw','pitch','viewHeight','duck','steps','hp','frags',
  'losses','dead','hurt','loading','ammo','spare','moveTime','land'] as const
const r=(n:number)=>Math.round(n*1000)
export function pose(p:Player){
  return [p.id,...keys.map(k=>r(p[k])),+p.lower,+p.left,p.slot==='knife'?2:+(p.slot==='secondary'),r(p.aim.yaw),r(p.aim.pitch),r(Math.min(10,p.aim.sinceShot)),p.assists,p.ping]
}
export function unpack(p:Player,row:number[]){
  let i=1
  for(const k of keys)p[k]=row[i++]/1000
  p.lower=!!row[i++];p.left=!!row[i++];p.slot=row[i]===2?'knife':row[i]?'secondary':'primary';i++
  p.aim.yaw=row[i++]/1000;p.aim.pitch=row[i++]/1000;p.aim.sinceShot=row[i++]/1000
  p.assists=row[i++]??0;p.ping=row[i]??-1
}
