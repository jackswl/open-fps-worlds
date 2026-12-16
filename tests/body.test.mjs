import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync} from 'node:fs'
import {Bone,Vector3,Matrix4,Group} from 'three'
import Ammo from 'ammojs3/dist/ammo.wasm.js'
import {bodyWorld,modelUnit,physicsModel} from '../src/body.ts'
import {hallY} from '../src/layout.ts'

const read=file=>readFileSync(new URL('../'+file,import.meta.url))
const digest=file=>createHash('sha256').update(read(file)).digest('hex')
const cast=JSON.parse(read('public/cast/cast.json'))
const binary=read('public/cast/cast.bin')
const phy=file=>Uint8Array.from(read('public/cast/'+file+'.phy')).buffer
const props=['w_smg_mp5','w_pist_deagle'].map(name=>physicsModel(phy(name),[])[0])

test('runtime collision files and recordings match their digests',()=>{
  const items=Object.entries(JSON.parse(read('art/body-sources.json')))
  assert.equal(items.length,23)
  for(const [path,{sha256}] of items)assert.equal(digest('public/'+path),sha256,path)
})

if(existsSync(new URL('../art/april/',import.meta.url))){
  test('all preserved source assets match their original digests',()=>{
    const files=read('art/april/SHA256SUMS').toString().trim().split('\n')
    assert.equal(files.length,72)
    for(const line of files){
      const [hash,path]=line.split('  ')
      assert.equal(digest('art/april/'+path),hash,path)
    }
  })
}

test('both sets of 18 convex hulls, all 17 joint limits and every collision pair load',()=>{
  for(const key of ['blue','red']){
    const parts=physicsModel(phy(key+'_player'),cast.meshes[key].bones.map(b=>b.name))
    assert.equal(parts.length,18)
    assert.equal(parts.filter(p=>p.parent>=0).length,17)
    assert.equal(parts.reduce((n,p)=>n+p.points.length,0),key==='blue'?403:400)
    for(const [index,p] of parts.entries()){
      assert.ok(p.mass>0&&p.inertia>0&&p.parent<index)
      for(const dim of ['x','y','z'])assert.ok(p.lo[dim]<=p.hi[dim])
      for(const [j,q] of parts.entries()){
        const hit=p.contacts.some(k=>parts[k].group===q.group)
        assert.equal(hit,q.contacts.includes(index))
      }
    }
  }
})
test('world props use the same axis convention as their archived mesh',()=>{
  for(const [i,name] of ['primaryWorld','secondaryWorld'].entries()){
    const [offset,n]=cast.meshes[name].position
    const mesh=new Float32Array(binary.buffer,binary.byteOffset+offset,n)
    for(const [j,axis] of ['x','y','z'].entries()){
      const a=mesh.filter((_,k)=>k%3===j).map(v=>v*modelUnit)
      const b=props[i].points.map(v=>v[axis]+props[i].center[axis])
      assert.ok(Math.abs(Math.max(...a)-Math.max(...b))<.004)
      assert.ok(Math.abs(Math.min(...a)-Math.min(...b))<.004)
    }
  }
})

test('the archived rig and detached prop settle on both station floors and can be reused',async()=>{
  const A=await Ammo()
  for(const key of ['blue','red']){
    const model=cast.meshes[key].bones
    const parts=physicsModel(phy(key+'_player'),model.map(b=>b.name))
    const bind=model.map(b=>new Matrix4().set(...b.inverse,0,0,0,1).invert())
    const pieces=[...parts,...props.map((p,i)=>({...p,joint:model.length+i,group:1<<14}))]
    const simulation=bodyWorld(A,pieces,bind)
    const base=new Group()
    base.scale.setScalar(modelUnit)
    base.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(
      new Vector3(0,0,-1),new Vector3(-1,0,0),new Vector3(0,1,0)))
    const nodes=[]
    for(const b of model){
      const bone=new Bone()
      ;(nodes[b.parent]??base).add(bone)
      nodes.push(bone)
    }
    const scene=new Group()
    scene.add(base)
    for(let i=0;i<2;i++){
      const item=new Group()
      scene.add(item)
      nodes.push(item)
    }
    for(const [i,floor] of [0,hallY,0].entries()){
      const prop=i%2
      base.position.set(floor===0?2:-5.23,floor,floor===0?10:6)
      const [offset,n]=cast.clips.player.StandAim_TOMMY.data
      const frame=new Float32Array(binary.buffer,binary.byteOffset+offset,n)
      for(let j=0;j<model.length;j++){
        nodes[j].position.fromArray(frame,j*7)
        nodes[j].quaternion.fromArray(frame,j*7+3)
      }
      const item=nodes[model.length+prop]
      item.position.copy(base.position).add(new Vector3(.3,1.1,0))
      item.quaternion.identity()
      scene.updateMatrixWorld(true)
      simulation.start(nodes,new Vector3(0,0,.25),18+prop)
      let impact=0,metal=0
      for(let t=0;t<300;t++){
        const hit=simulation.step(1/60,nodes)
        impact=Math.max(impact,hit.impact);metal=Math.max(metal,hit.metal)
      }
      assert.ok(impact>1&&metal>.5)
      const hips=nodes[0].getWorldPosition(new Vector3())
      assert.ok(hips.y>floor&&hips.y<floor+.49)
      assert.ok(item.position.y>floor-.13&&item.position.y<floor+.34)
      for(const p of parts){
        const pos=nodes[p.joint].getWorldPosition(new Vector3())
        assert.ok(pos.y>floor-.19&&pos.distanceTo(hips)<1.45)
      }
    }
  }
})
