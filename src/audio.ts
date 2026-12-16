import {nose,trainLength} from './daylight'
import {clamp,type Player} from './sim'
import {surfaceAt} from './layout'

export class AudioBus{
  ctx?:AudioContext
  master?:GainNode
  train?:GainNode
  buffer?:AudioBuffer
  muted=false
  private samples=new Map<string,AudioBuffer>()
  constructor(){
    const decode=new OfflineAudioContext(2,1,44100)
    for(const surface of ['concrete','tile','metal'])for(const run of ['','run/'])for(let i=1;i<=4;i++){
      const key=run+surface+i
      void fetch(import.meta.env.BASE_URL+'steps/'+key+'.wav')
        .then(r=>r.arrayBuffer()).then(bytes=>decode.decodeAudioData(bytes))
        .then(buffer=>this.samples.set(key,buffer)).catch(()=>console.warn('Missing sound '+key))
    }
    for(const kind of ['soft','hard','metal_soft','metal_hard'])for(let i=1;i<=(kind.startsWith('metal')?3:kind==='soft'?7:6);i++){
      const key=kind+i
      void fetch(import.meta.env.BASE_URL+'body/'+key+'.wav')
        .then(r=>r.arrayBuffer()).then(bytes=>decode.decodeAudioData(bytes))
        .then(buffer=>this.samples.set(key,buffer)).catch(()=>console.warn('Missing sound '+key))
    }
    for(const name of ['primary','secondary']){
      for(const suffix of ['', '_draw','_in','_out',...(name==='secondary'?['_slide']:[])]){
        const key=name+suffix
        void fetch(import.meta.env.BASE_URL+'cast/'+key+'.wav')
          .then(r=>r.arrayBuffer()).then(bytes=>decode.decodeAudioData(bytes))
          .then(buffer=>this.samples.set(key,buffer)).catch(()=>console.warn('Missing sound '+key))
      }
    }
  }
  start(){
    if(this.ctx){void this.ctx.resume();return}
    const ctx=this.ctx=new AudioContext()
    const master=this.master=ctx.createGain()
    master.gain.value=this.muted?0:.37
    master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination)
    this.buffer=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
    const data=this.buffer.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    const layer=(freq:number,gain:number)=>{
      const band=ctx.createBiquadFilter(),s=ctx.createBufferSource(),vol=ctx.createGain()
      s.buffer=this.buffer!;s.loop=true;vol.gain.value=gain
      band.type='bandpass';band.frequency.value=freq;band.Q.value=.65
      s.connect(band).connect(vol).connect(master);s.start()
      return vol
    }
    this.train=layer(180,0)
    layer(610,.055);layer(2350,.011)
  }
  position(player:Player){
    if(this.ctx&&this.train){
      const along=nose.value-player.z
      const d=Math.max(0,-along,along-trainLength)
      this.train.gain.setTargetAtTime((player.lower?.095:.58)/(1+.08*d+.053*Math.abs(5.99-player.x)),this.ctx.currentTime,.2)
    }
  }
  mute(){
    this.muted=!this.muted
    if(this.master)this.master.gain.value=this.muted?0:.37
  }
  tone(hz:number,volume:number,length:number,delay=0,pan=0,noise=false){
    if(!this.ctx||!this.master||this.muted)return
    const ctx=this.ctx,t=ctx.currentTime+delay
    const g=ctx.createGain(),p=ctx.createStereoPanner()
    p.pan.value=clamp(pan,-1,1)
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(volume,t+.003)
    g.gain.exponentialRampToValueAtTime(.0001,t+length)
    g.connect(p).connect(this.master)
    if(noise){
      const band=ctx.createBiquadFilter(),n=ctx.createBufferSource()
      n.buffer=this.buffer!;band.type='lowpass';band.frequency.value=hz
      n.connect(band).connect(g);n.start(t,Math.random(),length)
    }else{
      const n=ctx.createOscillator()
      n.frequency.setValueAtTime(hz,t)
      n.frequency.exponentialRampToValueAtTime(hz<240?hz*.34:hz*.98,t+length*.8)
      n.connect(g);n.start(t);n.stop(t+length)
    }
  }
  glass(shattered:boolean,vol:number,pan:number){
    this.tone(8300,vol*(shattered?.84:.42),shattered?.23:.068,.012,pan,true)
    this.tone(1850+Math.random()*440,vol*.21,.16,.015,pan)
    this.tone(3710+Math.random()*350,vol*.12,.13,.018,pan)
    if(!shattered)return
    for(let i=0;i<26;i++){
      const t=i/26,delay=.035+t*t*.82
      this.tone(1220+Math.random()*4610,vol*(.15-.1*t),.08+Math.random()*.26,delay,pan+Math.random()*.5-.25)
      if(i%4===0)this.tone(5900,vol*(.26-.2*t),.084,delay,pan,true)
    }
  }
  swish(vol:number,pan:number,contact:boolean){
    this.tone(1950,.34*vol,.15,0,pan,true)
    this.tone(870,.23*vol,.19,.035,pan,true)
    if(contact)this.tone(126,.44*vol,.11,.064,pan)
  }
  effect(key:string,vol:number,pan:number){
    if(!this.ctx||!this.master||this.muted)return
    const sample=this.samples.get(key)
    if(!sample){this.tone(3800,vol,.13,0,pan,true);return}
    const source=this.ctx.createBufferSource()
    const gain=this.ctx.createGain(),stereo=this.ctx.createStereoPanner()
    source.buffer=sample
    gain.gain.value=vol*.86
    stereo.pan.value=clamp(pan,-1,1)
    source.connect(gain).connect(stereo).connect(this.master)
    source.start()
  }
  step(player:Player,vol:number,pan:number){
    const surface=surfaceAt(player.x,player.floor)
    const take=1+Math.floor(player.steps/.94)%4
    this.effect((player.walking?'':'run/')+surface+take,vol,pan)
  }
}
