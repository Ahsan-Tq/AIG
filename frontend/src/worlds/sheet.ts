import {frames} from './frames.ts'
import {surface} from '../sandbox/pixel.ts'
import type {Item} from './model.ts'

const index=new Map(frames.map((key,i)=>[key,i]))
const crops=new Map<string,HTMLCanvasElement>()
let source:CanvasImageSource|undefined
export function installSheet(image:CanvasImageSource){
  source=image
  crops.clear()
}
export function crop(theme:string,asset:string,v=0){
  if(!source)return
  const key=theme+'/'+asset
  for(const name of [key+v,key]){
    const i=index.get(name)
    if(i===undefined)continue
    if(!crops.has(name)){
      const ctx=surface(144,192)
      ctx.drawImage(source,i%16*144,Math.floor(i/16)*192,144,192,0,0,144,192)
      crops.set(name,ctx.canvas)
    }
    return crops.get(name)
  }
}
export function objectFrame(theme:string,o:Item,v:number){
  return crop(theme,o.name+o.state,v)??crop(theme,o.name,v)??crop(theme,o.type+o.state,v)??crop(theme,o.type,v)
}
