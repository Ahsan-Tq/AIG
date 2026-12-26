import { useEffect, useRef, useState } from 'react'
import { Focus, Minus, Pause, Play, Plus, RotateCcw, StepForward, Trash2 } from 'lucide-react'
import { createHabitat } from './scene'
import type { Command, Snapshot, World } from './types'
import './habitat.css'

const endpoint='/api/sandbox'
const signed=(n:number)=>n>0?'+'+n:String(n)
const coords=(cell:number,size:number)=>cell%size+', '+Math.floor(cell/size)
const interval=850

function Terminal({state}:{state:Snapshot}) {
  const {world:w,decision:d,size}=state
  const pick=d.options[0]
  const [all,setAll]=useState(false)
  return <aside className="telemetry" aria-label="Observation terminal">
    <div className="lab-line"><h2>Observation terminal</h2><span>({coords(w.cell,size)})</span></div>
    <section>
      <div className="lab-line">Energy <b>{w.energy} / 100</b></div>
      <progress max={100} value={w.energy} aria-label="Energy"/>
      <div className="lab-line"><span>Crystals <b>{w.shards}</b></span><span>Beacons <b>{w.beacons}</b></span></div>
    </section>
    <section>
      <h3>Current objective</h3>
      <div className="lab-line"><strong>{pick.objective}</strong><b>{pick.score.toFixed(2)}</b></div>
      <p>{pick.action}{pick.target!==null && (pick.action==='Move'?' toward (':' at (')+coords(pick.target,size)+')'}</p>
      <p className="dim">{pick.reason} · highest utility</p>
      <div className="lab-line"><span>Curiosity {d.curiosity}%</span><span>Uncertainty {d.uncertainty}%</span></div>
    </section>
    <section>
      <div className="lab-line"><h3>Available actions</h3><span>Utility</span></div>
      <div className="scores">
        {d.options.slice(0,all?undefined:4).map(option=><div className="lab-line" key={option.target??'idle'}>
          <span>{option.objective} {option.target!==null && '('+coords(option.target,size)+')'}</span>
          <b>{option.score.toFixed(2)}</b>
        </div>)}
      </div>
      {d.options.length>4 && <button className="link" onClick={()=>setAll(!all)}>{all?'Show top four':'View all '+d.options.length}</button>}
    </section>
    <section>
      <h3>Perceived objects</h3>
      <p>{d.nearby.map(o=>o.kind+' ('+coords(o.cell,size)+')').join(' · ')||'None within range'}</p>
      <h3>Discovered areas · {w.seen.length}/{size*size} tiles</h3>
      <p>{w.areas.join(' · ')}</p>
    </section>
    <section>
      <h3>Retrieved memories · {state.trials} trials</h3>
      {!Object.keys(d.memories).length && <p>No prior trials for known objects</p>}
      {Object.entries(d.memories).map(([key,m])=><details key={key}>
        <summary>{key} × {m.count} · {signed(+m.energy.toFixed(1))} energy</summary>
        <p>Mean crystals {signed(+m.shards.toFixed(1))} · beacons {signed(+m.beacons.toFixed(1))}</p>
        <p>Last trial · seed {m.last.seed}, step {m.last.tick} · {m.last.outcome}</p>
      </details>)}
      {d.references.length>0 && <><h3>Research · name matches only</h3>
        {d.references.map(r=><p key={r.id}>{r.name} #{r.id}{r.source && <><br/>{r.source.question} · Entry #{r.source.id} [{r.source.number}]</>}</p>)}</>}
    </section>
  </aside>
}

function Log({world,recent}:{world:World; recent:Snapshot['recent']}) {
  const {choice,outcome,delta,memories}=world.last
  return <section className="experiment-log">
    <div className="lab-line"><h2>Experience log</h2><span>Simulated memory</span></div>
    <p>{choice && choice.action+' · '}{outcome} {delta && ' / '+signed(delta.energy)+' energy'}</p>
    <p className="dim">{memories.join(' · ')||'No new discoveries this step'}</p>
    <details><summary>Recent episodes ({recent.length})</summary>
      <ol>{recent.map((e,i)=><li key={i}><b>{e.seed} / {e.tick}</b> {e.outcome}
        {e.memories.length>0 && <p className="dim">{e.memories.join(' · ')}</p>}</li>)}</ol>
    </details>
  </section>
}

export default function Sandbox() {
  const [state,setState]=useState<Snapshot>()
  const [playing,play]=useState(false)
  const [speed,setSpeed]=useState(1)
  const [seed,setSeed]=useState('')
  const [retain,keep]=useState(true)
  const [tool,setTool]=useState('')
  const [error,setError]=useState('')
  const [retry,reconnect]=useState(0)
  const [busy,setBusy]=useState(false)
  const host=useRef<HTMLDivElement>(null)
  const scene=useRef<ReturnType<typeof createHabitat> | null>(null)
  const sending=useRef(false)
  const revision=state?.revision
  const ready=!!state

  function accept(next:Snapshot) {
    setState(previous=>previous && previous.revision>=next.revision?previous:next)
  }
  useEffect(()=>{
    if(playing || busy) return
    const controller=new AbortController()
    async function watch(){
      try {
        while(!controller.signal.aborted) {
          const response=await fetch(endpoint+(revision?'?after='+revision:''),{signal:controller.signal})
          if(!response.ok) throw Error()
          const next:Snapshot|null=await response.json()
          if(next) {accept(next);return}
        }
      } catch {
        if(!controller.signal.aborted) setError('Connection lost. Reconnect to load the latest experiment.')
      }
    }
    void watch()
    return ()=>controller.abort()
  },[revision,playing,busy,retry])

  async function send(command:Command) {
    if(!revision || sending.current) return
    sending.current=true
    setBusy(true)
    setError('')
    try {
      const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...command,revision})})
      const result=await response.json()
      if(!response.ok) throw Error(typeof result.detail==='string'?result.detail:'Check the experiment settings.')
      accept(result)
      if(command.op==='reset' || command.op==='forget') {
        setSeed('')
        scene.current?.zoom(0)
      }
    } catch(e) {
      play(false)
      setError(e instanceof Error?e.message:'Could not update the experiment.')
    } finally {
      sending.current=false
      setBusy(false)
    }
  }

  const place=useRef<((cell:number)=>void) | null>(null)
  place.current=cell=>{if(tool && !playing) void send({op:'edit',cell,kind:tool})}
  useEffect(()=>{
    if(!host.current || !state) return
    const game=createHabitat(host.current,state,cell=>place.current?.(cell))
    scene.current=game
    return ()=>game.destroy()
  },[ready])
  useEffect(()=>{if(state) scene.current?.update(state,speed)},[state])
  useEffect(()=>{scene.current?.editMode(!!tool)},[tool])
  useEffect(()=>{
    if(!playing || busy) return
    const timer=window.setTimeout(()=>void send({op:'step'}),interval/speed)
    return ()=>clearTimeout(timer)
  },[playing,speed,revision,busy])

  function reset(forget=false) {
    if(!state) return
    if((forget || !retain) && !window.confirm('Clear all simulated episodes and learned outcomes, then restart the habitat?')) return
    setTool('')
    void send({op:forget?'forget':'reset',retain,seed:seed===''?state.world.seed:Number(seed)})
  }

  if(!state) return <div className="lab">{error?<button onClick={()=>{setError('');reconnect(n=>n+1)}}>{error}</button>:'Opening habitat…'}</div>
  const {world}=state
  const locked=busy||playing
  return <section className="lab" aria-label="Autonomous sandbox">
    <div className="lab-bar">
      <div><h1>Sandbox</h1><span>Meadow island</span></div>
      <div className="transport">
        <button className="start" onClick={()=>{setTool('');play(!playing)}}>
          {playing?<Pause/>:<Play/>}{playing?'Pause':world.tick?'Resume':'Play'}
        </button>
        <button disabled={locked} onClick={()=>send({op:'step'})}><StepForward/>Step</button>
        <select aria-label="Simulation speed" value={speed} onChange={e=>setSpeed(Number(e.target.value))}>
          {[.5,1,2,4].map(v=><option key={v} value={v}>{v}×</option>)}
        </select>
      </div>
    </div>
    {error && <p role="alert">{error} <button className="link" onClick={()=>{setError('');reconnect(n=>n+1)}}>Reconnect</button></p>}
    <div className="lab-layout">
      <div>
        <div className="habitat">
          <div ref={host} className="island" tabIndex={0} role="group"
            aria-label="Meadow island. Drag or use arrows to pan. Scroll or use plus and minus to zoom. Home fits the island."/>
          <div className="tick">{playing?'Running':'Paused'} · Step {world.tick} · Seed {world.seed}</div>
          <div className="camera">
            <button aria-label="Zoom in" onClick={()=>scene.current?.zoom(1.2)}><Plus/></button>
            <button aria-label="Zoom out" onClick={()=>scene.current?.zoom(.8)}><Minus/></button>
            <button aria-label="Fit island" onClick={()=>scene.current?.zoom(0)}><Focus/></button>
          </div>
        </div>
        <div className="tools-row">
          <select aria-label="Edit habitat" disabled={playing} value={tool} onChange={e=>setTool(e.target.value)}>
            <option value="">Observe</option>
            {state.kinds.map(k=><option key={k} value={k}>Place {k}</option>)}
            <option value="remove">Remove object</option>
          </select>
          <span>{tool?'Click a tile to '+(tool==='remove'?'remove an object':'place '+tool):'Drag to pan · Scroll to zoom'}</span>
        </div>
        <Log world={world} recent={state.recent}/>
        <details className="settings">
          <summary>Experiment settings</summary>
          <div className="tools-row">
            <label>Seed <input type="number" min="0" max="999999" placeholder={String(world.seed)} value={seed}
              onChange={e=>setSeed(e.target.value)}/></label>
            <label><input type="checkbox" checked={retain} onChange={e=>keep(e.target.checked)}/> Retain memory</label>
            <button disabled={locked} onClick={()=>reset()}><RotateCcw/>Reset habitat</button>
            <button disabled={locked} onClick={()=>reset(true)}><Trash2/>Clear experimental memory</button>
          </div>
        </details>
      </div>
      <Terminal state={state}/>
    </div>
  </section>
}
