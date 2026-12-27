import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, Crosshair, Maximize, Minus, Plus, MapPin, Braces, X } from 'lucide-react'
import { AGENT, level, propFor, type Scenario, type World } from './world'
import type { Handle } from './scene'
import './world.css'

const pretty=(key:string)=>key.replaceAll('_',' ')

function Attributes({world,id,close}:{world:World;id:string;close:()=>void}) {
  const item=world.objects.find(o=>o.id===id)
  const rule=world.rules.find(r=>r.object_id===id)
  const prop=item && propFor(world,item.kind)
  const node=item??world.agent
  const {x,y}=node.position
  return <aside className="attributes" aria-label="Selected object">
    <div className="row"><strong>{item ? prop?.name??pretty(item.kind) : 'AIG'}</strong>
      <button aria-label="Close object inspection" onClick={close}><X size={15}/></button></div>
    <dl>
      <dt>{item?'ID':'Role'}</dt><dd>{item?.id??world.agent.role}</dd>
      <dt>Cell</dt><dd>{x}, {y} · {world.terrain[y][x]}</dd>
      {!item && !!world.plan.features?.equipment.length && <><dt>Kit</dt><dd>{world.plan.features.equipment.map(pretty).join(', ')}</dd></>}
      {prop && <>
        <dt>Type</dt><dd>{prop.type}</dd>
        <dt>Color</dt><dd>{prop.color}</dd>
        {prop.material!=='unspecified' && <><dt>Material</dt><dd>{prop.material}</dd></>}
      </>}
      <dt>Elevation</dt><dd>{level(world,x,y)+(item?.elevation??0)}</dd>
      <dt>Sprite</dt><dd>{node.sprite}</dd>
      {item && <>
        <dt>Height</dt><dd>{item.height}</dd>
        <dt>Animation</dt><dd>{item.animation}</dd>
        <dt>Blocking</dt><dd>{item.blocks?'Yes':'No'}</dd>
        <dt>Hazard</dt><dd>{item.hazard?'Yes':'No'}</dd>
      </>}
      {rule && <><dt>{pretty(rule.interaction)}</dt><dd>{pretty(rule.consequence)}
        {rule.resource && ' '+rule.amount+' '+rule.resource}</dd></>}
    </dl>
    {id===world.objective_target_id && <p>◇ Objective target</p>}
  </aside>
}

export function WorldView({scenario,back,inspector}:{scenario:Scenario;back:()=>void;inspector:(close:()=>void)=>ReactNode}) {
  const {world}=scenario
  const {plan}=world
  const host=useRef<HTMLDivElement>(null)
  const tools=useRef<Handle|null>(null)
  const [selection,select]=useState<string|null>(null)
  const [zoom,percent]=useState(100)
  const [loaded,ready]=useState(false)
  const [missing,warn]=useState<string[]>([])
  const [failure,fail]=useState(false)
  const [debug,show]=useState(false)
  useEffect(()=>{
    const controller=new AbortController()
    const {signal}=controller
    const failed=()=>{if(!signal.aborted) fail(true)}
    import('./scene').then(renderer=>{
      if(signal.aborted) return
      return renderer.mount(host.current!,world,signal,{
        ready(handle,missing){tools.current=handle;warn(missing);ready(true)},
        selected:select, percent, failed,
      })
    }).catch(failed)
    return ()=>{controller.abort();tools.current=null}
  },[world])
  return <section className="world" aria-label="Scenario viewer"
    onKeyDown={e=>{if(e.key==='Escape') tools.current?.select(null)}}>
    <div className="row world-toolbar">
      <button onClick={back}><ArrowLeft/>Scenario generator</button>
      <button aria-expanded={debug} onClick={()=>show(!debug)}><Braces/>Specification</button>
    </div>
    {debug && inspector(()=>show(false))}
    <div className="world-title">
      <h1>{plan.name}</h1>
      <p>{world.agent.role} · {plan.objective ? <>◇ {plan.objective.text}</> : 'Open exploration'}</p>
    </div>
    <div className={'stage setting-'+(plan.site?.enclosure??plan.setting)}>
      <div className="viewport" ref={host} tabIndex={0} role="region"
        aria-label="Isometric world. Arrow keys pan, plus and minus zoom, Home fits. Use the object list to inspect."/>
      {!loaded && <p role="status">{failure?'World unavailable. Open Specification to inspect the saved data.':'Preparing terrain…'}</p>}
      <div className="world-info">{plan.setting} / {plan.condition} · {plan.width} × {plan.height}</div>
      <div className="world-pick">
        <Crosshair size={14}/>
        <select aria-label="Inspect object" disabled={!loaded} value={selection??''}
          onChange={e=>tools.current?.select(e.target.value||null,true)}>
          <option value="">Inspect ({world.objects.length})</option>
          <option value={AGENT}>AIG · {world.agent.role}</option>
          {world.objects.map(o=><option key={o.id} value={o.id}>{propFor(world,o.kind)?.name??pretty(o.id)} ({o.position.x}, {o.position.y})</option>)}
        </select>
      </div>
      {selection && <Attributes world={world} id={selection} close={()=>tools.current?.select(null)}/>}
      <div className="world-controls">
        {world.objective_target_id && <button title="Show objective" aria-label="Show objective"
          onClick={()=>tools.current?.select(world.objective_target_id,true)}><MapPin/></button>}
        <button aria-label="Zoom out" title="Zoom out" onClick={()=>tools.current?.zoom(.8)}><Minus/></button>
        <output aria-label="Zoom relative to fit">{zoom}%</output>
        <button aria-label="Zoom in" title="Zoom in" onClick={()=>tools.current?.zoom(1.25)}><Plus/></button>
        <button aria-label="Fit world" title="Fit world" onClick={()=>tools.current?.reset()}><Maximize/></button>
      </div>
    </div>
    {!!missing.length && <p role="alert">Missing artwork · {missing.join(', ')} · pink placeholders shown</p>}
    {world.version===3 && <p className="mt-3 text-xs text-zinc-400">
      {plan.features?.required.length ? plan.features.required.map(pretty).join(' · ')+' · ' : ''}
      Static scene · Inspect the starting layout. Movement and actions are not simulated.
    </p>}
    {world.version===2 && <p className="mt-3 text-xs text-zinc-400">
      Static scene · Named props share artwork by type. You can inspect objects. Doors, actions and movement are not simulated.
    </p>}
    <div className="row world-foot">
      <span>{Object.entries(plan.resources).map(([name,n])=><span key={name}>{name} <b>{n}</b></span>)}</span>
      <span>Drag to pan · Scroll to zoom · Select to inspect</span>
    </div>
  </section>
}
