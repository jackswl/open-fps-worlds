import {Vector3,Quaternion,Matrix4,type Object3D} from 'three'
import type Ammo from 'ammojs3'
import {structure,hallX,hallY,platforms,stairStart,riser,tread,stairCount,trainX,cars} from './layout.ts'

export const modelUnit=.0258
export function physicsModel(data:ArrayBuffer,bones:string[]){
  const b=new DataView(data)
  const u=(o:number)=>b.getUint32(o,true),short=(o:number)=>b.getUint16(o,true)
  function point(o:number){
    const x=b.getFloat32(o,true),y=b.getFloat32(o+4,true),z=b.getFloat32(o+8,true)
    return (bones.length?new Vector3(x,z,-y):new Vector3(z,-x,-y)).multiplyScalar(modelUnit/.0254)
  }
  let p=u(0)
  const shapes=Array.from({length:u(8)},()=>{
    const end=p+4+u(p),ledge=p+80,vertices=ledge+u(ledge),count=short(ledge+12)
    if(u(p+4)!==0x59485056||u(p+76)!==0x53505649||vertices!==ledge+16*(count+1))
      throw Error('Unexpected player PHY surface')
    const indices=Array.from({length:3*count},(_,i)=>short(ledge+20+16*Math.floor(i/3)+4*(i%3)))
    const n=1+Math.max(...indices)
    if(vertices+16*n!==end-28)throw Error('Incomplete player collision hull')
    const center=point(p+32),joint=u(ledge+4)-1
    const points=Array.from({length:n},(_,j)=>point(vertices+16*j).sub(center))
    p=end
    return {center,joint,points}
  })
  const text=new TextDecoder().decode(data.slice(p))
  function table(key:string){
    return [...text.matchAll(new RegExp(key+'\\s*\\{([^}]+)\\}','g'))].map(m=>
      Object.fromEntries([...m[1].matchAll(/"(\w+)"\s+"([^"]+)"/g)].map(a=>[a[1],a[2]])))
  }
  const info=table('solid'),links=table('ragdollconstraint')
  const pairs=[...text.matchAll(/"collisionpair" "(\d+),(\d+)"/g)].map(m=>[+m[1],+m[2]])
  const groups:string[]=[]
  const parts=shapes.map((shape,i)=>{
    const s=info[i],link=links.find(l=>+l.child===i)
    if((shape.joint===-1?bones.length!==0:s.name!==bones[shape.joint])||+s.index!==i||(i&&!link))throw Error('PHY and player rig disagree')
    const limits=(suffix:string)=>new Vector3(+link!['x'+suffix],+link!['y'+suffix],+link!['z'+suffix]).multiplyScalar(Math.PI/180)
    const contacts=pairs.filter(a=>a.includes(i)).map(([x,y])=>x+y-i).sort((a,b)=>a-b)
    const key=contacts.join(',')
    if(!groups.includes(key))groups.push(key)
    return {...shape,mass:+s.mass,drag:+s.damping,spin:+s.rotdamping,inertia:+s.inertia,
      parent:link?+link.parent:-1,lo:link?limits('min'):new Vector3(),hi:link?limits('max'):new Vector3(),
      contacts,group:2<<groups.indexOf(key)}
  })
  if(groups.length>14)throw Error('Too many PHY filter groups')
  return parts
}
type Parts=ReturnType<typeof physicsModel>
type Physics=typeof Ammo
const identity=new Quaternion()

export function bodyWorld(A:Physics,parts:Parts,bind:Matrix4[]){
  const config=new A.btDefaultCollisionConfiguration()
  const dispatcher=new A.btCollisionDispatcher(config)
  const world=new A.btDiscreteDynamicsWorld(dispatcher,new A.btDbvtBroadphase(),new A.btSequentialImpulseConstraintSolver(),config)
  const v=new A.btVector3(0,0,0),r=new A.btQuaternion(0,0,0,1)
  const tr=new A.btTransform()
  const vector=(p:Vector3)=>{v.setValue(p.x,p.y,p.z);return v}
  function transform(pos:Vector3,q=identity,t=tr){
    t.setIdentity();t.setOrigin(vector(pos))
    r.setValue(q.x,q.y,q.z,q.w);t.setRotation(r)
    return t
  }
  v.setValue(0,-9.81,0);world.setGravity(v)
  function rigid(shape:Ammo.btCollisionShape,pos:Vector3,mass=0,group=1,mask=-1,inertia=1){
    const motion=new A.btDefaultMotionState(transform(pos))
    v.setValue(0,0,0)
    if(mass){
      shape.calculateLocalInertia(mass,v)
      v.setValue(v.x()*inertia,v.y()*inertia,v.z()*inertia)
    }
    const info=new A.btRigidBodyConstructionInfo(mass,motion,shape,v)
    const rb=new A.btRigidBody(info)
    A.destroy(info)
    world.addRigidBody(rb,group,mask)
    return rb
  }
  function obstacle(x:number,z:number,w:number,d:number,y:number,h:number){
    v.setValue(w/2,h/2,d/2)
    rigid(new A.btBoxShape(v),new Vector3(x,y+h/2,z))
  }
  obstacle(hallX,0,20,56,hallY-.4,.4)
  for(const [x,w] of [[-14.5,2.85],[hallX,10.075],[2.5,3]])obstacle(x,0,w,108,-2.28,2.28)
  for(const x of platforms){
    obstacle(x,0,2,2*stairStart,-2.28,2.28)
    for(const sign of [-1,1]){
      obstacle(x,sign*(54+19.68)/2,2,54-19.68,-1.77,1.77)
      for(let i=0;i<stairCount-1;i++)
        obstacle(x,sign*(stairStart+(i+.5)*tread),2,tread,hallY,-hallY-(i+1)*riser)
    }
  }
  for(const car of cars)obstacle(trainX,car,2.94,20,2.174,.56)
  for(const b of structure()){
    if(b.rayOnly||b.walkOnly)continue
    obstacle(b.x,b.z,b.w*2,b.d*2,b.y??0,b.h??3.5)
  }
  const bodies=parts.map((p,i)=>{
    const hull=new A.btConvexHullShape()
    hull.setMargin(.002)
    for(const point of p.points)hull.addPoint(vector(point),false)
    hull.recalcLocalAabb()
    const mask=p.contacts.reduce((m,n)=>m|parts[n].group,1)
    const body=rigid(hull,new Vector3(0,20+i,0),p.mass,p.group,mask,p.inertia)
    body.setUserIndex(i)
    body.setDamping(1-Math.exp(-p.drag),1-Math.exp(-p.spin))
    return body
  })
  const origin=new Vector3(),delta=new Vector3(),quat=new Quaternion(),aux=new Quaternion()
  for(const [i,p] of parts.entries()){
    if(p.parent<0)continue
    const base=parts[p.parent]
    const relative=bind[base.joint].clone().invert().multiply(bind[p.joint])
    const a=new A.btTransform()
    transform(origin.setFromMatrixPosition(relative).multiplyScalar(modelUnit).sub(base.center),
      quat.setFromRotationMatrix(relative),a)
    const b=transform(delta.copy(p.center).negate())
    const hinge=new A.btGeneric6DofConstraint(bodies[p.parent],bodies[i],a,b,true)
    v.setValue(0,0,0);hinge.setLinearLowerLimit(v);hinge.setLinearUpperLimit(v)
    hinge.setAngularLowerLimit(vector(delta.copy(p.hi).negate()))
    hinge.setAngularUpperLimit(vector(delta.copy(p.lo).negate()))
    world.addConstraint(hinge,true)
    A.destroy(a)
  }
  let active=-1
  function start(bones:Object3D[],velocity:Vector3,prop:number){
    active=prop
    for(const [i,p] of parts.entries()){
      const bone=bones[p.joint],body=bodies[i]
      if(i>=18&&i!==prop){
        body.setActivationState(5)
        continue
      }
      body.forceActivationState(1)
      bone.getWorldQuaternion(quat)
      bone.getWorldPosition(origin).add(delta.copy(p.center).applyQuaternion(quat))
      transform(origin,quat)
      body.setCenterOfMassTransform(tr)
      body.getMotionState().setWorldTransform(tr)
      body.clearForces()
      body.setLinearVelocity(vector(velocity))
      v.setValue(0,0,0);body.setAngularVelocity(v)
      body.activate(true)
    }
  }
  let elapsed=0
  function step(dt:number,bones:Object3D[]){
    let impact=0,metal=0
    elapsed+=dt
    while(elapsed>=1/120){
      world.stepSimulation(1/120,0,1/120)
      elapsed-=1/120
      for(let j=0;j<dispatcher.getNumManifolds();j++){
        const pair=dispatcher.getManifoldByIndexInternal(j)
        const a=pair.getBody0().getUserIndex(),b=pair.getBody1().getUserIndex()
        if(a>=0&&b>=0)continue
        const id=Math.max(a,b)
        for(let k=0;k<pair.getNumContacts();k++){
          const impulse=pair.getContactPoint(k).getAppliedImpulse()
          if(id===active&&active>=0)metal=Math.max(metal,impulse)
          if(id===0||id===1||id===2||id===17)impact=Math.max(impact,impulse)
        }
      }
    }
    for(const [i,p] of parts.entries()){
      if(i>=18&&i!==active)continue
      const bone=bones[p.joint],parent=bone.parent!
      const t=bodies[i].getWorldTransform(),q=t.getRotation(),c=t.getOrigin()
      quat.set(q.x(),q.y(),q.z(),q.w()).normalize()
      origin.set(c.x(),c.y(),c.z()).sub(delta.copy(p.center).applyQuaternion(quat))
      bone.position.copy(parent.worldToLocal(origin))
      bone.quaternion.copy(parent.getWorldQuaternion(aux).invert()).multiply(quat)
    }
    return {impact,metal}
  }
  return {start(bones:Object3D[],velocity:Vector3,prop=-1){elapsed=0;start(bones,velocity,prop)},step}
}
