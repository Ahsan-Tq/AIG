import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { AGENT, arrange, fit, project, zoomAt } from './src/sandbox/world.ts'
import { materials } from './src/sandbox/terrain.ts'
import { sprites, props } from './src/sandbox/sprites.ts'

// Exercise the real Python builder, SQLite reopen and API schema with no provider network.
const { worlds, objects, agents, props:types, surfaces } = JSON.parse(execFileSync(process.env.PYTHON || 'python',
  ['-m', 'backend.tests.render_fixtures'], { cwd:fileURLToPath(new URL('../',import.meta.url)),encoding:'utf8' }))

test('the registry covers every registered component, character and terrain',()=>{
  for(const kind of objects) assert.ok(sprites['object.'+kind],kind)
  for(const kind of agents) assert.ok(sprites['agent.'+kind],kind)
  for(const type of types) assert.ok(props['prop.'+type],type)
  for(const [base,accent] of Object.values(surfaces).flatMap(group=>Object.entries(group))) {
    assert.ok(materials['tile.'+base] && materials['tile.'+accent])
  }
  for(const world of worlds) for(const tile of Object.values(world.tiles)) assert.ok(materials[tile.asset],tile.asset)
  assert.ok(worlds.every(w=>w.version===3))
  for(const kind of ['forest','island','laboratory','room','space','spacecraft'])
    assert.ok(worlds.some(w=>w.plan.setting===kind))
  assert.equal(new Set(worlds.map(w=>JSON.stringify(arrange(w).cells))).size,17)
})

test('hallway props retain names and colors through reopening and placement',()=>{
  const world=worlds.find(w=>w.plan.setting==='school hallway')
  assert.equal(world.version,3)
  assert.equal(world.plan.objects.classroom.name,'Classroom door')
  const {actors}=arrange(world)
  assert.equal(actors.filter(a=>a.sprite==='prop.storage' && a.color==='blue').length,10)
  assert.equal(actors.filter(a=>a.sprite==='prop.doorway' && a.color==='brown').length,4)
  assert.equal(world.objective_target_id,null)
})

for(const world of worlds) test(world.plan.setting+' preserves all coordinates, depth and target IDs',()=>{
  const {actors,cells,bounds}=arrange(world)
  assert.equal(cells.length,world.plan.width*world.plan.height)
  for(const c of cells) assert.equal(c.kind,world.terrain[c.y][c.x])
  assert.equal(actors.length,world.objects.length+1)
  for(const item of [...world.objects,{...world.agent,id:AGENT}]) {
    const a=actors.find(a=>a.id===item.id)
    const {x,y}=item.position
    assert.equal(a.sprite,item.sprite)
    assert.deepEqual(a.at,{x:32*(x-y),y:16*(x+y)-8*world.geography.heights[y][x]})
    assert.ok(a.at.x>=bounds.left && a.at.x<=bounds.left+bounds.width)
    assert.ok(a.at.y>=bounds.top && a.at.y<=bounds.top+bounds.height)
  }
  if(world.plan.objective) assert.ok(actors.some(a=>a.id===world.objective_target_id))
  assert.deepEqual(actors,arrange({...world,objects:[...world.objects].reverse()}).actors)
  assert.deepEqual(actors.map(a=>a.row),actors.map(a=>a.row).sort((a,b)=>a-b))
  for(const [w,h] of [[320,420],[1280,720]]) {
    const view=fit(bounds,w,h)
    assert.ok(view.zoom>0 && view.zoom*bounds.width<w && view.zoom*bounds.height<h)
  }
})

test('projection respects elevation and sorts by diagonal, elevation and ID',()=>{
  assert.deepEqual(project({x:4,y:1},2),{x:96,y:48})
  const world=structuredClone(worlds[0])
  world.objects=['B','C','A'].map((id,i)=>({...world.objects[0],id,position:{x:1+i,y:3-i},elevation:i===1?1:0}))
  assert.deepEqual(arrange(world).actors.filter(a=>a.id!==AGENT).map(a=>a.id),['A','B','C'])
})

test('cursor anchored zoom round trip and bounds',()=>{
  const view={x:42,y:105,zoom:1}, pointer={x:56,y:-20}
  const next=zoomAt(view,2,pointer,1)
  assert.equal(next.x+pointer.x/next.zoom,view.x+pointer.x)
  assert.equal(next.y+pointer.y/next.zoom,view.y+pointer.y)
  assert.deepEqual(zoomAt(next,.5,pointer,1),view)
  assert.equal(zoomAt(view,0,pointer,1).zoom,.6)
  assert.equal(zoomAt(view,100,pointer,1).zoom,4)
})

test('terrain projection, crossing and equipment survive SQLite and the API',()=>{
  const slope=worlds.find(w=>w.plan.role==='gardener')
  const {cells,layered}=arrange(slope)
  assert.ok(layered && cells.some(c=>c.kind==='snow') && cells.some(c=>c.kind==='outside'))
  for(const c of cells) {
    assert.equal(c.at.y,16*(c.x+c.y)-8*slope.geography.heights[c.y][c.x])
    assert.ok(c.kind==='outside'||materials[c.asset])
  }
  assert.ok(slope.plan.features.equipment.includes('spade'))
  const forest=worlds.find(w=>w.plan.features.required.includes('bridge'))
  const deck=arrange(forest).cells.filter(c=>c.kind==='wood_bridge')
  assert.equal(deck.length,3)
  assert.equal(deck.filter(c=>forest.geography.river.some(([x,y])=>x===c.x&&y===c.y)).length,1)
  assert.ok(worlds.find(w=>w.plan.role==='student').geography.rooms.length===4)
})

test('snapshots without per-cell geography retain the legacy projection',()=>{
  const plain=structuredClone(worlds.find(w=>w.plan.setting==='room'))
  delete plain.geography
  delete plain.plan.features
  for(const version of [1,2]) {
    const {cells,layered}=arrange({...plain,version})
    assert.equal(layered,false)
    for(const c of cells) assert.deepEqual(c.at,project(c,plain.tiles[c.kind].elevation))
  }
})
