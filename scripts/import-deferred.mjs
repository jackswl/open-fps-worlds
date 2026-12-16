import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {crc32,deflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {Quaternion,Euler,DataUtils,Vector3} from 'three'
import {jointName,playerHull} from './rig.mjs'

const source=process.argv[2]
if(!source) throw Error('Pass the path to FStop/FStop/deferred')
const out='public/cast'
mkdirSync(out,{recursive:true})
const load=path=>readFileSync(join(source,path))
const save=(path,data)=>writeFileSync(join(out,path),data)
const list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const table=(b,o,stride)=>list(b.readInt32LE(o),j=>b.readInt32LE(o+4)+stride*j)
const floats=(b,o,n=3)=>list(n,i=>b.readFloatLE(o+4*i))
const str=(b,o)=>b.toString('utf8',o,b.indexOf(0,o))
const stringAt=(b,o,offset=0)=>str(b,o+b.readInt32LE(o+offset))
const chunks=[]
let bytes=0
function store(data){
  const buffer=Buffer.from(data.buffer,data.byteOffset,data.byteLength)
  const ref=[bytes,data.length]
  chunks.push(buffer)
  bytes+=buffer.length
  const extra=(4-bytes%4)%4
  if(extra){chunks.push(Buffer.alloc(extra));bytes+=extra}
  return ref
}
function skeleton(b){
  return table(b,156,216).map(o=>({
    name:jointName(stringAt(b,o)),parent:b.readInt32LE(o+4),pos:floats(b,o+32),rot:floats(b,o+44,4),
    angles:floats(b,o+60),posScale:floats(b,o+72),rotScale:floats(b,o+84),inverse:floats(b,o+96,12)
  }))
}

function mesh(path){
  const b=load(path+'.mdl'),v=load(path+'.vvd'),x=load(path+'.dx90.vtx')
  const m=o=>b.readInt32LE(o),i=o=>x.readInt32LE(o),h=o=>x.readUInt16LE(o)
  assert.equal(b.toString('ascii',0,4),'IDST')
  assert.ok([48,49].includes(m(4)))
  assert.equal(i(0),7)
  assert.equal(i(16),m(8))
  assert.equal(v.readInt32LE(8),m(8))
  const count=v.readInt32LE(16),offset=v.readInt32LE(56)
  const fixups=table(v,48,12)
  const order=fixups.length?fixups.flatMap(k=>list(v.readInt32LE(k+8),j=>v.readInt32LE(k+4)+j)):list(count,j=>j)
  assert.equal(order.length,count)
  const bones=skeleton(b),position=[],normal=[],uv=[],joints=[],weights=[]
  for(const index of order){
    const k=offset+index*48
    position.push(...floats(v,k+16))
    normal.push(...floats(v,k+28))
    uv.push(...floats(v,k+40,2))
    const n=v[k+15]
    assert.ok(n>=1&&n<=3)
    for(let a=0;a<4;a++){
      joints.push(a<n?v[k+12+a]:0)
      weights.push(a<n?v.readFloatLE(k+4*a):0)
    }
  }
  const textures=table(b,204,64).map(t=>stringAt(b,t).toLowerCase())
  const groups=[],index=[]
  for(const [part,base] of table(b,232,16).entries()){
    const model=base+m(base+12)
    const group=i(32)+8*part
    const first=group+i(group+4)
    const lod=first+i(first+4)
    assert.equal(m(model+72),i(lod))
    for(let j=0;j<i(lod);j++){
      const mat=model+m(model+76)+116*j
      const start=m(model+84)/48+m(mat+12)
      const vmesh=lod+i(lod+4)+9*j
      const sg=vmesh+i(vmesh+4)
      assert.equal(i(vmesh),1)
      assert.equal(i(sg+16),1)
      assert.equal(x[sg+i(sg+20)+18]&1,1)
      const label=textures[b.readUInt16LE(m(228)+2*m(mat))]
      groups.push({material:label,offset:index.length,length:i(sg+8)})
      for(let a=0;a<i(sg+8);a++){
        const local=h(sg+i(sg+12)+2*a)
        const vertex=h(sg+i(sg+4)+9*local+4)
        assert.ok(local<i(sg)&&vertex<m(mat+8)&&start+vertex<count)
        index.push(start+vertex)
      }
    }
  }
  const point=j=>new Vector3().fromArray(position,j*3)
  let facing=0
  for(let k=0;k<index.length;k+=3){
    const [a,b,c]=index.slice(k,k+3)
    facing+=Math.sign(point(b).sub(point(a)).cross(point(c).sub(point(a))).dot(new Vector3().fromArray(normal,a*3)))
  }
  if(facing<0)for(let k=0;k<index.length;k+=3)[index[k],index[k+1]]=[index[k+1],index[k]]
  console.log(path,count,index.length/3,'triangles, winding agreement',Math.abs(facing*3/index.length).toFixed(3))
  const attachment=table(b,240,92).find(o=>stringAt(b,o)==='muzzle')
  const muzzle=attachment?{joint:m(attachment+8),offset:[24,40,56].map(d=>b.readFloatLE(attachment+d))}:null
  return {bones:bones.map(({name,parent,inverse,pos,rot})=>({name,parent,inverse,pos,rot})),groups,muzzle,
    position:store(Float32Array.from(position)),normal:store(Float32Array.from(normal)),uv:store(Float32Array.from(uv)),
    joints:store(Uint8Array.from(joints)),weights:store(Float32Array.from(weights)),index:store(Uint16Array.from(index))}
}

function axis(b,base,a,n,scale){
  const start=b.readUInt16LE(base+2*a)
  const values=new Float32Array(n)
  if(!start)return values
  let k=base+start
  for(let frame=0;frame<n;){
    const valid=b[k],total=b[k+1]
    assert.ok(valid&&total>=valid)
    for(let j=0;j<total&&frame<n;j++)values[frame++]=b.readInt16LE(k+2+2*Math.min(j,valid-1))*scale
    k+=2+valid*2
  }
  return values
}

function animations(path,select){
  const b=load(path+'.mdl'),bones=skeleton(b),m=o=>b.readInt32LE(o)
  const clips={}
  for(const o of table(b,180,100)){
    const name=stringAt(b,o,4).replace(/^@/,'')
    if(!select(name))continue
    const fps=b.readFloatLE(o+8),n=m(o+16),delta=!!(m(o+12)&4)
    assert.equal(m(o+52),0)
    assert.equal(m(o+84),0)
    const poses=new Float32Array(n*bones.length*7)
    for(let j=0;j<n;j++)bones.forEach((bone,i)=>{
      poses.set(delta?[0,0,0,0,0,0,1]:[...bone.pos,...bone.rot],7*(j*bones.length+i))
    })
    let k=o+m(o+56)
    while(b[k]!==255){
      const id=b[k],flags=b[k+1],bone=bones[id],d=k+4
      const rel=!!(flags&16)
      const compressed=!!(flags&32)
      let q,pos
      if(compressed){
        const bits=b.readBigUInt64LE(d)
        const [x,y,z]=list(3,a=>(Number((bits>>BigInt(a*21))&0x1fffffn)-1048576)/1048576.5)
        q=[x,y,z,Math.sqrt(Math.max(0,1-x*x-y*y-z*z))*(bits>>63n?-1:1)]
      }
      assert.equal(flags&2,0)
      if(flags&1)pos=list(3,a=>DataUtils.fromHalfFloat(b.readUInt16LE(d+(compressed?8:0)+2*a)))
      const rotation=flags&8?list(3,a=>axis(b,d,a,n,bone.rotScale[a])):null
      const movement=flags&4?list(3,a=>axis(b,d+(rotation?6:0),a,n,bone.posScale[a])):null
      for(let frame=0;frame<n;frame++){
        const base=7*(frame*bones.length+id)
        if(rotation){
          const [x,y,z]=rotation.map((channel,a)=>channel[frame]+(rel?0:bone.angles[a]))
          q=new Quaternion().setFromEuler(new Euler(x,y,z,'ZYX')).toArray()
        }
        if(movement)pos=movement.map((channel,a)=>channel[frame]+(rel?0:bone.pos[a]))
        if(q)poses.set(q,base+3)
        if(pos)poses.set(pos,base)
      }
      const next=b.readUInt16LE(k+2)
      if(!next)break
      k+=next
    }
    assert.ok(poses.every(Number.isFinite))
    clips[name]={fps,n,delta,data:store(poses)}
  }
  return clips
}
const meshes={},clips={}
for(const name of ['blue','red']){
  const path='models/player/'+name+'_player'
  meshes[name]=mesh(path)
  save(name+'_player.phy',playerHull(load(path+'.phy')))
}
clips.player=animations('models/player/sdk_player_shared',name=>
  /^(StandIdle|CrouchIdle|StandAim|CrouchAim|Attack|AttackCrouch|Reload|ReloadCrouch)_(TOMMY|PISTOL|RIFLE|KNIFE)$/.test(name) ||
  /^a_run(N|E|S|W|NE|SE|NW|SW)_RunIdle_(TOMMY|PISTOL|RIFLE|KNIFE)$/.test(name) ||
  /^a_(run|walk|crouch)(N|E|S|W|NE|SE|NW|SW)$/.test(name)||name==='Jump')
for(const [id,key] of [['primary','smg_mp5'],['secondary','pist_deagle']]){
  meshes[id]=mesh('models/weapons/v_'+key)
  meshes[id+'World']=mesh('models/weapons/w_'+key)
  save('w_'+key+'.phy',load('models/weapons/w_'+key+'.phy'))
  clips[id]=animations('models/weapons/v_'+key,()=>true)
}
save('cast.json',JSON.stringify({meshes,clips}))
save('cast.bin',Buffer.concat(chunks))

function chunk(tag,payload){
  const block=Buffer.alloc(12+payload.length)
  block.writeUInt32BE(payload.length)
  block.write(tag,4)
  payload.copy(block,8)
  block.writeUInt32BE(crc32(block.subarray(4,block.length-4)),block.length-4)
  return block
}
function texture(b){
  const width=b.readUInt16LE(16),height=b.readUInt16LE(18),format=b.readInt32LE(52)
  assert.ok([13,15].includes(format))
  const stride=format===13?8:16
  const rgb=n=>[(n>>11)*255/31,((n>>5)&63)*255/63,(n&31)*255/31]
  const rows=Buffer.alloc(height*(width*3+1))
  let offset=b.length-width*height*stride/16+stride-8
  for(let y=0;y<height;y+=4)for(let x=0;x<width;x+=4,offset+=stride){
    const c=b.readUInt16LE(offset),d=b.readUInt16LE(offset+2)
    const lo=rgb(c),hi=rgb(d)
    const mix=t=>lo.map((v,j)=>v+(hi[j]-v)*t)
    const colors=c>d||stride===16?[lo,hi,mix(1/3),mix(2/3)]:[lo,hi,mix(.5),[0,0,0]]
    const mask=b.readUInt32LE(offset+4)
    for(let j=0;j<16;j++){
      const color=colors[(mask>>>(2*j))&3]
      const loc=(width*3+1)*(y+(j>>2))+1+3*(x+j%4)
      for(let a=0;a<3;a++)rows[loc+a]=Math.round(color[a])
    }
  }
  const head=Buffer.alloc(13)
  head.writeUInt32BE(width);head.writeUInt32BE(height,4)
  head[8]=8;head[9]=2
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',head),
    chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))])
}
const materials=new Set(Object.values(meshes).flatMap(m=>m.groups.map(g=>g.material)))
for(const path of readdirSync(join(source,'materials/models'),{recursive:true})){
  const file=path.split('/').pop().toLowerCase()
  if(!file.endsWith('.vtf'))continue
  const tag=file.slice(0,-4)
  if(!materials.has(tag.replace(/_(normal|ref|exp)$/,'')))continue
  save(tag+'.png',texture(load('materials/models/'+path)))
}
for(const tag of materials)assert.ok(readFileSync(join(out,tag+'.png')).length)

const pack=load('pak01_dir.vpk')
assert.equal(pack.readUInt32LE(0),0x55aa1234)
assert.equal(pack.readUInt32LE(4),1)
let cursor=12
const readString=()=>{const s=str(pack,cursor);cursor+=s.length+1;return s}
const soundNames={'mp5-1':'primary',mp5_clipin:'primary_in',mp5_clipout:'primary_out',mp5_slideback:'primary_draw',
  'deagle-1':'secondary',de_clipin:'secondary_in',de_clipout:'secondary_out',de_deploy:'secondary_draw',de_slideback:'secondary_slide'}
const stats={}
function sounds(path){
  const b=load(path+'.mdl'),events={}
  for(const o of table(b,188,212)){
    const label=stringAt(b,o,4)
    if(!/^(draw|reload1?)$/.test(label))continue
    for(let k=0;k<b.readInt32LE(o+24);k++){
      const e=o+b.readInt32LE(o+28)+80*k
      if(b.readInt32LE(e+4)!==5004)continue
      const event=str(b,e+12).split('.').pop().toLowerCase()
      events[label==='draw'?'draw':event]=b.readFloatLE(e)
    }
  }
  return events
}
let ext,folder,name
while((ext=readString()))while((folder=readString()))while((name=readString())){
  const k=cursor
  cursor+=18+pack.readUInt16LE(k+4)
  const start=12+pack.readUInt32LE(8)+pack.readUInt32LE(k+8)
  const data=pack.subarray(start,start+pack.readUInt32LE(k+12))
  assert.equal(crc32(data),pack.readUInt32LE(k))
  if(ext==='wav'&&Object.hasOwn(soundNames,name))save(soundNames[name]+'.wav',data)
  if(ext==='txt'&&['weapon_mp5','weapon_pistol'].includes(name)){
    const field=key=>Number(data.toString().match(new RegExp('"'+key+'"\\s+"([.0-9]+)"','i'))[1])
    const slot=name==='weapon_mp5'?'primary':'secondary'
    const {n,fps}=clips[slot].reload||clips[slot].reload1
    const draw=clips[slot].draw
    stats[slot]={damage:field('Damage'),cycle:field('CycleTime'),clip:field('clip_size'),
      reserve:field('clip_size')*field('NumClips'),reload:(n-1)/fps,draw:(draw.n-1)/draw.fps,
      cues:sounds(slot==='primary'?'models/weapons/v_smg_mp5':'models/weapons/v_pist_deagle')}
  }
}
const knife=clips.player.Attack_KNIFE,crouched=clips.player.AttackCrouch_KNIFE
assert.equal((knife.n-1)/knife.fps,(crouched.n-1)/crouched.fps)
writeFileSync('src/loadout.ts','export const loadout = '+JSON.stringify(stats,null,2)+'\nexport const knifeCycle = '+(knife.n-1)+' / '+knife.fps+'\n')
