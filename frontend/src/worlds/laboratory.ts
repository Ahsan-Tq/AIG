import {build} from './builder.ts'
export function laboratory(){
  const {m,id,area,room,add,crew,place}=build(64,'grass','Campus',['Experiment','Failure','Power outage'])
  area(4,5,56,54,'hall','Concourse',2)
  area(29,0,6,64,'brick','Entry')
  const labs=['Chemistry','Physics','Computer laboratory','Research east','Control room','Research west','Storage','Instrumentation']
  labs.forEach((name,j)=>{
    const x=5+j%4*14,y=j<4?7:36
    room(name,x,y,13,20,j%2?'linoleum':'tile',j>=4)
    for(const a of [2,9])for(const b of [4,9,14]){
      if(j===6)add('crate',x+a,y+b,'Sample case','Closed','Sealed samples')
      else if(j===2||j===4)add('computer',x+a,y+b,'Terminal','Powered')
      else add('apparatus',x+a,y+b,['Spectrometer','Oscilloscope','Analyzer'][j%3],'Ready')
      add('table',x+a+1,y+b,'Lab bench')
    }
    if(j!==6){
      add('apparatus',x+5,y+6,'Manipulator','Ready')
      for(const b of [4,8,12])add('plant',x+1,y+b,'Culture tank')
      for(const b of [10,11,12,13,14])m.tiles[id(x+7,y+b)].wall='y'
    }
    add('cabinet',x+2,y+2,'Instruments','Closed','Probes')
  })
  for(const x of [6,14,22,40,48,56]){add('plant',x,28,'Fern');add('bench',x,34,'Seat')}
  place('Concourse',32,31)
  m.spawn=id(32,31)
  crew('Scientist',8,18,30,labs,'Experiments')
  for(const [j,person] of m.residents.entries()){
    if(j>=6){person.role='Technician';person.name='Technician '+(j-5)}
  }
  for(const x of [10,24,38,52]){
    add('chair',x,15,'Lab stool','Tucked')
    add('desk',x,14,'Research notes','Tidy','Lab journal')
    add('shelf',x+3,9,'Sample rack')
    add('plant',x,39,'Specimen')
  }
  return m
}
