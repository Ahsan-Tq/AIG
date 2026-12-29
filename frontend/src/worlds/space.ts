import {build} from './builder.ts'
export function space(){
  const {m,id,room,area,place,add}=build(96,'void','Orbit',['Alarm','Failure','Power outage'],['Orbit','Eclipse'])
  area(6,40,40,11,'hall','Transfer corridor',2)
  const names=['Control room','Materials lab','Optics lab','Living quarters','Engineering','Docking bay']
  names.forEach((name,j)=>{
    const x=7+j%3*13,y=j<3?24:51
    room(name,x,y,12,16,'tile',j>=3)
    for(const a of [3,8])for(const b of [4,10]){
      if(j===3)add('bed',x+a,y+b,'Bunk','Unmade')
      else if(j===0)add('computer',x+a,y+b,'Navigation','Powered')
      else add('apparatus',x+a,y+b,'Module '+j,'Ready')
    }
  })
  for(const x of [8,15,21,28,34,41]){
    add('lamp',x,41,'Beacon')
    add('locker',x,49,'Suit locker','Closed','Suit and tether')
  }
  for(const x of [9,22,35])for(const y of [26,64]){
    add('cabinet',x,y,'Storage pod','Closed','Backup batteries')
    add('computer',x+5,y,'Diagnostics','Powered')
  }
  area(43,34,3,6,'hall','Skyway',2)
  area(46,34,20,3,'hall','Skyway',2)
  room('Observatory',65,31,9,10,'tile')
  delete m.tiles[id(65,35)].wall
  m.objects.delete(id(69,40));m.tiles[id(69,40)].wall='x'
  add('door',65,35,'Observatory hatch','Closed')
  add('apparatus',70,35,'Telescope','Ready')
  add('computer',67,33,'Star charts','Powered')
  for(const x of [49,55,61])add('lamp',x,34,'Guide light')
  m.spawn=id(41,45)
  place('Airlock',45,45);place('Observation orbit',74,44)
  m.vehicle={kind:'Shuttle',aboard:false,ports:[id(46,45)],cell:id(46,45)}
  m.gravity=id(82,44)
  add('singularity',82,44,'Black hole')
  for(let i=0;i<m.tiles.length;i++)if(Math.hypot(i%96-82,Math.floor(i/96)-44)<5)m.tiles[i].blocked=true
  for(const x of [57,64,73,86])for(const y of [28,60])add('rock',x,y,'Orbital debris')
  return m
}
