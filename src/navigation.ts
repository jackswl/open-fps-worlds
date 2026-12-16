import {hullRadius,nearStair,seam,type Block} from './layout.ts'

type Point={x:number,z:number,lower:boolean}
const size=.4, columns=51, rows=271, plane=columns*rows
const index=(x:number,z:number,lower:boolean)=>Math.round(x/size)+40+(Math.round(z/size)+135)*columns+(lower?plane:0)
const location=(i:number)=>({x:(i%columns-40)*size,z:(Math.floor(i%plane/columns)-135)*size,lower:i>=plane})
const deltas=[columns,-columns,1,-1,columns+1,columns-1,-columns+1,-columns-1]
export function crosses(x:number,z:number,oldZ:number){
  return nearStair(x)&&(Math.abs(z)>=seam)!==(Math.abs(oldZ)>=seam)
}

export function navigation(walls:Block[]){
  const open=new Uint8Array(2*plane)
  for(let i=0;i<open.length;i++){
    const {x,z,lower}=location(i)
    if(Math.abs(z)>=(lower?27.6:53.3)||x< -15.25||x>3.39)continue
    if(!lower&&nearStair(x)&&Math.abs(z)>=seam&&Math.abs(z)<19.72)continue
    if(lower&&nearStair(x)&&Math.abs(z)<seam&&Math.abs(z)>18.4)continue
    open[i]=1
  }
  for(const b of walls){
    if(b.rayOnly)continue
    const w=b.w+hullRadius+.025,d=b.d+hullRadius+.025
    const left=Math.max(-40,Math.ceil((b.x-w)/size)),right=Math.min(10,Math.floor((b.x+w)/size))
    const lo=Math.max(-135,Math.ceil((b.z-d)/size)),hi=Math.min(135,Math.floor((b.z+d)/size))
    for(let row=lo;row<=hi;row++){
      const offset=40+(row+135)*columns+(b.lower?plane:0)
      open.fill(0,offset+left,offset+right+1)
    }
  }
  const edges=new Int32Array(2*plane*8)
  const degree=new Uint8Array(2*plane)
  for(let i=0;i<open.length;i++){
    if(!open[i])continue
    const {x,z,lower}=location(i)
    for(const delta of deltas){
      let j=i+delta
      if(Math.abs(delta)===columns&&crosses(x,z+Math.sign(delta)*size,z))
        j+=lower?-plane:plane
      if(!open[j])continue
      if(Math.abs(delta)>1&&Math.abs(delta)!==columns){
        const step=Math.sign(delta)*columns
        if(!open[i+step]||!open[j-step])continue
      }
      edges[i*8+degree[i]++]=j
    }
  }
  const queue=new Int32Array(open.length),parent=new Int32Array(open.length)
  function snap(p:Point){
    const i=index(p.x,p.z,p.lower)
    if(open[i])return i
    let best=Infinity,at=-1
    for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
      const j=i+a*columns+b
      if(!open[j])continue
      const q=location(j),dist=(q.x-p.x)**2+(q.z-p.z)**2
      if(dist<best){at=j;best=dist}
    }
    return at
  }
  return (from:Point,to:Point)=>{
    const a=snap(from),b=snap(to),path:Point[]=[]
    if(a<0||b<0)return path
    parent.fill(-1)
    queue[0]=a;parent[a]=a
    let head=0,tail=1
    while(head<tail&&parent[b]===-1){
      const u=queue[head++]
      for(let k=0;k<degree[u];k++){
        const v=edges[u*8+k]
        if(parent[v]!==-1)continue
        queue[tail++]=v;parent[v]=u
      }
    }
    if(parent[b]!==-1){
      for(let i=b;i!==a;i=parent[i])path.push(location(i))
      path.reverse()
    }
    return path
  }
}
