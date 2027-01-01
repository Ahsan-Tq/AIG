import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Plus, Terminal, X } from 'lucide-react'
import { EvidenceLink } from './Evidence'
import { Formation, type Motion } from './Formation'
import './sandbox.css'

type Event = { time: string; label: string; text: string; link?: string }
type World = {environment:string; objective:string; resources:string[]; conditions:string[]; constraints:string[]; actions:string[]; remaining:number; status:string}
async function post(path:string, body?:unknown) {
  const response=await fetch('/api/experiments'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  if(!response.ok) {
    const detail=(await response.json().catch(()=>null))?.detail
    throw Object.assign(new Error(typeof detail==='string'?detail:'Request failed. Check the backend.'),{status:response.status})
  }
  return response.json()
}

// Stays mounted while other pages are open, so a conversation survives a visit to Knowledge.
export function Sandbox({visible}:{visible:boolean}) {
  const [status, setStatus] = useState<'Dormant' | 'Active' | 'Suspended'>('Dormant')
  const [scenario, setScenario] = useState('')
  const [draft, setDraft] = useState('')
  const [message, setMessage] = useState('')
  const [events, setEvents] = useState<Event[]>([])
  const [preview, setPreview] = useState<Motion>()
  const dialog = useRef<HTMLDialogElement>(null)
  const log = useRef<HTMLOListElement>(null)
  const active = status === 'Active'
  function record(label: string, text: string) {
    const time = new Date().toLocaleTimeString('en-GB')
    setEvents(previous => [...previous, { time, label, text }])
    requestAnimationFrame(() => log.current?.lastElementChild?.scrollIntoView({ block: 'nearest' }))
  }
  const key=useRef(''), revision=useRef(0), locked=useRef(false), controlling=useRef(false)
  const [busy,setBusy]=useState(false),[speech,say]=useState(''),[expression,express]=useState(''),[world,updateWorld]=useState<World|null>(null)
  useEffect(()=>()=>{revision.current++;if(key.current)void post('/'+key.current+'/control/terminate').catch(()=>{})},[])
  function end(){
    key.current='';setStatus('Dormant');setMessage('');setScenario('');updateWorld(null);say('');express('')
  }
  async function turn(kind:string,text='',count=1){
    if(locked.current||!key.current)return
    locked.current=true;setBusy(true)
    const token=revision.current
    try{
      for(let i=0;i<count;i++){
        setPreview('Retrieving')
        const request=post('/'+key.current+'/turn',{kind,text})
        const pulse=window.setInterval(async()=>{
          try {
            const r=await fetch('/api/experiments/'+key.current+'/phase')
            if(!r.ok)return
            const {phase}=await r.json()
            if(token===revision.current && locked.current && (phase==='Retrieving'||phase==='Generating'))setPreview(phase)
          } catch { /* The turn request reports connection errors. */ }
        },500)
        const result=await request.finally(()=>clearInterval(pulse))
        if(token!==revision.current)return
        say(result.speech);express(result.expression);updateWorld(result.world)
        const time=new Date().toLocaleTimeString('en-GB')
        setEvents(prev=>[...prev,...result.events.map((e:Event)=>({...e,time}))])
        const learned=result.events.some((e:Event)=>e.label==='New memory')
        setPreview(learned?'Acquiring':/curio|surpris|concern|frustrat/i.test(result.expression)?'Curious':'Calm')
        if(!result.world?.remaining)break
      }
    }catch(error){
      if(token===revision.current){record('Error',error instanceof Error?error.message:'Turn unavailable.')
        if((error as {status?:number}).status===429)setStatus('Suspended')
        if((error as {status?:number}).status===404)end()
        setPreview(undefined)}
    }finally{locked.current=false;setBusy(false)}
  }
  async function change(next:typeof status){
    if(controlling.current)return
    controlling.current=true
    const token=++revision.current
    try{
      if(status==='Dormant'){
        const result=await post('')
        if(token!==revision.current){await post('/'+result.id+'/control/terminate');return}
        key.current=result.id;setEvents([]);say('');express('');updateWorld(null)
        setStatus('Active');record('System','Experiment initiated.');if(scenario)record('Scenario',scenario)
        void turn(scenario?'scenario':'awaken',scenario)
      }else{
        const op=next==='Dormant'?'terminate':next==='Suspended'?'suspend':'resume'
        await post('/'+key.current+'/control/'+op)
        setPreview(undefined);setStatus(next);record('System',op==='suspend'?'Experiment suspended.':op==='resume'?'Experiment resumed.':'Experiment terminated.')
        if(op==='terminate')end()
      }
    }catch(e){
      record('Error',e instanceof TypeError?'Cannot reach the local API.':e instanceof Error?e.message:'Request failed.')
      if((e as {status?:number}).status===404)end()
    }finally{controlling.current=false}
  }
  return <section className="sandbox" aria-label="Sandbox" hidden={!visible}>
    <div className="sb-head">
      <h1>{scenario ? 'Scenario experimentation' : 'Free conversation'}</h1>
      <div className="sb-controls">
        <button onClick={() => change(active ? 'Suspended' : 'Active')}>
          {active ? 'Suspend' : status === 'Suspended' ? 'Resume' : 'Initiate'} Experiment
        </button>
        <button disabled={status === 'Dormant'} onClick={() => change('Dormant')}>Terminate Experiment</button>
      </div>
    </div>
    <div className="sb-stage">
      <div className="sb-portrait">
        <div className="sb-visual"><Formation motion={status==='Suspended'?'Suspended':preview ?? status} visible={visible}/></div>
        <div className="sb-response" aria-live="polite">
          <span className="sb-label">AIG · {expression && active ? expression : status}</span>
          <p>{speech || (busy?'Awaiting AIG’s response…':'Awaiting experiment.')}</p>
        </div>
      </div>
      <aside className="sb-activity">
        <h2><Terminal size={16}/> Cognitive activity</h2>
        <ol ref={log} role="log" aria-label="Experiment events">
          {events.length === 0 && <li>Awaiting experiment events.</li>}
          {events.map((event, i) => <li key={i}>
            <span className="sb-label">{event.time} · {event.label}</span>
            <p>{event.text} {event.link && <EvidenceLink link={event.link}>Evidence</EvidenceLink>}</p>
          </li>)}
        </ol>
        <div className="sb-preview">
          {world && <><details><summary>{world.environment} · {world.remaining} steps left</summary>
            {Object.entries(world).filter(([k])=>k!=='environment').map(([k,v])=><p key={k}>{k}: {Array.isArray(v)?v.join(', '):typeof v==='object'&&v?Object.entries(v).map(([a,r])=>a+' → '+r).join(', '):String(v??'—')}</p>)}</details>
            <button disabled={!active||busy||!world.remaining} onClick={()=>turn('step')}>Next step</button> · <button disabled={!active||busy||!world.remaining} onClick={()=>turn('step','',3)}>Run up to 3 steps</button></>}
        </div>
      </aside>
    </div>
    <form onSubmit={e => {
      e.preventDefault()
      if (!active || !message.trim()) return
      record('You', message.trim());void turn('message',message.trim())
      setMessage('')
    }}>
      <input aria-label="Conversation message" placeholder={active ? 'Write a message…' : 'Initiate an experiment to write a message'} disabled={!active} maxLength={2000} value={message} onChange={e => setMessage(e.target.value)}/>
      <button className="sb-send" disabled={!active || busy || !message.trim()}>Send <ArrowUp size={16}/></button>
    </form>
    <div className="sb-tools">{['teach','research'].map(kind=><button key={kind} disabled={!active||busy||!message.trim()} onClick={()=>{record('You · '+kind,message);void turn(kind,message);setMessage('')}}>{kind==='teach'?'Teach from input':'Research input (once)'}</button>)}</div>
    <button className="sb-scenario" disabled={busy || status === 'Suspended'} onClick={() => {
      setDraft(scenario)
      dialog.current?.showModal()
    }}><Plus size={15}/> Introduce scenario</button>
    <dialog className="panel" ref={dialog} aria-labelledby="scenario-title">
      <div className="row"><h2 id="scenario-title">Introduce scenario</h2><button aria-label="Close" onClick={() => dialog.current?.close()}><X size={18}/></button></div>
      <textarea aria-label="Scenario description" placeholder="Describe a situation or dilemma…" value={draft} maxLength={2000} onChange={e => setDraft(e.target.value)}/>
      <div className="row">
        <button onClick={() => {
          setScenario('')
          if (active) {record('System','Free conversation');void turn('scenario','')}
          dialog.current?.close()
        }}>Free conversation</button>
        <button disabled={!draft.trim()} onClick={() => {
          setScenario(draft.trim())
          if (active) {record('Scenario',draft.trim());void turn('scenario',draft.trim())}
          dialog.current?.close()
        }}>Set scenario</button>
      </div>
    </dialog>
  </section>
}
