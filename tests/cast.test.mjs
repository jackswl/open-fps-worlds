import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {knifeCycle,loadout} from '../src/loadout.ts'

const read=file=>readFileSync(new URL('../public/cast/'+file,import.meta.url))
const {meshes,clips}=JSON.parse(read('cast.json'))
const data=read('cast.bin')
const floats=([start,n])=>new Float32Array(data.buffer,data.byteOffset+start,n)

test('all twelve converted knife tracks retain their April samples and timing',()=>{
  const hash=createHash('sha256')
  const entries=Object.entries(clips.player).filter(([key])=>key.endsWith('_KNIFE')).sort()
  assert.equal(entries.length,12)
  for(const [name,c] of entries){
    const [start,n]=c.data
    hash.update(JSON.stringify([name,c.fps,c.n,c.delta])).update(data.subarray(start,start+n*4))
  }
  assert.equal(hash.digest('hex'),'e87f78c16330753d20bafda35685cc0305f713eee2aa977645a1c49fbfd2d72d')
  for(const name of ['Attack_KNIFE','AttackCrouch_KNIFE']){
    const clip=clips.player[name]
    assert.equal(knifeCycle,(clip.n-1)/clip.fps)
  }
})

test('both teams, both hand rigs and both world models have valid meshes and textures',()=>{
  assert.deepEqual(Object.keys(meshes).sort(),['blue','primary','primaryWorld','red','secondary','secondaryWorld'])
  for(const model of Object.values(meshes)){
    const count=floats(model.position).length/3
    assert.ok(count>0)
    const indices=new Uint16Array(data.buffer,data.byteOffset+model.index[0],model.index[1])
    assert.ok(indices.every(i=>i<count))
    assert.equal(indices.length,model.groups.reduce((sum,g)=>sum+g.length,0))
    assert.equal(floats(model.weights).length,count*4)
    const joints=new Uint8Array(data.buffer,data.byteOffset+model.joints[0],model.joints[1])
    assert.ok(joints.every(i=>i<model.bones.length))
    for(const group of model.groups)assert.equal(read(group.material+'.png').toString('ascii',1,4),'PNG')
  }
  assert.deepEqual(meshes.blue.bones.map(b=>b.name),meshes.red.bones.map(b=>b.name))
})

test('poses have normalized rotations and the expected number of frames and bones',()=>{
  for(const [key,library] of Object.entries(clips)){
    const n=meshes[key==='player'?'blue':key].bones.length
    for(const [name,clip] of Object.entries(library)){
      const poses=floats(clip.data)
      assert.equal(poses.length,n*clip.n*7)
      assert.ok(poses.every(Number.isFinite))
      for(let i=3;i<poses.length;i+=7){
        const length=Math.hypot(poses[i],poses[i+1],poses[i+2],poses[i+3])
        assert.ok(Math.abs(length-1)<.001,name)
      }
    }
  }
})

test('game timers agree with the first-person clips and sound events',()=>{
  for(const slot of ['primary','secondary']){
    const spec=loadout[slot],lib=clips[slot]
    const reload=lib.reload||lib.reload1
    assert.equal(spec.draw,(lib.draw.n-1)/lib.draw.fps)
    assert.equal(spec.reload,(reload.n-1)/reload.fps)
    assert.ok(spec.cues.clipout<spec.cues.clipin)
    assert.ok(Object.values(spec.cues).every(t=>t>=0&&t<=1))
    for(const postfix of ['', '_draw','_out','_in']){
      assert.equal(read(slot+postfix+'.wav').toString('ascii',8,12),'WAVE')
    }
  }
})

test('all player sets use the archived relaxed poses and all eight directional runs',()=>{
  for(const style of ['TOMMY','PISTOL','RIFLE','KNIFE']){
    for(const name of ['StandIdle','CrouchIdle'])assert.ok(clips.player[name+'_'+style].n>1)
    for(const dir of ['N','NE','E','SE','S','SW','W','NW']){
      const clip=clips.player['a_run'+dir+'_RunIdle_'+style]
      assert.equal(clip.n,17)
      assert.equal(clip.delta,false)
    }
  }
})
