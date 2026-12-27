import { useEffect, useState } from 'react'
import { ArrowRight, Check, ChevronRight, History, Layers, LoaderCircle, X } from 'lucide-react'
import { get, readEvents } from './api'
import './scenarios.css'

type Saved = { id: number; name: string; setting: string; created_at: string }
type Position = { x: number; y: number }
type Specification = {
  seed: number
  family: string
  plan: {
    name: string; setting: string; width: number; height: number; layout: string
    condition: string; role: string; resources: Record<string, number>
    objective: {text: string; action: string; target: string} | null
  }
  agent: {position: Position}
  tiles: Record<string, {passable: boolean}>
  objects: {id: string; position: Position; hazard: boolean}[]
  rules: {interaction: string; consequence: string; resource: string | null; amount: number}[]
  objective_target_id: string | null
}
type Scenario = { id: number; prompt: string; world: Specification }
type Update = {stage: string; message: string; scenario?: Scenario}

function coordinates({x,y}: Position) {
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
      <dt>Agent</dt><dd>{plan.role} at {coordinates(world.agent.position)}</dd>
      <dt>Resources</dt><dd>{Object.entries(plan.resources).map(([k,v])=>k+' '+v).join(' · ')}</dd>
      <dt>Objective</dt><dd>{plan.objective ? plan.objective.text+' → '+world.objective_target_id : 'Open-ended'}</dd>
    </dl>
    <details>
      <summary>Objects and rules ({world.objects.length})</summary>
      {world.objects.map((item,i)=>{
        const rule=world.rules[i]
        return <div key={item.id} className="rule">
          {item.id} {coordinates(item.position)}{item.hazard && ' · hazard'}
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

  async function generate() {
    if (busy || !prompt.trim()) return
    setBusy(true)
    setCurrent(undefined)
    setError('')
    setLatest(undefined)
    try {
      const response=await fetch('/api/scenarios', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({prompt:prompt.trim()}),
      })
      if (!response.ok || !response.body) {
        const problem=await response.json().catch(()=>null)
        setError(typeof problem?.detail==='string'?problem.detail:'Check the description and try again.')
        return
      }
      await readEvents<Update>(response.body, event=>{
        if (event.stage==='error') { setError(event.message); return }
        setLatest(event)
        if (event.stage==='complete' && event.scenario) {
          setCurrent(event.scenario)
          refresh(n=>n+1)
        }
      })
    } catch {
      setError('Generation interrupted. Check saved scenarios before retrying.')
      refresh(n=>n+1)
    } finally { setBusy(false) }
  }

  async function open(id:number) {
    setBusy(true)
    setCurrent(undefined)
    setError('')
    setLatest(undefined)
    try {
      const saved=await get<Scenario>('scenarios/'+id)
      setPrompt(saved.prompt)
      setCurrent(saved)
    } catch { setError('Unable to open that specification. Check the server and saved data.') }
    finally { setBusy(false) }
  }

  if (!active) return null
  return <section className="scenario" aria-label="Sandbox">
    <div className="composer">
      <h1>Scenario generator</h1>
      <p id="settings-hint">Forests, islands, open space, spacecraft interiors, laboratories and rooms.</p>
      <form onSubmit={e=>{ e.preventDefault(); void generate() }}>
        <textarea aria-label="Environment description" aria-describedby="settings-hint" maxLength={1600}
          placeholder="Describe the setting, your role and an optional objective…"
          value={prompt} disabled={busy} onChange={e=>{
            setPrompt(e.target.value)
            setCurrent(undefined)
            setLatest(undefined)
            setError('')
          }}/>
        <div className="row">
          <span>{prompt.length} / 1600</span>
          <button type="submit" className="primary" disabled={busy || !prompt.trim()}>
            Generate Environment <ArrowRight size={16}/>
          </button>
        </div>
      </form>
      <div className="generation" role="status">
        {busy && <><LoaderCircle size={15} className="animate-spin"/>{latest?.message ?? 'Connecting to AIG…'}</>}
        {!busy && !error && latest?.stage==='complete' && <><Check size={15}/>{latest.message}</>}
      </div>
      {error && <p className="warning" role="alert">{error}</p>}
      {current && <Inspector key={current.id} scenario={current} close={()=>{setCurrent(undefined);setLatest(undefined)}}/>}
    </div>
    <aside aria-label="Saved scenarios">
      <h2 className="card-title"><History/>Saved scenarios</h2>
      {listError ? <button className="back" onClick={()=>refresh(n=>n+1)}>Retry loading scenarios</button>
        : !library ? <p>Loading…</p> : !library.length ? <p>No saved scenarios yet.</p> :
        library.map(row=><button key={row.id} className="row saved-plan" disabled={busy}
          aria-current={row.id===current?.id} onClick={()=>open(row.id)}>
          <span>{row.name}<small>{row.setting} · #{row.id}</small></span><ChevronRight size={15}/>
        </button>)}
    </aside>
  </section>
}
