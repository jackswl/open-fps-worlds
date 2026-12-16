import {WebSocketServer} from 'ws'
import {Hub} from './hub.ts'
import {attach} from './socket.ts'

export function rooms(http,dev=false){
  const hub=new Hub()
  const server=new WebSocketServer({noServer:true,maxPayload:4096,perMessageDeflate:false})
  http.on('upgrade',(req,socket,head)=>{
    if(req.url!=='/rooms'){
      if(!dev)socket.destroy()
      return
    }
    if(server.clients.size>=350||!['https://'+req.headers.host,'http://'+req.headers.host].includes(req.headers.origin)){
      socket.destroy()
      return
    }
    server.handleUpgrade(req,socket,head,ws=>{
      ws.alive=true
      ws.on('pong',()=>{ws.alive=true})
      attach(hub,ws)
    })
  })
  const timer=setInterval(()=>hub.update(),25)
  const heartbeat=setInterval(()=>{
    for(const ws of server.clients){
      if(!ws.alive)ws.terminate()
      else{ws.alive=false;ws.ping()}
    }
  },10000)
  http.on('close',()=>{clearInterval(timer);clearInterval(heartbeat);server.close()})
  timer.unref();heartbeat.unref()
}
