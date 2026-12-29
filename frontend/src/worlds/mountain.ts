import {build,link} from './builder.ts'
import {random} from '../sandbox/pixel.ts'
export function mountain(){
  const {m,id,add,place}=build(96,'stone','Ridge',['Rockfall'],['Clear','Fog','Storm'])
  const r=random(5)
  for(let y=0;y<96;y++)for(let x=0;x<96;x++){
    const t=m.tiles[id(x,y)],d=Math.hypot(x-48,y-36)
    t.level=Math.max(0,13-Math.floor(d/4))
    if(t.level>10)t.floor='snow'
    const river=Math.abs(x-50-Math.round(4*Math.sin(y/8)))<2
    const trail=Math.abs(x-32-Math.round(9*Math.cos(y/7)))<3||[24,54,77].some(j=>Math.abs(y-j)<2)
    if(river){t.floor=trail?'deck':'water';t.blocked=!trail}
    else if(trail)t.floor='trail'
    else if(x<22&&y>28&&y<52){t.level+=5;t.blocked=true}
    else if(r()<.08&&x%5!==0)add(y>60?'tree':'rock',x,y,'Outcrop')
  }
  for(const x of [48,49,50])add('cascade',x,50,'Falls')
  for(const y of [48,52,55])for(const x of [27,31]){
    if(!m.objects.has(id(x,y)))add('rock',x,y,'Cave arch')
  }
  place('Base',30,77);place('Summit',45,24);place('Falls',55,54);place('Cave mouth',30,54)
  m.spawn=id(30,77)
  m.eventSites.barrier=[id(31,77),id(34,54),id(43,24)]
  add('resource',35,24,'Quartz','Exposed')
  const cave=build(96,'void','Underground',['Rockfall'],['Still','Mist'])
  cave.area(14,25,25,25,'stone','Lower cavern')
  cave.area(36,38,34,5,'deck','Gallery')
  cave.area(62,29,20,30,'stone','Crystal chamber')
  cave.place('Cavern',26,36);cave.place('Crystal chamber',73,44)
  for(const x of [17,23,31,64,70,78]){cave.add('rock',x,30,'Stalagmite');cave.add('resource',x,34,'Crystal','Exposed')}
  cave.m.eventSites.barrier=[id(50,40)];cave.m.spawn=id(26,36)
  link(cave.m,m,id(24,36),id(29,54))
  m.objects.get(m.stairs!.cell)!.name='Enter cave'
  cave.m.objects.get(cave.m.stairs!.cell)!.name='Exit cave'
  for(const x of [16,22,28,34,63,69,75,80])for(const y of [32,47]){
    cave.add('rock',x,y,'Basalt')
    cave.add('resource',x+1,y,'Crystal','Exposed')
  }
  return m
}
