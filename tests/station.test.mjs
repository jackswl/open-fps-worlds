import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {profile} from '../src/handling.ts'
import {Match,advance,control,player,visible,step} from '../src/sim.ts'
import {cars,floorAt,hallY,localX,openDoors,platforms,riser,tread,structure,surfaceAt,trainX} from '../src/layout.ts'
import {navigation} from '../src/navigation.ts'
const walls=structure()
const at=(x,z,lower=false)=>({...player(0),x,z,lower,floor:floorAt(x,z,lower)})
function move(p,forward,side,ticks){
  const input={...control(),yaw:0,forward,side}
  for(let i=0;i<ticks;i++)advance(p,input,walls)
}

test('all eight doorways connect the platforms in both directions',()=>{
  assert.equal(openDoors.length,8)
  for(const z of openDoors){
    const left=at(-10,z),right=at(-2,z)
    assert.ok(visible(left,right,walls))
    move(right,0,-1,210);move(left,0,1,210)
    assert.ok(right.x<-9.5&&left.x> -2.5)
    assert.equal(right.floor,0)
  }
  for(const z of [-30,-20,-5,15,25,35,45]){
    const p=at(-2,z)
    move(p,0,-1,180)
    assert.ok(p.x> -3.5)
    if(Math.abs(z)<26)assert.ok(!visible(p,at(-10,z),walls))
  }
})
test('three connected cars, solid cabs and seats',()=>{
  const p=at(trainX,30)
  move(p,1,0,1500)
  assert.ok(p.z<cars[0]-9&&p.z>cars[0]-10)
  move(p,-1,0,1600)
  assert.ok(p.z>cars[2]+9&&p.z<cars[2]+10)
  const seat=at(trainX,2.5)
  move(seat,0,1,50)
  assert.ok(seat.x<trainX+.61)
})
test('all flights descend and ascend continuously with no jumping or false landings',()=>{
  for(const x of platforms)for(const side of [-1,1]){
    const p=at(x,11.4*side)
    for(let i=0;i<310;i++){
      const y=p.floor
      move(p,-side,0,1)
      assert.ok(Math.abs(p.floor-y)<=profile.speed*step*riser/tread+1e-5)
      assert.equal(p.land,0)
    }
    assert.ok(p.lower&&p.floor===hallY&&Math.abs(p.z)>23)
    move(p,side,0,355)
    assert.ok(!p.lower&&p.floor===0&&Math.abs(p.z)<12)
    const back=at(x,22*side)
    move(back,side,0,130)
    assert.ok(Math.abs(back.z)>19.9&&!back.lower)
  }
})
test('hall loop connects the islands and does not leak sight through the ceiling',()=>{
  const p=at(0,-11.5)
  for(let i=0;i<400&&p.z> -23.2;i++)move(p,1,0,1)
  assert.ok(p.lower&&p.z<=-23.2)
  for(let i=0;i<400&&p.x>localX+.9;i++)move(p,0,-1,1)
  assert.ok(Math.abs(p.x-localX)<1)
  assert.ok(!visible(p,at(p.x,p.z),walls))
  for(let i=0;i<400&&p.z< -11.2;i++)move(p,-1,0,1)
  assert.ok(Math.abs(p.x-localX)<.5&&p.z>=-11.2)
  assert.equal(p.floor,0)
  assert.equal(p.lower,false)
  const lane=at(-5.23,21,true)
  move(lane,1,0,1000)
  assert.ok(lane.lower&&lane.z< -19)
  const gate=at(trainX,4,true)
  move(gate,1,0,120)
  assert.ok(gate.z>1)
})
test('teams start far apart on opposing platforms in local and online matches',()=>{
  const roster=Array.from({length:10},(_,id)=>({name:String(id)}))
  for(const party of [undefined,{roster,respawn:true},{roster,respawn:false}]){
    const {players}=new Match(walls,()=>.5,false,party)
    for(const p of players){
      assert.equal(p.lower,false)
      assert.equal(p.floor,0)
      assert.ok(Math.abs(p.x-platforms[p.team])<3)
      for(const q of players){
        if(q===p)continue
        assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>(p.team===q.team?3:36))
        if(p.team!==q.team)assert.ok(!visible(p,q,walls))
      }
    }
  }
})
test('both opposing bots can leave their starting platform through the train',()=>{
  const m=new Match(walls,()=>.5)
  for(const teammate of m.players.filter(p=>p.team===0))teammate.guard=100
  const bots=m.players.filter(p=>p.team===1)
  for(let i=0;i<10/step;i++){
    for(const bot of bots)advance(bot,m.bot(bot),walls)
    m.time-=step
    if(bots.every(p=>p.x>trainX-1))break
  }
  for(const bot of bots)assert.ok(bot.x>trainX-1)
})
test('bots route through doors and up from the lower level',()=>{
  const route=navigation(walls)
  const from=at(-2,3),to=at(-10,-4)
  assert.ok(route(from,to).some(p=>Math.abs(p.x-trainX)<.3&&openDoors.some(z=>Math.abs(z-p.z)<.65)))
  const m=new Match(walls,()=>.6)
  m.players=m.players.slice(0,2)
  const [target,bot]=m.players
  Object.assign(target,to,{guard:100})
  Object.assign(bot,at(-4,22,true),{id:1,team:1})
  assert.ok(route(bot,target).some(p=>p.lower))
  for(let i=0;i<1800&&Math.hypot(bot.x-target.x,bot.z-target.z)>1.2;i++){
    advance(bot,m.bot(bot),walls)
    m.time-=1/120
  }
  assert.ok(!bot.lower&&Math.hypot(bot.x-target.x,bot.z-target.z)<1.25)
})
test('explore mode keeps movement and removes bots, timer and firing',()=>{
  const m=new Match(walls,()=>.6,true),p=m.players[0]
  const ammo=p.ammo,time=m.time
  for(let i=0;i<240;i++)m.tick({...control(),trigger:true,forward:1,yaw:0})
  assert.equal(m.time,time)
  assert.ok(p.z<5&&m.players.slice(1).every(q=>q.dead))
  assert.equal(p.ammo,ammo)
  assert.ok(m.events.some(e=>e.kind==='step'))
})
test('floor surfaces select distinct archive samples for walking and running',()=>{
  assert.equal(surfaceAt(0,0),'concrete')
  assert.equal(surfaceAt(trainX,0),'metal')
  assert.equal(surfaceAt(trainX,hallY),'tile')
  const names=new Set()
  for(const prefix of ['','run/'])for(const floor of ['tile','metal','concrete'])for(let i=1;i<=4;i++){
    const wav=readFileSync('public/steps/'+prefix+floor+i+'.wav')
    assert.equal(wav.toString('ascii',8,12),'WAVE')
    names.add(wav.toString('base64'))
  }
  assert.equal(names.size,24)
})
