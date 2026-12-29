// Cells are row-major integer IDs. Rendering derives positions from this single grid.
export const N=64, at=(x:number,y:number)=>y*N+x, xOf=(i:number,n=N)=>i%n, yOf=(i:number,n=N)=>Math.floor(i/n)
export const distance=(i:number,j:number,n=N)=>Math.abs(xOf(i,n)-xOf(j,n))+Math.abs(yOf(i,n)-yOf(j,n))
export const directions=[1,N,-1,-N]
export const inside=(i:number)=>Number.isInteger(i)&&i>=0&&i<N*N
export const neighbors=(i:number)=>directions.map(d=>i+d).filter(j=>inside(j)&&distance(i,j)===1)

export const traits=['Curiosity','Happiness','Anger','Fear','Frustration','Confidence','Empathy','Trust','Patience'] as const
type Profile=Partial<Record<typeof traits[number],number>>
export interface Personality {
  initial:Readonly<Profile>
  temporary:Profile
  development:Profile
}
export type Floor='rug'|'cavern'|'sand'|'stone'|'water'|'ocean'|'road'|'void'|'deck'|'snow'|'trail'|'grass'|'wood'|'tile'|'hall'|'court'|'brick'|'rubber'|'linoleum'|'steps'
export type Tile={blocked?:boolean; floor:Floor; level:number; zone:string; wall?:'x'|'y'|'corner'; exterior?:boolean}
export const actions={
  apparatus:['Run','Reset','Repair'], appliance:['Start','Stop','Repair'], resource:['Collect'],crate:['Open','Close'],
  stairs:['Use'], palm:[],rock:[],car:[],bed:['Make'],sofa:[],pump:['Start','Stop'],well:['Draw'],wreck:['Survey'],singularity:[],cascade:[],
  door:['Open','Close','Lock','Unlock'], locker:['Open','Close','Lock','Unlock'],
  cabinet:['Open','Close','Lock','Unlock'],computer:['Power on','Power off','Repair'],
  desk:['Search','Tidy'], chair:['Pull out','Push in'], book:['Read','Close'],
  switch:['Turn on','Turn off'],bag:['Pick up'],barrier:['Clear'],
  shelf:[], tree:[], bush:[], flowers:[], board:[], table:[], slide:[], swing:[],
  bench:[], lamp:[], fountain:[], counter:[], hoop:[], plant:[], sign:[]
} as const
export type Kind=keyof typeof actions
export type Item={
  id:string; type:Kind; name:string; cell:number; properties:{zone:string; contents?:string; facing?:string}
  state:string; interactions:readonly string[]; collision:boolean
}
export const events=['Computer fault','Door lock','Class change','Dropped bag','Blocked hall','Power outage','Approach'] as const
export type Incident="Failure"|"Experiment"|"Delivery"|"Rockfall"|"Drift"|"Alarm"|"Harvest"|"Traffic"|"Appliance cycle"|"Sandstorm"|typeof events[number]
export type Walker={
  name:string; role:'Technician'|'Scientist'|'Worker'|'Pedestrian'|'Wildlife'|'AIG'|'Teacher'|'Student'|'Caretaker'; cell:number; previous:number
  route:number[]; delay:number; pace:number; destination:string; activity:string
}
export function walker(name:string,role:Walker['role'],cell:number,pace=4):Walker{
  return {name,role,cell,previous:cell,route:[],delay:0,pace,destination:'',activity:'Idle'}
}
export type MapData={
  theme?:string
  size?:number; incidents?:Incident[]; climates?:string[]
  stairs?:{cell:number; landing:number; to:MapData}
  vehicle?:{kind:'Boat'|'Shuttle';cell:number;aboard:boolean;ports:number[]}
  traffic?:number[]; gravity?:number
  tiles:Tile[]; objects:Map<number,Item>; places:Record<string,number>; spawn:number
  residents:Walker[]; schedule:{minute:number;label:string;targets:string[]}[]
  classrooms:string[]; rounds:string[]
  eventSites:Record<'bag'|'barrier',number[]>
}
export interface WorldDefinition {
  id:string; title:string; description:string; preview:number; create:()=>MapData
}
export function item(type:Kind,cell:number,zone:string,name:string,state='Fixed',contents?:string):Item{
  return {type,cell,id:type+'-'+cell,name,state,properties:{zone,contents},
    interactions:actions[type],collision:!['flowers','bag'].includes(type)&&!(type==='door'&&state==='Open')}
}

// A closed, unlocked door is a transition: a walker opens it before entering.
export function traversable(map:MapData,i:number) {
  const o=map.objects.get(i)
  const tile=map.tiles[i]
  if(!tile||tile.blocked)return false
  if((tile.floor==='ocean'||tile.floor==='void')!==!!map.vehicle?.aboard)return false
  return !tile.wall&&(!o?.collision||(o.type==='door'&&o.state==='Closed'))
}
export function path(map:MapData,start:number,end:number,adjacent=false,occupied?:Set<number>){
  const N=map.size??64,directions=[1,N,-1,-N]
  if(!map.tiles[start]||!map.tiles[end])return null
  const parent=new Int16Array(N*N).fill(-1), queue=new Int16Array(N*N)
  let head=0,tail=1
  queue[0]=start
  parent[start]=start
  while(head<tail){
    let i=queue[head++]
    if(adjacent?distance(i,end,N)===1:i===end){
      const result:number[]=[]
      while(i!==start){result.push(i);i=parent[i]}
      return result.reverse()
    }
    for(const d of directions){
      const j=i+d
      if(parent[j]!==-1||distance(i,j,N)!==1||occupied?.has(j)||!traversable(map,j))continue
      parent[j]=i
      queue[tail++]=j
    }
  }
  return null
}
