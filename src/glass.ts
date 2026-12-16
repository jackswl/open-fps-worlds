import {cars,openDoors,trainX,type Block} from './layout.ts'

export const breakAt=5
export const bays=[-5,0,5]
export const doors=[-7.5,-2.5,2.5,7.5]
export const doorGlass={width:.43,height:.96,y:1.36,offset:.395}
const sideGlass={width:1.42,height:1.052,y:1.306,offset:.741}
const planeX=(side:number)=>trainX+side*1.458
function pairs(centers:number[],size:typeof sideGlass){
  return centers.flatMap(center=>[-1,1].flatMap(side=>[-1,1].map(half=>({
    x:planeX(side),y:size.y,z:center+half*size.offset,width:size.width,height:size.height
  }))))
}
export const panes=[
  ...pairs(cars.flatMap(car=>bays.map(offset=>car+offset)),sideGlass),
  ...pairs(cars.flatMap(car=>doors.map(offset=>car+offset)).filter(z=>!openDoors.includes(z)),doorGlass)
]

export type Mark=[number,number]
export type GlassState=Mark[][]
export type GlassHit={index:number,marks:Mark[],direction:number}
export function freshGlass():GlassState{return panes.map(()=>[])}

export type Ray={x:number,y:number,z:number,a:number,b:number,c:number}
export function windowContact(r:Ray,wall:Block){
  if(!r.a)return
  const x=planeX(Math.sign(wall.x-trainX))
  const t=(x-r.x)/r.a
  const y=r.y+r.b*t,z=r.z+r.c*t
  if(t<0||Math.abs(wall.z-z)>wall.d)return
  const index=panes.findIndex(p=>p.x===x&&Math.abs(p.z-z)<p.width/2&&Math.abs(p.y-y)<p.height/2)
  if(index<0)return
  const p=panes[index]
  if(p.width===sideGlass.width&&Math.abs(y-1.004)<.012)return
  const mark:Mark=[.5+(p.z-z)/p.width,.5+(p.y-y)/p.height]
  return {index,mark,direction:Math.sign(r.a)}
}
