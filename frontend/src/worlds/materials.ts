import type {Pen} from '../sandbox/pixel.ts'
import type {Item} from './model.ts'

// Cap, sunlit face, shaded face, trim and panel height.
export const finishes:Record<string,[string,string,string,string,number]>={
  School:['#ffdfaf','#bf694c','#88423b','#447574',43],
}
export function detail(p:Pen,o:Item,theme:string,v:number,power:boolean){
  const {line,box,oval,poly}=p
  const k=o.type,n=o.name,ink='#233448',white='#f5f0dc'
  if(theme==='School'&&k==='locker'){
    const c=['#26617a','#397f89','#42758c','#326676'][v]
    poly(ink,-18,-48,3,-58,18,-51,18,-1,0,8,-18,0)
    poly(c,-17,-47,0,-39,0,6,-17,-1)
    poly('#89b7bb',-17,-48,2,-57,17,-50,0,-41)
    poly(o.state==='Open'?ink:'#447787',2,-39,16,-47,16,-2,2,6)
    for(let y=-39;y<-32;y+=3)line(ink,-14,y,-4,y+5)
    box(white,-12,-26,7,4);box(o.state==='Locked'?'#f77550':'#fbc45a',-5,-17,3,6)
    if(o.state==='Open')poly(c,16,-47,32,-39,32,5,16,-2)
    return true
  }
  return false
}
