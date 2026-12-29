import {build,link} from './builder.ts'
export function house(){
  const args=['Appliance cycle','Power outage'] as const
  const {m,area,place,add,id,room}=build(64,'grass','Front lawn',[...args])
  const top=build(64,'void','Outside',[...args])
  area(6,12,52,34,'wood','Living room',2)
  for(let x=6;x<58;x++)for(let y=12;y<46;y++){
    if(x===6||x===57||y===12||y===45){
      const t=m.tiles[id(x,y)]
      t.wall=x===6||x===57?'y':'x';t.exterior=true
    }
  }
  for(const y of [12,45]){
    delete m.tiles[id(35,y)].wall
    add('door',35,y,y===12?'Garden door':'Front door','Closed')
  }
  room('Kitchen',7,13,15,13,'tile')
  room('Bathroom',23,13,12,13,'tile')
  room('Garage',40,28,17,17,'stone',true)
  room('Dining room',37,13,19,13)
  area(42,45,10,19,'road','Driveway')
  area(8,1,48,10,'grass','Backyard',0)
  for(const x of [10,15,20,25,30,35,40,45,50]){
    add('tree',x,3,'Apple tree');add('flowers',x,7,'Garden');add('bush',x,8,'Rose')
    add('flowers',x,48,'Tulips')
  }
  for(const [name,x,y] of [['Garden',30,6],['Backyard',12,5],['Front lawn',25,54],['Driveway',46,58],['Living room',23,33]] as const)place(name,x,y)
  for(const [i,name] of ['Range','Dishwasher','Kettle','Refrigerator'].entries())add('appliance',9+i*3,15,name,'Off')
  for(const x of [8,11,14,17,20])add('counter',x,17,'Worktop')
  for(const x of [9,22,39,54])for(const y of [10,51])add('tree',x,y,'Maple')
  for(const x of [14,24,38])add('bench',x,5,'Garden bench')
  for(const x of [42,44])for(const y of [17,19])add('chair',x,y,'Dining chair','Tucked')
  for(const y of [29,32,35,38,41])add('shelf',8,y,'Bookshelf')
  for(const x of [11,24,38])for(const y of [27,43])add('plant',x,y,'Houseplant')
  area(13,32,9,6,'rug','Living room',2)
  area(25,38,5,4,'rug','Living room',2)
  for(const [x,y] of [[13,31],[21,31],[24,40],[29,40]])add('lamp',x,y,'Floor lamp')
  for(const [x,y] of [[12,36],[22,36],[25,30],[34,30],[28,43]])add('plant',x,y,'Parlor palm')
  for(let x=26;x<=32;x++)add(x%3===0?'cabinet':'shelf',x,29,'Wall unit',x%3===0?'Closed':'Fixed')
  add('switch',33,44,'Living room lights','On')
  for(const y of [32,35,38])add('plant',10,y,'Fiddle leaf fig')
  for(const x of [15,19])add('cabinet',x,31,'Media console','Closed','Records')
  add('lamp',18,34,'Table light')
  add('table',17,34,'Coffee table')
  add('book',20,32,'Album','Closed','Family photographs')
  add('desk',26,39,'Writing desk','Tidy','Stationery')
  add('chair',26,40,'Desk chair','Tucked')
  for(const x of [44,51])add('shelf',x,42,'Garage rack')
  delete m.tiles[id(47,44)].wall
  add('door',47,44,'Garage entrance','Closed')
  add('appliance',25,16,'Washer','Off');add('car',47,50,'Parked car')
  add('cabinet',43,33,'Tool chest','Closed');add('table',43,18,'Dining table')
  for(const x of [15,16,17,18,19])add('sofa',x,36,'Couch')
  add('appliance',17,31,'TV','Off')
  top.area(6,12,52,34,'wood','Upstairs',6)
  for(const [j,name] of ['Oak bedroom','Guest bedroom','Upper bathroom','Main bedroom'].entries()){
    const x=7+j*12
    top.room(name,x,13,12,18,j===2?'tile':'linoleum',false,6)
    top.add(j===2?'appliance':'bed',x+3,16,j===2?'Dryer':'Bed',j===2?'Off':'Unmade')
    if(j!==2)top.area(x+4,19,4,7,'rug',name,6)
    top.add('plant',x+2,26,'Fern')
    top.add('desk',x+8,23,'Vanity','Tidy','Mirror')
    top.add('chair',x+8,24,'Stool','Tucked')
    top.add('cabinet',x+8,17,'Linen closet','Closed')
  }
  for(const x of [9,16,23,40,47,54]){
    top.add('shelf',x,42,'Linen shelves')
    top.add('lamp',x,32,'Reading light')
  }
  top.place('Landing',29,36);top.m.spawn=id(29,36)
  m.spawn=id(23,33)
  link(m,top.m,id(30,34),id(30,34))
  return m
}
