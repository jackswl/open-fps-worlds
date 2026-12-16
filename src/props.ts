import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

type Geo=T.BufferGeometry
export type Prop={geo:Geo,mats:T.Material[]}
function batch(){
  const byMaterial=new Map<T.Material,Geo[]>()
  function add(g:Geo,m:T.Material){
    if(!byMaterial.has(m))byMaterial.set(m,[])
    byMaterial.get(m)!.push(g.index?g.toNonIndexed():g)
  }
  function finish():Prop{
    const parts=[...byMaterial.values()].map(items=>mergeGeometries(items))
    return {geo:mergeGeometries(parts,true),mats:[...byMaterial.keys()]}
  }
  return {add,finish}
}
const steel=(color:number,metalness=.63,roughness=.39)=>new T.MeshStandardMaterial({
  color,metalness,roughness,emissive:color,emissiveIntensity:.105
})
function pixels(w:number,h:number,paint:(x:number,y:number)=>number[],color=true){
  const a=new Uint8Array(w*h*4)
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++){
    const rgb=paint(x,y)
    for(const c of rgb)a[i++]=Math.max(0,Math.min(255,Math.round(c)))
    a[i++]=255
  }
  const map=new T.DataTexture(a,w,h)
  if(color)map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true;map.anisotropy=8;map.needsUpdate=true
  return map
}

function hash(i:number,j:number){
  let k=Math.imul(i,374761393)+Math.imul(j,668265263)
  k=Math.imul(k^(k>>>13),1274126177)
  return ((k^(k>>>16))>>>0)/4294967296
}
function noise(x:number,y:number){
  const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j
  const u=a*a*(3-2*a),v=b*b*(3-2*b)
  return (hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v
}
function patina(){
  const palette=[[34,26,79],[60,28,121],[16,23,142],[6,63,165],[7,129,194],[22,169,202],[99,178,190],[198,179,128],[192,119,24],[241,186,44]]
  return pixels(1344,574,(x,y)=>{
    if(x>625&&x<980||x>980&&y<245||x<625&&y<110)return [0,0,0]
    const drift=noise(x/86,y/67)*39
    const u=x+drift,v=y+drift
    const swirl=2.4*noise(u/77,v/83)+1.65*noise(u/35,v/36)+.85*noise(u/13,v/10)+.55*noise(x/4,y/4)
    const grain=hash(x,y)-.5
    const light=x>880?T.MathUtils.clamp((y-402)/11,0,4):T.MathUtils.clamp((y-284)/93,0,1.52)
    const t=T.MathUtils.clamp(3.97+light+(swirl-2.72)*1.76+grain*.29,0,x>880?8.99:6.12)
    const i=Math.floor(t),a=t-i
    const shade=x<625?1-.26*Math.exp(-(((x-559)/60)**2)):1-.38*Math.exp(-(((x-1050)/42)**2))
    return palette[i].map((value,c)=>(value*(1-a)+palette[i+1][c]*a)*shade+grain*19)
  })
}

export function stationKnife():Prop{
  const {add,finish}=batch(),map=patina()
  const blue=new T.MeshPhysicalMaterial({map,metalness:.54,roughness:.245,clearcoat:.58,clearcoatRoughness:.17,
    emissive:0xffffff,emissiveMap:map,emissiveIntensity:.41,side:T.DoubleSide})
  const edge=blue.clone(),rim=blue.clone()
  const glint=pixels(512,1,x=>{
    const t=x/511
    const bright=Math.exp(-(((t-.67)/.215)**2))
    return [12+222*bright,106+148*bright,184+100*bright]
  })
  edge.map=glint;edge.emissiveMap=glint
  edge.roughness=.145;edge.metalness=.66;edge.emissiveIntensity=.81
  rim.emissiveIntensity=.23;rim.color.setHex(0x80b4da)
  const bands=[[0,0],[.073,.87],[.24,1],[.79,.98],[1,0]]
  const rows=[
    [2.22,-.74,.78],[2.65,-.74,.78],[2.74,-.76,.78],
    [4.4,-.75,.78],[5.45,-.72,.78],[6.05,-.64,.78],
    [6.47,-.53,.77],[6.94,-.33,.645],[7.45,-.008,.49],[7.99,.374,.374]
  ]
  for(let j=0;j<bands.length-1;j++){
    const xyz:number[]=[],uv:number[]=[],indices:number[]=[]
    for(const face of [1,-1]){
      const base=xyz.length/3
      for(const [i,[y,lo,hi]] of rows.entries()){
        const t=(y-2.22)/5.77
        for(const [mix,height] of bands.slice(j,j+2)){
          const z=lo+(hi-lo)*mix
          xyz.push(face*height*Math.min(.12,(hi-lo)*.17),y,z)
          uv.push(j===3?.004+.991*t:(541-420*t)/1344,(134+(z+.76)*148)/574)
        }
        if(i){
          const a=base+2*i-2
          if(face===1)indices.push(a,a+2,a+1,a+1,a+2,a+3)
          else indices.push(a,a+1,a+2,a+1,a+3,a+2)
        }
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(indices);g.computeVertexNormals()
    add(g,j===3?edge:j===0?rim:blue)
  }
  const dark=steel(0x2c2727,.12,.76),charcoal=steel(0x18191c,.19,.64)
  const trim=steel(0x84715b,.68,.36),gold=steel(0xd29737,.79,.32)
  const weave=pixels(128,128,(x,y)=>{
    const n=188+28*Math.cos(Math.PI*(x+y)/4)*Math.cos(Math.PI*(x-y)/4)+22*hash(x,y)
    return [n,n,n]
  },false)
  dark.bumpMap=weave;dark.bumpScale=.025
  function section(y:number,w:number,h:number,d:number,r:number,mat:T.Material){
    const g=new RoundedBoxGeometry(w,h,d,3,r).translate(0,y,0)
    if(mat===blue){
      const {position:v,uv}=g.attributes
      for(let i=0;i<uv.count;i++)uv.setXY(i,(1118+v.getZ(i)*86)/1344,(398+(y-v.getY(i))/h*125)/574)
    }
    add(g,mat)
  }
  section(0,.94,4.33,1.23,.31,dark)
  section(2.13,.94,.31,2.22,.12,blue)
  section(1.91,.96,.16,1.44,.068,charcoal)
  section(1.78,.97,.075,1.34,.03,gold)
  section(-2.04,.98,.095,1.31,.035,trim)
  section(-2.27,1.04,.41,1.39,.165,blue)
  for(const side of [-1,1]){
    for(const y of [-1.61,1.36]){
      const pin=new T.CylinderGeometry(.113,.113,.06,20).rotateZ(Math.PI/2).translate(side*.469,y,0)
      add(pin,trim)
      add(new T.CylinderGeometry(.053,.053,.063,6).rotateZ(Math.PI/2).translate(side*.47,y,0),charcoal)
    }
    for(let i=0;i<13;i++){
      const rib=new RoundedBoxGeometry(.064,.074,.94,1,.029).rotateX(.34).translate(side*.464,-1.17+i*.17,0)
      add(rib,charcoal)
    }
  }
  return finish()
}

export function stationRifle(){
  const base=batch(),moving=batch()
  const gunmetal=steel(0x434849,.59,.51),black=steel(0x202426,.55,.54)
  const inlay=steel(0x0d0f11,.36,.64),edge=steel(0x7b8585,.84,.25)
  const olive=steel(0x575b4b,.32,.63),grip=steel(0x242622,.12,.7)
  const wear=pixels(128,128,(x,y)=>{
    const v=97+hash(x,y)*53+20*noise(x/18,y/4)+9*hash(1,y)
    return [v,v,v]
  },false)
  for(const m of [grip,gunmetal,black,olive]){
    m.bumpMap=wear;m.bumpScale=m===grip?.006:.0018
  }
  const cover=(m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,r=.04,angle=0,b=base)=>{
    const geo=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d)
    geo.rotateX(angle);geo.translate(x,y,z);b.add(geo,m)
  }
  const round=(m:T.Material,y:number,z:number,r:number,len:number,n=24)=>{
    base.add(new T.CylinderGeometry(r,r,len,n).rotateX(Math.PI/2).translate(0,y,z),m)
  }
  cover(grip,0,2.74,-4.08,1.36,2.15,6.65,.24)
  cover(black,0,2.97,-3.33,1.51,1.92,4.97,.25)
  cover(olive,0,3.44,-3.86,1.62,1.36,5.35,.31)
  cover(grip,0,0,.42,.97,4.7,1.49,.22,-.22)
  cover(black,0,1.68,3.6,1.32,1.06,6.7,.13)
  cover(gunmetal,0,2.94,3.34,1.62,2.02,8.7,.22)
  cover(black,0,3.49,3.64,1.46,1.32,9.1,.21)
  cover(olive,0,1.38,5.78,1.28,1.67,2.33,.12,-.08)
  cover(black,0,3.05,11.65,1.68,1.99,8.63,.23)
  cover(gunmetal,0,3.18,11.54,1.77,1.43,8.6,.13)
  cover(olive,0,2.53,10.94,1.78,1.38,6.77,.16)
  for(const s of [-1,1]){
    cover(inlay,s*.804,3.06,4.66,.06,.89,4.64,.029)
    cover(black,s*.845,3.04,4.48,.04,.71,4.19,.015)
    cover(edge,s*.875,3.35,4.48,.014,.025,4.02,.006)
    cover(gunmetal,s*.85,2.41,4.21,.105,.14,5.25)
    for(let i=0;i<8;i++){
      cover(inlay,s*.892,3.54,8.7+.87*i,.035,.32,.56,.015)
      cover(grip,s*.89,2.66,8.2+.77*i,.078,.92,.34,.038,.14)
    }
    for(const z of [1.24,2.09,6.45,7.82,14.6]){
      const y=z>7?3.16:2.1
      base.add(new T.CylinderGeometry(.14,.14,.18,12).rotateZ(Math.PI/2).translate(s*.83,y,z),black)
      base.add(new T.CylinderGeometry(.062,.062,.044,6).rotateZ(Math.PI/2).translate(s*.909,y,z),inlay)
    }
  }
  cover(black,0,4.09,7.9,1.01,.22,15.32)
  for(let i=0;i<31;i++)cover(gunmetal,0,4.25,.47+i*.49,1.09,.19,.31,.035)
  cover(black,0,4.45,2.08,1.39,.33,1.44,.07)
  for(const s of [-1,1]){
    cover(black,s*.53,4.77,2.1,.18,.76,.71,.07)
    cover(gunmetal,s*.498,4.79,15.06,.164,1,.51,.046)
  }
  base.add(new T.TorusGeometry(.277,.102,12,32).translate(0,4.82,2.17),gunmetal)
  cover(black,0,4.61,15.04,.104,.68,.14)
  cover(steel(0xda9b55,.27,.43),0,4.98,15.04,.1,.089,.135,.018)
  round(inlay,3,16.6,.341,3.72)
  round(gunmetal,3,16.5,.442,.57)
  round(gunmetal,3,18.36,.421,1.85)
  for(let i=0;i<5;i++)round(black,3,17.53+.34*i,.45,.12)
  round(inlay,3,19.296,.31,.05)
  const c=document.createElement('canvas');c.width=768;c.height=208
  const ctx=c.getContext('2d')!
  ctx.translate(c.width,0);ctx.scale(-1,1)
  ctx.fillStyle='#202425';ctx.fillRect(0,0,768,208)
  ctx.fillStyle='#c8c7b9';ctx.font='bold italic 104px Arial';ctx.fillText('KŌENJI',32,142)
  ctx.font='bold 72px monospace';ctx.fillText('JC 07',504,130)
  ctx.fillStyle='#dd7a3f';ctx.fillRect(454,53,8,105)
  const stamp=new T.CanvasTexture(c);stamp.colorSpace=T.SRGBColorSpace;stamp.anisotropy=8
  const enamel=new T.MeshStandardMaterial({map:stamp,metalness:.48,roughness:.43})
  base.add(new T.PlaneGeometry(2.45,.58).rotateY(-Math.PI/2).translate(-.872,3.02,4.32),enamel)
  cover(black,0,-1.94,.44,1.01,5.12,1.88,.13,-.086,moving)
  for(const s of [-1,1])for(let i=0;i<3;i++)
    cover(grip,s*.502,-2.24,-.16+.52*i,.087,3.57,.23,.04,-.086,moving)
  cover(grip,0,-4.49,.66,1.13,.23,2.02,.07,-.086,moving)
  return {base:base.finish(),moving:moving.finish()}
}
