import * as T from 'three'
import {cars as stops, openDoors, trainX, gateX} from './layout'
import {bays,doors,doorGlass} from './glass'
import { box, label, paint, rod, slab } from './parts'
import { group, rect, sheet, txt } from './stationArt'
import { batchScene } from './batch'
import { compressCanvases } from './compress'
import { lightMaterials } from './materials'
import { nose, trainLength, trainSpeed } from './daylight'

const silver=paint(0xc1c4c1,.39,.57)
const shade=paint(0x7e8584,.42,.7)
const edge=paint(0xced3cf,.29,.76)
const rubber=paint(0x1b2122,.49,.2)
const enamel=paint(0xe3e1d4,.38,.24)
const seats=paint(0x815448,.76,0)
const orange=paint(0xdf5412,.44,.24)
const dark=paint(0x343536,.59,.54)
const warm=paint(0xfff6df,.46,.07,1.67)
const windscreen=paint(0x233238,.16,.55)
const glass=new T.MeshStandardMaterial({
  color:0x1a373b,roughness:.12,metalness:.33,transparent:true,opacity:.56,depthWrite:false
})
const count=trainLength/20

function screens() {
  const destination=label(800,140,c=>{
    rect(c,'#0b1010',0,0,800,140)
    rect(c,'#ce4611',11,10,284,120)
    txt(c,'快 速',152,62,75,'white')
    txt(c,'Rapid',151,112,30,'white')
    txt(c,'東　京',550,58,85,'#fff2c9')
    txt(c,'Tokyo',544,114,38,'#ffedcc')
    for(let j=0;j<800;j+=4)rect(c,'#0403028c',j,0,1,140)
    for(let j=0;j<140;j+=4)rect(c,'#04030277',0,j,800,1)
  },1.65)
  const notice=label(256,160,c=>{
    rect(c,'#fffaf2',0,0,256,160)
    rect(c,'#2c576d',0,0,256,60)
    txt(c,'優先席',128,33,47,'#fffaf2')
    txt(c,'Priority Seats',128,83,26)
    for (let i=0;i<4;i++){
      rect(c,'#245470',18+i*57,105,49,49,7)
      txt(c,'♿',42+i*57,132,31,'white')
    }
  })
  const number=label(256,88,c=>{
    rect(c,'#111517',0,0,256,88)
    txt(c,'1718 T',128,45,62,'#fc7d32')
  },1.65)
  return {destination,notice,number}
}

function chassis(g:T.Group,power:boolean) {
  box(g,dark,0,-.126,0,2.69,.284,19.57)
  box(g,shade,0,-.352,.42,2.34,.448,7.13)
  for(const z of [-6.67,6.67]) {
    box(g,dark,0,-.559,z,1.76,.489,3.24)
    for(const k of [-1,1]) {
      const dz=z+k*.99
      rod(g,dark,-.689,-.68,dz,.689,-.68,dz,.416,16)
      rod(g,shade,-.821,-.68,dz,.821,-.68,dz,.18,12)
    }
  }
  slab(g,silver,0,2.496,0,2.849,.46,19.55,.213)
  box(g,shade,0,2.785,0,1.84,.204,4.9)
  box(g,silver,0,2.897,0,1.789,.042,4.64)
  for(let i=-12;i<=12;i++)box(g,dark,0,2.801,i*.176,1.848,.107,.081)
  if(power) {
    box(g,dark,0,2.744,5.72,1.629,.144,1.994)
    for(const s of [-1,1]){
      const x=s*.24
      rod(g,dark,x,2.785,5.34,x,3.43,6.71,.046)
      rod(g,dark,x,3.43,6.71,x,3.935,5.47,.032)
      rod(g,shade,x,3.43,6.71,x,3.924,5.71,.021)
    }
    for(const k of [-1,1])rod(g,dark,-.786,3.97,5.6+k*.129,.786,3.97,5.6+k*.129,.025)
  }
}

function carriage(g:T.Group,i:number,art:ReturnType<typeof screens>,parked?:ReturnType<typeof interiorArt>) {
  chassis(g,i%3===2)
  const last=parked?stops.length-1:count-1
  const cab=i===0||i===last
  for(const s of [-1,1]) {
    const side=group(g,s*1.426,0,0,s*Math.PI/2)
    if(parked)cabinSide(side,s,i,parked)
    else{
      box(side,silver,0,.332,0,19.511,.802,.044)
      box(side,silver,0,2.141,0,19.501,.531,.054)
      box(side,orange,0,.462,.025,19.52,.216,.011)
    }
    box(side,orange,0,2.348,.031,19.52,.044,.008)
    box(side,edge,0,.032,.047,19.53,.049,.054)
    rod(side,warm,-9.653,2.196,-.754,9.653,2.196,-.754,.037)
    for(const t of [-1,1])box(side,silver,9.132*t,1.288,0,1.244,1.31,.057)
    if(!parked)for(const x of doors) {
      box(side,silver,x,1.323,0,2.061,1.22,.058)
      box(side,rubber,x,1.065,.036,1.397,2.075,.038)
      for(const d of [-1,1]) {
        const px=x+.34*d
        box(side,shade,px,1.067,.063,.656,2.034,.029)
        box(side,edge,px,1.062,.08,.638,1.997,.01)
        slab(side,rubber,px,1.362,.095,.463,1.058,.039,.019)
        box(side,windscreen,px,1.36,.119,.402,.976,.015)
        box(side,enamel,px,1.255,.129,.391,.093,.004)
        box(side,orange,px,1.257,.132,.381,.026,.003)
        box(side,shade,px+d*.307,1.057,.087,.024,2,.025)
        box(side,rubber,px+d*.374,.89,.079,.026,.26,.012)
      }
      box(side,dark,x,2.18,.041,.056,.122,.042)
      box(side,paint(0xd47345,.26,.32),x,2.188,.066,.04,.064,.021)
    }
    for(const x of bays) {
      if(!parked){
        box(side,seats,x,.445,-2.383,3.289,.173,.516)
        box(side,seats,x,.729,-2.574,3.292,.526,.126)
      }
      for(const y of [.749,1.858])box(side,rubber,x,y,.019,3.005,.066,.053)
      for(const d of [-1,1]){
        if(!parked)box(side,glass,x+d*.741,1.306,.032,1.47,1.08,.012)
        box(side,shade,x+d*1.464,1.306,.035,.039,1.124,.051)
        rod(side,edge,x+d*1.487,.343,-.457,x+d*1.487,2.201,-.457,.021)
      }
      box(side,rubber,x,1.298,.048,.051,1.092,.041)
      box(side,edge,x+.004,1.29,.069,.023,1.094,.015)
      box(side,shade,x,1.004,.039,2.93,.024,.022)
      for(let j=-3;j<=3;j++) {
        const dx=x+.386*j
        box(side,enamel,dx,2.033,-.726,.028,.297,.025)
        rod(side,enamel,dx,1.909,-.726,dx-.062,1.808,-.726,.014,5)
        rod(side,enamel,dx,1.909,-.726,dx+.062,1.808,-.726,.014,5)
        box(side,enamel,dx,1.808,-.726,.125,.022,.023)
      }
    }
    sheet(side,art.destination,4.383,2.122,.06,1.39,.244)
    sheet(side,art.notice,-5.963,parked?2.01:1.236,.058,.46,.287)
    const plate=label(128,128,c=>{
      rect(c,'#383f42',0,0,128,128)
      txt(c,String(i+1),64,66,95,'#fffff8')
    })
    sheet(side,plate,8.435,1.809,.056,.228,.228)
    if(cab) {
      const end=(i===0?-1:1)*s*(parked?-1:1)
      box(side,rubber,end*9.082,1.406,.04,.692,1.268,.042)
      box(side,windscreen,end*9.082,1.418,.067,.642,1.184,.025)
    }
  }
  for(const d of [-1,1]) {
    if(parked){
      if((i===0&&d===-1)||(i===last&&d===1)){
        box(g,enamel,0,1.203,d*9.702,2.815,2.435,.079)
        box(g,windscreen,0,1.38,d*9.65,1.06,.83,.04)
        noseEnd(g,d===1,art)
      }else gangway(g,d)
      continue
    }
    box(g,shade,0,1.203,d*9.702,2.815,2.435,.079)
    if((i===0 && d===1)||(i===count-1 && d===-1))continue
    box(g,rubber,0,1.028,d*9.862,1.876,2.269,.274)
    for(let j=0;j<3;j++)box(g,dark,0,1.056,d*(9.775+j*.092),1.972,2.367,.045)
  }
  if(cab&&!parked) noseEnd(g,i===0,art)
}

function noseEnd(g:T.Group,lead:boolean,art:ReturnType<typeof screens>) {
  const n=group(g,0,0,lead?9.75:-9.75,lead?0:Math.PI)
  slab(n,enamel,0,1.273,0,2.88,2.758,.449,.204)
  slab(n,rubber,0,1.564,.175,2.694,2.035,.195,.095)
  slab(n,windscreen,0,1.532,.25,2.543,1.325,.085,.038)
  box(n,shade,0,1.532,.302,.042,1.336,.025)
  box(n,orange,0,.425,.231,2.727,.38,.033)
  box(n,shade,0,-.187,.01,2.564,.388,.272)
  box(n,dark,0,-.184,.198,.698,.457,.262)
  sheet(n,art.destination,.089,2.371,.287,1.428,.246)
  sheet(n,art.number,-.898,.739,.289,.571,.173)
  for(const s of [-1,1]) {
    box(n,lead?paint(0xffefc5,.2,.2,6.3):paint(0xcb2208,.2,.2,3),s*1.012,2.363,.279,.29,.142,.021)
    rod(n,rubber,s*.713,.939,.316,s*.366,1.296,.316,.019)
    box(n,dark,s*.488,1.171,.339,.734,.032,.026,0,0,s*.211)
    box(n,edge,s*.835,-.485,.026,.689,.352,.257,.34)
  }
}

export async function passingTrain(scene:T.Scene,probes:T.Data3DTexture) {
  const root=new T.Group()
  const art=screens()
  for(let i=0;i<count;i++)carriage(group(root,0,0,-10-i*20),i,art)
  const cars=await batchScene(root)
  scene.add(cars)
  cars.traverse(o=>{
    if(o instanceof T.Mesh) {
      o.castShadow=false
      o.material=o.material.clone()
    }
  })
  await compressCanvases([cars])
  lightMaterials(cars,probes,true)
  return (t:number)=>{
    const front=((t+7)%58)*trainSpeed-180
    cars.position.set(5.99,0,front)
    nose.value=front
    cars.visible=front<trainLength+180
  }
}

const safety=paint(0xe7ae22,.51)
const upholstery=paint(0xa34235,.86,0)
const ceiling=paint(0xe1e2d9,.62,.05)
const green=paint(0x74f89e,.28,0,2.1)

function interiorArt(){
  const map=label(1280,140,c=>{
    rect(c,'#fafaf2',0,0,1280,140)
    const towns=['三鷹','吉祥寺','西荻窪','荻窪','阿佐ケ谷','高円寺','中野','新宿','四ツ谷','御茶ノ水','神田','東京']
    rect(c,'#e35d1c',44,86,1192,13)
    towns.forEach((name,i)=>{
      const x=57+i*106
      txt(c,name,x,42,23)
      c.fillStyle=i===5?'#0c6642':'#273332'
      c.beginPath();c.arc(x,92,i===5?21:13,0,Math.PI*2);c.fill()
      txt(c,String(12-i).padStart(2,'0'),x,93,15,'#fff')
    })
  },.32)
  const warning=label(512,64,c=>{
    rect(c,'#f6ce49',0,0,512,64)
    txt(c,'足もとにご注意ください     MIND THE GAP',256,34,24)
  },.1)
  const fabric=label(256,256,c=>{
    rect(c,'#a13429',0,0,256,256)
    for(let i=0;i<256;i+=4)for(let j=0;j<256;j+=5)
      rect(c,(i+j)%3?'#c55240':'#742e22',i,j,2,4)
  })
  const floor=label(512,512,c=>{
    rect(c,'#8d928b',0,0,512,512)
    let seed=25
    const next=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296)
    for(let j=0;j<18000;j++)rect(c,j%3?'#626a694f':'#e3ddd56a',512*next(),512*next(),1.7,2.3)
  })
  return {map,warning,fabric,floor}
}

function closedLeaf(side:T.Group,x:number,dir:number){
  const {width,height,y,offset}=doorGlass
  const center=x+dir*offset,w=.78,rim=.034
  const bottom=y-height/2,top=y+height/2
  const panel=(dx:number,cy:number,span:number,h:number,frame=false)=>
    box(side,frame?rubber:edge,center+dx,cy,0,span,h,frame?.175:.15)
  panel(0,(.055+bottom-rim)/2,w,bottom-rim-.055)
  panel(0,(2.075+top+rim)/2,w,2.075-top-rim)
  const strip=(w-width)/2-rim
  for(const sign of [-1,1]){
    panel(sign*(w-strip)/2,y,strip,height+2*rim)
    panel(sign*(width+rim)/2,y,rim,height,true)
    panel(0,y+sign*(height+rim)/2,width+2*rim,rim,true)
  }
  box(side,orange,center,.763,.078,w,.065,.01)
  box(side,safety,center,.78,-.078,width,.048,.01)
  box(side,rubber,x+dir*.006,1.065,0,.012,2.02,.165)
}

function cabinSide(side:T.Group,s:number,i:number,art:ReturnType<typeof interiorArt>){
  box(side,silver,0,2.243,0,19.501,.325,.054)
  box(side,ceiling,0,2.155,-.045,19.48,.148,.043)
  for(const a of [-1,1])box(side,silver,a*9.03,1.92,0,1.44,.35,.057)
  let from=-9.75
  for(const x of [...doors,10.57]){
    const z=stops[i]-s*x
    const open=openDoors.includes(z)
    if(open||x>10){
      const w=x-.82-from,c=from+w/2
      box(side,silver,c,.332,0,w,.802,.044)
      box(side,orange,c,.462,.025,w,.216,.011)
      box(side,enamel,c,.4,-.049,w,.71,.046)
      from=x+.82
    }
    if(x>10)break
    for(const dir of [-1,1]){
      const post=x+dir*.903
      box(side,enamel,post,1.39,0,.17,1.405,.092)
      box(side,edge,x+dir*.826,1.07,.004,.035,2.085,.125)
      box(side,safety,x+dir*.84,1.075,-.07,.042,2.018,.009)
      if(!open)closedLeaf(side,x,dir)
    }
    sheet(side,art.map,x,2.151,-.073,1.33,.143,Math.PI)
    if(!open)continue
    const width=Math.abs(gateX[s>0?0:1]-trainX)-1.13
    box(side,shade,x,-.003,width/2-.18,1.63,.094,width)
    for(let j=0;j<8;j++)box(side,edge,x,.045,j*.018-.058,1.628,.01,.01)
    box(side,safety,x,.049,-.144,1.63,.006,.08)
    box(side,green,x,2.112,.044,.282,.033,.04)
    sheet(side,art.warning,x,2.197,.042,.94,.117)
  }
  for(const center of [-5,0,5]){
    box(side,ceiling,center,1.982,-.012,3.17,.216,.101)
    box(side,dark,center,.224,-.29,3.13,.31,.455)
    for(let j=-3;j<=3;j++){
      const x=center+j*.443
      slab(side,upholstery,x,.43,-.356,.44,.139,.493,.057)
      slab(side,art.fabric,x,.751,-.155,.442,.535,.133,.049,-.124)
      box(side,edge,x,2.211,-.72,.055,.059,.056)
    }
    rod(side,edge,center-1.6,2.178,-.72,center+1.6,2.178,-.72,.022)
    for(const d of [-1,1]){
      const x=center+d*1.57
      slab(side,enamel,x,.7,-.35,.061,.635,.539,.028)
      rod(side,edge,x,.95,-.58,x,2.2,-.58,.022,10)
      rod(side,edge,x,1.98,-.08,x,1.98,-.58,.02)
      rod(side,orange,x,1.06,-.58,x,1.49,-.58,.024,10)
    }
    for(let j=0;j<5;j++)rod(side,edge,center-1.62,1.98,-.1-j*.094,center+1.62,1.98,-.1-j*.094,.011)
  }
}

function gangway(g:T.Group,d:number){
  box(g,ceiling,0,2.164,d*9.829,2.82,.25,.342)
  box(g,shade,0,.016,d*9.85,1.29,.05,.3)
  for(const s of [-1,1]){
    box(g,enamel,s*1.035,1.13,d*9.702,.793,2.278,.079)
    box(g,edge,s*.65,1.04,d*9.676,.04,2.08,.116)
    box(g,rubber,s*.765,1.05,d*9.851,.217,2.084,.298)
    for(let i=0;i<5;i++)box(g,dark,s*.685,1.045,d*(9.77+i*.051),.11,2.09,.019)
  }
}
export function parkedTrain(root:T.Group){
  const art=screens(),inside=interiorArt()
  stops.forEach((z,i)=>{
    const g=group(root,trainX,0,z)
    carriage(g,i,art,inside)
    for(let k=0;k<10;k++){
      const center=k*1.94-8.73
      box(g,inside.floor,0,.022,center,2.825,.033,1.94)
      box(g,ceiling,0,2.249,center,2.821,.045,1.938)
      box(g,shade,0,2.22,center,.364,.019,1.106)
      for(let j=-8;j<=8;j++)box(g,edge,0,2.206,center+j*.061,.357,.01,.024)
    }
    for(const s of [-1,1]){
      box(g,silver,s*.672,2.207,0,.204,.048,19.36)
      box(g,warm,s*.672,2.174,0,.123,.023,19.32)
      box(g,safety,s*1.191,.04,0,.045,.003,19.32)
    }
  })
}
