import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Hub} from '../server/hub.ts'
import {control,step} from '../src/sim.ts'
import {encode,decode,unpack,pose} from '../src/protocol.ts'
import {panes,breakAt} from '../src/glass.ts'

function session(hub){
  const messages=[]
  const peer={send:m=>messages.push(JSON.parse(JSON.stringify(m))),close:()=>hub.leave(peer,true)}
  return {
    peer,messages,send:(msg,t=1000)=>hub.receive(peer,JSON.stringify(msg),t),
    last:type=>messages.findLast(m=>m.type===type)
  }
}
function filled(respawn=true,listed=true){
  const hub=new Hub()
  const clients=Array.from({length:10},()=>session(hub))
  const listener=session(hub)
  listener.send({type:'list'})
  clients[0].send({type:'create',respawn,listed,name:'<a href=abc>&',slot:'secondary'})
  const {room}=clients[0].last('lobby')
  const code=room.code
  assert.match(code,/^[A-Z2-9]{6}$/)
  assert.doesNotMatch(room.host,/[<>&]/)
  assert.equal(listener.last('list').rooms.length,+listed)
  for(let i=1;i<9;i++)clients[i].send({type:'join',code,name:'蒼'})
  assert.equal(clients[0].last('lobby').room.count,9)
  assert.equal(clients[0].last('start'),undefined)
  clients[4].send({type:'leave'})
  assert.equal(clients[0].last('lobby').room.count,8)
  clients[4].send({type:'join',code})
  assert.equal(clients[4].last('lobby').room.id,4)
  clients[9].send({type:'join',code})
  assert.equal(listener.last('list').rooms.length,0)
  listener.send({type:'join',code})
  assert.match(listener.last('error').message,/started/)
  const game=hub.rooms.get(code).game
  assert.equal(new Set(game.players.map(p=>p.name)).size,10)
  assert.equal(game.players.filter(p=>p.team).length,5)
  assert.equal(game.players[0].slot,'primary')
  for(const [i,c] of clients.entries()){
    assert.equal(c.last('start').id,i)
    assert.equal(c.last('frame').me.id,i)
    assert.equal(c.last('frame').others.length,10)
  }
  game.bot=()=>assert.fail('human matches must never run bots')
  return {game,clients,hub,code}
}
test('ten human seats, automatic start, public listing, server-limited controls and shared movement',()=>{
  const {game,clients,hub}=filled()
  const old=game.players.map(p=>p.z)
  const packets=clients.map((c,i)=>({type:'input',first:1,id:(i+1)%10,hp:12345,
    frames:Array.from({length:6},()=>encode({...control(),forward:10,yaw:0,jump:i===5}))}))
  for(const [i,c] of clients.entries())c.send(packets[i])
  hub.update(1050)
  for(const [i,p] of game.players.entries()){
    assert.equal(clients[i].last('frame').ack,6)
    assert.equal(p.hp,100)
    assert.ok(p.z<old[i])
    assert.equal(p.y>0,i===5)
  }
  clients[5].send(packets[5])
  hub.update(1100)
  assert.equal(clients[5].last('frame').ack,6)
  assert.equal(decode([1,0,0,null,1,2]),undefined)
  const p=game.players[5],copy=structuredClone(game.players[0])
  unpack(copy,pose(p))
  assert.ok(Math.abs(copy.z-p.z)<.001&&copy.slot===p.slot)
})
test('room clients agree on broken windows, including after a reconnect',()=>{
  const {game,clients,hub}=filled()
  const pane=panes.findIndex(p=>p.x> -5&&p.z>7)
  game.random=()=>0
  Object.assign(game.players[0],{x:-2,z:panes[pane].z})
  const token=clients[3].last('start').token
  hub.leave(clients[3].peer,true,1001)
  for(let i=0;i<7;i++){
    clients[0].send({type:'input',first:i*6+1,frames:Array.from({length:6},()=>encode({...control(),yaw:Math.PI/2,pitch:-.064,trigger:true}))})
    hub.update(1050+i*50)
  }
  const events=c=>c.messages.flatMap(m=>m.events??[]).filter(e=>e.glass).map(e=>e.glass)
  assert.deepEqual(events(clients[0]),events(clients[1]))
  assert.equal(events(clients[0]).length,breakAt)
  assert.equal(game.glass[pane].length,breakAt)
  const back=session(hub)
  back.send({type:'resume',token},1450)
  assert.deepEqual(back.last('start').glass,game.glass)
  assert.equal(filled().game.glass[pane].length,0)
})
test('private codes, reconnection with rotating tokens, stale seat expiry and eventual cleanup',()=>{
  const {game,clients,hub,code}=filled(true,false)
  const token=clients[4].last('start').token
  hub.leave(clients[4].peer,true,1000)
  const back=session(hub)
  back.send({type:'resume',token},1200)
  assert.equal(back.last('start').id,4)
  assert.notEqual(back.last('start').token,token)
  hub.leave(back.peer,true,1250)
  const other=session(hub)
  other.send({type:'resume',token},1300)
  assert.ok(other.last('error'))
  hub.update(16251)
  assert.equal(game.players[4].left,true)
  for(const c of clients)c.send({type:'leave'})
  assert.equal(hub.rooms.has(code),false)
})
test('elimination keeps a player out and the final elimination ends the round for everyone',()=>{
  const {game,clients,hub}=filled(false)
  const [a,b]=game.players
  Object.assign(a,{x:2,z:10,yaw:0,pitch:0})
  Object.assign(b,{x:2,z:8,hp:1})
  game.random=()=>0
  clients[0].send({type:'input',first:1,frames:[encode({...control(),trigger:true,yaw:0,pitch:0})]})
  for(let t=1050;t<=4200;t+=50)hub.update(t)
  assert.ok(b.dead&&game.scores[0]===1&&!game.ended)
  assert.equal(clients[1].last('frame').me.hp,0)
  for(const id of [3,5,7,9])clients[id].send({type:'leave'})
  hub.update(4250)
  assert.equal(game.winner,0)
  assert.equal(clients[0].last('frame').ended,true)
  assert.equal(hub.rooms.size,0)
})
test('respawning restores all three slots and all ten spawns accept movement',()=>{
  const {game,hub}=filled()
  const p=game.players[0]
  p.dead=2.35;p.slot='knife'
  for(let t=1050;t<=3550;t+=50)hub.update(t)
  assert.equal(p.dead,0)
  assert.equal(p.slot,'primary')
  assert.equal(p.name,game.party.roster[0].name)
  assert.equal(p.ammo,30)
  assert.equal(p.inventory.secondary.ammo,8)
  assert.ok(!game.ended)
  assert.ok(Math.abs(game.time-177.45)<step)
  game.time=step
  hub.update(3600)
  assert.ok(game.ended)
  assert.equal(game.winner,-1)
})
test('unfilled rooms expire and closing the last lobby seat removes the listing',()=>{
  const hub=new Hub(),a=session(hub),b=session(hub)
  b.send({type:'list'})
  a.send({type:'create'});a.send({type:'leave'})
  assert.equal(b.last('list').rooms.length,0)
  a.send({type:'create'})
  hub.update(901001)
  assert.equal(hub.rooms.size,0)
  assert.match(a.last('error').message,/expired/)
})

test('latency is measured by the room, with assists and the third slot shared to every client',()=>{
  const {game,clients,hub}=filled()
  const probe=clients[2].last('probe')
  clients[2].send({type:'pong',id:probe.id},1041)
  clients[2].send({type:'pong',id:probe.id},1049)
  clients[2].send({type:'input',first:1,frames:[encode({...control(),switchTo:'knife'})]})
  game.players[2].assists=2
  hub.update(1050)
  const p=clients[2].last('frame').me
  assert.equal(p.ping,41)
  assert.equal(p.slot,'knife')
  for(const client of clients){
    const other={...p,aim:{...p.aim},assists:0,slot:'primary',ping:-1}
    unpack(other,client.last('frame').others[2])
    assert.equal(other.assists,2)
    assert.equal(other.slot,'knife')
    assert.equal(other.ping,41)
  }
  hub.leave(clients[2].peer,true,1060)
  hub.update(1100)
  assert.equal(game.players[2].ping,-2)
})
