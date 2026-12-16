import {knifeCycle,loadout} from './loadout.ts'

export const unit = 1/40
export const walkScale = .52, duckScale = .34
export const jumpSpeed = 301.993377 * unit
export const clamp = (v:number, lo:number, hi:number) => Math.max(lo, Math.min(hi, v))

export type Slot=keyof typeof loadout|'knife'
export const equipment={primary:'Rifle',secondary:'Desert Eagle',knife:'Knife'}
export const profile = {
  ...loadout.primary, speed: 230 * unit, resupply: 4, rangeModifier: .98,
  stand: .004, duck: .0025, moving: .057, airborne: .021, jump: .109,
  landing: .00012, fire: .009, spread: .0018,
  recovery: .32, crouchRecovery: .24, sustainedRecovery: .48,
  seed: 26, angleVariation: 65, impulse: 17, impulseVariation: 4
}

export const weapons = {
  primary:profile,
  knife:{...profile,damage:50,clip:0,reserve:0,stand:0,spread:0,cycle:knifeCycle,draw:.44,impulse:0,rangeModifier:1},
  secondary:{...profile, ...loadout.secondary, seed:87, angleVariation:41, impulse:39,
    spread:.001, moving:.036, fire:.019, recovery:.42, crouchRecovery:.32, sustainedRecovery:.56}
}
const rad = Math.PI / 180
const mix = (a:number,b:number,t:number) => a+(b-a)*t

function recoilPattern(profile:typeof weapons.primary) {
  let seed = profile.seed, angle = 0, strength = 0
  function vary(amount:number) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return (seed / 2147483648 - 1) * amount
  }
  return Array.from({length:64}, (_,i) => {
    const weight = i === 0 ? 1 : .55
    angle = mix(angle, vary(profile.angleVariation) * rad, weight)
    strength = mix(strength, (profile.impulse + vary(profile.impulseVariation)) * rad, weight)
    strength *= mix(.75, 1, Math.min(i / 4, 1))
    return {yaw:-Math.sin(angle)*strength, pitch:Math.cos(angle)*strength}
  })
}
const patterns = {primary:recoilPattern(weapons.primary),secondary:recoilPattern(weapons.secondary)}

export function handling() {
  return {
    yaw:0, pitch:0, vyaw:0, vpitch:0, viewYaw:0, viewPitch:0,
    penalty:profile.stand, index:0, sinceShot:Infinity
  }
}
type Handling = ReturnType<typeof handling>
type Shooter = {
  slot:Slot, aim:Handling, vx:number, vy:number, vz:number, y:number, duck:number, walking:boolean,
  yaw:number, pitch:number
}

export function recover(p:Shooter, dt:number) {
  const h = p.aim, profile = weapons[p.slot]
  h.sinceShot += dt
  if(h.sinceShot > profile.cycle*1.1) h.index *= 10 ** (-2*dt)
  const floor = p.y > 0 ? profile.stand + profile.airborne : mix(profile.stand,profile.duck,p.duck)
  const recovery = p.y > 0 ? 4*profile.crouchRecovery :
    mix(mix(profile.recovery,profile.crouchRecovery,p.duck),profile.sustainedRecovery,clamp((h.index-3)/6,0,1))
  h.penalty = floor + Math.max(0,h.penalty-floor) * 10 ** (-dt/recovery)

  const length = Math.hypot(h.pitch,h.yaw)
  const keep = length ? Math.max(0, Math.exp(-8*dt) - 18*rad*dt/length) : 0
  const drag = Math.exp(-4.5*dt), travel = dt*(1+drag)*.5
  h.pitch = h.pitch*keep + h.vpitch*travel
  h.yaw = h.yaw*keep + h.vyaw*travel
  h.vpitch *= drag
  h.vyaw *= drag
  const fade = Math.exp(-18*dt)
  h.viewPitch *= fade
  h.viewYaw *= fade
}

export function kick(h:Handling, slot:Slot='primary') {
  if(slot==='knife'){h.sinceShot=0;return}
  const pattern=patterns[slot], profile=weapons[slot]
  const impulse = pattern[Math.floor(h.index)%pattern.length]
  h.vpitch += impulse.pitch
  h.vyaw += impulse.yaw
  h.viewPitch += .055*impulse.pitch
  h.viewYaw += .055*impulse.yaw
  h.index++
  h.penalty += profile.fire
  h.sinceShot = 0
}

export function inaccuracy(p:Shooter) {
  if(p.slot==='knife')return 0
  const profile = weapons[p.slot]
  const speed = Math.hypot(p.vx,p.vz) / profile.speed
  const moving = clamp((speed-duckScale)/(.95-duckScale),0,1)
  const vertical = clamp((Math.sqrt(Math.abs(p.vy)/jumpSpeed)-.25)/.75,0,2)
  return p.aim.penalty + profile.moving*(p.walking ? moving : moving**.25) + profile.jump*vertical
}

export function viewAngles(p:Shooter) {
  return {yaw:p.yaw+p.aim.yaw+p.aim.viewYaw, pitch:p.pitch+p.aim.pitch+p.aim.viewPitch}
}

export function shotDirection(p:Shooter, random:()=>number) {
  const yaw = p.yaw+2*p.aim.yaw, pitch = p.pitch+2*p.aim.pitch
  const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch)
  const radius = random()*inaccuracy(p), angle = random()*2*Math.PI
  const spread = random()*weapons[p.slot].spread, phase = random()*2*Math.PI
  const x = radius*Math.cos(angle) + spread*Math.cos(phase)
  const y = radius*Math.sin(angle) + spread*Math.sin(phase)
  const norm = Math.hypot(1,x,y)
  return {a:(x*cy-(cp-y*sp)*sy)/norm, b:(sp+y*cp)/norm, c:(-x*sy-(cp-y*sp)*cy)/norm}
}
