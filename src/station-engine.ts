import {wasm} from './movement-wasm.ts'

const bytes=Uint8Array.from(atob(wasm),c=>c.charCodeAt(0))
export const stationModule=new WebAssembly.Module(bytes)
