import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {stationKnife,stationRifle,type Prop} from './props'
import initialize from 'ammojs3/dist/ammo.wasm.js'
import wasmUrl from 'ammojs3/dist/ammo.wasm.wasm?url'
import {bodyWorld,physicsModel,modelUnit} from './body'
import {clamp,profile,weapons,type Slot} from './handling'
import type {Player} from './sim'

type Span=[number,number]
type Joint={name:string,parent:number,pos:number[],rot:number[],inverse:number[]}
type Model={
  bones:Joint[], groups:{material:string,offset:number,length:number}[],
  muzzle:{joint:number,offset:number[]}|null,
  position:Span,normal:Span,uv:Span,joints:Span,weights:Span,index:Span
}
type Clip={fps:number,n:number,delta:boolean,data:Span}
type RigID=Exclude<Slot,'knife'>
type ModelID=RigID|'blue'|'red'|'primaryWorld'|'secondaryWorld'
type Pack={meshes:Record<ModelID,Model>,clips:Record<'player'|RigID,Record<string,Clip>>}
const slots:Slot[]=['primary','secondary','knife']
const basis=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(
  new T.Vector3(0,0,-1),new T.Vector3(-1,0,0),new T.Vector3(0,1,0)))
const dir=['N','NE','E','SE','S','SW','W','NW']
const axis=new T.Vector3(0,1,0)
const rot=new T.Quaternion(),pos=new T.Vector3(),aux=new T.Quaternion()

function inverse(b:Joint){
  const e=b.inverse
  return new T.Matrix4().set(e[0],e[1],e[2],e[3],e[4],e[5],e[6],e[7],e[8],e[9],e[10],e[11],0,0,0,1)
}

function makeShadow(){
  const c=document.createElement('canvas')
  c.width=c.height=96
  const ctx=c.getContext('2d')!
  const grad=ctx.createRadialGradient(48,48,1,48,48,48)
  grad.addColorStop(0,'#000c');grad.addColorStop(.6,'#0006');grad.addColorStop(1,'#0000')
  ctx.fillStyle=grad;ctx.fillRect(0,0,96,96)
  const m=new T.MeshBasicMaterial({transparent:true,map:new T.CanvasTexture(c),depthWrite:false})
  const s=new T.Mesh(new T.PlaneGeometry(1,1),m)
  s.rotation.x=-Math.PI/2
  return s
}

function flash(){
  const c=document.createElement('canvas')
  c.width=c.height=128
  const ctx=c.getContext('2d')!
  const g=ctx.createRadialGradient(64,64,0,64,64,64)
  g.addColorStop(0,'#fffde3');g.addColorStop(.16,'#ffdf87de')
  g.addColorStop(.4,'#ff9a3b65');g.addColorStop(1,'#ff7f1300')
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
  return new T.Sprite(new T.SpriteMaterial({color:new T.Color(7,4,1.7),map:new T.CanvasTexture(c),
    blending:T.AdditiveBlending,depthWrite:false,transparent:true}))
}

export async function loadCast(){
  const base=import.meta.env.BASE_URL+'cast/'
  const request=async (file:string)=>{
    const result=await fetch(base+file)
    if(!result.ok)throw Error('Missing model data '+file)
    return result
  }
  const [pack,buffer]:[Pack,ArrayBuffer]=await Promise.all([
    request('cast.json').then(r=>r.json()),request('cast.bin').then(r=>r.arrayBuffer())
  ])
  const [physics,blue,red]=await Promise.all([
    fetch(wasmUrl).then(r=>r.arrayBuffer()).then(wasmBinary=>
      initialize.call(globalThis,{wasmBinary})),
    ...(['blue','red'] as const).map(async name=>physicsModel(
      await (await request(name+'_player.phy')).arrayBuffer(),pack.meshes[name].bones.map(b=>b.name)))
  ])
  const shapes={blue,red}
  const props=await Promise.all(['w_smg_mp5','w_pist_deagle'].map(async name=>
    physicsModel(await (await request(name+'.phy')).arrayBuffer(),[])[0]))
  const tex=new T.TextureLoader().setPath(base)
  async function map(name:string,srgb=false){
    const image=await tex.loadAsync(name+'.png')
    image.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace
    image.flipY=false
    image.wrapS=image.wrapT=T.RepeatWrapping
    image.anisotropy=8
    return image
  }
  const names=new Set(Object.values(pack.meshes).flatMap(m=>m.groups.map(g=>g.material)))
  const materials=new Map<string,T.MeshStandardMaterial|T.MeshPhysicalMaterial>()
  await Promise.all([...names].map(async name=>{
    const metal=!/^(red|blue|v_hands)/.test(name)
    const [color,normal,mask,exponent]=await Promise.all([
      map(name,true),/^(red|blue|v_hands|mp5_1)/.test(name)?map(name+'_normal'):null,
      ['mp5_1','deagle_skin1','v_hands'].includes(name)?map(name+'_ref'):null,
      /^(blue|red)/.test(name)?map(name+'_exp'):null
    ])
    const material=new T.MeshStandardMaterial({map:color,normalMap:normal,normalScale:new T.Vector2(.7,-.7),
      metalness:metal?.4:.03,metalnessMap:mask,roughness:metal?.42:.78,
      emissiveMap:color,emissive:0xffffff,emissiveIntensity:metal?.09:.12})
    if(exponent){
      materials.set(name,new T.MeshPhysicalMaterial({map:color,normalMap:normal,
        normalScale:material.normalScale,roughness:material.roughness,metalness:material.metalness,
        specularColorMap:exponent,specularColor:0xfffdd2,emissiveMap:color,
        emissive:0xffffff,emissiveIntensity:.12}))
    }else materials.set(name,material)
  }))
  const floats=([offset,n]:Span)=>new Float32Array(buffer,offset,n)
  const models=new Map<ModelID,{geo:T.BufferGeometry,mats:T.Material[]}>()
  for(const key of Object.keys(pack.meshes) as ModelID[]){
    const src=pack.meshes[key],geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.BufferAttribute(floats(src.position),3))
    geo.setAttribute('normal',new T.BufferAttribute(floats(src.normal),3))
    geo.setAttribute('uv',new T.BufferAttribute(floats(src.uv),2))
    geo.setAttribute('skinIndex',new T.BufferAttribute(new Uint8Array(buffer,...src.joints),4))
    geo.setAttribute('skinWeight',new T.BufferAttribute(floats(src.weights),4))
    geo.setIndex(new T.BufferAttribute(new Uint16Array(buffer,...src.index),1))
    const mats=src.groups.map((g,i)=>{
      geo.addGroup(g.offset,g.length,i)
      return materials.get(g.material)!
    })
    models.set(key,{geo,mats})
  }
  const rifle=stationRifle(),blade=stationKnife()
  const worldRifle=mergeGeometries([
    rifle.base.geo,rifle.moving.geo.clone().translate(.02,1.54,5.55)
  ])
  for(const g of rifle.base.geo.groups)worldRifle.addGroup(g.start,g.count,g.materialIndex)
  for(const g of rifle.moving.geo.groups)worldRifle.addGroup(g.start+rifle.base.geo.attributes.position.count,g.count,(g.materialIndex??0)+rifle.base.mats.length)
  worldRifle.scale(1.6,1.58,1.6).translate(.45,.28,1.65)
  const worldKnife=blade.geo.clone().rotateY(1.12).rotateX(-.21).translate(.97,1.13,2.55)
  const items:Record<Slot,Prop>={
    primary:{geo:worldRifle,mats:[...rifle.base.mats,...rifle.moving.mats]},
    secondary:models.get('secondaryWorld')!,
    knife:{geo:worldKnife,mats:blade.mats}
  }
  function propHull(geo:T.BufferGeometry){
    geo.computeBoundingBox()
    const bounds=geo.boundingBox!,center=bounds.getCenter(new T.Vector3()).multiplyScalar(modelUnit)
    const points:T.Vector3[]=[],position=geo.attributes.position
    for(let i=0;i<position.count;i+=11){
      points.push(new T.Vector3().fromBufferAttribute(position,i).multiplyScalar(modelUnit).sub(center))
    }
    return {center,points}
  }
  props[0]={...props[0],...propHull(worldRifle)}
  props.push({...props[1],...propHull(worldKnife)})
  function rig(key:'blue'|'red'|RigID){
    const src=pack.meshes[key],{geo,mats}=models.get(key)!
    const root=new T.SkinnedMesh(geo,mats)
    root.receiveShadow=true
    root.frustumCulled=false
    const bones=src.bones.map(j=>{
      const b=new T.Bone()
      b.name=j.name
      b.position.fromArray(j.pos)
      b.quaternion.fromArray(j.rot)
      return b
    })
    bones.forEach((b,i)=>(bones[src.bones[i].parent]??root).add(b))
    root.bind(new T.Skeleton(bones,src.bones.map(inverse)),new T.Matrix4())
    const library=pack.clips[key==='red'||key==='blue'?'player':key]
    const clips=new Map(Object.entries(library).map(([name,c])=>[name,{...c,frames:floats(c.data)}]))
    function pose(name:string,time:number,weight=1,end=bones.length){
      const clip=clips.get(name)!
      const f=clamp(time,0,1)*(clip.n-1),first=Math.floor(f),alpha=f-first
      let a=first*bones.length*7,b=Math.ceil(f)*bones.length*7
      for(let i=0;i<end;i++,a+=7,b+=7){
        const v=clip.frames,j=bones[i]
        pos.fromArray(v,a)
        pos.x+=(v[b]-pos.x)*alpha;pos.y+=(v[b+1]-pos.y)*alpha;pos.z+=(v[b+2]-pos.z)*alpha
        rot.fromArray(v,a+3).slerp(aux.fromArray(v,b+3),alpha)
        if(clip.delta){
          pos.add(j.position)
          rot.premultiply(j.quaternion)
        }
        j.position.lerp(pos,weight)
        j.quaternion.slerp(rot,weight)
      }
    }
    function duration(name:string){
      const c=clips.get(name)!
      return (c.n-1)/c.fps
    }
    return {root,bones,pose,duration}
  }

  function actor(scene:T.Scene,red:boolean,local=false){
    const key=red?'red':'blue'
    const {root,bones,pose,duration}=rig(key)
    const fallen=rig(key),contact=makeShadow()
    const finishes=fallen.root.material.map(src=>{
      const m=src.clone()
      m.transparent=true
      return m
    })
    fallen.root.material=finishes
    scene.add(fallen.root,contact)
    fallen.root.visible=contact.visible=false
    const dropped=slots.map(slot=>{
      const {geo,mats}=items[slot]
      const mesh=new T.Mesh(geo,mats.map(m=>m.clone()))
      for(const m of mesh.material)m.transparent=true
      mesh.visible=false
      scene.add(mesh)
      return mesh
    })
    const nodes=[...fallen.bones,...dropped]
    const pieces=[...shapes[key],...props.map((p,i)=>({...p,joint:bones.length+i,group:1<<14}))]
    let physicsBody:ReturnType<typeof bodyWorld>|undefined
    const center=new T.Vector3(),head=new T.Vector3(),velocity=new T.Vector3()
    let age=Infinity,wasDead=false,sounded=false,ground=0,gear=-1,clink=false
    function fall(p:Player){
      age=0;sounded=false;ground=p.floor
      fallen.root.position.copy(root.position)
      fallen.root.quaternion.copy(root.quaternion)
      fallen.root.scale.copy(root.scale)
      for(const [i,b] of bones.entries()){
        fallen.bones[i].position.copy(b.position)
        fallen.bones[i].quaternion.copy(b.quaternion)
      }
      fallen.root.updateMatrixWorld(true)
      gear=slots.indexOf(p.slot)
      clink=false
      const held=hands[gear].item,drop=dropped[gear]
      held.updateWorldMatrix(true,false)
      held.matrixWorld.decompose(drop.position,drop.quaternion,drop.scale)
      drop.updateMatrixWorld(true)
      physicsBody??=bodyWorld(physics,pieces,pack.meshes[key].bones.map(b=>inverse(b).invert()))
      physicsBody.start(nodes,velocity.set(p.vx,p.vy,p.vz),18+gear)
    }
    function updateBody(p:Player,dt:number,active:boolean,onContact:(hard:boolean,metal:boolean)=>void){
      if(!active||!Number.isFinite(p.dead)){age=Infinity;wasDead=false}
      else{
        if(p.dead&&!wasDead)fall(p)
        wasDead=!!p.dead
      }
      age+=dt
      const visible=age<9&&!(local&&p.dead)
      contact.visible=fallen.root.visible=visible
      for(const [i,drop] of dropped.entries())drop.visible=i===gear&&visible
      if(age>=9)return
      if(age<6&&physicsBody){
        const hit=physicsBody.step(dt,nodes)
        if(!clink&&hit.metal>.5){onContact(hit.metal>5,true);clink=true}
        if(!sounded&&hit.impact>1){onContact(hit.impact>12,false);sounded=true}
      }
      fallen.bones[0].getWorldPosition(center)
      fallen.bones[15].getWorldPosition(head)
      if(!visible)return
      const alpha=clamp(9-age,0,1)
      for(const m of finishes)m.opacity=alpha
      for(const m of dropped[gear].material)m.opacity=alpha
      contact.position.set((center.x+head.x)*.5,ground+.037,(center.z+head.z)*.5)
      contact.rotation.set(-Math.PI/2,0,Math.atan2(head.x-center.x,head.z-center.z),'XYZ')
      contact.scale.set(.99,1.98,1)
      contact.material.opacity=alpha*clamp(1.42-center.y+ground,0,1)
    }
    const shadow=makeShadow()
    scene.add(root,shadow)
    root.scale.setScalar(modelUnit)
    const socket=bones.find(b=>b.name==='weapon_bone')!
    const hands=slots.map(slot=>{
      const {geo,mats}=items[slot]
      const item=new T.Mesh(geo,mats)
      if(slot==='secondary')item.applyMatrix4(inverse(pack.meshes.secondaryWorld.bones[0]))
      item.receiveShadow=true
      const light=flash()
      light.position.fromArray(slot==='primary'?[.45,5.08,32.52]:pack.meshes.secondaryWorld.muzzle!.offset)
      light.scale.setScalar(9)
      socket.add(item,light)
      return {slot,item,light}
    })
    let time=0,stride=0,move=0,heading=0,relaxed=0
    const pelvis=new T.Quaternion()
    return (p:Player,dt:number,active:boolean,onContact:(hard:boolean,metal:boolean)=>void,firstPerson=local)=>{
      local=firstPerson
      root.visible=shadow.visible=!p.dead&&!local
      updateBody(p,dt,active,onContact)
      if(p.dead){move=0;stride=0;relaxed=0;return}
      time+=dt
      const speed=Math.hypot(p.vx,p.vz)
      const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
      if(speed>.2)heading=Math.atan2(p.vx*cos-p.vz*sin,-p.vz*cos-p.vx*sin)
      move+=(clamp(speed/1.25,0,1)-move)*(1-Math.exp(-dt*16))
      const motion=p.duck>.5?'crouch':speed>3.1?'run':'walk'
      stride=(stride+dt*speed/(motion==='run'?2.68:motion==='walk'?2.18:1.36))%1
      const style=p.slot==='primary'?'RIFLE':p.slot==='knife'?'KNIFE':'PISTOL'
      const stance=style==='KNIFE'?'Idle_':'Aim_'
      const idle=p.focus<0&&!p.burst&&!p.loading&&p.aim.sinceShot>.7
      relaxed+=((idle?1:0)-relaxed)*(1-Math.exp(-16*dt))
      const cycle=(name:string)=>time/duration(name)%1
      pose('Stand'+stance+style,cycle('Stand'+stance+style))
      if(relaxed>.001)pose('StandIdle_'+style,cycle('StandIdle_'+style),relaxed)
      if(p.duck){
        pose('Crouch'+stance+style,cycle('Crouch'+stance+style),p.duck)
        if(relaxed>.001)pose('CrouchIdle_'+style,cycle('CrouchIdle_'+style),p.duck*relaxed)
      }
      pelvis.copy(bones[0].quaternion)
      const sector=heading*4/Math.PI+8,low=Math.floor(sector)
      const second=move*(sector-low)
      if(move>.001){
        pose('a_'+motion+dir[low%8],stride,(move-second)/(1-second),10)
        pose('a_'+motion+dir[(low+1)%8],stride,second,10)
      }
      if(p.y>0)pose('Jump',.5-.074*p.vy,clamp(3*p.y,0,1),10)
      bones[10].quaternion.premultiply(rot.copy(bones[0].quaternion).invert().multiply(pelvis))
      if(motion==='run'&&p.y===0&&relaxed>.001){
        const run=move*relaxed
        const blend=run*(sector-low)
        pose('a_run'+dir[low%8]+'_RunIdle_'+style,stride,(run-blend)/(1-blend))
        pose('a_run'+dir[(low+1)%8]+'_RunIdle_'+style,stride,blend)
      }
      const gear=weapons[p.slot]
      if(p.loading){
        const progress=1-p.loading/(p.spare?gear.reload:gear.resupply)
        pose((p.duck>.5?'ReloadCrouch_':'Reload_')+style,progress,clamp(Math.min(progress,1-progress)*10,0,1))
      }else if(p.aim.sinceShot<duration('Attack_'+style)){
        const anim=p.slot==='knife'&&p.duck>.5?'AttackCrouch_KNIFE':'Attack_'+style
        pose(anim,p.aim.sinceShot/duration(anim))
      }
      const flinch=.07*Math.sin(Math.PI*p.hurt/.36)*(p.hurt/.36)
      const pitch=clamp(p.pitch+2*p.aim.pitch+flinch,-1,1)
      aux.copy(bones[0].quaternion).invert()
      rot.setFromAxisAngle(axis,-pitch).premultiply(aux).multiply(bones[0].quaternion)
      bones[10].quaternion.premultiply(rot)
      bones[0].position.y-=4
      root.quaternion.setFromAxisAngle(axis,p.yaw+2*p.aim.yaw).multiply(basis)
      root.position.set(p.x,p.floor+p.y,p.z)
      shadow.position.set(p.x-.08,p.floor+.053,p.z+.06)
      shadow.scale.set(.91,1.24,1)
      shadow.material.opacity=clamp(1-p.y*.75,0,1)
      for(const {slot,item,light} of hands){
        item.visible=p.slot===slot
        light.visible=slot!=='knife'&&item.visible&&p.aim.sinceShot<.04
      }
    }
  }

  function knifeView(anchor:T.Group){
    const pivot=new T.Group()
    let running=0,sector=0
    pivot.scale.setScalar(.012)
    anchor.add(pivot)
    function armView(team:'blue'|'red',right:boolean){
      const {root,bones,pose,duration}=rig(team)
      const source=root.geometry,g=new T.BufferGeometry()
      for(const name of Object.keys(source.attributes))g.setAttribute(name,source.attributes[name])
      const indices=source.index!,skin=source.attributes.skinIndex,ids:number[]=[]
      const first=right?37:18,last=first+16
      const inArm=(i:number)=>{
        const j=skin.getX(indices.getX(i))
        return j>=first&&j<=last
      }
      for(let i=0;i<indices.count;i+=3){
        if(inArm(i)&&inArm(i+1)&&inArm(i+2))ids.push(indices.getX(i),indices.getX(i+1),indices.getX(i+2))
      }
      g.setIndex(ids);g.addGroup(0,ids.length,0)
      g.computeBoundingSphere()
      root.geometry=g
      if(right){
        const prop=new T.Mesh(items.knife.geo,items.knife.mats)
        prop.receiveShadow=true
        bones[54].add(prop)
      }
      pivot.add(root)
      const frame=new T.Quaternion().setFromEuler(right?
        new T.Euler(.7,.58,.97,'YXZ'):new T.Euler(.17,-.09,-.1,'YXZ'))
      const rest=right?new T.Vector3(9.78,-6.83,-17.15):new T.Vector3(-10.4,-7.2,-18.4)
      const tracking=right?new T.Vector3(.76,.4,.104):new T.Vector3(.52,.49,.35)
      const at=new T.Vector3(),local=new T.Vector3()
      const channel=new T.Matrix4()
      function position(){
        channel.identity()
        for(let i=first+1;i>=0;i=pack.meshes[team].bones[i].parent){
          bones[i].updateMatrix()
          channel.premultiply(bones[i].matrix)
        }
        return at.setFromMatrixPosition(channel).applyQuaternion(basis)
      }
      pose('StandIdle_KNIFE',0)
      const home=position().clone()
      pose('CrouchIdle_KNIFE',0)
      const seated=position().clone()
      return (p:Player,time:number)=>{
        root.visible=(team==='red')===!!p.team
        if(!root.visible)return
        const idle='StandIdle_KNIFE'
        pose(idle,time/duration(idle)%1)
        if(p.duck)pose('CrouchIdle_KNIFE',time/duration('CrouchIdle_KNIFE')%1,p.duck)
        if(running>.001){
          const low=Math.floor(sector)
          const name='a_run'+dir[low%8]+'_RunIdle_KNIFE'
          const cycle=time/duration(name)%1,blend=running*(sector-low)
          pose(name,cycle,(running-blend)/(1-blend))
          if(blend>0)pose('a_run'+dir[(low+1)%8]+'_RunIdle_KNIFE',cycle,blend)
        }
        const anim=p.duck>.5?'AttackCrouch_KNIFE':'Attack_KNIFE'
        if(p.aim.sinceShot<duration(anim))pose(anim,p.aim.sinceShot/duration(anim))
        position()
        local.copy(home).lerp(seated,p.duck)
        root.position.copy(at).sub(local).multiply(tracking).add(rest).sub(at.applyQuaternion(frame))
        root.quaternion.copy(frame).multiply(basis)
      }
    }
    const views=[armView('blue',true),armView('blue',false),armView('red',true),armView('red',false)]
    return (p:Player,dt:number,time:number)=>{
      pivot.visible=p.slot==='knife'
      if(!pivot.visible){running=0;return}
      const speed=Math.hypot(p.vx,p.vz)
      if(speed>.2){
        const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
        sector=8+4/Math.PI*Math.atan2(p.vx*cos-p.vz*sin,-p.vz*cos-p.vx*sin)
      }
      const run=speed>3.1&&!p.y&&!p.duck&&p.aim.sinceShot>=weapons.knife.cycle
      running+=((run?1:0)-running)*(1-Math.exp(-dt*18))
      for(const view of views)view(p,time)
      pivot.position.y=-.001*p.vy-.018*p.land-.12*p.draw/weapons.knife.draw
    }
  }

  function view(scene:T.Scene,camera:T.PerspectiveCamera){
    const anchor=new T.Group()
    scene.add(anchor)
    const rigs=(['primary','secondary'] as const).map(slot=>{
      const r=rig(slot),attachment=pack.meshes[slot].muzzle!
      const pivot=new T.Group()
      if(slot==='primary'){
        const g=r.root.geometry.clone()
        const hand=pack.meshes.primary.groups.find(g=>g.material==='v_hands')!
        g.clearGroups();g.addGroup(hand.offset,hand.length,1)
        r.root.geometry=g
        const attach=(prop:Prop,index:number)=>{
          const item=new T.Mesh(prop.geo,prop.mats)
          item.receiveShadow=true;r.bones[index].add(item)
        }
        attach(rifle.base,attachment.joint)
        attach(rifle.moving,r.bones.findIndex(b=>b.name.endsWith('_Clip')))
      }
      const light=flash()
      light.scale.setScalar(4)
      light.position.fromArray(slot==='primary'?[0,3,19.4]:attachment.offset)
      r.bones[attachment.joint].add(light)
      anchor.add(pivot);pivot.add(r.root)
      r.root.quaternion.copy(basis)
      r.root.scale.set(.008,-.01,.01)
      return {...r,slot,light,pivot}
    })
    const arms=knifeView(anchor)
    let time=0,pace=0
    return (p:Player,dt:number,playing:boolean)=>{
      anchor.visible=playing&&!p.dead
      if(!anchor.visible)return
      time+=dt
      const phase=p.steps*Math.PI/.94
      pace+=((p.y?0:Math.hypot(p.vx,p.vz)/profile.speed)-pace)*(1-Math.exp(-13*dt))
      anchor.position.copy(camera.position)
      anchor.quaternion.copy(camera.quaternion)
      arms(p,dt,time)
      for(const {slot,pivot,pose,duration,light} of rigs){
        pivot.visible=p.slot===slot
        if(!pivot.visible)continue
        pivot.position.set(.002*pace*Math.sin(phase),.0018*pace*Math.cos(phase*2)-.001*p.vy-.018*p.land,0)
        const primary=slot==='primary',gear=weapons[slot]
        const age=p.aim.sinceShot
        light.visible=age<.042
        light.material.opacity=clamp(1-age/.042,0,1)
        if(p.draw)pose('draw',1-p.draw/gear.draw)
        else if(p.loading)pose(primary?'reload1':'reload',1-p.loading/(p.spare?gear.reload:gear.resupply))
        else {
          const idle=primary?'idle':'idle1'
          pose(idle,(time/duration(idle))%1)
          const shot=!primary&&!p.ammo?'shoot_empty':'shoot'+(1+p.ammo%(primary?3:2))
          if(age<duration(shot))pose(shot,age/duration(shot),clamp((duration(shot)-age)*12,0,1))
        }
      }
    }
  }
  return {actor,view}
}
export type Cast=Awaited<ReturnType<typeof loadCast>>
