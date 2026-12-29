import type {Pen} from '../sandbox/pixel.ts'
import type {Item} from './model.ts'

// Cap, sunlit face, shaded face, trim and panel height.
export const finishes:Record<string,[string,string,string,string,number]>={
  Laboratory:['#e2f5fa','#80b6c5','#497387','#24687a',47],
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
  if(theme==='Laboratory'){
    if(n==='Manipulator'){
      oval(ink,0,0,19,9);oval('#95afbb',0,-5,17,8)
      for(const [x,y,a,b] of [[0,-8,-9,-40],[-9,-40,15,-55],[15,-55,22,-36]]){
        line(ink,x,y,a,b,11);line('#ffae3a',x,y,a,b,7);oval(ink,x,y,6,6);oval(white,x,y,3,3)
      }
      for(const d of [-1,1])line(ink,22,-37,22+d*5,-28,3)
      box(o.state==='Broken'?'#f55':'#94ffbd',-4,-9,9,3)
      return true
    }
    if(n==='Culture tank'){
      oval(ink,0,0,16,7);box('#22647c',-15,-42,30,42)
      box('#58cbd0',-11,-41,19,41);oval('#2e786c',0,-21,7,12)
      for(let j=0;j<7;j++)oval('#a9ff99',j%3*4-5,-10-j*3,3,3)
      box('#ddffff',-11,-38,2,31);oval(ink,0,-43,15,7);oval('#bcced6',0,-46,13,5)
      return true
    }
  }
  return false
}
