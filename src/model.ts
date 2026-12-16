import * as T from 'three'
import {parkedTrain} from './train'
import {concourse} from './concourse'
import { buildCanopy, opposite } from './canopy'
import { buildDeck } from './deck'
import { buildStation } from './station'
import { buildRails } from './rails'
import { buildCity } from './city'
import { yieldPage } from './startup'

export async function buildModel() {
  const raw=new T.Group()
  const local=opposite(raw)
  await yieldPage()
  buildDeck(raw)
  buildCanopy(raw)
  await yieldPage()
  buildRails(raw)
  await yieldPage()
  parkedTrain(raw)
  await yieldPage()
  await buildCity(raw)
  const prints=await buildStation(raw,local)
  concourse(raw,prints)
  return raw
}
