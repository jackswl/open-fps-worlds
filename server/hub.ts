import {structure} from '../src/layout.ts'
import {control,Match,step,teamSize,type Input,type Seat} from '../src/sim.ts'
import {batch,decode,pose,type Listing,type Message} from '../src/protocol.ts'

const capacity=teamSize*2
const walls=structure()
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function roomCode(){
  return Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>alphabet[n%alphabet.length]).join('')
}
const nickname=(value:unknown)=>Array.from(String(typeof value==='string'?value:'')
  .replace(/[^\p{L}\p{N} _.-]/gu,'').trim().replace(/ +/g,' ')).slice(0,16).join('')||'Guest'
export type Peer={send:(m:Message)=>void,close:()=>void}
type Member=Seat&{
  peer?:Peer,token:string,id:number,queue:{n:number,u:Input}[],last:Input,
  probe:number,answered:boolean,until:number,stale:number,ack:number,received:number
}
type Room={
  code:string,listed:boolean,respawn:boolean,seats:Map<number,Member>,game?:Match,expires:number,clock:number
}
const summary=(r:Room):Listing=>({code:r.code,host:[...r.seats.values()][0].name,
  respawn:r.respawn,count:r.seats.size})
function release(m:Member){
  m.queue.length=0;m.ack=m.received
  m.last={...control(),yaw:m.last.yaw,pitch:m.last.pitch}
}
function next(m:Member){
  const cmd=m.queue.shift()
  if(cmd){
    m.ack=cmd.n;m.stale=0
    const u=cmd.u
    m.last={...u,switchTo:null,reload:false}
    return u
  }
  if(++m.stale===24)release(m)
  return m.last
}

export class Hub{
  rooms=new Map<string,Room>()
  private watchers=new Set<Peer>()
  private members=new Map<Peer,Room>()
  private listing(){
    return [...this.rooms.values()].filter(r=>r.listed&&!r.game).map(summary)
  }
  private announce(r:Room){
    if(!r.game&&r.seats.size){
      const names=Array.from({length:capacity},(_,id)=>r.seats.get(id)?.name??null)
      for(const m of r.seats.values())m.peer?.send({type:'lobby',room:{...summary(r),names,listed:r.listed,id:m.id}})
    }
    if(r.listed){
      const rooms=this.listing()
      for(const peer of this.watchers)peer.send({type:'list',rooms})
    }
  }
  private start(r:Room,now:number){
    const roster=Array.from({length:capacity},(_,i)=>{
      const m=r.seats.get(i)!
      return {name:m.name}
    })
    r.game=new Match(walls,Math.random,false,{roster,respawn:r.respawn})
    r.clock=now
    for(const m of r.seats.values()){
      const p=r.game.players[m.id]
      m.last={...control(),yaw:p.yaw,pitch:p.pitch}
      m.peer!.send({type:'start',id:m.id,token:m.token,party:r.game.party!})
    }
    this.frame(r,now)
  }
  private frame(r:Room,now:number){
    const game=r.game!
    const others=game.players.map(pose)
    const {time,scores,events,ended}=game
    for(const m of r.seats.values()){
      if(!m.peer)continue
      const me=game.players[m.id]
      if(now-m.probe>=3000){
        if(!m.answered)me.ping=-1
        m.probe=now;m.answered=false
        m.peer.send({type:'probe',id:m.probe})
      }
      m.peer.send({type:'frame',time,scores,events,ended,others,ack:m.ack,me})
    }
    game.events=[]
    if(ended)this.remove(r)
  }
  private remove(r:Room){
    this.rooms.delete(r.code)
    for(const m of r.seats.values())if(m.peer)this.members.delete(m.peer)
  }
  leave(peer:Peer,lost=false,now=Date.now()){
    this.watchers.delete(peer)
    const r=this.members.get(peer)
    if(!r)return
    this.members.delete(peer)
    const m=[...r.seats.values()].find(m=>m.peer===peer)!
    m.peer=undefined
    release(m)
    if(r.game&&lost){
      r.game.players[m.id].ping=-2
      m.until=now+15000
      return
    }
    r.seats.delete(m.id)
    if(!r.seats.size)this.remove(r)
    if(r.game)r.game.disconnect(m.id)
    else this.announce(r)
  }
  receive(peer:Peer,raw:string,now=Date.now()){
    const error=(message:string)=>peer.send({type:'error',message})
    if(raw.length>4096){peer.close();return}
    let data
    try{data=JSON.parse(raw)}catch{return}
    if(!data||typeof data!=='object')return
    const room=this.members.get(peer)
    if(data.type==='leave'){this.leave(peer);return}
    if(room){
      if(!room.game)return
      const m=[...room.seats.values()].find(m=>m.peer===peer)!
      if(data.type==='pong'&&data.id===m.probe&&!m.answered){
        room.game.players[m.id].ping=Math.max(0,Math.round(now-m.probe))
        m.answered=true
        return
      }
      if(data.type==='stop'){release(m);return}
      if(data.type!=='input'||!Array.isArray(data.frames)||data.frames.length>batch*2||
        !Number.isSafeInteger(data.first)||data.first<=m.received||data.first>m.received+1000)return
      for(const [i,row] of data.frames.entries()){
        const u=decode(row)
        if(!u)continue
        m.received=data.first+i
        m.queue.push({n:m.received,u})
      }
      if(m.queue.length>24)m.queue.splice(0,m.queue.length-24)
      return
    }
    if(data.type==='list'){
      this.watchers.add(peer)
      peer.send({type:'list',rooms:this.listing()})
      return
    }
    if(data.type==='resume'){
      for(const r of this.rooms.values())if(r.game)for(const m of r.seats.values()){
        if(m.peer||m.until<=now||data.token!==m.token)continue
        m.peer=peer;m.until=0;m.probe=-Infinity;m.token=crypto.randomUUID();m.ack=m.received=0
        this.members.set(peer,r);this.watchers.delete(peer)
        peer.send({type:'start',id:m.id,token:m.token,party:r.game.party!,glass:r.game.glass})
        this.frame(r,now)
        return
      }
      return error('The reserved seat expired or the match ended.')
    }
    if(data.type!=='create'&&data.type!=='join')return
    let r:Room
    if(data.type==='create'){
      if(this.rooms.size>=32)return error('All rooms are busy. Try joining an open room.')
      let code=roomCode()
      while(this.rooms.has(code))code=roomCode()
      r={code,listed:data.listed!==false,respawn:data.respawn!==false,seats:new Map(),expires:now+900000,clock:0}
      this.rooms.set(code,r)
    }else{
      const target=this.rooms.get(data.code)
      if(!target)return error('Room unavailable. Check the six-character code.')
      if(target.game)return error('That match has already started.')
      r=target
    }
    let id=0
    while(r.seats.has(id))id++
    const base=nickname(data.name)
    let name=base,n=2
    while([...r.seats.values()].some(m=>m.name===name))name=base+' '+n++
    r.seats.set(id,{id,peer,name,probe:-Infinity,answered:false,token:crypto.randomUUID(),last:control(),queue:[],stale:0,ack:0,received:0,until:0})
    this.watchers.delete(peer)
    this.members.set(peer,r)
    if(r.seats.size===capacity)this.start(r,now)
    this.announce(r)
  }
  update(now=Date.now()){
    for(const r of this.rooms.values()){
      if(!r.game){
        if(now>=r.expires){
          for(const m of r.seats.values())m.peer?.send({type:'error',message:'Room expired after 15 minutes. Create another to keep playing.'})
          this.remove(r);r.seats.clear();this.announce(r)
        }
        continue
      }
      const game=r.game
      for(const m of r.seats.values())if(!m.peer&&now>=m.until){
        game.disconnect(m.id);r.seats.delete(m.id)
      }
      if(!r.seats.size){this.remove(r);continue}
      const count=batch*Math.min(5,Math.floor((now-r.clock)/(batch*step*1000)))
      if(count<batch&&!game.ended)continue
      const inputs=game.players.map(control)
      for(let n=0;n<count&&!game.ended;n++){
        for(const m of r.seats.values())inputs[m.id]=next(m)
        game.tick(inputs[0],inputs)
      }
      r.clock=Math.max(now-250,r.clock+count*step*1000)
      this.frame(r,now)
    }
  }
}
