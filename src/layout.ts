export type Block={x:number,z:number,w:number,d:number,h?:number,y?:number,
  lower?:boolean,rayOnly?:boolean,walkOnly?:boolean,solidHeight?:number,trainSide?:boolean}
export const localX=-12.075, trainX=-5.99, hallY=-6.3, hallX=-6
export const platforms=[0,localX]
export const columns=Array.from({length:13},(_,i)=>(i-6)*8)
export const localSeats=[-44,-26,-4,28,44],rapidSeats=[-43.84,-34.8,-4,21.9,35.7,45.6]
export const localDisplays=[-35,-29,-9.5,5,9.5,22,35],rapidDisplays=[-38.12,-21.67,-6.56,1.52,9.95,27.4,42.41]
export const vending=[[4.55,1,false],[3.21,1,true],[-28.36,-1,false]] as const
export const bins=[[5.57,1],[-29.38,-1]] as const
export const cars=[-17.5,2.5,22.5]
export const openDoors=[-25,-15,-10,0,5,10,20,30]
export const gateX=[-3.9,-8.68]
export const gateBanks=Array.from({length:9},(_,i)=>hallX+1.54*(i-4))
export const pillars=[-9,-3].flatMap(x=>[-22,-14,-7,7,14,22].map(z=>({x,z})))
export const hallBays=[-1,1].flatMap(s=>[
  {kind:'counter',x:hallX,z:s*27.01,w:5.28,d:1.78,h:3.45,s},
  {kind:'drinks',x:hallX-5.54*s,z:s*27.32,w:3.32,d:1.04,h:1.9,s},
  {kind:'lockers',x:hallX+5.54*s,z:s*27.52,w:3.6,d:.72,h:2.22,s}
])
export const gateBoards=[hallX-3.55,hallX+3.55]
export const booths=[-13.9,1.9]
export const boardX=hallX-1.58,boards=[-11,11]
export const stairCount=36,tread=.27,riser=-hallY/stairCount,stairStart=12,stairEnd=stairStart+stairCount*tread
export const hallHeight=-2.28-hallY
export const hullRadius=.4
export const rapidNames=[-37.7,-21.7,-5.7,5.7,21.7,37.7],localNames=[-44,-28,-6,4,22,36,44]
export const localLines=[-39,-18,1.9,18,39],destinations=[-26.4,13.7,45.7],departures=[-9.3,25.9]
export const nameY=(z:number,seats:number[])=>seats.some(seat=>Math.abs(z-seat)<3.2)?2.93:2.38
export const crossingY=(z:number)=>Math.abs(z)>=12&&Math.abs(z)<20||z===45.7?3.03:2.42
const board=(x:number,z:number,w:number,h:number,y=2.42,d=.17)=>({x,z,w,h,y,d})
export const platformSigns=[
  ...rapidNames.map(z=>board(0,z,.17,.767,nameY(z,rapidSeats),2.32)),
  ...localNames.map(z=>board(localX,z,.17,.767,nameY(z,localSeats),2.32)),
  ...localLines.map(z=>board(localX+1.63,z,2.17,.678,crossingY(z))),
  ...columns.filter(z=>z%16!==0).map(z=>board(localX+1.7,z,.23,.739,2.3705,2.24)),
  ...[-1,1].flatMap(s=>[
    ...destinations.map(z=>board(s*1.83,z,2.19,.655,crossingY(z))),
    ...departures.map(z=>board(s*1.66,z,2.34,.70))
  ]),
  board(0,-19.82,1.78,.54,crossingY(-19.82))
]
export const onTrain=(x:number)=>x>gateX[1]&&x<gateX[0]
export const surfaceAt=(x:number,floor:number)=>floor<-.01?'tile':onTrain(x)?'metal':'concrete'
export function nearStair(x:number){
  return Math.abs(x)<.96||Math.abs(x-localX)<.96
}
export const seam=19.1
export function floorAt(x:number,z:number,lower:boolean){
  const d=Math.abs(z)
  if(nearStair(x)&&d>=stairStart&&d<=stairEnd&&lower===(d>=seam))
    return -(d-stairStart)*riser/tread
  return lower?hallY:0
}

export function structure(){
  const walls:Block[]=[]
  const add=(x:number,z:number,w:number,d:number,h:number,options:Partial<Block>={})=>
    walls.push({x,z,w:w/2,d:d/2,h,...options})
  const hall={lower:true,y:hallY}
  const partition={...hall,rayOnly:true}
  for(const x of platforms){
    for(const side of [-1,1]){
      for(const edge of [-1,1]){
        const sx=x+edge
        add(sx,side*15.84,.14,7.68,1.07-hallY,{y:hallY})
        add(sx,side*(stairStart+stairEnd)/2,.16,stairEnd-stairStart,hallHeight,hall)
      }
      add(x,side*19.72,2.12,.12,2.83,{y:-1.77})
      add(x,side*15.2,2,6.4,2.75,{...hall,walkOnly:true})
      add(x,side*12,2,.09,hallHeight,partition)
      for(let n=0;n<stairCount;n+=2){
        const height=-hallY-(n+2)*riser
        if(height>0)add(x,side*(12+tread*(n+1)),1.94,2*tread,height,partition)
      }
    }
  }
  for(const [x,w] of [[-14.5,2.85],[hallX,10.075],[2.5,3]])
    add(x,0,w,56,1.77,{y:-1.77,rayOnly:true})
  for(const x of platforms){
    add(x,0,2,24,1.77,{y:-1.77,rayOnly:true})
    for(const s of [-1,1])add(x,s*23.84,2,8.32,1.77,{y:-1.77,rayOnly:true})
  }
  add(-15.63,0,.16,108,1.15,{solidHeight:4})
  add(3.9,0,.35,108,1.25,{solidHeight:4})
  for(const [i,x] of gateX.entries()){
    const s=i?-1:1
    let from=-54
    for(const z of [...openDoors,55.08]){
      const to=z-1.08
      add(x,(from+to)/2,.35,to-from,1.25,{solidHeight:4})
      from=z+1.08
    }
    const wall=trainX+s*1.42
    for(const car of cars){
      let start=car-10
      for(const z of [...openDoors.filter(d=>Math.abs(d-car)<10),car+10.82]){
        const end=z-.82
        add(wall,(start+end)/2,.11,end-start,2.34,{trainSide:true})
        start=z+.82
      }
      for(const offset of [-5,0,5])add(trainX+s*1.12,car+offset,.55,3.24,1.01)
      for(const d of [-1,1])add(trainX+s*1.04,car+9.8*d,.81,.4,2.32)
    }
    for(const z of openDoors)for(const dir of [-1,1])
      add((wall+x)/2,z+dir*.91,Math.abs(wall-x),.18,2.2,{walkOnly:true})
  }
  for(const z of [cars[0]-9.7,cars[cars.length-1]+9.7])add(trainX,z,2.9,.18,2.3)
  for(const s of [-1,1]){
    add(hallX+s*9.75,0,.2,56,hallHeight,hall)
    add(hallX,s*28,19.5,.2,hallHeight,hall)
  }
  for(const x of gateBanks)add(x,0,.34,1.96,.99,hall)
  for(const {x,z,w,d,h} of hallBays)add(x,z,w,d,h,hall)
  for(const x of booths)add(x,0,3.55,5.25,hallHeight,hall)
  for(const {x,z} of pillars)add(x,z,.85,.85,hallHeight,hall)
  for(const z of boards)add(boardX,z,3.35,.52,2.04,hall)
  for(const x of platforms){
    for(const z of columns)if(Math.abs(z)!==16)add(x,z,.71,.72,3.58)
    const seats=x===0?rapidSeats:localSeats
    for(const z of seats){
      const length=(x===0?5:6)*.53+.05
      add(x,z,1.19,length,.46)
      add(x,z,.28,length,.34,{y:.46})
    }
    for(const z of x===0?rapidDisplays:localDisplays)add(x,z,.55,1.997,2.2)
  }
  for(const [z,sign] of vending)add(.28*sign,z,.928,1.237,1.88)
  for(const [z,sign] of bins)add(.258*sign,z,.577,.655,.98)
  return walls
}
