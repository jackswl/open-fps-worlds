import {rooms} from './server/node.mjs'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFile} from 'node:child_process'

const port=Number(process.env.PORT || 5327)
const home='http://127.0.0.1:'+port+'/'
const root=fileURLToPath(new URL('./dist/',import.meta.url))
const types={'.wasm':'application/wasm','.phy':'application/octet-stream','.wav':'audio/wav','.json':'application/json','.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.ktx2':'image/ktx2','.svg':'image/svg+xml'}
function launch(){
  console.log('Open FPS Worlds · Kōenji is ready at '+home)
  if(process.argv.includes('--open')&&process.platform==='darwin'){
    execFile('/usr/bin/open',['-a','Google Chrome',home],error=>{
      if(error)execFile('/usr/bin/open',[home])
    })
  }
}
const http=createServer(async(req,res)=>{
  try{
    const path=new URL(req.url,home).pathname
    const file=path==='/'?'index.html':path.slice(1)
    if(!/^[a-z0-9][a-z0-9_./-]*$/i.test(file)||file.includes('..'))throw Error()
    const data=await readFile(root+file)
    res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream',
      'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','X-Open-FPS-Worlds':'ready'})
    res.end(data)
  }catch{res.writeHead(404);res.end('File unavailable')}
})
http.on('error',async err=>{
  if(err.code==='EADDRINUSE'){
    const response=await fetch(home).catch(()=>null)
    if(response?.headers.get('x-open-fps-worlds')==='ready'){launch();return}
  }
  console.error(err.message)
  process.exitCode=1
})
rooms(http)
http.listen(port,process.env.HOST || '127.0.0.1',launch)
