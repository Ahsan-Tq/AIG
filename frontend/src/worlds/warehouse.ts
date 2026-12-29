import {build,link} from './builder.ts'
export function warehouse(){
  const {m,id,room,add,area,place,crew}=build(64,'road','Freight yard',['Delivery','Failure','Power outage'])
  const upper=build(64,'void','Outside',['Delivery','Failure','Power outage'])
  area(3,4,58,49,'stone','Distribution hall',2)
  for(const x of [5,24,43]){
    room('Storage '+x,x,6,16,12,'tile')
    for(const j of [2,5,10,13])add('crate',x+j,9,'Parts','Closed','Fittings')
    add('appliance',x+5,15,'Lift','Off')
  }
  for(let x=7;x<59;x+=6)for(let y=23;y<43;y++)if(y%6<4)add(y%4?'shelf':'crate',x,y,'Inventory',y%4?'Fixed':'Closed')
  for(const x of [5,13,48,55]){
    add('appliance',x,48,'Conveyor','Off')
    add('crate',x+1,48,'Outgoing goods','Closed','Manifest')
    add('lamp',x,44,'Work light')
  }
  area(21,46,23,15,'deck','Loading bay')
  for(const x of [21,40])add('car',x,44,'Forklift')
  for(const x of [22,42])for(const y of [48,50,52])add('table',x,y,'Pallets')
  for(let x=4;x<60;x++)if(x<20||x>44)m.tiles[id(x,52)].wall='x'
  for(let y=5;y<=52;y++)for(const x of [3,60])m.tiles[id(x,y)].wall='y'
  place('Receiving',30,49);place('Dispatch',40,49);place('Picking',28,33)
  m.spawn=id(31,45)
  m.eventSites.bag=[24,28,32,36,40].map(x=>id(x,55))
  crew('Worker',7,23,44,['Receiving','Picking','Dispatch'],'Sorting')
  upper.area(4,16,55,30,'deck','Mezzanine',7)
  upper.room('Supervisor office',8,18,19,14,'tile',false,7)
  upper.add('desk',18,24,'Dispatch desk','Tidy','Route sheet')
  upper.add('chair',18,25,'Task chair','Tucked')
  for(const x of [7,13,19,25,31,37,43,49,55])upper.add('lamp',x,44,'Safety light')
  upper.add('appliance',12,21,'Scanner','Off')
  for(const x of [33,39,46,52])for(let y=20;y<38;y+=3)upper.add('crate',x,y,'Stock','Closed')
  upper.place('Overlook',31,40);upper.m.spawn=id(31,40)
  upper.m.eventSites.bag=[id(23,37),id(14,36)]
  link(m,upper.m,id(34,43),id(31,38))
  return m
}
