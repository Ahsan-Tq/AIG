import {build} from './builder.ts'
import {random} from '../sandbox/pixel.ts'
export function desert(){
  const {m,add,id,place,room,area}=build(128,'sand','Dunes',['Sandstorm'],['Clear','Sandstorm','Haze'])
  const r=random(73)
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    m.tiles[id(x,y)].level=Math.round(4+3*Math.sin(x/6+Math.cos(y/9))+Math.cos(y/5))
    if(Math.max(Math.abs(x-64),Math.abs(y-64))>30&&r()<.008)add(r()<.5?'rock':'bush',x,y,'Scrub')
  }
  area(37,38,55,52,'sand','Bazaar',2)
  for(const x of [42,55,68,81])for(const y of [42,56,72]){
    if(y===56&&(x===55||x===68))continue
    const w=9+(x+y)%3,h=10+(x+2*y)%4
    room('House '+x+'-'+y,x,y,w,h,'court',y===72)
    if(w===11)for(let j=1;j<4;j++)m.tiles[id(x+4,y+j)].wall='y'
    if(h===12||h===13)add('plant',x+2,y+h-2,'Courtyard aloe')
    if(w===10)add('shelf',x+1,y+4,'Spice shelves')
    for(let a=x;a<x+w;a++)for(let b=y;b<y+h;b++)m.tiles[id(a,b)].exterior=true
    add('cabinet',x+2,y+3,'Pottery','Closed','Clay bowls')
    add('table',x+3,y+6,'Low table')
    add('lamp',x+2,y+7,'Oil lamp')
    add('bed',x+7,y+3,'Sleeping mat','Unmade')
  }
  for(let y=40;y<88;y++){
    const x=66+Math.round(Math.sin(y/6)*1.5)
    for(let j=-1;j<=0;j++)if(m.tiles[id(x+j,y)].zone==='Bazaar')m.tiles[id(x+j,y)].floor='trail'
  }
  for(const x of [56,61,69,74])for(const y of [57,69])add('palm',x,y,'Date palm')
  area(62,62,5,5,'court','Square',2)
  for(const x of [58,70])for(const y of [60,66]){
    add('crate',x,y,'Dates','Closed','Dried dates')
    add('counter',x+1,y,'Market stall')
    add('lamp',x-1,y,'Oil lamp')
  }
  add('well',64,64,'Village well','Full')
  m.spawn=id(65,66)
  place('Square',65,66);place('North dunes',64,24);place('South dunes',64,106)
  return m
}
