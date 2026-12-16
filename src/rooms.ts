import {advance,step,teamSize,type Match,type Input,type Player,type Party} from './sim'
import {batch,encode,type Listing,type Message,type RoomInfo,type Snapshot} from './protocol'
import type {GlassState} from './glass'

const el=(id:string)=>document.getElementById(id)!
const input=(id:string)=>el(id) as HTMLInputElement
const modal=el('rooms') as HTMLDialogElement
const capacity=teamSize*2
function read(key:string){
  try{return localStorage.getItem('open-fps-worlds.'+key)??localStorage.getItem('koenji.'+key)}catch{return null}
}
function save(key:string,value:string){
  try{localStorage.setItem('open-fps-worlds.'+key,value)}catch{}
}
const rules=(respawn:boolean)=>respawn?'Respawn · First to 12':'Elimination · One life'
function status(text:string,warn=false){
  el('connection').textContent=text
  el('connection').classList.toggle('warn',warn)
}
function listing(rooms:Listing[]){
  el('openCount').textContent=' / '+rooms.length
  const list=el('list')
  list.replaceChildren()
  if(!rooms.length){
    const empty=document.createElement('div')
    empty.className='empty'
    empty.textContent='No open rooms yet.\nCreate one or use an invite code.'
    list.append(empty)
  }
}
export class RoomClient{
  private ws?:WebSocket
  private room?:RoomInfo
  private token=''
  private retryUntil=0
  private queued:Input[]=[]
  private seq=0
  private sent=0
  private onStart:(party:Party,id:number,glass?:GlassState)=>void
  private onFrame:(s:Snapshot)=>void
  private onDrop:(ended:boolean,message:string)=>void
  constructor(start:RoomClient['onStart'],frame:RoomClient['onFrame'],drop:RoomClient['onDrop']){
    this.onStart=start;this.onFrame=frame;this.onDrop=drop
    input('nickname').value=read('name')??''
    const enter=(code?:string)=>{
      const name=input('nickname').value.trim()
      save('name',name)
      this.send({type:code?'join':'create',name,code,listed:input('listed').checked,respawn:input('rules').value==='respawn'})
    }
    el('online').onclick=()=>this.open()
    el('back').onclick=()=>this.close()
    modal.oncancel=e=>{e.preventDefault();this.close()}
    el('create').onclick=()=>enter()
    el('join').onsubmit=e=>{
      e.preventDefault()
      const code=input('code').value.trim().toUpperCase()
      if(code.length!==6)return status('Enter a six-character room code.',true)
      enter(code)
    }
    el('list').onclick=e=>{
      const code=(e.target as HTMLElement).closest('button')?.dataset.code
      if(code)enter(code)
    }
    el('leave').onclick=()=>{
      this.send({type:'leave'});this.resetLobby();this.send({type:'list'})
    }
    el('copy').onclick=async()=>{
      const url=new URL(location.href)
      const code=this.room!.code
      url.searchParams.set('room',code)
      try{
        await navigator.clipboard.writeText(url.toString())
        el('copy').textContent='Link copied'
        setTimeout(()=>el('copy').textContent='Copy invite link',1800)
      }catch{status('Clipboard unavailable. Share room code '+code+'.',true)}
    }
    window.addEventListener('pagehide',()=>this.close())
  }
  ready(){
    const code=new URL(location.href).searchParams.get('room')
    if(code&&/^[A-Z2-9]{6}$/i.test(code)){
      input('code').value=code.toUpperCase()
      this.open()
      input('nickname').focus()
    }
  }
  private resetLobby(){
    this.room=undefined
    el('roomtitle').textContent='Multiplayer'
    el('waiting').hidden=true;el('browser').hidden=false
    listing([])
    status('Rooms start automatically when all 10 players join.')
  }
  open(){
    this.close()
    this.resetLobby()
    modal.showModal()
    status('Connecting to the station…')
    this.connect()
  }
  private connect(){
    const url=new URL('/rooms',location.href)
    url.protocol=location.protocol==='https:'?'wss:':'ws:'
    const ws=this.ws=new WebSocket(url)
    ws.onopen=()=>{
      if(this.ws!==ws)return
      if(this.token)this.send({type:'resume',token:this.token})
      else this.send({type:'list'})
    }
    ws.onmessage=e=>{
      if(this.ws!==ws)return
      const m:Message=JSON.parse(e.data)
      if(m.type==='probe'){this.send({type:'pong',id:m.id});return}
      if(m.type==='list'){
        if(!this.room)this.showList(m.rooms)
      }else if(m.type==='lobby'){
        this.showWaiting(m.room)
      }else if(m.type==='error'){
        if(this.token){this.close();this.onDrop(true,m.message);return}
        if(this.room){
          this.resetLobby();this.send({type:'list'})
        }
        status(m.message,true)
      }else if(m.type==='start'){
        this.room=undefined;this.token=m.token;this.retryUntil=0
        this.seq=this.sent=0;this.queued=[]
        modal.close()
        this.onStart(m.party,m.id,m.glass)
      }else{
        if(m.me.aim.sinceShot===null)m.me.aim.sinceShot=Infinity
        this.onFrame(m)
        if(m.ended)this.close()
      }
    }
    ws.onclose=()=>{
      if(this.ws!==ws)return
      this.ws=undefined
      if(this.token){
        if(!this.retryUntil){this.retryUntil=Date.now()+13500;this.onDrop(false,'Reconnecting…')}
        if(Date.now()<this.retryUntil){
          setTimeout(()=>{if(this.token&&!this.ws)this.connect()},800)
          return
        }
        this.close();this.onDrop(true,'Connection lost. Return to multiplayer to join a room.')
      }else{
        this.resetLobby()
        status('Room server unavailable. Close this window and try again.',true)
      }
    }
  }
  private showList(rooms:Listing[]){
    listing(rooms)
    for(const r of rooms){
      const btn=document.createElement('button')
      btn.className='row';btn.dataset.code=r.code
      const title=document.createElement('span'),count=document.createElement('span'),detail=document.createElement('small')
      title.textContent=r.host
      detail.textContent=rules(r.respawn)+' · '+r.code
      title.append(detail);count.textContent=r.count+' / '+capacity+'  →'
      btn.append(title,count);el('list').append(btn)
    }
    status('Rooms start automatically when all 10 players join.')
  }
  private showWaiting(room:RoomInfo){
    this.room=room
    input('code').value=''
    el('roomtitle').textContent='Waiting room'
    el('browser').hidden=true;el('waiting').hidden=false
    el('roomcode').textContent=room.code
    el('visibility').textContent=room.listed?'Public room':'Invite only'
    for(const [i,id] of ['blueTeam','redTeam'].entries()){
      const team=el(id)
      team.replaceChildren()
      for(let n=i;n<capacity;n+=2){
        const li=document.createElement('li')
        const me=n===room.id
        li.textContent=(room.names[n]??'Open seat')+(me?' · You':'')
        li.className=me?'self':room.names[n]?'':'vacant'
        team.append(li)
      }
    }
    el('waitingCount').textContent=room.count+' / '+capacity+' ready'
    el('ruleText').textContent=rules(room.respawn)+' · 3 min'
    status(['127.0.0.1','localhost'].includes(location.hostname)
      ?'Local test · This invite works on this computer. The match starts at 10 players.'
      :'Share the invite link. The match starts as soon as all seats are filled.')
  }
  private send(msg:unknown){
    if(this.ws?.readyState===WebSocket.OPEN)this.ws.send(JSON.stringify(msg))
    else if(modal.open)status('Waiting for a connection to the room server.',true)
  }
  close(){
    if(this.ws?.readyState===WebSocket.OPEN)this.send({type:'leave'})
    this.ws?.close()
    this.ws=undefined;this.token='';this.retryUntil=0
    this.queued=[];this.room=undefined
    modal.close()
  }
  stop(){
    if(!this.token)return
    this.send({type:'stop'})
    this.queued=[];this.sent=this.seq
  }
  predict(u:Input,p:Player,match:Match){
    if(this.retryUntil||!this.token||this.queued.length>=120)return
    this.queued.push({...u})
    this.seq++
    if(!p.dead)advance(p,u,match.walls,step)
    if(this.seq-this.sent>=batch){
      this.send({type:'input',first:this.sent+1,frames:this.queued.slice(-batch).map(encode)})
      this.sent=this.seq
    }
  }
  reconcile(snapshot:Snapshot,p:Player,match:Match){
    const received=snapshot.ack-(this.seq-this.queued.length)
    if(received>0)this.queued.splice(0,received)
    if(!p.dead&&!snapshot.ended)for(const u of this.queued)advance(p,u,match.walls,step)
  }
}
