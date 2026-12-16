import {stationModule} from '#station-engine'
import {unit,profile} from './handling.ts'
import {cars,gateBoards,platformSigns,floorAt,hallX,hallY,hallHeight,hullRadius,nearStair,openDoors,
  platforms,riser,seam,stairCount,stairEnd,stairStart,trainX,tread,type Block} from './layout.ts'
import type {Input,Player} from './sim.ts'

type Engine={
  memory:WebAssembly.Memory
  frame():number
  solids(count:number):number
  advance():void
}
const engine=new WebAssembly.Instance(stationModule).exports as Engine
const frame=new Float32Array(engine.memory.buffer,engine.frame(),28)
let loaded:Block[]|undefined
let station=false

function loadWorld(walls:Block[]){
  const data:number[]=[]
  const solid=(x:number,z:number,w:number,d:number,bottom:number,top:number,r=hullRadius)=>{
    data.push((x-w/2-r)/unit,(z-d/2-r)/unit,bottom/unit,
              (x+w/2+r)/unit,(z+d/2+r)/unit,top/unit)
  }
  station=walls.some(b=>b.lower)
  for(const b of walls){
    if(b.rayOnly||(b.lower&&b.walkOnly))continue
    const base=b.y??0
    solid(b.x,b.z,b.w*2,b.d*2,base,base+(b.solidHeight??b.h??3.5))
  }
  if(station){
    solid(hallX,0,20,57,hallY-.5,hallY)
    const ceiling=hallY+hallHeight
    for(const [x,w] of [[-14.5,2.85],[hallX,10.075],[2.5,3]])
      solid(x,0,w,108,ceiling,0)
    for(const x of platforms){
      solid(x,0,2,stairStart*2,ceiling,0,0)
      for(const s of [-1,1]){
        solid(x,s*stairStart,2,.09,hallY,ceiling)
        solid(x,s*11.79,2.1,.16,2.405,2.955)
        solid(x,s*(54+19.68)/2,2,54-19.68,-1.77,0)
        solid(x,s*(28+stairEnd)/2,2,28-stairEnd,ceiling,-1.77)
        for(let i=0;i<stairCount-1;i++){
          const z=stairStart+(i+.5)*tread
          solid(x,s*(z-.001),2,tread+.002,hallY,-riser*(i+1),0)
        }
      }
    }
    for(const s of [-1,1])solid(hallX,s*53.77,20,.12,0,5)
    for(const {x,z,w,d,y,h} of platformSigns)solid(x,z,w,d,y,y+h)
    for(const x of gateBoards)solid(x,0,3.11,.17,hallY+2.76,hallY+3.56)
    solid(hallX-1.68,0,.57,.26,hallY+2.69,hallY+3.26)
    solid(hallX,0,2.595,.17,ceiling-.77,ceiling-.22)
    for(const x of platforms)for(const s of [-1,1])
      solid(x,s*(stairEnd+.86),2.085,.17,ceiling-.77,ceiling-.265)
    for(const car of cars){
      solid(trainX,car,2.94,20,2.174,2.74)
      for(const d of [-1,1])solid(trainX,car+d*9.83,2.82,.35,2.039,2.33)
    }
    for(const z of openDoors)for(const s of [-1,1])solid(trainX+s*1.43,z,.14,1.68,2.076,2.39)
  }else{
    solid(0,0,512,512,-1,0)
  }
  const ptr=engine.solids(data.length/6)
  if(!ptr)throw Error('Too many station collision boxes')
  new Float32Array(engine.memory.buffer,ptr,data.length).set(data)
  loaded=walls
}

export function movementState(){
  return {viewHeight:64*unit,duck:0,duckSpeed:8,flags:0,transition:false,ducked:false,
    lastDuck:-1,lastX:0,lastZ:0,oldButtons:0,walking:false,wear:0,moveTime:0,stepOffset:0}
}

export function movePlayer(p:Player,u:Input,walls:Block[],dt:number){
  if(walls!==loaded)loadWorld(walls)
  const oldX=p.x,oldZ=p.z,air=p.y>0
  frame[0]=p.x/unit;frame[1]=p.z/unit;frame[2]=(p.floor+p.y+p.stepOffset)/unit
  frame[3]=p.vx/unit;frame[4]=p.vz/unit;frame[5]=p.vy/unit
  frame[6]=u.forward;frame[7]=u.side;frame[8]=Math.sin(p.yaw);frame[9]=Math.cos(p.yaw)
  frame[10]=Number(u.duck)+2*Number(u.jump)+4*Number(u.walk)
  frame[11]=p.oldButtons;frame[12]=profile.speed/unit;frame[13]=p.moveTime;frame[14]=dt
  frame[15]=Number(!air);frame[16]=p.duck;frame[17]=p.duckSpeed;frame[18]=p.flags
  frame[19]=Number(p.transition);frame[20]=Number(p.ducked);frame[21]=p.lastDuck
  frame[22]=p.lastX;frame[23]=p.lastZ;frame[24]=p.wear*100;frame[25]=p.viewHeight/unit
  engine.advance()
  p.x=frame[0]*unit;p.z=frame[1]*unit
  p.vx=frame[3]*unit;p.vz=frame[4]*unit;p.vy=frame[5]*unit
  p.oldButtons=frame[11];p.moveTime+=dt
  p.duck=frame[16];p.duckSpeed=frame[17];p.flags=frame[18]
  p.transition=!!frame[19];p.ducked=!!frame[20];p.lastDuck=frame[21]
  p.lastX=frame[22];p.lastZ=frame[23];p.wear=frame[24]/100
  p.viewHeight=frame[25]*unit;p.walking=!!frame[26]
  const feet=frame[2]*unit,grounded=!!frame[15]
  const d=Math.abs(p.z)
  const flight=station&&nearStair(p.x)&&d>=stairStart&&d<=stairEnd&&
    ((d<19.68&&feet<0)||feet< -1.77)
  p.lower=flight?d>=seam:feet< -1.77
  const floor=station?floorAt(p.x,p.z,p.lower):0
  if(grounded){
    if(flight)p.floor=Math.min(floor,p.floor+p.y+dt*5)
    else p.floor=Math.abs(feet-floor)<1e-5?floor:feet
    p.stepOffset=feet-p.floor
    p.y=0
    p.steps+=Math.hypot(p.x-oldX,p.z-oldZ)
  }else{
    p.stepOffset=Math.min(0,p.stepOffset+1.5*dt)
    const visibleFeet=feet-p.stepOffset
    p.floor=Math.min(visibleFeet,floor)
    p.y=Math.max(1e-6,visibleFeet-p.floor)
  }
  return air&&grounded?frame[27]:0
}
