import {build} from './builder.ts'
export function city(){
  const {m,add,id,room,area,place,crew}=build(96,'grass','Park',['Traffic','Approach','Power outage'])
  area(0,39,96,18,'court','Sidewalk')
  area(0,44,96,8,'road','Boulevard',0)
  area(38,0,17,44,'court','Promenade')
  area(42,0,8,44,'road','Avenue',0)
  room('Civic hall',6,7,31,32,'tile')
  room('Market',56,7,33,32,'wood')
  for(const x of [10,17,25,31,60,67,77,83])for(const y of [13,20,28,34]){
    add(x<40?'desk':'shelf',x,y,x<40?'Office desk':'Goods',x<40?'Tidy':'Stocked')
    add(x<40?'chair':'crate',x+1,y,'Stock',x<40?'Tucked':'Closed')
  }
  area(6,57,82,29,'stone','Parking')
  room('Gas station',57,68,23,14,'tile',true)
  for(const x of [59,62,65,72,75,77]){
    add('shelf',x,79,'Stock')
    add('counter',x,73,'Checkout')
  }
  add('computer',61,72,'Register','Powered')
  for(const x of [9,16,25,32,61,69,76,83]){
    add('plant',x,10,'Fern');add('bench',x,31,'Seat')
  }
  for(const x of [58,64,70,76]){
    add('sign',x,62,'Service canopy')
    add('lamp',x+1,65,'Forecourt light')
  }
  for(const x of [40,52])add('sign',x,43,'Traffic signal')
  for(const x of [16,26,66,78])for(let y=10;y<=30;y++)if(y%8>2&&!m.objects.has(id(x,y)))m.tiles[id(x,y)].wall='y'
  for(const x of [12,32,60,80])add('tree',x,40,'Street maple')
  for(const x of [58,64,70,76])add('pump',x,61,'Fuel pump','Off')
  for(const x of [10,15,20,30,35])for(const y of [62,74])add('car',x,y,'Parked car')
  for(let x=5;x<96;x+=9){add('tree',x,55,'Plane tree');add('lamp',x,42,'Street light');add('bench',x,53,'Seat')}
  place('Promenade',39,40);place('Plaza',51,40);place('Parking',25,63);place('Fuel court',67,59)
  m.spawn=id(51,40)
  m.traffic=[]
  for(const y of [46,50])for(const x of [4,32,63,88]){
    m.traffic.push(id(x,y));add('car',x,y,'Traffic')
  }
  crew('Pedestrian',10,26,40,Object.keys(m.places),'Shopping')
  return m
}
