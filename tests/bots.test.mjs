import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,advance,step} from '../src/sim.ts'
import {structure,trainX} from '../src/layout.ts'

function simulate(seed){
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const m=new Match([],random)
  m.players.length=2
  const [target,bot]=m.players
  Object.assign(target,{x:0,z:-9})
  Object.assign(bot,{x:0,z:0,yaw:0,wait:100})
  const jumps=[],moves=[]
  let height=0,last=''
  for(let i=0;i<30/step;i++){
    const u=m.bot(bot)
    if(u.jump){
      assert.equal(bot.y,0)
      assert.ok(!u.duck)
      jumps.push(i*step)
    }
    const name=u.side+':'+u.walk
    if(name!==last)moves.push([i,u.side,u.walk])
    last=name
    advance(bot,u,m.walls)
    height=Math.max(height,bot.y)
  }
  return {jumps,moves,height}
}

test('bot movement varies across encounters and is reproducible with a seed',()=>{
  const a=simulate(31),b=simulate(32)
  assert.deepEqual(a,simulate(31))
  assert.notDeepEqual(a.moves,b.moves)
  assert.deepEqual(new Set(a.moves.map(m=>m[1])),new Set([-1,0,1]))
  assert.deepEqual(new Set(a.moves.map(m=>m[2])),new Set([true,false]))
  assert.ok(a.moves.length>15&&a.moves.length<200)
  assert.ok(a.jumps.length+b.jumps.length>=3)
  for(const {height,jumps} of [a,b]){
    assert.ok(height>1)
    for(let i=1;i<jumps.length;i++)assert.ok(jumps[i]-jumps[i-1]>=3.2)
  }
})

test('bots avoid blocked side steps and keep their feet down in the carriage',()=>{
  const wall={x:.64,z:0,w:.1,d:1.3}
  const m=new Match([wall],()=>.75)
  m.players.length=2
  const [target,bot]=m.players
  Object.assign(target,{x:0,z:-7})
  Object.assign(bot,{x:0,z:0,yaw:0})
  assert.equal(m.bot(bot).side,-1)
  const train=new Match(structure(),()=>0)
  train.players.length=2
  const [a,b]=train.players
  Object.assign(a,{x:trainX,z:-3})
  Object.assign(b,{x:trainX,z:2,vz:-2,yaw:0})
  for(let i=0;i<240;i++){
    const u=train.bot(b)
    assert.equal(u.jump,false)
    assert.equal(b.focus,a.id)
    advance(b,u,train.walls)
  }
})
