import {DurableObject} from 'cloudflare:workers'
import {Hub} from './hub.ts'
import {attach} from './socket.ts'

export class Station extends DurableObject {
  hub=new Hub()
  connections=0
  timer=null
  fetch(){
    if(this.connections>=350)return new Response('Station full',{status:503})
    const [client,server]=Object.values(new WebSocketPair())
    server.accept()
    this.connections++
    server.addEventListener('close',()=>this.connections--)
    attach(this.hub,server)
    server.addEventListener('message',()=>{
      if(this.timer||!this.hub.rooms.size)return
      this.timer=setInterval(()=>{
        this.hub.update()
        if(!this.hub.rooms.size){
          clearInterval(this.timer)
          this.timer=null
        }
      },25)
    })
    return new Response(null,{status:101,webSocket:client})
  }
}
export default {
  fetch(request,env){
    const url=new URL(request.url)
    if(url.pathname!=='/rooms')return new Response('Unavailable',{status:404})
    if(request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response('WebSocket required',{status:426})
    if(request.headers.get('Origin')!==url.origin)return new Response('Origin denied',{status:403})
    return env.STATION.getByName('koenji').fetch(request)
  }
}
