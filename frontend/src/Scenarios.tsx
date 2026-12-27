import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, ChevronRight, History, Layers, LoaderCircle, X } from 'lucide-react'
import { get, readEvents } from './api'
import { WorldView } from './sandbox/WorldView'
import { propFor, type Scenario, type Point } from './sandbox/world'
import './scenarios.css'

type Saved = { id: number; name: string; setting: string; created_at: string }
type Update = {stage: string; message: string; suggestion?:string; scenario?: Scenario}

function coordinates({x,y}: Point) {
  return '(' + x + ', ' + y + ')'
}

function Inspector({scenario, close}: {scenario: Scenario; close: () => void}) {
  const {world} = scenario
  const {plan} = world
  return <section className="spec" aria-label="Scenario inspector">
    <div className="row">
      <h2 className="card-title"><Layers/>Scenario inspector</h2>
      <button aria-label="Close inspector" onClick={close}><X size={17}/></button>
    </div>
    <h3>{plan.name}</h3>
    <dl>
      <dt>Environment</dt><dd>{plan.setting}{plan.setting !== world.family && ' · '+world.family} · {plan.condition}</dd>
      <dt>Layout</dt><dd>{plan.width} × {plan.height} · {plan.layout} · seed {world.seed}</dd>
      <dt>Terrain</dt><dd>{Object.entries(world.tiles).map(([name,tile])=>tile.passable?name:name+' (blocked)').join(', ')}</dd>
      {plan.features && <>
        <dt>Required</dt><dd>{[...plan.features.required,...plan.features.required_objects].join(', ')||'None'}</dd>
        <dt>Optional</dt><dd>{plan.features.optional.join(', ')||'None'}</dd>
        <dt>Spatial checks</dt><dd>{plan.features.relations.map(s=>s.replaceAll('_',' ')).join(', ')||'General placement'}</dd>
        <dt>Equipment</dt><dd>{plan.features.equipment.map(s=>s.replaceAll('_',' ')).join(', ')||'Default'}</dd>
      </>}
      <dt>Agent</dt><dd>{plan.role} at {coordinates(world.agent.position)}</dd>
      <dt>Resources</dt><dd>{Object.entries(plan.resources).map(([k,v])=>k+' '+v).join(' · ')}</dd>
      <dt>Objective</dt><dd>{plan.objective ? plan.objective.text+' → '+world.objective_target_id : 'Open-ended'}</dd>
    </dl>
    <details>
      <summary>Objects and rules ({world.objects.length})</summary>
      {world.objects.map((item,i)=>{
        const rule=world.rules[i]
        return <div key={item.id} className="rule">
          {propFor(world,item.kind)?.name??item.id} {coordinates(item.position)}{item.hazard && ' · hazard'}
          <p>{rule.interaction} → {rule.consequence.replaceAll('_',' ')}
            {rule.resource && ' '+rule.amount+' '+rule.resource}</p>
        </div>
      })}
    </details>
    <details>
      <summary>World specification · JSON</summary>
      <pre tabIndex={0}>{JSON.stringify(world,null,2)}</pre>
    </details>
  </section>
}

export function Scenarios({active}: {active:boolean}) {
  const controller=useRef<AbortController|null>(null)
  const [reusable,setReusable]=useState(false)
  const [prompt,setPrompt] = useState('')
  const [current,setCurrent] = useState<Scenario>()
  const [library,setLibrary] = useState<Saved[]>()
  const [revision,refresh] = useState(0)
  const [busy,setBusy] = useState(false)
  const [latest,setLatest] = useState<Update>()
  const [error,setError] = useState('')
  const [listError,setListError] = useState(false)

  useEffect(()=>{
    if (!active) return
    let live=true
    get<Saved[]>('scenarios').then(rows=>{
      if (live) { setLibrary(rows); setListError(false) }
    }).catch(()=>{ if (live) setListError(true) })
    return ()=>{ live=false }
  },[active,revision])

  async function generate(vary=false) {
    if (busy || controller.current || !prompt.trim()) return
    const abort=new AbortController()
    controller.current=abort
    setBusy(true)
    setCurrent(undefined)
    setError('')
    setLatest(undefined)
    try {
      const response=await fetch('/api/scenarios', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({prompt:prompt.trim(),vary}), signal:abort.signal,
      })
      if (!response.ok || !response.body) {
        const problem=await response.json().catch(()=>null)
        setError(typeof problem?.detail==='string'?problem.detail:'Check the description and try again.')
        return
      }
      await readEvents<Update>(response.body, event=>{
        if (event.stage==='error') { setLatest(event); setError(event.message); return }
        setLatest(event)
        if (event.stage==='complete' && event.scenario) {
          setReusable(event.scenario.world.version===3)
          setCurrent(event.scenario)
          refresh(n=>n+1)
        }
      })
    } catch {
      if (abort.signal.aborted) { setLatest(undefined); return }
      setError('Generation interrupted. Check saved scenarios before retrying.')
      refresh(n=>n+1)
    } finally { controller.current=null; setBusy(false) }
  }

  async function open(id:number) {
    setBusy(true)
    setCurrent(undefined)
    setError('')
    setLatest(undefined)
    try {
      const saved=await get<Scenario>('scenarios/'+id)
      setReusable(saved.world.version===3)
      setPrompt(saved.prompt)
      setCurrent(saved)
    } catch { setError('Unable to open that specification. Check the server and saved data.') }
    finally { setBusy(false) }
  }

  if (!active) return null
  if (current) return <WorldView key={current.id} scenario={current}
    back={()=>{ setCurrent(undefined);setLatest(undefined) }}
    inspector={close=><Inspector scenario={current} close={close}/>}/>
  return <section className="scenario" aria-label="Sandbox">
    <div className="composer">
      <h1>Scenario generator</h1>
      <p id="settings-hint">Describe an indoor or outdoor place, a natural setting or a space scene. Wandering needs no goal.</p>
      <p>Static preview. Explore the layout and inspect props. Movement and actions are not simulated.</p>
      <form onSubmit={e=>{ e.preventDefault(); void generate() }}>
        <textarea aria-label="Environment description" aria-describedby="settings-hint" maxLength={1600}
          placeholder="Describe the setting, your role and an optional objective…"
          value={prompt} disabled={busy} onChange={e=>{
            setReusable(false)
            setPrompt(e.target.value)
            setCurrent(undefined)
            setLatest(undefined)
            setError('')
          }}/>
        <div className="row">
          <span>{prompt.length} / 1600</span>
          <button type="submit" className="primary" disabled={busy || !prompt.trim()}>
            {reusable?'Reopen saved':'Generate Environment'} <ArrowRight size={16}/>
          </button>
        </div>
        {reusable && <button disabled={busy} type="button" className="back" onClick={()=>void generate(true)}>Vary layout locally</button>}
      </form>
      <div className="generation" role="status">
        {busy && <><LoaderCircle size={15} className="animate-spin"/>{latest?.message ?? 'Connecting to AIG…'}</>}
        {busy && latest?.stage==='waiting' && <button className="back" onClick={()=>controller.current?.abort()}>Cancel</button>}
        {!busy && !error && latest?.stage==='complete' && <><Check size={15}/>{latest.message}</>}
      </div>
      {error && <p className="warning" role="alert">{error}</p>}
      {error && latest?.suggestion && <div>
        <p>Simplified description for review</p>
        <p>{latest.suggestion}</p>
        <button className="back" onClick={()=>{
          setPrompt(latest.suggestion!);setLatest(undefined);setError('');setReusable(false)
        }}>Use this description</button>
      </div>}
    </div>
    <aside aria-label="Saved scenarios">
      <h2 className="card-title"><History/>Saved scenarios</h2>
      {listError ? <button className="back" onClick={()=>refresh(n=>n+1)}>Retry loading scenarios</button>
        : !library ? <p>Loading…</p> : !library.length ? <p>No saved scenarios yet.</p> :
        library.map(row=><button key={row.id} className="row saved-plan" disabled={busy}
          onClick={()=>open(row.id)}>
          <span>{row.name}<small>{row.setting} · #{row.id}</small></span><ChevronRight size={15}/>
        </button>)}
    </aside>
  </section>
}
