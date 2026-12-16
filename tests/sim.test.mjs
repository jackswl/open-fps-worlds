import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,advance,player,eye,control,impact,trace,goal,step,visible} from '../src/sim.ts'
import {inaccuracy,kick,profile,unit,shotDirection,viewAngles,weapons} from '../src/handling.ts'
const wall={x:0,z:-2,w:.55,d:.5}
function run(p,input,n,walls=[]){for(let i=0;i<n;i++)advance(p,{...control(),yaw:0,...input},walls)}
test('diagonal movement has the same speed as forward movement',()=>{
  const a=player(0),b=player(0)
  run(a,{forward:1},120)
  run(b,{forward:1,side:1},120)
  assert.ok(Math.abs(Math.hypot(b.vx,b.vz)+a.vz)<.0001)
  assert.ok(a.z<-4)
})
test('counter movement stops earlier than coasting',()=>{
  const a=player(0)
  run(a,{side:1},65)
  const b={...a}
  run(a,{},7);run(b,{side:-1},7)
  assert.ok(b.x<a.x&&b.vx<a.vx)
  run(a,{},60);assert.equal(a.vx,0)
})
test('jump preserves forward momentum with bounded sideways input',()=>{
  const p=player(0)
  run(p,{forward:1},50)
  const before=p.vz
  run(p,{jump:true,side:1},1)
  run(p,{side:1},20)
  assert.ok(p.y>.4&&Math.abs(p.vx-30*unit)<1e-6&&p.vz===before)
  run(p,{},67);assert.ok(p.y>0&&p.vy<0)
  run(p,{},1);assert.equal(p.y,0)
  assert.ok(p.wear>0&&p.land>0)
})
test('jump requires a fresh press and repeated jumps are shorter',()=>{
  const p=player(0)
  run(p,{jump:true},1)
  const launch=p.vy
  run(p,{jump:true},95)
  assert.equal(p.y,0)
  run(p,{},1)
  run(p,{jump:true},1)
  assert.ok(p.vy>0&&p.vy<launch)
})
test('movement, stance, the jump apex and landing change accuracy',()=>{
  const p=player(0),base=inaccuracy(p)
  run(p,{forward:1},120)
  const moving=inaccuracy(p)
  run(p,{forward:1,walk:true},120)
  assert.ok(p.walking&&inaccuracy(p)<moving&&inaccuracy(p)>base)
  run(p,{duck:true},120)
  assert.ok(p.duck===1&&inaccuracy(p)<base)
  run(p,{},60)
  run(p,{jump:true},1)
  const takeoff=inaccuracy(p)
  run(p,{},44)
  assert.ok(inaccuracy(p)<takeoff&&inaccuracy(p)>base)
  run(p,{},46)
  assert.ok(p.y===0&&inaccuracy(p)>base)
  run(p,{},180)
  assert.ok(Math.abs(inaccuracy(p)-base)<.00001)
})
test('recoil repeats, moves the shot and recovers without changing input',()=>{
  const a=player(0),b=player(1)
  const start=shotDirection(a,()=>0)
  for(let i=0;i<6;i++){
    for(const p of [a,b]){
      kick(p.aim)
      run(p,{pitch:0},13)
    }
  }
  assert.deepEqual(a.aim,b.aim)
  assert.equal(a.yaw,0);assert.equal(a.pitch,0)
  const ray=shotDirection(a,()=>0)
  assert.ok(ray.b>start.b&&viewAngles(a).pitch>0)
  assert.ok(Math.abs(Math.hypot(ray.a,ray.b,ray.c)-1)<1e-9)
  run(a,{pitch:0},240)
  assert.ok(Math.abs(viewAngles(a).pitch)<.0001&&a.aim.index<.01)
})
test('impact resolves the closest unprotected opponent and body zone before cover',()=>{
  const p=player(0),a=player(1),b=player(3)
  a.z=-5;b.z=-10
  const first=impact(p,[b,a],[])
  assert.equal(first.target,a);assert.equal(first.zone,'head')
  a.guard=.5
  assert.equal(impact(p,[a,b],[]).target,b)
  a.guard=0
  p.pitch=-.08
  const center=impact(p,[a],[])
  assert.equal(center.zone,'torso')
  p.pitch=-.22
  const low=impact(p,[a],[])
  assert.ok(low.zone==='legs'&&low.damage<center.damage&&center.damage<first.damage)
  assert.equal(impact(p,[a],[wall]),undefined)
})
test('held fire respects cycle timing, reload locks firing and respawn resets recoil',()=>{
  const m=new Match([],()=>.6)
  m.bot=()=>control()
  const p=m.players[0],u={...control(),pitch:1,trigger:true}
  for(let i=0;i<240;i++)m.tick(u)
  const fired=profile.clip-p.ammo
  assert.equal(fired,Math.ceil(2/profile.cycle))
  m.tick({...u,reload:true})
  assert.ok(p.loading>0)
  for(let i=0;i<120;i++)m.tick(u)
  assert.equal(profile.clip-p.ammo,fired)
  m.spawn(p)
  assert.deepEqual(p.aim,player(0).aim)
  assert.equal(p.loading,0)
})
test('standing blocks obstruct opponents and stop movement',()=>{
  const p=player(0),q=player(1)
  q.z=-5
  assert.equal(trace(p,[q],[]),q)
  assert.equal(visible(p,q,[wall]),false)
  assert.equal(trace(p,[q],[wall]),undefined)
  run(p,{forward:1},100,[wall])
  assert.ok(Math.abs(p.z+1.1)<1e-5)
  run(p,{duck:true},40)
  assert.equal(eye(p),46*unit)
})
test('a point awards the right side, respawn clears damage, reload restores the clip',()=>{
  const m=new Match([],()=>.56)
  const [p,q]=m.players
  p.x=p.z=q.x=0;q.z=-8
  m.bot=()=>({...control(),yaw:0,pitch:0})
  const u={...control(),yaw:0,pitch:-.03,trigger:true}
  for(let i=0;i<31;i++)m.tick(u)
  assert.deepEqual(m.scores,[1,0])
  assert.equal(p.frags,1);assert.ok(q.dead>0)
  assert.equal(p.ammo,26)
  for(let i=0;i<Math.ceil(profile.reload/step)+1;i++)m.tick({...u,trigger:false,reload:i===0})
  assert.equal(q.hp,100);assert.equal(q.dead,0);assert.equal(p.ammo,30);assert.equal(p.spare,86)
  assert.deepEqual(m.events.filter(e=>e.id===0&&e.kind!=='shot'&&e.kind!=='point').map(e=>e.kind),
    ['load','out','in','slide','ready'])
})
test('switch interrupts reload, preserves magazines and requires a new pistol click',()=>{
  const m=new Match([],()=>.5)
  m.bot=()=>control()
  const u=control(),p=m.players[0]
  m.tick({...u,trigger:true})
  m.tick({...u,reload:true})
  assert.ok(p.loading>0)
  m.tick({...u,switchTo:'secondary'})
  assert.equal(p.loading,0)
  assert.equal(p.ammo,8)
  assert.equal(p.spare,24)
  m.tick({...u,trigger:true})
  assert.equal(p.ammo,8)
  for(let i=0;i<Math.ceil(weapons.secondary.draw/step);i++)m.tick(u)
  for(let i=0;i<90;i++)m.tick({...u,trigger:true})
  assert.equal(p.ammo,7)
  m.tick(u)
  m.tick({...u,trigger:true})
  assert.equal(p.ammo,6)
  m.tick({...u,switchTo:'primary'})
  assert.equal(p.ammo,29)
  assert.equal(p.spare,90)
  assert.equal(p.inventory.secondary.ammo,6)
})
test('normal bot play produces scores, the clock or score limit ends the round',()=>{
  let n=94
  const m=new Match([wall],()=>((n=(Math.imul(1664525,n)+1013904223)>>>0)/4294967296))
  for(let i=0;i<181/step&&!m.ended;i++)m.tick(control())
  assert.ok(m.ended&&Math.max(...m.scores)>0)
  assert.ok(m.time===0||Math.max(...m.scores)===goal)
  const time=m.time
  m.tick(control());assert.equal(m.time,time)
  assert.equal(m.players.reduce((v,p)=>v+p.losses,0),m.scores[0]+m.scores[1])
})
test('a long streak never leaves the player unable to continue',()=>{
  const m=new Match([])
  const p=m.players[0]
  m.bot=()=>control()
  p.spare=0;p.ammo=0
  for(let i=0;i<Math.ceil(profile.resupply/step)+2;i++)m.tick(control())
  assert.equal(p.ammo,30);assert.equal(p.spare,60)
})

test('three slots retain separate supplies, remember Q history and reset at spawn',()=>{
  const m=new Match([],()=>.2)
  m.bot=()=>control()
  const p=m.players[0],u=control()
  p.ammo=19
  m.tick({...u,switchTo:'knife'})
  assert.equal(p.previousSlot,'primary')
  assert.equal(p.ammo,0)
  for(let i=0;i<100;i++)m.tick({...u,reload:true})
  assert.equal(p.loading,0)
  assert.equal(p.draw,0)
  m.tick({...u,switchTo:'secondary'})
  assert.equal(p.previousSlot,'knife')
  assert.equal(p.ammo,8)
  p.ammo=4
  m.tick({...u,switchTo:p.previousSlot})
  assert.equal(p.slot,'knife')
  m.tick({...u,switchTo:'primary'})
  assert.equal(p.ammo,19)
  assert.equal(p.inventory.secondary.ammo,4)
  m.spawn(p)
  assert.equal(p.slot,'primary')
  assert.equal(p.ammo,30)
  assert.equal(p.inventory.secondary.ammo,8)
})

test('the knife cannot score at range, through cover, during draw, or before the next animation',()=>{
  const m=new Match([],()=>0)
  m.bot=()=>control()
  m.players.length=2
  const [p,q]=m.players
  Object.assign(p,{x:0,z:0})
  Object.assign(q,{x:0,z:-6})
  const u={...control(),yaw:0,pitch:0,trigger:true}
  m.tick({...u,switchTo:'knife'})
  assert.equal(m.events.filter(e=>e.kind==='shot').length,0)
  for(let i=0;i<65;i++)m.tick(u)
  assert.equal(q.hp,100)
  assert.equal(p.ammo,0)
  q.z=-1
  assert.equal(impact(p,[q],[{x:0,z:-.5,w:2,d:.1,h:4}]),undefined)
  for(let i=0;i<Math.round(weapons.knife.cycle/step);i++)m.tick(u)
  assert.equal(q.hp,50)
  for(let i=0;i<Math.round(weapons.knife.cycle/step);i++)m.tick(u)
  assert.equal(p.frags,1)
  assert.equal(q.losses,1)
  assert.equal(m.scores[0],1)
  assert.equal(p.spare,0)
})

test('the scoreboard credits one helper and preserves that assist across respawns',()=>{
  const m=new Match([],()=>0)
  m.bot=()=>control()
  const [p,q,a]=m.players
  for(const actor of [p,a])Object.assign(actor,{x:0,z:0})
  Object.assign(q,{x:0,z:-5})
  const hit={...control(),yaw:0,pitch:-.06,trigger:true}
  m.tick(hit)
  assert.ok(q.hp<100&&q.hp>0)
  m.bot=actor=>actor===a?hit:control()
  for(let i=0;i<42;i++)m.tick(control())
  assert.equal(p.assists,1)
  assert.equal(p.frags,0)
  assert.equal(a.frags,1)
  assert.equal(a.assists,0)
  assert.deepEqual(m.scores,[1,0])
  m.spawn(p)
  assert.equal(p.assists,1)
  m.spawn(q)
  assert.equal(q.losses,1)
})

function scoringRoom(respawn){
  const roster=Array.from({length:10},(_,i)=>({name:'Player '+i}))
  const match=new Match([],()=>0,false,{respawn,roster})
  const players=match.players
  for(const i of [0,2,4])Object.assign(players[i],{x:0,z:0})
  Object.assign(players[1],{x:0,z:-5})
  const tick=(i,yaw=0)=>match.tick(control(),players.map(p=>p.id===i?
    {...control(),yaw,pitch:-.06,trigger:true}:control()))
  return {match,players,tick}
}

test('only the top contributor earns an assist, with the earliest winning ties',()=>{
  for(const extra of [false,true]){
    const {players,tick}=scoringRoom(true)
    tick(2)
    tick(0)
    assert.equal(players[1].hp,50)
    for(let i=0;i<12;i++)tick(-1)
    if(extra)tick(0)
    for(let i=0;i<16;i++)tick(4)
    assert.equal(players[4].frags,1)
    assert.deepEqual(players.filter(p=>p.assists).map(p=>p.id),[extra?0:2])
  }
})

test('a pending assist survives helper death only in Elimination and never survives leaving',()=>{
  for(const respawn of [true,false])for(const leave of [true,false]){
    const {match,players,tick}=scoringRoom(respawn)
    tick(2)
    if(leave)match.disconnect(2)
    else{
      Object.assign(players[2],{x:3,hp:1})
      Object.assign(players[3],{x:3,z:-5})
      tick(3,Math.PI)
    }
    assert.ok(players[2].dead)
    for(let i=0;i<30;i++)tick(0)
    assert.equal(players[0].frags,1)
    assert.equal(players[2].assists,Number(!respawn&&!leave))
  }
})
