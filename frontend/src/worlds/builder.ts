import {item,walker,type Kind,type MapData,type Floor,type Incident,type Walker} from './model.ts'

// Coordinates are authored in each world's own grid. No module-level map state.
export function build(n:number,floor:Floor,zone:string,incidents:Incident[],climates=['Clear','Rain','Overcast']){
  const id=(x:number,y:number)=>y*n+x
  const m:MapData={size:n,incidents,climates,spawn:0,objects:new Map(),places:{},residents:[],
    tiles:Array.from({length:n*n},()=>({floor,zone,level:0})),rounds:[],classrooms:[],
    schedule:[{minute:0,label:'Exploration',targets:[]}],eventSites:{bag:[],barrier:[]}}
  function area(x:number,y:number,w:number,h:number,f:Floor,name:string,z=1){
    for(let u=x;u<x+w;u++)for(let v=y;v<y+h;v++)m.tiles[id(u,v)]={floor:f,zone:name,level:z}
  }
  function add(k:Kind,x:number,y:number,name:string,state='Fixed',contents?:string){
    const i=id(x,y)
    if(m.objects.has(i)||m.tiles[i].wall)throw Error(name+' overlaps '+i)
    const o=item(k,i,m.tiles[i].zone,name,state,contents)
    m.objects.set(i,o)
    return o
  }
  function place(name:string,x:number,y:number){m.places[name]=id(x,y)}
  function room(name:string,x:number,y:number,w:number,h:number,f:Floor='wood',north=false,z=2){
    area(x,y,w,h,f,name,z)
    for(let a=0;a<w;a++)for(let b=0;b<h;b++){
      if(a*b===0||a===w-1||b===h-1)m.tiles[id(x+a,y+b)].wall=a===0||a===w-1?'y':'x'
    }
    const cx=x+Math.floor(w/2),dy=north?y:y+h-1
    delete m.tiles[id(cx,dy)].wall
    add('door',cx,dy,name+' door','Closed')
    add('switch',cx+2,north?dy+1:dy-1,name+' lights','On')
    place(name,cx,y+Math.floor(h/2))
  }
  function crew(role:Walker['role'],count:number,x:number,y:number,targets:string[],activity:string){
    for(let j=0;j<count;j++)m.residents.push(walker(role+' '+(j+1),role,id(x+j*2,y),2.8+j%3*.2))
    m.schedule=[{minute:0,label:activity,targets},{minute:90,label:'Rounds',targets:[...targets].reverse()},
      {minute:180,label:activity,targets:targets.slice(1)}]
  }
  return {m,id,place,area,room,add,crew}
}
export function link(a:MapData,b:MapData,cell:number,other:number){
  for(const [from,to,i,j] of [[a,b,cell,other],[b,a,other,cell]] as const){
    from.objects.set(i,item('stairs',i,from.tiles[i].zone,from===a?'Stairs up':'Stairs down'))
    from.stairs={cell:i,landing:j+1,to}
  }
}
