import {cars,nearStair,stairEnd,stairStart,hallY,onTrain,trainX} from './layout'
import type {Player} from './sim'

export function area(p:Player){
  if(p.floor<0&&p.floor>hallY&&nearStair(p.x)&&Math.abs(p.z)>=stairStart&&Math.abs(p.z)<=stairEnd)return 'Stairs'
  if(p.lower)return 'Ticket hall'
  if(onTrain(p.x))return 'Car '+(1+cars.findIndex(z=>Math.abs(z-p.z)<=10))
  return p.x<trainX?'Local  ·  1–2':'Rapid  ·  3–4'
}
