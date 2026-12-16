import { Vector4 } from 'three'
import { renderGroup, uniform } from 'three/tsl'
import { trainSpeed } from './daylight'

export const reveal = 2.05, collapse = 12.25
export const transit = {
  field: uniform(new Vector4(-1,0,0,0)).setGroup(renderGroup),
  velocity: uniform(trainSpeed), running: true, railSeconds: 0,
  advance(dt:number){ this.railSeconds += dt }
}
