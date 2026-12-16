import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {advance,control,player} from '../src/sim.ts'
import {unit} from '../src/handling.ts'
const exe='.cache/movement/replay'
execFileSync(process.env.CXX||'clang++',['-std=c++17','-O2','-fno-exceptions','-fno-rtti',
  '-Wno-unknown-attributes','-ffp-contract=off','-I.cache/movement','movement/replay.cpp','-o',exe])
const ticks=[]
const hold=(n,keys)=>{while(n--)ticks.push({...control(),yaw:0,...keys})}
hold(36,{forward:1})
hold(40,{side:1,forward:1})
hold(24,{side:-1})
hold(48,{walk:true,forward:-1})
hold(25,{duck:true})
hold(37,{duck:true,side:1})
hold(16,{})
hold(18,{duck:true})
hold(46,{})
hold(12,{jump:true,side:-1})
hold(28,{duck:true,forward:1})
hold(50,{side:1})
hold(92,{jump:true,forward:-1})
hold(40,{})
hold(60,{duck:true,forward:1})
hold(48,{})
const input=ticks.map(u=>[u.forward,u.side,+u.duck+2*u.jump+4*u.walk].join(' ')).join('\n')+'\n'
const lines=execFileSync(exe,[],{input,encoding:'utf8'}).trim().split('\n')
assert.equal(lines.length,ticks.length)
const walls=[{x:0,z:-2.5,w:10,d:.5,h:2}]
const p=player(0)
for(const [i,u] of ticks.entries()){
  advance(p,u,walls)
  const native=lines[i].trim().split(/ +/).map(n=>Math.fround(Number(n)))
  const browser=[p.x/unit,p.z/unit,(p.floor+p.y+p.stepOffset)/unit,
    p.vx/unit,p.vz/unit,p.vy/unit,p.viewHeight/unit,p.duck,p.duckSpeed,
    p.wear*100,Number(!p.y),+p.walking,p.oldButtons,p.lastDuck,p.flags].map(Math.fround)
  assert.deepEqual(browser,native,'Movement divergence at tick '+i)
}
console.log(ticks.length+' ticks match native C++ across 15 fields at float32 precision.')
