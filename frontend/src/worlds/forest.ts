import {build} from './builder.ts'
import {random} from '../sandbox/pixel.ts'
export function forest(){
  const {m,id,add,place,crew}=build(96,'grass','Woodland',['Harvest','Approach'])
  const r=random(22)
  for(let y=0;y<96;y++)for(let x=0;x<96;x++){
    const t=m.tiles[id(x,y)]
    const river=Math.abs(x-46-Math.round(7*Math.sin(y/10)))<=2
    const brook=y<40&&Math.abs(x-46-Math.round(7*Math.sin(y/10))-Math.round((40-y)*.83))<=1
    const trail=[18,49,76].some(b=>Math.abs(y-b-Math.round(5*Math.sin(x/9)))<2)||Math.abs(x-23-Math.round(5*Math.cos(y/9)))<2||Math.abs(x-74)<2
    const clearing=[[27,50],[73,20],[75,75],[20,18]].some(([u,v])=>Math.hypot(u-x,v-y)<8)
    t.level=Math.round((4+2*Math.sin(x/7)+2*Math.cos(y/9))*Math.min(1,Math.abs(x-46)/16))
    if(river||brook){t.floor=trail?'deck':'water';t.zone=trail?'Timber bridge':'Stream';t.blocked=!trail;t.level=trail?1:0}
    else if(trail)t.floor='trail'
    else if(!clearing&&r()<.31)add(r()<.8?'tree':'bush',x,y,'Woodland grove')
  }
  for(const [name,x,y] of [['Fern hollow',27,50],['North glade',73,20],['Orchard',75,75],['West camp',20,18]] as const){
    place(name,x,y);add('resource',x+2,y,'Wild berries','Ripe');add('flowers',x-2,y,'Meadow')
  }
  for(const [x,y] of [[27,46],[73,24],[22,16],[75,72]]){
    add('bush',x,y,'Juniper')
    add('flowers',x+1,y,'Foxgloves')
    add('rock',x-1,y,'Mossy boulder')
  }
  for(const [x,y] of [[18,17],[19,15],[25,49],[30,51],[71,19],[76,78]])add('flowers',x,y,'Lupines')
  const crossing=m.tiles.findIndex((t,i)=>t.floor==='deck'&&i>96*40)
  m.places['Timber bridge']=crossing
  m.spawn=id(27,50)
  crew('Wildlife',5,22,51,Object.keys(m.places),'Foraging')
  return m
}
