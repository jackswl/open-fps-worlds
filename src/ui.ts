export class StartupError extends Error {
  constructor(readonly reason:string,detail='',cause?:unknown){super(detail||reason,{cause})}
}
export function stationUI(){
  const fill=document.querySelector<HTMLElement>('#loadbar')!
  const status=document.querySelector<HTMLElement>('#status')!
  return {
    progress(p:number) {fill.style.width=p+'%'; status.textContent='Preparing station   '+Math.round(p)+'%'},
    ready() { document.body.classList.add('ready') },
    fail(e:unknown){
      document.body.dataset.mode='failed'
      status.textContent=e instanceof StartupError && e.reason==='webgpu'
       ? 'WebGPU unavailable. Open in Chrome with hardware acceleration enabled.'
       : 'Station unavailable. Reload to try again. '+String(e)
      document.querySelector('#retry')?.removeAttribute('hidden')
    }
  }
}
