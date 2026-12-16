import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,control,visible,impact,advance} from '../src/sim.ts'
import {structure,trainX,cars} from '../src/layout.ts'
import {panes,breakAt} from '../src/glass.ts'

const walls=structure()
const input={...control(),yaw:Math.PI/2,pitch:0,trigger:true}

test('all passenger panes register independently from inside and outside',()=>{
  assert.equal(panes.length,52)
  const game=new Match(walls,()=>0)
  assert.deepEqual(game.players.map(p=>p.name),['YOU','Bot 1','Bot 2','Bot 3'])
  const p=game.players[0]
  game.players=[p]
  for(const [index,pane] of panes.entries()){
    const side=Math.sign(pane.x-trainX)
    for(const outside of [true,false]){
      Object.assign(p,{x:outside?pane.x+side*2.15:trainX,z:pane.z,delay:0,ammo:30})
      p.aim.yaw=p.aim.pitch=p.aim.vyaw=p.aim.vpitch=0
      game.tick({...input,yaw:side*(outside?1:-1)*Math.PI/2})
      const event=game.events.at(-1).glass
      assert.equal(event.index,index)
      assert.equal(event.marks.length,outside?1:2)
      assert.equal(event.direction,outside?-side:side)
    }
  }
})
test('a broken pane opens sight through the glass, without affecting movement or the next pane',()=>{
  const m=new Match(walls,()=>0)
  const [p,q]=m.players
  m.players=[p,q]
  m.bot=()=>control()
  const index=panes.findIndex(t=>t.x>trainX&&t.z>7)
  const z=panes[index].z
  Object.assign(p,{x:-2,z,yaw:input.yaw,pitch:0})
  Object.assign(q,{x:trainX,z})
  for(let i=0;i<breakAt;i++){
    assert.equal(visible(p,q,walls,m.glass),false)
    m.tick(input)
    for(let t=0;t<50;t++)m.tick({...input,trigger:false})
    assert.equal(q.hp,100)
  }
  assert.equal(visible(p,q,walls,m.glass),true)
  assert.equal(impact(p,[q],walls,()=>0,m.glass).target,q)
  assert.equal(m.glass.flat().length,breakAt)
  q.x=-10
  assert.equal(visible(p,q,walls,m.glass),false)
  m.tick(input)
  assert.equal(m.glass.filter(a=>a.length===1).length,1)
  for(let i=0;i<160;i++)advance(p,{...input,forward:1},walls)
  assert.ok(p.x> -3.6)
  assert.equal(new Match(walls).glass.flat().length,0)
})
test('the centre frame and intervening objects prevent damage to glass',()=>{
  const m=new Match(walls,()=>0)
  const [p,q]=m.players
  m.players=[p,q]
  m.bot=()=>control()
  Object.assign(p,{x:-2,z:cars[1]})
  m.tick(input)
  assert.equal(m.glass.flat().length,0)
  p.delay=0
  p.z=q.z=cars[1]+.741;q.x=-3
  m.tick(input)
  assert.ok(q.hp<100)
  assert.equal(m.glass.flat().length,0)
})
