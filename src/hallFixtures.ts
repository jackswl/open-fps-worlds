import type {Group,Material} from 'three'
import {box,slab,rod,paint,label} from './parts'
import {group,rect,txt,sheet,white,ink} from './stationArt'
import {pillars,hallX,hallHeight,gateBanks,platforms,stairEnd} from './layout'

const trim=paint(0x485353,.37,.55),alloy=paint(0xbfc8c5,.36,.59)
const black=paint(0x181d21,.45,.1),porcelain=paint(0xe2e5dd,.43,.07)
const vermilion=paint(0xe03921,.43,.2),ochre=paint(0xfbb62c,.5,.12)
const cyan=paint(0x168b8e,.4,.18),leaf=paint(0x21825f,.43,.19)
const lamp=paint(0xfaffef,.37,.04,2.9),indicator=paint(0xa6ff60,.44,.09,1.7)
const both=[-1,1]

function departures(rapid:boolean){
  const route=rapid?'#fb772a':'#ffce29'
  return label(1280,326,c=>{
    rect(c,'#101315',0,0,1280,326)
    rect(c,route,12,6,1256,9)
    txt(c,rapid?'中央線 快速':'中央・総武線 各駅停車',230,47,36,white)
    txt(c,rapid?'Chūō Line • Rapid':'Chūō–Sōbu Line',647,49,33,white)
    txt(c,'発車案内   Departures',1053,47,33,white)
    for(let i=0;i<2;i++){
      const y=139+i*120
      rect(c,'#040905',10,y-54,1260,107)
      rect(c,route,22,y-45,77,90)
      txt(c,String(i+(rapid?3:1)),61,y+4,73)
      txt(c,rapid?'快 速':'各 停',220,y+4,61,rapid?route:'#78de8a')
      txt(c,rapid?['17:25','17:26'][i]:['17:26','17:29'][i],449,y+4,81,'#ffac49')
      txt(c,(rapid?['東　京','高　尾']:['千　葉','三　鷹'])[i],792,y+5,78,'#ffac49')
      txt(c,rapid?'12 両':'10 両',1129,y+6,59,'#87fa7e')
    }
    for(let j=0;j<1280;j+=5)rect(c,'#00000075',j,80,1.3,246)
    for(let j=80;j<326;j+=5)rect(c,'#00000077',0,j,1280,1.4)
  },1.4)
}

function tariff(){
  return label(1400,220,c=>{
    rect(c,'#fffdf0',0,0,1400,220)
    rect(c,'#13416c',0,0,1400,39)
    txt(c,'近距離きっぷ   運賃表',194,21,27,white)
    txt(c,'Ticket fare map',1230,21,24,white)
    for(const [i,col] of ['#ed722a','#ecb617'].entries())rect(c,col,26,131+i*14,1340,11)
    for(const [i,name] of ['三鷹','吉祥寺','西荻窪','荻窪','阿佐ケ谷','高円寺','中野','東中野','大久保','新宿','代々木','千駄ケ谷','信濃町','四ツ谷'].entries()){
      const x=i*96+76
      if(i===5)rect(c,'#d24029',x-48,52,96,68,4)
      txt(c,name,x,88,22,i===5?white:ink)
      rect(c,ink,x-10,127,20,34,9)
      rect(c,white,x-6,131,12,26,5)
      txt(c,i===5?'現在地':String([230,190,180,160,150,0,150,160,180,180,190,190,230,230][i]),x,189,24,i===5?'#d24029':ink)
    }
  },.51)
}

export function hallFixtures(){
  const screen=label(400,290,c=>{
    rect(c,'#cfeada',0,0,400,290)
    rect(c,'#016e5a',0,0,400,62)
    txt(c,'きっぷをお選びください',197,31,26,white)
    for(let i=0;i<8;i++){
      const x=11+i%4*96,y=78+Math.floor(i/4)*66
      rect(c,'#478b81',x,y,88,58,6)
      rect(c,white,x+2,y+1,84,52,6)
      txt(c,String([150,160,180,190,230,320,410,520][i]),x+44,y+29,34)
    }
    rect(c,'#184974',12,221,180,57,5)
    txt(c,'English',102,251,29,white)
    rect(c,'#22814b',207,221,180,57,5)
    txt(c,'チャージ',296,250,28,white)
  },1.14)
  const tickets=label(688,134,c=>{
    rect(c,'#006852',0,0,688,134)
    txt(c,'きっぷうりば',343,45,58,white)
    txt(c,'Tickets   /   IC Charge',347,104,35,white)
  },.64)
  const charge=label(440,88,c=>{
    rect(c,'#16548e',0,0,440,88)
    txt(c,'IC  チャージ',222,47,55,white)
  },.5)
  const help=label(420,186,c=>{
    rect(c,white,0,0,420,186)
    rect(c,'#007345',0,0,420,25)
    txt(c,'ご案内',210,85,75)
    txt(c,'Information',210,149,37)
  },.31)
  const emergency=label(256,141,c=>{
    rect(c,'#bd2e1b',0,0,256,141)
    txt(c,'非常停止',128,42,53,white)
    txt(c,'Emergency',128,104,34,white)
  },.36)
  const gates=gateBanks.map((_,i)=>label(140,50,c=>{
    rect(c,'#21332f',0,0,140,50)
    txt(c,'IC',27,27,31,'#a1f9c0')
    txt(c,'0'+(i+1),97,27,39,white)
  },.44))
  return {screen,tickets,charge,help,emergency,gates,map:tariff(),trains:[departures(false),departures(true)]}
}
type Art=ReturnType<typeof hallFixtures>

export function ticketMachines(root:Group,a:Art,left:boolean){
  const s=left?1:-1
  box(root,trim,0,2.371,1.765,5.25,.682,.09)
  sheet(root,a.map,-s*.835,2.363,1.814,3.39,.565)
  sheet(root,a.tickets,s*1.735,2.36,1.814,1.667,.565)
  box(root,black,0,2.02,1.77,5.28,.059,.21)
  box(root,lamp,0,1.984,1.806,5.12,.021,.049)
  for(let i=0;i<4;i++){
    const x=s*(i-2.5)*.858
    const g=group(root,x,0,1.745)
    const shell=i===0?cyan:leaf
    box(g,trim,0,1.019,0,.85,1.913,.107)
    box(g,porcelain,0,1.025,.057,.809,1.867,.056)
    box(g,shell,0,1.414,.09,.777,.99,.032)
    box(g,black,0,1.382,.113,.725,.829,.04)
    slab(g,trim,-.084,1.47,.149,.499,.411,.071,.017,-.19)
    sheet(g,a.screen,-.084,1.47,.192,.442,.326,0,-.19)
    if(!i)sheet(g,a.charge,0,1.849,.109,.576,.11)
    else sheet(g,a.tickets,0,1.846,.11,.65,.122)
    box(g,alloy,.263,1.473,.144,.171,.546,.071)
    for(let j=0;j<3;j++){
      const y=1.653-j*.17
      box(g,black,.262,y,.184,.122,.057,.022)
      box(g,indicator,.261,y+.039,.183,.092,.008,.016)
    }
    box(g,trim,0,1.097,.159,.702,.232,.098)
    for(const d of both){
      box(g,black,.176*d,1.115,.213,.271,.105,.028)
      box(g,d>0?indicator:ochre,.176*d,1.144,.23,.23,.014,.009)
    }
    box(g,alloy,0,.938,.134,.795,.054,.294)
    box(g,shell,0,.53,.093,.746,.711,.024)
    box(g,black,0,.744,.118,.435,.113,.034)
    box(g,alloy,0,.685,.143,.458,.025,.067)
    for(let k=0;k<5;k++)box(g,trim,0,.214+k*.027,.109,.471,.011,.01)
  }
  sheet(root,a.help,1.719*s,1.749,1.666,.611,.263)
  for(const x of [1.25,2.15]){
    const center=x*s
    box(root,alloy,center,1.084,1.754,.427,.032,.223)
    for(let j=0;j<4;j++)box(root,porcelain,center,1.109+j*.008,1.751,.238,.006,.158,0,j*.037)
    box(root,trim,center,1.317,1.676,.175,.136,.046)
    for(let j=0;j<6;j++)box(root,black,center,1.269+j*.019,1.701,.13,.008,.01)
  }
}

export function stationDetails(g:Group,a:Art){
  for(const [i,x] of gateBanks.entries())for(const s of both){
    const gate=group(g,x,0,s*.99,s===1?0:Math.PI)
    sheet(gate,a.gates[i],0,.338,.006,.2,.072)
    for(let j=0;j<6;j++)box(gate,trim,0,.133+j*.019,-.015,.184,.008,.01)
    box(gate,black,0,.934,-.107,.254,.031,.108)
    box(gate,indicator,0,.955,-.1,.169,.013,.022)
    box(gate,ochre,0,.544,-.011,.129,.011,.021)
  }
  for(const {x,z} of pillars){
    const d=x<hallX?1:-1
    const p=group(g,x,0,z,d*Math.PI/2)
    for(const s of both){
      box(p,alloy,s*.396,1.155,.396,.028,1.681,.028)
      box(p,alloy,s*.396,1.155,-.396,.028,1.681,.028)
    }
    for(const y of [.63,.96,1.29,1.62,1.95,2.99,3.34])box(p,alloy,0,y,0,.81,.006,.81)
    if((z>0)===(d>0)){
      box(p,trim,0,1.311,.426,.309,.541,.056)
      box(p,vermilion,0,1.311,.458,.29,.522,.017)
      sheet(p,a.emergency,0,1.468,.471,.26,.143)
      rod(p,black,0,1.246,.461,0,1.246,.506,.095,16)
      rod(p,vermilion,0,1.246,.505,0,1.246,.536,.067,20)
      box(p,lamp,0,1.097,.467,.183,.013,.01)
    }else{
      box(p,alloy,0,.87,.412,.443,.78,.025)
      box(p,trim,0,.87,.429,.409,.746,.01)
      box(p,porcelain,0,.87,.436,.392,.73,.008)
      for(let i=0;i<5;i++)box(p,trim,0,.596+.028*i,.443,.288,.009,.008)
      box(p,black,.137,1.103,.448,.024,.089,.024)
    }
    for(const s of both){
      rod(p,trim,s*.307,2.617,.384,s*.307,3.57,.384,.021)
      box(p,alloy,s*.307,3.13,.414,.068,.048,.031)
    }
  }
  for(const s of both){
    const x=hallX+4.34*s
    for(const d of both){
      box(g,trim,x+.192*d,hallHeight-.213,0,.038,.092,55.6)
      rod(g,d===1?ochre:trim,x+.096*d,hallHeight-.177,-27.8,x+.096*d,hallHeight-.177,27.8,.034)
    }
    rod(g,black,x,hallHeight-.176,-27.8,x,hallHeight-.176,27.8,.048)
    for(let j=-53;j<=53;j++){
      const z=.52*j
      box(g,alloy,x,hallHeight-.257,z,.377,.025,.048)
      if(j%5===0)for(const d of both)rod(g,trim,x+.184*d,hallHeight-.262,z,x+.184*d,hallHeight,z,.012)
    }
    for(const x of [...platforms,hallX+.77]){
      box(g,ochre,x,.012,s*23.7,.59,.013,.59)
      for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++)
        rod(g,ochre,x+i*.061,.016,s*23.7+j*.061,x+i*.061,.027,s*23.7+j*.061,.013)
    }
    for(const x of platforms){
      const z=s*(stairEnd+.33)
      for(let k=-3;k<=3;k++)box(g,ochre,x+k*.223,.01,z,.17,.012,.046)
    }
  }
}
