import {rooms} from './server/node.mjs'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  plugins:[{name:'station-rooms',configureServer(server){if(server.httpServer)rooms(server.httpServer,true)}}],
  resolve:{
    alias:[{find:/^three$/,replacement:'three/webgpu'}]
  },
  build:{
    rolldownOptions:{
      output:{
        codeSplitting:{
          groups:[
            {name:'bullet',test:/ammojs3/,priority:4},
            {name:'three-core',test:/three\.core\.js$/,priority:3},
            {name:'three-tsl',test:/three\.tsl\.js$/,priority:2},
            {name:'three-renderer',test:/three\.(?:webgpu|module)\.js$/,priority:1}
          ]
        }
      }
    }
  }
})
