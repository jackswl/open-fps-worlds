import {mkdir,writeFile} from 'node:fs/promises'
import {wasm} from '../src/movement-wasm.ts'
const bytes=Buffer.from(wasm,'base64')
if(!WebAssembly.validate(bytes))throw Error('Invalid station movement module')
await mkdir('.cache/edge',{recursive:true})
await writeFile('.cache/edge/station.wasm',bytes)
