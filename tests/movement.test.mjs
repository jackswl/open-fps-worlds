import {test} from 'node:test'
import assert from 'node:assert/strict'
import {advance,control,eye,player} from '../src/sim.ts'
import {unit,profile,walkScale,duckScale} from '../src/handling.ts'
import {hallHeight,hallY,platforms,structure,trainX,localSeats,rapidSeats} from '../src/layout.ts'

const empty=[],station=structure()
function run(p,keys,ticks,walls=empty){
  const input={...control(),yaw:0,...keys}
  for(let i=0;i<ticks;i++)advance(p,input,walls)
}
function near(a,b,tol=1e-5){
  assert.ok(Math.abs(a-b)<tol,`got ${a}, expected ${b} ± ${tol}`)
}

test('grounded duck follows the eye spline and penalizes an immediate repeat',()=>{
  const p=player(0)
  near(eye(p),64*unit)
  run(p,{duck:true},12)
  near(p.duck,.493)
  near(eye(p),unit*(64-18*p.duck*p.duck*(3-2*p.duck)))
  run(p,{duck:true},14)
  assert.ok(p.ducked)
  near(eye(p),46*unit)
  run(p,{},32)
  near(eye(p),64*unit)
  run(p,{duck:true},8)
  assert.ok(p.moveTime-p.lastDuck<.4)
  assert.equal(p.duck,0)
  run(p,{duck:true},10)
  assert.ok(p.duck>0&&p.duck<.2)
  run(p,{duck:true},40)
  assert.equal(p.duck,1)
})
test('walking and crouching use the speed limits from the extracted code',()=>{
  for(const [keys,scale] of [[{},1],[{walk:true},walkScale],[{duck:true},duckScale],[{walk:true,duck:true},duckScale]]){
    const p=player(0)
    run(p,{...keys,forward:1},240)
    near(-p.vz,profile.speed*scale)
  }
})
test('a 1.44 m gap requires a crouch and prevents standing until clear',()=>{
  const low=[{x:0,z:-3,y:1.44,w:1,d:1,h:1}]
  const p=player(0)
  run(p,{forward:1},120,low)
  near(p.z,-1.6)
  run(p,{duck:true,forward:1},156,low)
  assert.ok(p.z< -2)
  run(p,{forward:1},34,low)
  assert.ok(p.z> -4.4&&p.ducked)
  near(eye(p),46*unit)
  run(p,{forward:1},130,low)
  assert.ok(p.z< -4.4&&!p.ducked)
  near(eye(p),64*unit)
})
test('air crouch tucks the feet while preserving vertical momentum',()=>{
  const a=player(0)
  run(a,{jump:true},12)
  const b={...a,aim:{...a.aim}}
  run(a,{duck:true},1)
  run(b,{},1)
  near(a.y-b.y,9*unit)
  near(eye(b)-eye(a),9*unit)
  near(a.vy,b.vy)
  run(a,{},1)
  run(b,{},1)
  near(eye(a),eye(b))
})
test('a wall preserves tangential speed and a step above 18 units blocks walking',()=>{
  const p=player(0)
  run(p,{side:1,forward:1},120,[{x:0,z:-2,w:12,d:.5}])
  near(p.z,-1.1)
  assert.ok(p.x>3&&p.vx>4)
  for(const n of [18,19]){
    const q=player(0)
    run(q,{forward:1},65,[{x:0,z:-4,w:2,d:2,h:n*unit}])
    if(n===18){near(q.floor,18*unit);assert.ok(q.z< -2)}
    else{near(q.floor,0);near(q.z,-1.6)}
    assert.equal(q.land,0)
  }
})
test('the hall allows a full jump, while low objects stop the top of the hull',()=>{
  function jump(x,z,floor=0){
    const p={...player(0),x,z,floor,lower:floor<0}
    let apex=0
    for(let i=0;i<120;i++){
      run(p,{jump:true},1,station)
      apex=Math.max(apex,p.y)
      if(p.y===0)break
    }
    assert.ok(p.land>0&&p.y===0)
    near(p.floor,floor)
    return apex
  }
  const outside=jump(2,10),hall=jump(-5.23,6,hallY)
  near(outside,1.393688)
  near(outside,hall)
  assert.ok(hallHeight-hall-72*unit>.8)
  near(jump(trainX,10),2.174-72*unit)
  near(jump(1.66,-9.3),2.42-72*unit)
  near(jump(0,11.79),2.405-72*unit)
})
test('interleaved matches and a respawn do not share movement state',()=>{
  const a=player(0),b=player(1)
  const u={forward:1,duck:true}
  run(a,u,200)
  for(let i=0;i<200;i++){
    run(b,u,1)
    run({...player(0),x:2,z:10},{jump:true},1,station)
  }
  for(const key of ['z','vz','viewHeight','duckSpeed','duck','moveTime','wear','flags','oldButtons'])
    assert.equal(a[key],b[key])
  const c=player(0)
  run(c,{},1)
  near(eye(c),64*unit)
  assert.equal(c.oldButtons,0)
})

test('jumps from different treads stay supported across all four flights',()=>{
  for(const x of platforms)for(const sign of [-1,1])for(const up of [true,false]){
    for(let jump=22;jump<240;jump+=6){
      const p={...player(0),x,z:(up?22.75:11.4)*sign,lower:up,floor:up?hallY:0}
      const forward=sign*(up?1:-1)
      run(p,{forward},jump,station)
      const before=eye(p)
      run(p,{forward,jump:true},1,station)
      assert.ok(eye(p)>before,'camera dipped on takeoff')
      run(p,{forward},399-jump,station)
      assert.equal(p.lower,!up)
      near(p.floor,up?0:hallY)
      assert.ok(up?Math.abs(p.z)<12:Math.abs(p.z)>22)
    }
  }
})

test('all four stairways block walking through the rail but allow jumping over it from either side',()=>{
  for(const x of platforms)for(const direction of [-1,1])for(const edge of [-1,1]){
    for(const offset of [13.7,16,18]){
      const p={...player(0),x:x+edge*2.35,z:offset*direction}
      const keys={side:-edge}
      run(p,keys,55,station)
      near((p.x-x)*edge,1.47)
      run(p,{...keys,jump:true},70,station)
      near(p.floor,1.07)
      near(p.stepOffset,0)
      run(p,keys,150,station)
      assert.ok(Math.abs(p.x-x)<.54&&p.floor< -1&&p.y===0)
    }
    const runner={...player(0),x:x+edge*2.69,z:16*direction}
    run(runner,{side:-edge},21,station)
    run(runner,{side:-edge,jump:true},200,station)
    assert.ok(Math.abs(runner.x-x)<.54&&runner.floor< -2.4&&!runner.y)
  }
})
test('the deck end rail supports a landing above the flight and a drop down onto the steps',()=>{
  for(const direction of [-1,1]){
    const p={...player(0),x:platforms[1],z:20.38*direction}
    run(p,{forward:direction},50,station)
    near(p.z,20.18*direction)
    run(p,{forward:direction,jump:true},70,station)
    near(p.floor,1.06)
    near(p.stepOffset,0)
    run(p,{forward:direction},160,station)
    assert.ok(p.floor<0&&Math.abs(p.z)<19&&p.y===0)
  }
})
test('both faces of all eleven platform benches support landing on cushions and backrests',()=>{
  for(const x of platforms)for(const z of x===0?rapidSeats:localSeats)for(const side of [-1,1]){
    const p={...player(0),x:x-side*1.9,z}
    run(p,{side},40,station)
    near(p.floor,0)
    run(p,{side,jump:true},64,station)
    run(p,{},55,station)
    assert.ok(!p.y&&p.floor>=.459&&p.floor<=.801,`${x} ${z} ${side} ${p.floor}`)
    run(p,{side},8,station)
    near(p.floor,.8)
  }
})
test('a fresh jump from the rail reaches the steps without a camera snap',()=>{
  for(const x of platforms)for(const direction of [-1,1])for(const side of [-1,1]){
    const p={...player(0),x:x-side*.98,z:direction*15,floor:1.07}
    run(p,{side},5,station)
    near(p.floor,1.07)
    const height=eye(p)
    run(p,{jump:true,side},1,station)
    assert.ok(eye(p)>height&&p.vy>0)
    run(p,{side},195,station)
    assert.ok(!p.y&&p.floor< -1.7&&Math.abs(p.x-x)<.54)
  }
})
