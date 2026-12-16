import {Hub,type Peer} from './hub.ts'

export function attach(hub:Hub,socket:WebSocket){
  let stamp=Date.now(),count=0,closed=false
  const close=()=>{
    if(closed)return
    closed=true
    hub.leave(peer,true)
    try{socket.close(1000)}catch{}
  }
  const peer:Peer={close,send:m=>{
    if(closed)return
    if(socket.bufferedAmount>250000){queueMicrotask(close);return}
    try{socket.send(JSON.stringify(m))}catch{queueMicrotask(close)}
  }}
  socket.addEventListener('message',e=>{
    if(closed)return
    const now=Date.now()
    if(now-stamp>=1000){stamp=now;count=0}
    if(typeof e.data!=='string'||++count>64){close();return}
    hub.receive(peer,e.data,now)
  })
  socket.addEventListener('close',close)
  socket.addEventListener('error',close)
}
