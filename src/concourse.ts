import {type Group,type Material} from 'three'
import {suspend,hallClock} from './stationSigns'
import {hallShops} from './hallShops'
import {hallFixtures,ticketMachines,stationDetails} from './hallFixtures'
import {box,slab,rod,paint,label,random} from './parts'
import {group,rect,txt,sheet,ink,white} from './stationArt'
import {concrete,paving} from './surface'
import {boardX,boards,booths,gateBanks,gateBoards,hallBays,hallX,hallY,hallHeight,stairEnd,stairStart,pillars,platforms} from './layout'

const steel=paint(0xbfc5c3,.34,.63)
const nickel=paint(0x7d8381,.52,.42)
const jade=paint(0x41917c,.5,.17)
const granite=paint(0x67675f,.81,.09)
const tile=paint(0xd9d9cd,.46,.04)
const enamel=paint(0xe1ded2,.53,.25)
const strip=paint(0xf4bc2a,.49,.16)
const dark=paint(0x20262a,.5,.22)
const seal=paint(0x2c3031,.76)
const tube=paint(0xf3fff8,.37,.06,4.6)
const led=paint(0x8effa5,.25,.04,2.25)
const glass=paint(0x274246,.16,.46)
const sides=[-1,1]

function signs(){
  function platform(local:boolean){
    return label(1024,228,c=>{
      rect(c,white,0,0,1024,228)
      rect(c,ink,0,0,316,228)
      txt(c,local?'1 · 2':'3 · 4',158,122,125,white)
      rect(c,local?'#f7ca1f':'#ef5c17',316,0,48,228)
      txt(c,local?'中央・総武線':'中央線 快速',657,81,78)
      txt(c,local?'Chūō–Sōbu Line':'Chūō Line • Rapid',650,172,44)
      txt(c,'↑',948,108,144)
    },.47)
  }
  function gate(north:boolean){
    return label(1024,202,c=>{
      rect(c,'#ffca28',0,0,1024,202)
      txt(c,north?'北 口':'南 口',213,98,119)
      txt(c,north?'North Exit':'South Exit',610,100,72)
      txt(c,'↑',918,87,143)
    },.51)
  }
  const arrow=label(160,160,c=>{
    rect(c,ink,0,0,160,160)
    txt(c,'↑',80,67,146,'#81ff8b')
    for(let i=0;i<160;i+=4)rect(c,'#162e2d99',0,i,160,1)
  },1.31)
  const touch=label(192,192,c=>{
    rect(c,ink,0,0,192,192)
    c.fillStyle='#207ac1';c.beginPath();c.arc(96,96,90,0,Math.PI*2);c.fill()
    txt(c,'IC',96,78,74,white);txt(c,'TOUCH',96,136,25,white)
  },.92)
  const pillar=label(300,724,c=>{
    rect(c,white,0,0,300,724);rect(c,'#429570',0,0,300,84)
    ;[...'高円寺'].forEach((v,j)=>txt(c,v,150,177+j*160,136))
    txt(c,'Kōenji',150,633,62)
  },.14)
  return {rapid:platform(false),local:platform(true),north:gate(true),south:gate(false),arrow,touch,pillar}
}
type Signs=ReturnType<typeof signs>

function hanging(g:Group,x:number,z:number,w:number,h:number,front:Material,back:Material){
  const bracket=group(g,x,0,z)
  suspend(bracket,0,0,w+.055,h+.05,front,back,{roof:hallHeight,y:hallHeight-.77})
}

function turnstile(g:Group,x:number,art:Signs){
  const root=group(g,x,0,0)
  box(root,seal,0,.048,0,.32,.096,1.96)
  slab(root,steel,0,.454,0,.306,.79,1.934,.044)
  slab(root,jade,0,.807,0,.326,.226,1.958,.036)
  slab(root,dark,0,.902,0,.334,.11,1.959,.039)
  for(const s of sides){
    const end=group(root,0,0,0,s<0?Math.PI:0)
    box(end,seal,0,.74,.975,.226,.274,.018)
    sheet(end,art.arrow,0,.74,.986,.193,.193)
    box(end,dark,0,.539,.967,.165,.041,.011)
    box(end,strip,0,.556,.976,.17,.014,.012)
    sheet(end,art.touch,0,.96,.64,.231,.231,0,-Math.PI/2)
    slab(end,seal,0,.961,.329,.281,.093,.211,.025)
    box(end,led,0,.998,.434,.186,.016,.008)
    for(const z of [-.73,0,.73])box(end,nickel,.154,.408,z,.003,.611,.009)
    box(end,seal,.157,.447,0,.01,.5,.334)
    box(end,steel,.161,.447,0,.017,.465,.286)
    box(end,jade,.174,.587,.113,.014,.255,.074)
    box(end,led,.167,.85,0,.009,.025,.825)
  }
}

function booth(g:Group,x:number,prints:Material[],detail:ReturnType<typeof hallFixtures>){
  const root=group(g,x,0,0,x<0?Math.PI/2:-Math.PI/2)
  box(root,seal,0,(2.72+hallHeight)/2,0,5.2,hallHeight-2.72,3.44)
  for(let i=0;i<13;i++){
    const y=2.78+i*.094
    box(root,nickel,0,y,1.734,5.21,.054,.063,-.22)
    for(const d of sides)box(root,nickel,d*2.603,y,0,.064,.054,3.45,0,0,d*.22)
  }
  for(const x of [-2.57,-1.29,0,1.29,2.57])
    box(root,steel,x,(2.72+hallHeight)/2,1.76,.035,hallHeight-2.72,.046)
  box(root,steel,0,2.731,0,5.32,.078,3.55)
  box(root,granite,0,.54,0,5.25,1.08,3.42)
  box(root,jade,0,.95,0,5.28,.114,3.46)
  box(root,enamel,0,2.361,0,5.26,.738,3.51)
  box(root,glass,0,1.504,0,5.13,1.071,3.28)
  ticketMachines(root,detail,x<0)
  box(root,steel,0,1.043,1.659,5.26,.054,.244)
  for(let i=-3;i<=3;i++){
    box(root,nickel,.858*i,1.541,1.658,.051,1,.052)
    if(i<3){
      box(root,steel,.858*i+.429,.484,1.717,.842,.806,.024)
      box(root,dark,.858*i+.429,1.308,1.65,.204,.12,.036)
    }
  }
  for(const s of sides){
    box(root,tile,s*2.602,1.505,0,.042,1.103,3.486)
    box(root,nickel,s*2.631,1.379,0,.036,1.378,2.977)
    for(const [i,z] of [-.94,0,.94].entries())
      sheet(root,prints[i],s*2.653,1.381,z,.911,1.254,s*Math.PI/2)
  }
}

function wallTiles(){
  const rand=random(32)
  return label(1024,1152,c=>{
    rect(c,'#938f86',0,0,1024,1152)
    for(let i=0;i<8;i++)for(let j=0;j<18;j++){
      const shade=205+Math.floor(rand()*12)
      rect(c,j===8?'#559885':j===9?'#6aaca2':'rgb('+shade+','+shade+','+(shade-9)+')',128*i+1,64*j+1,126,62)
    }
    for(let j=0;j<34000;j++)rect(c,'#7656420c',rand()*1024,rand()*1152,1,rand()*13)
  })
}

function shell(g:Group,prints:Material[]){
  const finish=concrete('concrete_floor_worn_001',0xe3e5de,.59,.24,'floor')
  const panel=wallTiles()
  for(const x of platforms)for(const s of sides){
    const depth=stairEnd-stairStart
    const well=group(g,x,0,(stairStart+depth/2)*s)
    box(well,panel,0,hallHeight/2,-s*depth/2,2.134,hallHeight,.112)
    sheet(well,prints[x===0?0:2],0,1.4,-s*(depth/2+.073),1.09,1.498,s>0?Math.PI:0)
    box(well,steel,0,1.4,-s*(depth/2+.055),1.157,1.567,.029)
    for(const d of sides){
      for(const z of [-depth/3,0,depth/3])box(well,panel,d*1.058,hallHeight/2,z,.043,hallHeight,depth/3)
      box(well,granite,d*1.08,.116,0,.032,.232,depth)
      for(const z of [-2.42,2.42]){
        box(well,nickel,d*1.098,1.356,z,.039,1.323,2.883)
        for(const [k,dz] of [-.91,0,.91].entries())
          sheet(well,prints[(k+(s>0?1:0))%4],d*1.12,1.356,z+dz,.86,1.184,d*Math.PI/2)
      }
    }
  }
  paving(g,finish,hallX,0,19.55,56,3.8)
  for(const side of sides){
    const wx=hallX+side*9.75
    for(let j=-8;j<8;j++)box(g,panel,wx,hallHeight/2,3.5*j+1.75,.2,hallHeight,3.5)
    box(g,granite,wx-side*.101,.115,0,.032,.23,56)
    for(let j=-3;j<=3;j++)box(g,panel,hallX+j*2.8,hallHeight/2,side*28,2.8,hallHeight,.2)
    for(const offset of [-5.6,5.6]){
      const x=hallX+offset
      box(g,seal,x,1.242,side*27.88,3.944,2.484,.109)
      box(g,nickel,x,1.168,side*27.811,3.734,2.336,.044)
      for(let j=0;j<29;j++)box(g,steel,x,.041+j*.08,side*27.774,3.731,.016,.034)
      box(g,jade,x,.85,side*27.753,3.73,.066,.019)
    }
    for(const z of [-22,-10,-5,5,10,22]){
      box(g,steel,wx-side*.127,1.345,z,.065,1.494,3.216)
      for(const [j,offset] of [-1,0,1].entries())
        sheet(g,prints[(j+Math.abs(z))%4],wx-side*.165,1.345,z+offset,.967,1.337,-side*Math.PI/2)
    }
  }
  const overhead=group(g,0,hallHeight-2.73,0)
  for(let i=-13;i<=13;i++){
    const z=i*2
    for(const [x,w] of [[-14.47,2.79],[-6.0375,10.075],[2.4,2.8]])
      box(overhead,nickel,x,2.729,z,w,.01,.021)
  }
  for(const x of [-15,-13.5,-10.5,-9,-7.5,-6,-4.5,-3,-1.5,1.5,3])
    box(overhead,nickel,x,2.73,0,.016,.01,56)
  for(const [x,w] of [[-14.47,2.79],[-6.0375,10.075],[2.4,2.8]])
    box(overhead,enamel,x,2.788,0,w,.113,56)
  for(const x of platforms){
    box(overhead,enamel,x,2.788,0,2,.113,24)
    for(const s of sides)box(overhead,enamel,x,2.788,s*(28+stairEnd)/2,2,.113,28-stairEnd)
  }
  for(let j=-9;j<=9;j++){
    const z=j*3
    for(const x of [-14,-10,-6,-2,2]){
      box(overhead,nickel,x,2.689,z,.221,.082,2.429)
      box(overhead,enamel,x,2.642,z,.254,.031,2.456)
      for(const d of sides)rod(overhead,tube,x+d*.061,2.602,z-1.172,x+d*.061,2.602,z+1.172,.024)
    }
    for(const d of sides){
      const x=hallX+d*1.61
      box(overhead,seal,x,2.725,z,.475,.04,1.284)
      for(let i=-4;i<=4;i++)box(overhead,nickel,x+i*.051,2.692,z,.023,.033,1.293)
    }
  }
  for(const x of [-14.8,-10.6,-5.1,-1.5,3.1])for(let k=0;k<3;k++)
    rod(overhead,nickel,x+.083*k,2.664,-28,x+.083*k,2.664,28,.031)
}

function guideway(g:Group){
  const line=(x:number,z:number,d:number,across=false)=>{
    const row=group(g,x,0,z,across?Math.PI/2:0)
    box(row,strip,0,.003,0,.302,.009,d)
    for(let i=-2;i<=2;i++)box(row,strip,i*.058,.011,0,.026,.011,d)
    for(let t=.3;t<d;t+=.3)box(row,granite,0,.008,t-d/2,.3,.003,.004)
  }
  for(const side of sides){
    line(hallX,side*23.7,12.4,true)
    for(const x of platforms)line(x,side*(stairEnd+23.55)/2,23.55-stairEnd)
  }
  line(hallX+.77,0,47.1)
}

export function concourse(scene:Group,prints:Material[]){
  const g=group(scene,0,hallY,0)
  const art=signs()
  const detail=hallFixtures()
  shell(g,prints)
  guideway(g)
  contactShadows(g)
  hallShops(g,prints)
  stationDetails(g,detail)
  hallClock(g,hallX-1.68)
  for(const [i,x] of gateBoards.entries()){
    const face=detail.trains[i]
    suspend(g,x,0,3.11,.8,face,face,{roof:hallHeight,y:2.76})
  }
  for(const x of gateBanks)turnstile(g,x,art)
  for(const x of booths)booth(g,x,prints,detail)
  for(const {x,z} of pillars){
    slab(g,tile,x,hallHeight/2,z,.809,hallHeight,.809,.041)
    box(g,enamel,x,hallHeight-.196,z,.88,.392,.88)
    box(g,nickel,x,hallHeight-.392,z,.912,.049,.912)
    box(g,steel,x,hallHeight-.068,z,1.02,.136,1.02)
    box(g,granite,x,.159,z,.839,.318,.839)
    box(g,jade,x,2.179,z,.818,.338,.818)
    for(const y of [.326,2.369,2.604])box(g,steel,x,y,z,.827,.035,.827)
    for(const d of sides)sheet(g,art.pillar,x,1.379,z+d*.407,.429,1.034,d>0?0:Math.PI)
  }
  for(const z of boards){
    for(const d of sides){
      box(g,nickel,boardX+1.49*d,1.017,z,.114,2.034,.131)
      box(g,steel,boardX+1.49*d,.055,z,.26,.11,.506)
    }
    box(g,dark,boardX,1.299,z,3.35,1.496,.205)
    box(g,steel,boardX,2.055,z,3.41,.054,.289)
    for(const d of sides)for(const [i,dx] of [-1.05,0,1.05].entries())
      sheet(g,prints[i===1?3:d>0?i:2-i],boardX+dx,1.301,z+.106*d,.994,1.37,d>0?0:Math.PI)
  }
  for(const s of sides){
    if(s===1)hanging(g,hallX,0,2.54,.5,art.north,art.south)
    for(const x of platforms){
      const mat=x===0?art.rapid:art.local
      hanging(g,x,s*(stairEnd+.86),2.03,.455,s>0?mat:art.north,s>0?art.south:mat)
    }
  }
}

function contactShadows(g:Group){
  const fog=label(256,256,c=>{
    const grad=c.createRadialGradient(128,128,24,128,128,128)
    grad.addColorStop(0,'#151412d0')
    grad.addColorStop(.42,'#19181169')
    grad.addColorStop(1,'#19181100')
    c.fillStyle=grad;c.fillRect(0,0,256,256)
  })
  fog.transparent=true
  fog.depthWrite=false
  const shade=(x:number,z:number,w:number,d:number)=>sheet(g,fog,x,.002,z,w,d,0,-Math.PI/2)
  for(const {x,z} of pillars)shade(x,z,2.38,2.38)
  for(const x of gateBanks)shade(x,0,1.165,4.2)
  for(const {x,z,w,d} of hallBays)shade(x,z,1.48*w,d*2.7)
  for(const x of booths)shade(x,0,6.82,9.34)
  for(const x of platforms)for(const s of sides)for(let i=0;i<4;i++)shade(x,s*(13+2.32*i),4.12,5.29)
  for(const z of boards)for(const s of sides)shade(boardX+s*1.49,z,1.62,1.44)
}
