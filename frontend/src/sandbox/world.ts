// All versions are authored and validated in backend/scenarios.py.
export type Prop = {
  name: string; type: string; count: number; color: string; material: string; interaction: string
}
export type Point = {x: number; y: number}
export type Item = {
  id: string; kind: string; position: Point; sprite: string; elevation: number; height: number
  animation: string; blocks: boolean; hazard: boolean
}
export type Features = {
  required:string[]; optional:string[]; relations:string[]; required_objects:string[]
  pine?:boolean
  placement:Record<string,string>; equipment:string[]; bridge_material:'wood'|'stone'
}
export type World = {
  geography?: {
    heights:number[][]; river:number[][]; route:number[][]
    rooms:{door:string; entrance:number[]; left:number; right:number; top:number; bottom:number}[]
  }
  version: 1 | 2 | 3; seed: number; family: string; effect: string
  projection: 'isometric'; depth_order: 'x+y,elevation,id'
  plan: {
    name: string; setting: string; width: number; height: number; layout: string
    features?: Features
    site?: {enclosure:'indoor'|'outdoor'; surface:string}
    objects: Record<string,number|Prop>
    condition: string; role: string; resources: Record<string, number>
    objective: {text: string; action: string; target: string} | null
  }
  agent: {position: Point; role: string; sprite: string}
  terrain: string[][]
  tiles: Record<string, {asset: string; passable: boolean; elevation: number}>
  objects: Item[]
  rules: {object_id: string; interaction: string; consequence: string; resource: string | null; amount: number}[]
  objective_target_id: string | null
}
export type Scenario = { id: number; prompt: string; world: World }

export function propFor(world:World,kind:string) {
  const spec=world.plan.objects[kind]
  return typeof spec==='object' ? spec : undefined
}

export const TILE = 64
export const AGENT = '@agent'
export function project({x,y}: Point, elevation = 0) {
  return {x:(x-y)*TILE/2, y:(x+y-elevation)*TILE/4}
}

// Heights are half-levels. Older snapshots have one elevation per material.
export function level(world:World,x:number,y:number) {
  return world.geography ? world.geography.heights[y][x]/2 : world.tiles[world.terrain[y][x]].elevation
}

export function arrange(world: World) {
  const {agent, terrain, tiles} = world
  const cells = terrain.flatMap((row,y)=>row.map((kind,x)=>{
    const tile = tiles[kind]
    const elevation=level(world,x,y)
    return {x, y, kind, ...tile, elevation, at:project({x,y},elevation)}
  })).sort((a,b)=>a.x+a.y-b.x-b.y)
  const actors = [{...agent,id:AGENT,elevation:0,animation:'static'},...world.objects].map(item=>{
    const {x,y}=item.position
    const elevation=level(world,x,y)+item.elevation
    const color='kind' in item ? propFor(world,item.kind)?.color : undefined
    return {...item, color, elevation, at:project(item.position,elevation), row:x+y}
  }).sort((a,b)=>a.row-b.row || a.elevation-b.elevation || (a.id<b.id ? -1 : a.id>b.id ? 1 : 0))

  // Include the outer cliff, the tallest sprite and the objective pointer in the fit.
  const visible=cells.filter(c=>c.kind!=='outside')
  const left=Math.min(...visible.map(c=>c.at.x))-TILE/2
  const right=Math.max(...visible.map(c=>c.at.x))+TILE/2
  const top=Math.min(...visible.map(c=>c.at.y-48),...actors.map(a=>a.at.y-82))
  const bottom=Math.max(...visible.map(c=>c.at.y))+40
  const layered = !!world.geography && cells.some(c=>c.elevation>0 || ['outside','river','sea','lake','trail','road'].includes(c.kind))
  return {cells,actors,layered,bounds:{left,top,width:right-left,height:bottom-top}}
}

export type Layout = ReturnType<typeof arrange>
export type View = Point & {zoom:number}

export function fit(bounds:Layout['bounds'], width:number, height:number): View {
  return {x:bounds.left+bounds.width/2, y:bounds.top+bounds.height/2,
    zoom: Math.min((width-24)/bounds.width,(height-26)/bounds.height,2.5)}
}

// Offset is measured from the viewport center. Keep its world point fixed.
export function zoomAt(view: View, factor:number, offset:Point, base:number): View {
  const zoom=Math.max(base*.6,Math.min(Math.max(4,base*3),view.zoom*factor))
  const shift=1/view.zoom-1/zoom
  return {x:view.x+offset.x*shift, y:view.y+offset.y*shift, zoom}
}
