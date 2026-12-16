import * as T from 'three'
import {breakAt,panes,type GlassHit,type GlassState,type Mark} from './glass'
import {trainX} from './layout'

function randomSequence(seed:number){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}

function fracture(ctx:CanvasRenderingContext2D,point:Mark,seed:number,age:number){
  const rand=randomSequence(seed)
  const x=point[0]*ctx.canvas.width,y=point[1]*ctx.canvas.height
  ctx.save()
  ctx.translate(x,y)
  const rays=10+Math.floor(rand()*5)
  const path=new Path2D()
  const rings=Array.from({length:4},()=>new Path2D())
  for(let i=0;i<rays;i++){
    let angle=(i+rand()*.6)*Math.PI*2/rays
    let a=0,b=0
    path.moveTo(a,b)
    for(let j=0;j<8;j++){
      const len=(4+j*3.7)*(.42+rand())*(j>3?1+age*.24:1)
      angle+=(rand()-.5)*.45
      a+=Math.cos(angle)*len;b+=Math.sin(angle)*len
      path.lineTo(a,b)
      if(j<4){
        if(!i||rand()<.15*j)rings[j].moveTo(a,b)
        else rings[j].lineTo(a,b)
      }
      if(j>1&&rand()<.32){
        const branch=angle+(rand()>.5?1:-1)*(.24+rand()*.63)
        path.lineTo(a+Math.cos(branch)*len*1.24,b+Math.sin(branch)*len*1.24)
        path.moveTo(a,b)
      }
    }
  }
  for(const arc of rings)path.addPath(arc)
  ctx.strokeStyle='rgba(5,27,36,.78)';ctx.lineWidth=2.45;ctx.stroke(path)
  ctx.translate(.65,-.55)
  ctx.strokeStyle='rgba(224,253,255,.95)';ctx.lineWidth=1.25;ctx.stroke(path)
  const dust=ctx.createRadialGradient(0,0,2,0,0,41)
  dust.addColorStop(0,'#f5ffff');dust.addColorStop(.28,'#bfe2eca3');dust.addColorStop(1,'#d1f3ff00')
  ctx.fillStyle=dust;ctx.fillRect(-42,-42,84,84)
  for(let i=0;i<54;i++){
    const r=6+rand()**2*35,t=rand()*Math.PI*2
    ctx.fillStyle=i%3?'#e6ffffde':'#5c9fbbc4'
    ctx.fillRect(r*Math.cos(t),r*Math.sin(t),1+rand()*3,1+rand()*2)
  }
  ctx.fillStyle='#071819';ctx.beginPath();ctx.arc(0,0,5,0,Math.PI*2);ctx.fill()
  ctx.restore()
}

function remnants(ctx:CanvasRenderingContext2D,seed:number){
  const rand=randomSequence(seed)
  ctx.save()
  for(const width of [ctx.canvas.width,ctx.canvas.height,ctx.canvas.width,ctx.canvas.height]){
    for(let x=0;x<width;){
      const size=7+rand()*28
      const h=2+rand()**3*(x<45||x>width-55?60:29)
      ctx.fillStyle=rand()>.5?'#65949da8':'#a4c8ccc2'
      ctx.strokeStyle='#efffffd4';ctx.lineWidth=1.5
      ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+size*rand(),h);ctx.lineTo(x+size,0)
      ctx.stroke();ctx.fill()
      x+=size+rand()*5
    }
    ctx.translate(width,0);ctx.rotate(Math.PI/2)
  }
  ctx.restore()
}

function fragmentGeometry(){
  const geo=new T.BufferGeometry()
  const pos:number[]=[],color:number[]=[]
  const corners=[[0,.64],[-.46,-.31],[.25,-.53],[.41,.06]]
  for(const [i,a] of corners.entries()){
    const b=corners[(i+1)%corners.length]
    pos.push(0,0,0,a[0],a[1],0,b[0],b[1],0)
    color.push(.08,.24,.29, .4,.69,.72, 1.3,1.6,1.7)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
  return geo
}

const capacity=384
type Shard={x:number,y:number,z:number,vx:number,vy:number,vz:number,angle:number,spin:number,size:number,life:number,rest:boolean}

export class TrainWindows{
  private plane=new T.PlaneGeometry()
  private glass=new T.InstancedMesh(this.plane,new T.MeshStandardMaterial({
    color:0x1a373b,roughness:.12,metalness:.33,transparent:true,opacity:.56,
    side:T.DoubleSide,depthWrite:false,forceSinglePass:true
  }),panes.length)
  private fragments=new T.InstancedMesh(fragmentGeometry(),new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,opacity:.82,side:T.DoubleSide,depthWrite:false,forceSinglePass:true
  }),capacity)
  private overlays=new Map<number,{ctx:CanvasRenderingContext2D,mesh:T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>}>()
  private pieces:Shard[]=[]
  private temp=new T.Object3D()
  private scene:T.Scene
  constructor(scene:T.Scene){
    this.scene=scene
    this.fragments.frustumCulled=false
    this.fragments.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.fragments.renderOrder=3
    this.glass.frustumCulled=false
    this.glass.renderOrder=1
    scene.add(this.glass,this.fragments)
    this.reset([])
  }
  reset(state:GlassState){
    this.pieces.length=this.fragments.count=0
    for(const {mesh} of this.overlays.values()){
      this.scene.remove(mesh)
      mesh.material.map!.dispose()
      mesh.material.dispose()
    }
    this.overlays.clear()
    panes.forEach((_,index)=>this.paint(index,state[index]??[]))
  }
  private paint(index:number,marks:Mark[]){
    const p=panes[index],broken=marks.length>=breakAt
    const t=this.temp
    t.position.set(p.x,p.y,p.z)
    t.rotation.set(0,Math.PI/2,0)
    t.scale.set(broken?0:p.width,p.height,1)
    t.updateMatrix()
    this.glass.setMatrixAt(index,t.matrix)
    this.glass.instanceMatrix.needsUpdate=true
    if(!marks.length)return
    let overlay=this.overlays.get(index)
    if(!overlay){
      const canvas=document.createElement('canvas')
      canvas.width=Math.round(p.width*360);canvas.height=Math.round(p.height*360)
      const ctx=canvas.getContext('2d')!
      const map=new T.CanvasTexture(canvas)
      map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
      const mesh=new T.Mesh(this.plane,new T.MeshBasicMaterial({
        map,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
      }))
      mesh.renderOrder=2
      mesh.scale.set(p.width,p.height,1)
      mesh.position.copy(t.position);mesh.rotation.copy(t.rotation)
      this.scene.add(mesh)
      overlay={ctx,mesh}
      this.overlays.set(index,overlay)
    }
    const {ctx,mesh}=overlay
    ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height)
    if(broken)remnants(ctx,index+1)
    else marks.forEach((point,i)=>fracture(ctx,point,7919*index+421*i+11,marks.length-i-1))
    mesh.material.map!.needsUpdate=true
  }
  strike({index,marks,direction}:GlassHit){
    this.paint(index,marks)
    const p=panes[index],broken=marks.length===breakAt
    const [u,v]=marks[marks.length-1]
    const rand=randomSequence(331*index+71*marks.length)
    const count=broken?Math.round(70*p.width*p.height):9
    if(this.pieces.length+count>capacity)this.pieces.splice(0,this.pieces.length+count-capacity)
    for(let i=0;i<count;i++){
      const a=broken?rand():u,b=broken?rand():v
      const speed=1/(.35+Math.hypot(a-u,b-v))
      this.pieces.push({
        x:p.x,y:p.y+(.5-b)*p.height,z:p.z+(.5-a)*p.width,
        vx:direction*(rand()-.26)*speed*2,vy:(v-b)*speed+rand()*2.2-.6,
        vz:(u-a)*speed*1.8+rand()-.5,angle:rand()*Math.PI,spin:(rand()-.5)*29,
        size:broken?.024+rand()**2*.18:.01+rand()*.035,life:broken?1.1+rand()*1.4:.25+rand()*.4,rest:false
      })
    }
  }
  update(dt:number){
    if(!this.pieces.length)return
    let count=0
    for(const p of this.pieces){
      p.life-=dt
      if(p.life<=0)continue
      if(!p.rest){
        p.x+=p.vx*dt;p.z+=p.vz*dt
        p.y+=p.vy*dt-4.905*dt*dt;p.vy-=9.81*dt
        p.angle+=p.spin*dt
        const dx=Math.abs(p.x-trainX)
        const floor=dx<1.43?(dx>.83?.51:.046):dx>2.14?.012:-1.12
        if(p.y<=floor&&p.vy<0){
          p.y=floor
          p.vy*=-.26;p.vx*=.5;p.vz*=.5;p.spin*=.45
          p.rest=p.vy<.65
        }
      }
      const t=this.temp,s=p.size*Math.min(1,p.life*3)
      t.position.set(p.x,p.y,p.z)
      t.scale.set(s*.78,s,1)
      t.rotation.set(p.rest?Math.PI/2:p.angle*.63,p.rest?0:p.angle+Math.PI/2,p.angle*.82)
      t.updateMatrix()
      this.fragments.setMatrixAt(count,t.matrix)
      this.pieces[count++]=p
    }
    this.pieces.length=this.fragments.count=count
    this.fragments.instanceMatrix.needsUpdate=true
  }
}
