import {build,link} from './builder.ts'
import {random} from '../sandbox/pixel.ts'
export function mountain(){
  const {m,id,add,place}=build(96,'stone','Ridge',['Rockfall'],['Clear','Fog','Snow','Storm'])
  const r=random(5)
  for(let y=0;y<96;y++)for(let x=0;x<96;x++){
    const t=m.tiles[id(x,y)],d=Math.hypot(x-48,y-36)
    t.level=Math.max(0,13-Math.floor(d/4))
    const peak=Math.min(Math.hypot(x-40,y-36),Math.hypot(x-59,y-42))
    t.level+=Math.max(0,Math.round(8-peak))
    if(t.level>10)t.floor='snow'
    const river=Math.abs(x-50-Math.round(4*Math.sin(y/8)))<2
    const trail=Math.abs(x-32-Math.round(9*Math.cos(y/7)))<3||[24,54,77].some(j=>Math.abs(y-j)<2)
    if(river){t.floor=trail?'deck':'water';t.blocked=!trail}
    else if(trail)t.floor='trail'
    else if(x<22&&y>28&&y<52){t.level+=5;t.blocked=true}
    else if(peak<2||peak<7&&x%3===0&&y%3===0)add('rock',x,y,'Crag')
    else if(r()<.08&&x%5!==0)add(y>60?'tree':'rock',x,y,'Outcrop')
  }
  for(let y=45;y<52;y++)for(let x=45;x<55;x++)m.tiles[id(x,y)].level+=Math.max(0,3-Math.abs(y-48))
  for(const x of [48,49,50])add('cascade',x,50,'Falls')
  for(const y of [48,52,55])for(const x of [27,31]){
    if(!m.objects.has(id(x,y)))add('rock',x,y,'Cave arch')
  }
  place('Base',30,77);place('Summit',45,24);place('Falls',55,54);place('Cave mouth',30,54)
  m.spawn=id(30,77)
  m.eventSites.barrier=[id(31,77),id(34,54),id(43,24)]
  add('resource',35,24,'Quartz','Exposed')
  const cave=build(96,'void','Underground',['Rockfall'],['Still','Mist'])
  cave.area(14,25,25,25,'cavern','Lower cavern')
  cave.area(36,38,34,5,'deck','Gallery')
  cave.area(62,29,20,30,'cavern','Crystal chamber')
  // Irregular chamber rims with a clear east-west gallery and dry landings.
  for(let y=25;y<=58;y++)for(let x=14;x<=81;x++){
    const i=id(x,y),t=cave.m.tiles[i]
    if(t.floor!=='cavern')continue
    const east=x>50
    const d=Math.hypot((x-(east?72:26))/(east?10:12),(y-(east?43:37))/(east?15:12))
    if(d>1.1&&Math.abs(y-40)>2){t.floor='void';continue}
    t.level=1+Math.floor(Math.max(0,d-.55)*5)
    if(d>.88&&Math.abs(y-40)>2&&r()<.62)cave.add('rock',x,y,'Basalt')
    if(Math.hypot(x-29,y-41)<3){t.floor='water';t.blocked=true;t.level=0}
  }
  cave.place('Cavern',26,36);cave.place('Crystal chamber',73,44)
  cave.m.eventSites.barrier=[id(50,40)];cave.m.spawn=id(26,36)
  link(cave.m,m,id(24,36),id(29,54))
  m.objects.get(m.stairs!.cell)!.name='Enter cave'
  cave.m.objects.get(cave.m.stairs!.cell)!.name='Exit cave'
  for(const [x,y] of [[20,33],[24,31],[32,37],[19,42],[27,45],[29,34],[68,41],[74,36],[73,51],[77,44]]){
    cave.add('rock',x-1,y,'Stalagmite')
    cave.add('resource',x,y,'Crystal','Exposed')
  }
  return m
}
