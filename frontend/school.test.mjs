import {test} from 'node:test'
import assert from 'node:assert/strict'
import {catalog,school,rooms} from './src/worlds/school.ts'
import {at,traits,path,traversable,distance,events} from './src/worlds/model.ts'
import {Session,defaults,available} from './src/worlds/simulation.ts'

const run=(s,n)=>{for(let i=0;i<n;i++)s.step()}
const quiet=()=>new Session(school(),{...defaults,enabled:[]})
const first=(s,type)=>[...s.map.objects.values()].find(o=>o.type===type)
function finish(s){
  for(let i=0;i<900&&s.aig.activity==='Walking';i++)s.step()
  assert.equal(s.aig.activity,'Idle')
}

test('one authored world, 64² cells, eight rooms, twelve reachable destinations',()=>{
  assert.deepEqual(catalog.map(w=>w.id),['01'])
  const s=quiet(),m=s.map
  assert.equal(m.tiles.length,4096)
  assert.equal(rooms.length,8)
  assert.equal(Object.keys(m.places).length,12)
  for(const [name,i] of Object.entries(m.places)){
    const route=path(m,m.spawn,i)
    assert.ok(route,name)
    assert.equal(m.tiles[i].zone,name)
    if(rooms.some(r=>r[0]===name))assert.ok(route.some(i=>m.objects.get(i)?.type==='door'))
    assert.ok(s.command('go to the '+name))
    finish(s)
    assert.equal(s.aig.cell,i)
  }
  assert.ok(!path(m,m.spawn,-1))
  assert.ok(!path(m,m.spawn,at(8,9)))
  assert.ok(path(m,63,64).length>1)
})
test('all interactive objects have identity, state and reachable adjacent tiles',()=>{
  const m=school(),ids=new Set()
  for(const [cell,o] of m.objects){
    assert.equal(cell,o.cell)
    assert.ok(o.name&&o.properties.zone&&o.state&&!ids.has(o.id))
    ids.add(o.id)
    assert.equal(typeof o.collision,'boolean')
    if(o.interactions.length){
      assert.ok(path(m,m.spawn,cell,true),o.id)
      assert.ok(available(o).every(a=>o.interactions.includes(a)))
    }
  }
})
test('actions take effect only in range and persist during a session',()=>{
  const s=quiet()
  for(const [type,action,state] of [['locker','Open','Open'],['computer','Power off','Unpowered'],
    ['desk','Search','Searched'],['chair','Pull out','Pulled out'],['book','Read','Open'],
    ['switch','Turn off','Off'],['cabinet','Lock','Locked']]){
    const o=first(s,type)
    assert.ok(s.request(o,action))
    assert.notEqual(o.state,state)
    finish(s)
    assert.equal(distance(s.aig.cell,o.cell),1)
    assert.equal(o.state,state)
    assert.equal(s.map.objects.get(o.cell),o)
  }
  assert.ok(s.disabledLights.size)
  assert.equal(first(s,'locker').state,'Open')
  assert.equal(first(quiet(),'locker').state,'Closed')
})
test('door lock blocks the route until manually unlocked, then opens on passage',()=>{
  const s=quiet()
  s.map.residents=[]
  const door=first(s,'door')
  assert.ok(s.request(door,'Lock'))
  finish(s)
  assert.equal(door.state,'Locked')
  assert.equal(s.command('go to classroom 1A'),false)
  assert.ok(s.command('unlock door'))
  finish(s)
  assert.ok(s.command('go to 1A'))
  finish(s)
  assert.equal(door.collision,false)
  assert.equal(s.zone,'Classroom 1A')
  assert.ok(s.request(door,'Close'))
  finish(s)
  assert.equal(door.collision,true)
})
test('local control, pause, stop and inactive profile require no provider',()=>{
  const s=quiet()
  assert.equal(traits.length,9)
  assert.deepEqual(s.profile,{initial:{},temporary:{},development:{}})
  s.playing=false
  assert.ok(s.command('Please open a locker.'))
  run(s,50)
  assert.equal(s.tick,0)
  assert.equal(s.selected.state,'Closed')
  s.playing=true
  finish(s)
  assert.equal(s.selected.state,'Open')
  assert.ok(s.command('go to library'))
  s.command('stop')
  const cell=s.aig.cell
  run(s,350)
  assert.equal(s.aig.cell,cell)
  assert.equal(s.command('invent a new world'),false)
})
test('the school day moves all residents, observes collisions, rings bells and changes weather',()=>{
  const s=quiet(),people=s.map.residents
  for(const [role,count] of [['Student',10],['Teacher',2],['Caretaker',1]])
    assert.equal(people.filter(a=>a.role===role).length,count)
  const moved=new Set(),jobs=new Set()
  for(let j=0;j<3000;j++){
    const old=people.map(a=>a.cell)
    s.step()
    assert.equal(new Set(people.map(a=>a.cell)).size,13)
    people.forEach((a,i)=>{
      assert.ok(traversable(s.map,a.cell))
      assert.ok(distance(a.cell,old[i])<=1)
      if(a.cell!==old[i])moved.add(a)
      jobs.add(a.activity)
    })
    if(j===599)assert.notEqual(s.weather,'Clear')
  }
  assert.ok(jobs.has('Teaching')&&jobs.has('Studying'))
  assert.equal(moved.size,13)
  assert.equal(s.bell,7)
  assert.equal(s.time,'08:00')
})
test('each incident has a local, observable effect',()=>{
  for(const event of events){
    const s=quiet()
    assert.equal(s.trigger(event),true)
    const o=s.selected
    switch(event){
      case 'Computer fault':
        assert.equal(o.state,'Broken')
        assert.ok(s.request(o,'Repair'));finish(s)
        assert.equal(o.state,'Unpowered')
        break
      case 'Door lock':
        assert.ok(!traversable(s.map,o.cell))
        run(s,900);assert.ok(traversable(s.map,o.cell))
        break
      case 'Dropped bag':case 'Blocked hall':
        assert.equal(o.collision,event==='Blocked hall')
        assert.ok(s.request(o,available(o)[0]));finish(s)
        assert.ok(!s.map.objects.has(o.cell))
        break
      case 'Class change':
        assert.ok(s.map.residents.some(a=>a.destination.startsWith('Classroom')))
        break
      case 'Power outage':
        assert.match(s.state(first(s,'computer')),/outage/)
        run(s,200);assert.equal(s.outage,0)
        break
      case 'Approach':{
        const a=s.map.residents.find(a=>a.activity==='Approaching')
        assert.equal(distance(a.route.at(-1),s.aig.cell),1)
      }
    }
  }
})
test('same seed and inputs replay the same day, enabled list controls incidents',()=>{
  function record(seed){
    const s=new Session(school(),{seed,enabled:['Power outage'],interval:10})
    run(s,1200)
    assert.equal(s.outage,200)
    return {people:s.map.residents,log:s.log,weather:s.weather}
  }
  assert.deepEqual(record(41),record(41))
  assert.notDeepEqual(record(41),record(42))
})

test('School loads and simulates without fetch, even with events enabled',()=>{
  const savedFetch=globalThis.fetch
  let calls=0
  globalThis.fetch=()=>{calls++;throw Error('Unexpected provider request')}
  try{
    const s=new Session(catalog[0].create())
    s.command('go to the library')
    run(s,220)
    assert.equal(s.zone,'Library')
    run(s,3000)
    assert.equal(calls,0)
  }finally{globalThis.fetch=savedFetch}
})

test('a manual door lock supersedes the timed event without losing state',()=>{
  const s=quiet()
  s.map.residents=[]
  assert.ok(s.trigger('Door lock'))
  const o=s.selected
  for(const action of ['Unlock','Lock']){
    assert.ok(s.request(o,action))
    finish(s)
  }
  run(s,901)
  assert.equal(o.state,'Locked')
  assert.equal(s.selected,o)
})
