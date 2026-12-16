import type {Group,Material} from 'three'
import {ball,box,rod,paint,label,random,slab} from './parts'
import {group,rect,txt,sheet,ink,mincho,white} from './stationArt'
import {drinksBay} from './stationDrinks'
import {hallBays,hallHeight} from './layout'

const black=paint(0x212122,.65,.21),iron=paint(0x727677,.47,.53)
const steel=paint(0xc5c9c3,.35,.57),ivory=paint(0xe0ddcd,.46,.13)
const walnut=paint(0x673d29,.66,.07),oak=paint(0xc38551,.43,.13)
const milk=paint(0xffecd2,.6,.1,1.45),tube=paint(0xe9fff9,.27,.08,2.4)
const red=paint(0xad2920,.39,.07),blue=paint(0x2b547d,.43,.18)
const sides=[-1,1]

function lockers(g:Group,number:number){
  const shell=paint(0x657f81,.5,.36)
  const door=paint(0xacc4bf,.43,.3)
  const light=paint(0x87ff9a,.4,.09,1.3)
  const fascia=label(864,76,c=>{
    rect(c,'#175776',0,0,864,76)
    txt(c,'コインロッカー',223,40,49,white)
    txt(c,'Coin Lockers',630,40,45,white)
    txt(c,'IC',811,41,43,'#9ffdb2')
  },.54)
  const stickers=label(256,94,c=>{
    rect(c,white,0,0,256,94)
    txt(c,'¥ 400',69,49,46)
    rect(c,'#15777c',143,0,113,94)
    txt(c,'IC',196,48,59,white)
  },.15)
  box(g,black,0,1.1,0,3.6,2.2,.66)
  box(g,shell,0,.085,.01,3.62,.14,.68)
  box(g,steel,0,2.09,.03,3.61,.26,.7)
  sheet(g,fascia,0,2.093,.383,3.51,.215)
  box(g,tube,0,1.962,.37,3.48,.015,.025)
  for(let i=-4;i<=4;i++){
    const x=i*.394
    if(!i){
      box(g,shell,0,1.04,.34,.382,1.8,.048)
      box(g,black,0,1.4,.372,.328,.33,.035)
      box(g,paint(0x55b1b9,.47,.2,.83),0,1.4,.393,.284,.24,.012)
      for(let j=0;j<3;j++)box(g,ivory,0,1.46-j*.06,.403,.22,.031,.01)
      box(g,black,0,1.01,.382,.286,.186,.05)
      box(g,light,0,1.026,.41,.18,.016,.007)
      box(g,black,0,.62,.371,.227,.096,.03)
      continue
    }
    const rows=Math.abs(i)>2?4:3,h=1.8/rows
    for(let j=0;j<rows;j++){
      const y=.15+(j+.5)*h
      box(g,(i+j+number)%5?door:ivory,x,y,.34,.384,h-.012,.037)
      const lock=group(g,x+.133,y,.362)
      box(lock,shell,0,0,0,.084,h-.025,.024)
      box(lock,black,0,0,.02,.058,.141,.026)
      box(lock,steel,0,.004,.036,.032,.091,.033)
      box(lock,(i+j)%3?light:red,0,.108,.017,.039,.019,.015)
      sheet(g,stickers,x-.099,y+h*.5-.055,.361,.139,.051)
      for(let k=0;k<3;k++)box(g,shell,x-.046,y-h*.5+.037+k*.013,.36,.122,.006,.004)
    }
  }
}

function counter(g:Group,warm:boolean){
  box(g,black,0,hallHeight/2,-.79,5.26,hallHeight,.21)
  box(g,black,0,.476,-.04,5.23,.952,1.59)
  box(g,warm?walnut:blue,0,.502,.757,5.14,.815,.062)
  for(let i=-20;i<=20;i++)
    box(g,warm?oak:iron,i*.125,.496,.794,warm?.072:.009,.814,.024)
  box(g,black,0,.093,.78,5.24,.16,.069)
  slab(g,warm?oak:steel,0,.97,.068,5.28,.087,1.64,.022)
  box(g,warm?milk:tube,0,.92,.816,5.05,.012,.016)
  for(const s of sides){
    box(g,warm?walnut:iron,s*2.56,1.39,.063,.128,2.78,1.62)
    box(g,black,s*2.47,1.693,.575,.049,1.405,.082)
  }
  box(g,black,0,2.75,0,5.28,.744,1.76)
  box(g,warm?walnut:steel,0,2.396,.03,5.41,.075,1.784)
  box(g,warm?milk:tube,0,2.347,.387,4.83,.043,.135)
  for(let i=0;i<9;i++)box(g,iron,0,3.19+i*.098,-.24,5.21,.042,.94,-.026)
  for(const x of [-2.51,-1.18,1.18,2.51])box(g,steel,x,3.568,.219,.043,.881,.05)
}

function noodleShop(g:Group,prints:Material[]){
  counter(g,true)
  const fascia=label(1536,192,c=>{
    rect(c,'#f6dba2',0,0,1536,192)
    for(let i=0;i<150;i++)rect(c,'#9a4e1511',0,i*1.32,1536,.65)
    txt(c,'自 家 製 麺',210,77,46,'#592e1d',700,mincho)
    txt(c,'KOENJI   RAMEN',210,134,25,'#592e1d')
    txt(c,'麺 処　杉 の 家',778,104,111,'#361d14',800,mincho)
    rect(c,'#ae2e14',1214,29,256,134,6)
    txt(c,'味 噌',1342,99,76,'#fff5d5',800,mincho)
  },.91)
  sheet(g,fascia,0,2.763,.885,5.11,.638)
  const menu=label(1200,308,c=>{
    rect(c,'#fff2d4',0,0,1200,308)
    ;['辛味噌','味噌','醤油','塩','味玉','焼豚','ご飯','餃子'].forEach((name,i)=>{
      const x=i*150
      rect(c,'#b5854a',x,0,4,308)
      for(const [j,letter] of [...name].entries())txt(c,letter,x+77,44+j*70,62,i?'#211916':'#ad230e',700,mincho)
      txt(c,['¥950','¥880','¥800','¥800','¥120','¥280','¥150','¥420'][i],x+74,268,38)
    })
  },.81)
  sheet(g,menu,-.24,1.835,-.659,3.3,.85)
  const drape=label(1080,216,c=>{
    rect(c,'#922413',0,0,1080,216)
    for(let i=0;i<1080;i+=3)rect(c,'#401f1938',i,0,1,216)
    ;[...'杉の家'].forEach((v,j)=>txt(c,v,180+360*j,108,150,'#fff1d2',700,mincho))
    for(const x of [360,720])rect(c,'#361415',x-5,16,10,200)
    rect(c,'#ffdcb2',0,193,1080,3)
  },.32)
  rod(g,oak,-2.4,2.308,.795,2.4,2.308,.795,.021)
  sheet(g,drape,.05,2.065,.797,2.48,.5)
  for(let i=-4;i<=4;i++)box(g,red,.05+.293*i,2.309,.801,.049,.09,.036)
  box(g,iron,1.998,1.65,.518,.729,1.329,.148)
  sheet(g,prints[1],1.998,1.649,.598,.681,.941)
  box(g,steel,0,1.314,-.462,4.91,.04,.444)
  for(let i=0;i<12;i++){
    const x=(i-5.5)*.245
    for(let j=0;j<(i%3)+1;j++)
      ball(g,ivory,x,1.384+j*.036,-.39,.11,.052,.106)
  }
  for(const x of [-1.37,-.44,.49,1.35]){
    rod(g,black,x,1.01,.544,x,1.149,.544,.056)
    for(let j=0;j<6;j++)
      rod(g,oak,x,1.13,.544,x-.045+j*.018,1.252+(j%3)*.013,.544+(j%2)*.02,.005,5)
    rod(g,red,x+.146,1.01,.544,x+.146,1.139,.544,.039)
    rod(g,black,x+.146,1.132,.544,x+.146,1.165,.544,.033)
  }
  const lamp=paint(0xf14312,.6,.01,1.4)
  for(const x of [-1.81,-2.22]){
    rod(g,black,x,2.33,.697,x,1.64,.697,.061)
    ball(g,lamp,x,1.937,.697,.16,.267,.16)
    for(let j=-5;j<=5;j++){
      const y=j*.045
      rod(g,red,x,1.937+y,.697,x,1.944+y,.697,.161*Math.sqrt(1-(y/.267)**2),16)
    }
  }
}

function kiosk(g:Group,prints:Material[]){
  counter(g,false)
  const sign=label(1536,192,c=>{
    rect(c,'#154469',0,0,1536,192)
    for(let i=0;i<3;i++)rect(c,['#f47c22','#ffc647','#36bfa7'][i],0,155+i*12,1536,12)
    txt(c,'KŌENJI   MART',496,84,111,white,900)
    txt(c,'駅 売 店',1225,82,84,white)
  },.78)
  sheet(g,sign,0,2.763,.885,5.11,.638)
  const palette=['#fcda59','#cf4631','#166e61','#2971a1','#e9f1e2','#b13e4c','#726294']
  const rand=random(78)
  const stock=label(1152,368,c=>{
    rect(c,'#372f2c',0,0,1152,368)
    for(let row=0;row<3;row++)for(let i=0;i<32;i++){
      const x=i*36,y=row*123+5+rand()*21
      rect(c,palette[Math.floor(rand()*7)],x+1,y,32,109+row*123-y,3)
      rect(c,'#fff9e5da',x+4,y+22,26,16)
      rect(c,'#0c1424b3',x+4,y+48,21,6)
      rect(c,white,x+1,row*123+109,34,13)
      rect(c,ink,x+10,row*123+114,16,3)
    }
  },.33)
  for(const s of sides){
    sheet(g,stock,s*1.12,1.634,-.629,2.19,1.194)
    for(let j=0;j<4;j++){
      const y=1.031+j*.4
      box(g,steel,s*1.12,y,-.543,2.22,.03,.21)
      box(g,tube,s*1.12,y,-.428,2.19,.015,.017)
    }
    for(const i of [-1,1])box(g,iron,s*1.12+i*1.09,1.641,-.484,.05,1.328,.31)
  }
  const tints=palette.map(v=>paint(v,.51,.05))
  for(const s of sides){
    for(let i=0;i<9;i++){
      const x=s*(.64+.206*i),h=.205+rand()*.099
      box(g,tints[Math.floor(rand()*7)],x,1.01+h/2,.632,.17,h,.1,-.16)
      sheet(g,prints[(i+(s>0?1:0))%3],x,1.014+h/2,.687,.158,.21,0,-.16)
    }
    box(g,iron,1.47*s,1.068,.741,1.888,.031,.019)
  }
  box(g,black,0,1.13,.546,.551,.259,.352)
  box(g,black,0,1.391,.59,.484,.31,.071,-.16)
  box(g,blue,0,1.411,.628,.442,.245,.012,-.16)
}

export function hallShops(parent:Group,prints:Material[]){
  for(const {kind,x,z,s} of hallBays){
    const g=group(parent,x,0,z,s<0?0:Math.PI)
    if(kind==='counter'){
      if(s<0)noodleShop(g,prints)
      else kiosk(g,prints)
    }else if(kind==='drinks')drinksBay(g)
    else lockers(g,s)
  }
}
