import {N,at,item,walker,type Floor,type Kind,type MapData,type Tile,type WorldDefinition} from './model.ts'

// Authored floor plan. The seed affects the school day, never the architecture.
export const rooms=[
  ['Classroom 1A',8,9,'wood'],['Classroom 1B',19,9,'wood'],
  ['Library',34,9,'wood'],['Computer lab',45,9,'tile'],
  ['Classroom 2A',8,27,'wood'],['Classroom 2B',19,27,'wood'],
  ['Staff room',34,27,'linoleum'],['Cafeteria',45,27,'tile']
] as const
export function school():MapData{
  const tiles:Tile[]=Array.from({length:N*N},()=>({floor:'grass',level:0,zone:'Grounds'}))
  const objects:MapData['objects']=new Map()
  const places:Record<string,number>={}
  function rect(x:number,y:number,w:number,h:number,floor:Floor,zone:string,level=0){
    for(let a=x;a<x+w;a++)for(let b=y;b<y+h;b++) tiles[at(a,b)]={floor,level,zone}
  }
  function add(k:Kind,x:number,y:number,label:string,state='Fixed',contents?:string){
    const i=at(x,y)
    if(objects.has(i)||tiles[i].wall) throw Error('Occupied tile '+x+','+y)
    const obj=item(k,i,tiles[i].zone,label,state,contents)
    objects.set(i,obj)
    return obj
  }
  rect(9,42,30,15,'court','Courtyard')
  rect(40,42,16,15,'rubber','Playground')
  rect(30,40,5,24,'brick','Main walk')
  rect(5,48,54,3,'brick','Garden walk')
  rect(30,39,5,3,'steps','Main entrance',1)
  rect(8,9,49,31,'hall','Hallway',2)
  for(let x=8;x<=56;x++)for(let y=9;y<=39;y++){
    const vertical=x===8||x===56||([19,30,34,45].includes(x)&&(y<=21||y>=27))
    const horizontal=y===9||y===39||([21,27].includes(y)&&(x<=30||x>=34))
    if(vertical||horizontal){
      const tile=tiles[at(x,y)]
      tile.wall=vertical&&horizontal?'corner':vertical?'y':'x'
      tile.exterior=x===8||x===56||y===9||y===39
    }
  }
  for(const [name,x,y,floor] of rooms){
    rect(x+1,y+1,10,11,floor,name,2)
    const doorY=y===9?21:27
    delete tiles[at(x+5,doorY)].wall
    add('door',x+5,doorY,name+' door','Closed').properties.zone=name
    places[name]=at(x+5,y+6)
    add('switch',x+6,y===9?20:28,name+' lights','On')
    add('cabinet',x+1,y+1,'Supply cabinet','Closed','Paper, pencils and chalk')
    if(name==='Classroom 1A')add('shelf',x+1,y+4,'Art supplies')
    if(name==='Cafeteria')add('plant',x+1,y+8,'Basil')
    add('plant',x+10,y+1,'Fern')
    if(name.startsWith('Classroom')||name==='Computer lab'){
      add('board',x+3,y+1,name==='Computer lab'?'Network diagram':'Chalkboard')
      add('desk',x+7,y+2,'Teacher desk','Tidy','Lesson plan')
      if(name==='Classroom 1B'||name==='Classroom 2A'){
        add('shelf',x+9,y+2,'Class library')
        add('plant',x+1,y+9,'Rubber plant')
      }
      const rows=name==='Classroom 2B'?[3,6,9]:[4,7,9]
      for(const a of [2,4,7,9])for(const b of rows){
        add(name==='Computer lab'?'computer':'desk',x+a,y+b,
            name==='Computer lab'?'Computer':'Student desk',name==='Computer lab'?'Powered':'Tidy','Exercise notebook')
        add('chair',x+a,y+b+1,'Chair','Tucked')
      }
      add('book',x+3,y+2,'Geometry','Closed','A triangle has three sides.')
    }else if(name==='Library'){
      for(const a of [2,4,7,9])for(const b of [3,4,5,8,9]) add('shelf',x+a,y+b,'Bookshelf')
      for(const [j,title] of ['Astronomy','Botany','Music','Architecture'].entries())
        add('book',x+2+j*2,y+7,title,'Closed',['Earth orbits the Sun.','Ferns reproduce by spores.','A rest marks silence.','An arch distributes a load.'][j])
      add('table',x+9,y+10,'Reading table')
    }else if(name==='Cafeteria'){
      for(let a=2;a<10;a++)if(a!==5)add('counter',x+a,y+2,'Lunch counter')
      for(const a of [3,8])for(const b of [5,9]){
        add('table',x+a,y+b,'Lunch table')
        for(const d of [-1,1]) add('chair',x+a+d,y+b,'Chair','Tucked')
      }
    }else{
      for(const a of [2,7])for(const b of [4,8]){
        add('desk',x+a,y+b,'Staff desk','Tidy','Class register')
        add('computer',x+a+1,y+b,'Computer','Unpowered')
        add('chair',x+a,y+b+1,'Chair','Tucked')
      }
      add('shelf',x+3,y+1,'Files')
    }
  }
  delete tiles[at(32,39)].wall
  rect(31,38,3,1,'hall','Main entrance',2)
  add('door',32,39,'Main entrance','Open')
  for(const y of [22,26])for(const start of [9,16,21,26,35,41,47,52])
    for(let x=start;x<start+3;x++)add('locker',x,y,'Locker '+x+(y===22?'A':'B'),'Closed','Sports kit')
  for(const y of [12,16,20,30,34,37])for(const x of [31,33])add('plant',x,y,'Hall fern')
  for(const x of [10,28,36,54])add('plant',x,24,'Hall palm')
  // Raised beds break up the paved quadrangle, keeping the main walks clear.
  for(const x of [12,20,26,37])for(const y of [44,54]){
    rect(x-1,y-1,3,3,'grass','Courtyard')
    add('tree',x,y,'Courtyard maple')
    for(const d of [-1,1]){
      add('flowers',x+d,y,'Marigolds')
      add('bush',x,y+d,'Garden hedge')
    }
  }
  for(const x of [29,35])for(const y of [44,46,51,55,59,62]){
    add('flowers',x,y,'Border flowers')
    add('bush',x,y+1,'Box hedge')
  }
  for(const x of [10,24,40,54])for(const y of [7,60]){
    add('flowers',x,y,'Daisies')
    add('bush',x-1,y,'Box hedge')
  }
  add('fountain',21,49,'Courtyard fountain')
  for(const x of [14,18,24,28,39])for(const y of [45,53])add('bench',x,y,'Garden bench')
  for(const x of [11,28,36,54])for(const y of [42,56])add('lamp',x,y,'Lantern')
  for(const x of [11,14,17,22,25,29,35,38,43,48,51,54]){
    add('bush',x,40,'Box hedge')
    add('flowers',x,41,'Wildflowers')
  }
  add('sign',29,42,'School sign')
  add('slide',44,45,'Slide')
  add('swing',51,45,'Swings')
  for(const x of [42,53])add('hoop',x,53,'Basketball hoop')
  for(const x of [3,7,12,16,22,26,31,34,40,44,50,54,59]){
    add('tree',x,4+(x%3),'Maple')
    if(x<30||x>35)add('tree',x,58+x%3,'Oak')
  }
  for(const y of [10,14,19,25,30,33,39,43,46,53,56]){
    for(const x of [3+y%3,58+y%3]){
      add('tree',x,y,'Oak');add('bush',x+1,y,'Box hedge');add('flowers',x,y+1,'Meadow')
    }
  }
  Object.assign(places,{Hallway:at(32,24),'Main entrance':at(32,38),Courtyard:at(23,47),Playground:at(47,51)})
  const residents=Array.from({length:10},(_,j)=>walker('Student '+(j+1),'Student',at(16+j*3,23+j%2),2.9+j%4*.18))
  residents.push(walker('Ms Lin','Teacher',at(13,12),3),walker('Mr Cole','Teacher',at(24,30),3),walker('Rae','Caretaker',at(32,36),2.8))
  const classes=['Classroom 1A','Classroom 1B','Classroom 2A','Classroom 2B']
  return {tiles,objects,places,residents,spawn:at(32,24),
    classrooms:classes, rounds:['Hallway','Staff room','Courtyard'],
    eventSites:{bag:[at(25,23),at(46,25),at(32,29)],barrier:[at(20,24),at(40,24),at(32,32)]},
    schedule:[
      {minute:0,label:'Arrival',targets:['Hallway','Main entrance']},
      {minute:15,label:'Morning class',targets:classes},
      {minute:65,label:'Lab & reading',targets:['Computer lab','Library']},
      {minute:110,label:'Lunch',targets:['Cafeteria','Courtyard']},
      {minute:155,label:'Recess',targets:['Playground','Courtyard']},
      {minute:210,label:'Afternoon class',targets:[...classes].reverse()},
      {minute:265,label:'Dismissal',targets:['Main entrance','Courtyard']}
    ]}
}
export const catalog:WorldDefinition[]=[{
  id:'01',title:'School',preview:at(14,17),description:'Explore the classrooms, library and courtyard as a school day unfolds.',create:school
}]
