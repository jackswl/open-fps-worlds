import {goal,type Match,type Player} from './sim.ts'
import './scoreboard.css'

export class ScoreKey{
  open=false
  private downAt:number|null=null
  press(time:number){
    this.open=!this.open
    this.downAt=this.open?time:null
  }
  release(time:number){
    if(this.downAt!==null&&time-this.downAt>=240)this.open=false
    this.downAt=null
  }
  reset(){this.open=false;this.downAt=null}
}

const teams=[1,0]
const title=['Blue','Red']
const rowOrder=(a:Player,b:Player)=>b.frags-a.frags||b.assists-a.assists||a.losses-b.losses||a.id-b.id
const metal=`<svg class="dies" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<defs>
  <linearGradient id="coin" x2=".4" y2="1">
    <stop stop-color="#fff8bc"/><stop offset=".24" stop-color="#e1a331"/>
    <stop offset=".42" stop-color="#ffea75"/><stop offset=".73" stop-color="#b27819"/><stop offset="1" stop-color="#ffda61"/>
  </linearGradient>
  <linearGradient id="silverStar" x2=".2" y2="1">
    <stop stop-color="white"/><stop offset=".48" stop-color="#d4dad9"/><stop offset=".51" stop-color="#737b7e"/><stop offset="1" stop-color="#d3d8d8"/>
  </linearGradient>
  <symbol id="team-medal" viewBox="0 0 44 44">
    <circle cx="22" cy="22" r="21" fill="url(#coin)" stroke="#674016"/>
    <circle cx="22" cy="22" r="17.8" fill="#302818" stroke="#ffed97"/>
    <circle cx="22" cy="22" r="15.8" fill="none" stroke="#c59439" stroke-width="1.4" stroke-dasharray="1 2"/>
    <path d="M9 28Q14 37 22 37Q30 37 35 28L29 32L26 32L22 35L18 32L15 32Z" fill="url(#coin)"/>
  </symbol>
  <symbol id="team0" viewBox="0 0 44 44">
    <use href="#team-medal"/><path d="M7 19L22 8L37 19L27 16L33 23L25 20L29 28L22 23L15 30L19 20L11 24L17 16Z" fill="url(#coin)"/>
    <path d="M22 10L22 22L14 19L19 16L14 17Z" fill="#ffed9a" opacity=".63"/>
  </symbol>
  <symbol id="team1" viewBox="0 0 44 44">
    <use href="#team-medal"/><path d="M8 15L20 16L30 8L27 15L36 18L29 21L26 31L22 23L12 30L16 21L9 20L19 19Z" fill="url(#coin)"/>
    <path d="M20 16L30 8L25 17L18 19L12 30L22 21L32 18Z" fill="#ffffa9" opacity=".67"/>
  </symbol>
  <symbol id="rank-star" viewBox="0 0 32 32">
    <path d="M16 1L20 11L31 12L22 19L25 30L16 24L7 30L10 19L1 12L12 11Z" stroke="#27200e" stroke-width=".7"/>
    <path fill="#fff" opacity=".55" d="M16 1L16 17L12 11L1 12L10 19L16 17L7 30L16 24L16 17L25 30L22 19L16 17L31 12L20 11Z"/>
  </symbol>
</defs></svg>`

function emblem(team:number){
  return '<svg viewBox="0 0 44 44" aria-hidden="true"><use href="#team'+team+'"/></svg>'
}
function badge(position:number){
  const n=position+1
  return '<svg viewBox="0 0 32 32" aria-hidden="true" fill="url(#'+(n===1?'coin':'silverStar')+')"><use href="#rank-star"/></svg><b>'+n+'</b>'
}
function ping(p:Player,online:boolean,me:boolean){
  if(!online)return me?'Local':'Bot'
  if(p.left||p.ping<0)return '—'
  const bars=1+[200,135,85,50].filter(limit=>p.ping<=limit).length
  return '<span class="signal" aria-label="'+p.ping+' milliseconds" style="--level:'+bars*20+'%;--bars:'+
    (bars>3?'#58e36c':bars>1?'#ffd05b':'#ff693e')+'"></span>'
}
function teamTable(team:number){
  return `<div class="squad" data-team="${team}">
    <h3>${title[team]} Team</h3>
    <table aria-label="${title[team]} team">
      <colgroup><col class="mark"><col class="place"><col><col class="state"><col class="k"><col class="a"><col class="d"><col class="ping"></colgroup>
      <thead><tr><th>Mark</th><th>Rank</th><th>Name</th><th>Status</th><th>Kill</th><th>Assist</th><th>Death</th><th>Ping</th></tr></thead>
      <tbody></tbody>
    </table>
    <div class="squad-foot">Players alive <strong></strong></div>
  </div>`
}

export class Scoreboard{
  key=new ScoreKey()
  private root:HTMLElement
  private last=''
  constructor(root:HTMLElement){
    this.root=root
    root.innerHTML=metal+`<div class="score-cap">
      <div class="totals" data-total="1"></div>
      <div class="match-title"><span></span></div>
      <div class="totals" data-total="0"></div>
      <div class="match-line"></div>
    </div><div class="rosters">${teams.map(teamTable).join('')}</div>`
  }
  clear(){this.root.hidden=true;this.key.reset();this.last=''}
  render(m:Match,me:Player,clock:string){
    this.root.hidden=!this.key.open
    if(!this.key.open)return
    const revision=[me.id,m.elimination,!!m.party,clock,...m.scores,...m.players.map(p=>
      [p.id,p.name,p.frags,p.assists,p.losses,p.ping,p.left,!!p.dead].join('/'))].join('|')
    if(this.last===revision)return
    this.last=revision
    this.root.querySelector('.match-title span')!.textContent=m.elimination?'Elimination':'Team Deathmatch'
    const size=m.players.length/2
    this.root.querySelector('.match-line')!.textContent='Kōenji Station     /     '+size+' vs '+size+'     /     '+(m.elimination?'One life':'First to '+goal)+'     /     '+clock
    for(const team of teams){
      const players=m.players.filter(p=>p.team===team).sort(rowOrder)
      const total=(key:'frags'|'losses')=>players.reduce((sum,p)=>sum+p[key],0)
      this.root.querySelector('[data-total="'+team+'"]')!.innerHTML=
        '<div>SCORE &nbsp; '+m.scores[team]+'</div><div>Kill/Death &nbsp; '+total('frags')+' / '+total('losses')+'</div>'
      const side=this.root.querySelector('.squad[data-team="'+team+'"]')!
      const rows=side.querySelector('tbody')!
      if(rows.rows.length!==players.length){
        rows.replaceChildren()
        for(const p of players){
          const row=rows.insertRow()
          for(let i=0;i<8;i++)row.insertCell()
          row.cells[0].innerHTML=emblem(p.team)
          row.cells[1].innerHTML=badge(row.sectionRowIndex)
        }
      }
      for(const [i,p] of players.entries()){
        const row=rows.rows[i],cells=row.cells
        row.classList.toggle('self',p===me)
        row.classList.toggle('down',!!p.dead)
        row.dataset.id=String(p.id)
        cells[2].textContent=p.name
        cells[2].setAttribute('aria-label',p.name+(p===me?' (you)':''))
        cells[3].textContent=p.left?'Left':p.ping===-2?'Offline':p.dead?(m.elimination?'Out':'Respawn'):'Alive'
        cells[4].textContent=String(p.frags)
        cells[5].textContent=String(p.assists)
        cells[6].textContent=String(p.losses)
        cells[7].innerHTML=ping(p,!!m.party,p===me)
      }
      side.querySelector('strong')!.textContent=players.filter(p=>!p.dead).length+' / '+size
    }
  }
}
