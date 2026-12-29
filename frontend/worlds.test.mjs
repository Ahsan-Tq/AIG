import {test} from 'node:test'
import assert from 'node:assert/strict'
import {worlds} from './src/worlds/catalog.ts'
import {Session,available} from './src/worlds/simulation.ts'
import {path,traversable} from './src/worlds/model.ts'
import {mount} from './src/worlds/view.ts'

function draw(s,preview){
  let frame,draws=0
  const context=new Proxy({measureText:()=>({width:40}),drawImage(){draws++}},{get:(o,k)=>o[k]??(()=>{})})
  const handlers={},pending=new Set()
  let watching=0
  const canvas={width:600,height:336,clientWidth:900,clientHeight:530,getContext:()=>context,addEventListener:(k,f)=>handlers[k]=f}
  globalThis.document={createElement:()=>canvas}
  globalThis.ResizeObserver=class{
    constructor(f){this.observe=()=>{this.active=true;watching++;f()}}
    disconnect(){if(this.active)watching--}
  }
  globalThis.requestAnimationFrame=f=>{frame=f;pending.add(f);return f}
  globalThis.cancelAnimationFrame=f=>pending.delete(f)
  const v=mount(canvas,s,preview,()=>{})
  if(preview!==undefined){
    assert.ok(draws>0)
    assert.equal(s.tick,0)
    assert.equal(watching,0)
    assert.equal(pending.size,0)
    assert.deepEqual(Object.keys(handlers),[])
    v.dispose()
    return
  }
  draws=0
  let now=performance.now()
  for(const action of [()=>v.zoom(1.3),()=>handlers.keydown({key:'ArrowLeft',preventDefault(){}}),v.fit,()=>v.follow(true)]){
    action();frame(now+=150)
  }
  assert.ok(draws>12)
  v.dispose()
  assert.equal(watching,0)
  assert.equal(pending.size,0)
}

test('ten distinct gallery cards render their map without running a simulation',()=>{
  assert.deepEqual(worlds.map(w=>w.title),['School','Laboratory','House','Forest','Mountain','Archipelago','Desert','City','Warehouse','Space'])
  assert.equal(new Set(worlds.map(w=>w.id)).size,10)
  for(const [i,w] of worlds.entries()){
    const s=new Session(w.create())
    assert.equal(s.n,[64,64,64,96,96,128,128,96,64,96][i])
    assert.ok(s.map.tiles[w.preview])
    assert.ok(w.description.trim())
    draw(s,w.preview)
  }
})

for(const w of worlds.slice(1))test(w.title,()=>{
  const m=w.create(),s=new Session(m)
  assert.notEqual(m.objects,w.create().objects)
  assert.equal(m.tiles.length,m.size*m.size)
  assert.ok(traversable(m,m.spawn))
  const route=(map,start)=>{
    for(const [name,i] of Object.entries(map.places))assert.ok(path(map,start,i),name)
    for(const o of map.objects.values())if(o.interactions.length)assert.ok(path(map,start,o.cell,true),o.name+' '+o.cell)
  }
  if(!m.vehicle)route(m,m.spawn)
  else{
    s.options.enabled=[]
    const go=i=>{
      assert.ok(s.walk(i),'route to '+i)
      if(m.vehicle.aboard)assert.match(s.log[0],/Piloting/)
      for(let j=0;j<2500&&s.aig.activity==='Walking';j++)s.step()
      assert.equal(s.aig.cell,i)
    }
    if(m.vehicle.kind==='Shuttle'){
      assert.ok(!s.walk(m.gravity-8))
      go(m.places.Airlock);assert.ok(s.transfer())
      go(m.gravity-8);assert.ok(s.aig.pace<5);assert.ok(!s.walk(m.gravity))
      assert.ok(s.returnToDock());for(let j=0;j<500;j++)s.step();assert.ok(s.transfer())
      for(const [name,i] of Object.entries(m.places))if(name!=='Observation orbit')go(i)
      assert.ok(s.command('power off a computer'))
      for(let i=0;i<600;i++)s.step()
      assert.equal(s.selected.state,'Unpowered')
    }
    if(m.vehicle.kind==='Boat'){
      const ratio=m.tiles.filter(t=>t.floor==='ocean').length/m.tiles.length
      assert.ok(ratio>.55&&ratio<.65)
      assert.deepEqual(s.destinations(),['West dock','East dock'])
      for(const port of m.vehicle.ports){
        go(port);assert.ok(s.transfer())
        const side=port%m.size<64?'West':'East'
        const shore=s.aig.cell
        if(side==='West'){
          assert.ok(s.request([...m.objects.values()].find(o=>o.type==='wreck'),'Survey'))
          for(let i=0;i<300;i++)s.step()
          assert.equal(s.selected.state,'Surveyed')
        }
        go(m.places[side+' shelter'])
        const bed=[...m.objects.values()].find(o=>o.type==='bed'&&o.properties.zone.startsWith(side))
        assert.ok(s.request(bed,'Make'));for(let i=0;i<100;i++)s.step()
        assert.equal(bed.state,'Made')
        assert.ok(s.returnToDock());for(let i=0;i<500;i++)s.step();assert.equal(s.aig.cell,shore);assert.ok(s.transfer())
      }
    }
  }
  if(m.stairs){
    const b=m.stairs.to
    route(b,m.stairs.landing)
    for(const floor of [m,b]){
      assert.ok(s.request(floor.objects.get(floor.stairs.cell),'Use'))
      for(let j=0;j<1500&&s.map===floor;j++)s.step()
      assert.equal(s.map===floor.stairs.to,true)
      draw(s)
    }
  }
  draw(s)
  for(const k of m.incidents)assert.ok(new Session(w.create()).trigger(k),k)
  const o=[...m.objects.values()].find(o=>o.interactions.length&&o.type!=='door'&&o.type!=='stairs'&&o.type!=='switch')
  if(!m.vehicle){
    const state=o.state
    s.options.enabled=[]
    assert.ok(s.request(o,available(o)[0]))
    for(let j=0;j<1800&&s.pending;j++)s.step()
    assert.notEqual(o.state,state,o.name)
    assert.equal(w.create().objects.get(o.cell).state,state)
  }
  assert.ok([...m.objects.values()].some(o=>o.collision&&!traversable(m,o.cell)))
})

test('world-specific events change the simulation locally',()=>{
  const step=(s,n)=>{for(let j=0;j<n;j++)s.step()}
  for(const w of worlds.slice(1)){
    const s=new Session(w.create()),m=s.map
    s.options.enabled=[]
    const find=k=>[...m.objects.values()].find(o=>o.type===k)
    switch(w.title){
      case 'Laboratory':
        assert.ok(m.residents.some(a=>a.role==='Technician'))
        assert.ok(s.command('go to computer laboratory'))
        step(s,400);assert.equal(s.zone,'Computer laboratory')
        s.trigger('Experiment');step(s,101);assert.equal(s.selected.state,'Complete')
        s.trigger('Failure');assert.ok([...m.objects.values()].some(o=>o.state==='Broken'))
        break
      case 'House':
        s.trigger('Appliance cycle');assert.equal(s.selected.state,'Running');break
      case 'Forest':
        s.trigger('Harvest');assert.ok([...m.objects.values()].some(o=>o.state==='Blooming'));break
      case 'Mountain':
        s.trigger('Rockfall');assert.equal(traversable(m,find('barrier').cell),false);break
      case 'Archipelago':{
        const flotsam=[...m.objects.values()].find(o=>o.name==='Flotsam')
        const p=flotsam.cell
        s.trigger('Drift');assert.notEqual(flotsam.cell,p);break
      }
      case 'Desert':
        s.trigger('Sandstorm');assert.equal(s.weather,'Sandstorm');break
      case 'City':{
        const old=[...m.traffic]
        step(s,7);assert.notDeepEqual(m.traffic,old)
        assert.ok([...m.objects.values()].filter(o=>o.type==='pump').every(o=>m.tiles[o.cell].floor!=='road'))
        break
      }
      case 'Warehouse':{
        const n=m.objects.size
        s.trigger('Delivery');assert.equal(m.objects.size,n+1);break
      }
      case 'Space':
        s.trigger('Alarm');assert.ok(s.alarm>0);step(s,240);assert.equal(s.alarm,0);break
    }
    if(m.residents.length){
      const start=m.residents.map(a=>a.cell)
      step(s,150);assert.notDeepEqual(m.residents.map(a=>a.cell),start)
    }
  }
})

test('new workstations, telescope and conveyor are reachable and operational',()=>{
  for(const [name,unit,action,result] of [
    ['Space','Telescope','Run','Complete'],
    ['Laboratory','Manipulator','Run','Complete'],
    ['Warehouse','Conveyor','Start','Running']
  ]){
    const s=new Session(worlds.find(w=>w.title===name).create())
    s.options.enabled=[]
    const target=[...s.map.objects.values()].find(o=>o.name===unit)
    assert.ok(s.request(target,action),name)
    for(let j=0;j<1200;j++)s.step()
    assert.equal(target.state,result,name)
    assert.ok(!['Rain','Snow','Storm'].includes(s.weather)||name!=='Space')
  }
})

test('dry and orbital climates and linked floor materials remain local',()=>{
  for(const w of worlds){
    const m=w.create()
    assert.equal(m.theme??'School',w.title)
    if(m.stairs)assert.equal(m.stairs.to.theme,m.theme)
    if(['Space','Desert'].includes(w.title))assert.ok(!m.climates.includes('Rain'))
    if(w.title==='Mountain')assert.ok(m.climates.includes('Snow'))
  }
})
