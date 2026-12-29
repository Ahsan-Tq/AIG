import {build} from './builder.ts'
import {random} from '../sandbox/pixel.ts'
export function archipelago(){
  const {m,id,add,room,place}=build(128,'ocean','Open sea',['Drift'],['Clear','Storm','Rain'])
  const r=random(92)
  for(const cx of [31,97]){
    const name=cx===31?'West':'East'
    for(let y=0;y<128;y++)for(let x=0;x<128;x++){
      const d=Math.hypot((x-cx)/26,(y-64)/40)
      if(d>1+.04*Math.sin(y/4))continue
      const t=m.tiles[id(x,y)]
      t.zone=name+' island';t.floor=d>.82?'sand':'grass'
      t.level=Math.round((1-d)*6)
      if(Math.abs(y-64)>3&&Math.abs(y-51)>9&&r()<.08)add('palm',x,y,'Coconut palm')
    }
    room(name+' shelter',cx-6,46,13,12)
    add('bed',cx-3,49,'Cot','Unmade')
    add('well',cx+4,64,'Freshwater','Full')
    const d=cx===31?1:-1
    for(const offset of [12,17,21]){
      add('palm',cx+d*offset,62,'Coconut palm')
      add('flowers',cx+d*offset,65,'Beach lilies')
    }
    add('crate',cx+d*19,66,'Supply chest','Closed','Rope and canvas')
    add('bench',cx+d*16,65,'Driftwood')
    add('table',cx+3,49,'Chart table')
    add('cabinet',cx+4,53,'Locker','Closed','Charts')
    place(name+' beach',cx,64)
  }
  add('wreck',36,62,'Broken boat','Broken')
  place('Wreck',36,63)
  m.spawn=id(62,64)
  m.vehicle={kind:'Boat',cell:m.spawn,aboard:true,ports:[id(57,64),id(71,64)]}
  for(const [j,x] of [57,71].entries()){
    m.tiles[id(x,64)]={zone:'Dock',floor:'ocean',level:0}
    m.tiles[id(x+(j?-1:1),64)].floor='ocean'
    m.tiles[id(x+(j?1:-1),64)].floor='deck'
    place(j?'East dock':'West dock',x,64)
  }
  add('crate',64,60,'Flotsam','Closed','Rope')
  return m
}
