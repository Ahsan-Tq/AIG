import {installSheet} from './sheet'
import {frames} from './frames'
const artwork=new URL('./scenery.png',import.meta.url).href
import {useEffect,useReducer,useRef,useState} from 'react'
import {ArrowLeft,ArrowRight,Bell,BellOff,ArrowUpRight,Focus,History,MapPin,Maximize,Minus,Pause,Play,Plus,RotateCcw,SlidersHorizontal,Terminal,X} from 'lucide-react'
import {Scenarios} from '../Scenarios'
import {worlds} from './catalog'
import {events,traits,xOf,yOf,type WorldDefinition} from './model'
import {available,defaults,Session} from './simulation'
import {mount} from './view'
import './school.css'

// Retain small raster previews only. No session, observer or animation survives the draw.
const previews=new Map<string,HTMLCanvasElement>()
function Cover({def,enter}:{def:WorldDefinition;enter:()=>void}){
  const canvas=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const target=canvas.current!
    function paint(){
      let image=previews.get(def.id)
      if(!image){
        image=document.createElement('canvas')
        image.width=target.width;image.height=target.height
        const m=def.create()
        mount(image,new Session(m),def.preview<0?m.spawn:def.preview,()=>{}).dispose()
        previews.set(def.id,image)
      }
      target.getContext('2d')!.drawImage(image,0,0)
    }
    const task=requestAnimationFrame(paint)
    return ()=>cancelAnimationFrame(task)
  },[def])
  return <button className="world-cover" onClick={enter} aria-label={'Enter '+def.title} aria-describedby={'summary-'+def.id}>
    <canvas width={600} height={336} ref={canvas} aria-hidden="true"/>
    <span className="world-number">{def.id}</span>
    <span className="world-name">{def.title}<ArrowUpRight/></span>
    <span className="world-summary" id={'summary-'+def.id}>{def.description}</span>
  </button>
}

function controlBell(audio:AudioContext){
  const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime
  osc.frequency.value=985
  gain.gain.setValueAtTime(.07,now)
  gain.gain.exponentialRampToValueAtTime(.0001,now+.85)
  osc.connect(gain).connect(audio.destination)
  osc.start();osc.stop(now+.86)
}

function Explore({active,def,back}:{active:boolean;def:WorldDefinition;back:()=>void}){
  const [s,setSession]=useState(()=>new Session(def.create()))
  const [seed,setSeed]=useState(String(defaults.seed))
  const [settings,toggle]=useState(false)
  const [input,setInput]=useState('')
  const sound=useRef<AudioContext|null>(null)
  const canvas=useRef<HTMLCanvasElement>(null)
  const view=useRef<ReturnType<typeof mount>|null>(null)
  const [,refresh]=useReducer(n=>n+1,0)
  useEffect(()=>{
    if(!active)return
    let bell=s.bell
    window.scrollTo(0,0)
    const v=mount(canvas.current!,s,undefined,()=>{
      if(bell!==s.bell&&sound.current)controlBell(sound.current)
      bell=s.bell
      refresh()
    })
    view.current=v
    return ()=>{v.dispose();view.current=null}
  },[s,s.map,active])
  useEffect(()=>()=>{void sound.current?.close()},[])
  const people=s.map.residents
  if(!active)return null
  const incidents=s.map.incidents??events
  const o=s.selected
  function update(follow=false){
    if(follow)view.current?.follow()
    view.current?.invalidate()
    refresh()
  }
  function reset(){
    setSession(new Session(def.create(),{...s.options,seed:Number(seed)||0}))
    setInput('');toggle(false)
  }
  return <section className="campus" aria-label={def.title}>
    <div className="world-bar">
      <button onClick={back}><ArrowLeft/> Worlds</button>
      <span className="world-title">{def.id} / {def.title}</span>
      <span className="clock">{s.time} · {s.period.label} · {s.weather}</span>
      <button title="Schedule bell sound" aria-label="Schedule bell sound" aria-pressed={!!sound.current} onClick={()=>{
        if(sound.current){void sound.current.close();sound.current=null}
        else {sound.current=new AudioContext();void sound.current.resume()}
        refresh()
      }}>{sound.current?<Bell/>:<BellOff/>}</button>
      <button onClick={()=>{s.playing=!s.playing;update()}}>{s.playing?<><Pause/>Pause</>:<><Play/>Play</>}</button>
      <button onClick={reset}><RotateCcw/>Reset</button>
      <button aria-label="Experiment settings" title="Experiment settings" aria-expanded={settings}
        onClick={()=>toggle(!settings)}><SlidersHorizontal/></button>
    </div>
    {settings&&<div className="experiment">
      <label>Seed <input type="text" inputMode="numeric" value={seed} onChange={e=>setSeed(e.target.value.replace(/\D/g,'').slice(0,9))}/></label>
      <button onClick={reset}>Restart with seed <ArrowRight/></button>
      <label>Events every <select value={s.options.interval} onChange={e=>{s.options.interval=Number(e.target.value);refresh()}}>
        {[0,10,18,30,60].map(i=><option key={i} value={i}>{i?i+'s':'Off'}</option>)}</select></label>
      {incidents.map(k=><label key={k}><input type="checkbox" checked={s.options.enabled.includes(k)} onChange={e=>{
        s.options.enabled=e.target.checked?incidents.filter(i=>s.options.enabled.includes(i)||i===k):s.options.enabled.filter(i=>i!==k)
        refresh()
      }}/>{k}</label>)}
    </div>}
    <div className="world-grid">
      <div className="world-stage">
        <div className="world-scene">
          <canvas ref={canvas} tabIndex={0} aria-label="World map. Click floor to walk, objects to inspect. Drag or use arrows to pan. Plus and minus zoom. Home follows AIG."/>
          <div className="world-locator"><MapPin/>{s.zone}</div>
          <div className="world-camera">
            <button aria-label="Zoom in" title="Zoom in" onClick={()=>view.current?.zoom(1.3)}><Plus/></button>
            <button aria-label="Zoom out" title="Zoom out" onClick={()=>view.current?.zoom(1/1.3)}><Minus/></button>
            <button aria-label="World overview" title="World overview" onClick={()=>view.current?.fit()}><Maximize/></button>
            <button aria-label="Reset camera" title="Reset camera and follow AIG" onClick={()=>view.current?.follow(true)}><Focus/></button>
          </div>
          {!s.playing&&<span className="world-paused">Paused</span>}
        </div>
        <form onSubmit={e=>{
          e.preventDefault()
          if(!input.trim())return
          const ok=s.command(input)
          if(ok)setInput('')
          update(ok&&s.aig.activity==='Walking')
        }}>
          <Terminal size={18}/><input aria-label="Local command" maxLength={120} value={input}
            onChange={e=>setInput(e.target.value)} placeholder="Go to a destination or inspect an object…"/>
          <button aria-label="Run command" className="primary"><ArrowRight/></button>
        </form>
      </div>
      <aside aria-label="Simulation telemetry">
        <section>
          <h2>Observation <span>{s.playing?'● Live':'Paused'}</span></h2>
          <div className="row"><span>AIG · {s.map.vehicle?.aboard&&s.aig.activity==='Walking'?'Piloting':s.aig.activity}</span><span>{xOf(s.aig.cell,s.n)}, {yOf(s.aig.cell,s.n)}</span></div>
          {s.map.vehicle&&<div className="actions">
            <button onClick={()=>{s.transfer();update(true)}}>{s.map.vehicle.aboard?'Disembark':'Board'} · {s.map.vehicle.kind}</button>
            <button onClick={()=>update(s.returnToDock())}>Return to dock</button>
          </div>}
          {s.map.stairs&&<button onClick={()=>update(s.request(s.map.objects.get(s.map.stairs!.cell)!,'Use'))}>{s.map.objects.get(s.map.stairs.cell)?.name} ↕</button>}
          <select aria-label="Travel to destination" value="" onChange={e=>{
            const name=e.target.value
            update(s.walk(s.map.places[name],name))
          }}><option value="" disabled>Travel to…</option>
            {s.destinations().map(n=><option key={n}>{n}</option>)}
          </select>
          {o?<div className="inspection">
            <div className="row">{o.name}<button aria-label="Close inspection" onClick={()=>{s.selected=undefined;update()}}><X/></button></div>
            <p>{o.properties.zone} · {s.state(o)}</p>
            {['Open','Searched'].includes(o.state)&&<p>{o.properties.contents}</p>}
            <div className="actions">{available(o).map(a=><button key={a} onClick={()=>update(s.request(o,a))}>{a}</button>)}</div>
          </div>:<p>Click a tile to walk or an object to inspect. Drag to pan.</p>}
        </section>
        <section>
          <h2>Event log <span>Seed {s.options.seed}</span></h2>
          <div className="school-log" role="log">{s.log.map((line,i)=><p key={i+line}><time>{line.slice(0,5)}</time>{line.slice(7)}</p>)}</div>
        </section>
        <section>
          <details><summary>Residents · {people.length}</summary>
            {people.map(a=><p key={a.name}>{a.name} · {a.activity} · {s.map.tiles[a.cell].zone}</p>)}
          </details>
        </section>
        <section>
          <h2>Personality <span>Inactive</span></h2>
          <p>Manual control. No autonomous decisions or simulated feelings.</p>
          <details><summary>Trait schema</summary>
            <p>Initial values, temporary states and long-term changes are unset.</p>
            <div className="traits">{traits.map(t=><span key={t}>{t} —</span>)}</div>
          </details>
        </section>
      </aside>
    </div>
    <div className="world-help">Manual testing · Type “go to” followed by a destination, or “stop”. Select objects for actions.</div>
  </section>
}

export function Worlds({active}:{active:boolean}){
  const [status,setStatus]=useState('loading')
  useEffect(()=>{
    const img=new Image()
    let stopped=false
    img.src=artwork
    img.decode().then(()=>{
      if(stopped)return
      if(img.naturalWidth!==16*144||img.naturalHeight!==192*Math.ceil(frames.length/16))throw Error('Atlas mismatch')
      installSheet(img)
      previews.clear()
      setStatus('ready')
    }).catch(()=>{if(!stopped)setStatus('error')})
    return ()=>{stopped=true}
  },[])
  if(!active&&status!=='ready')return null
  if(status==='error')return <p role="alert">Sandbox artwork failed to load. Reload to retry.</p>
  if(status!=='ready')return <p role="status">Loading world artwork…</p>
  return <Gallery active={active}/>
}
function Gallery({active}:{active:boolean}){
  const [world,choose]=useState<WorldDefinition>()

  const last=useRef<string>('')
  useEffect(()=>{
    if(active&&!world&&last.current){
      document.querySelector<HTMLButtonElement>('.world-cover[aria-label="Enter '+last.current+'"]')?.focus()
    }
  },[active,world])
  const [archive,setArchive]=useState(false)
  if(world)return <Explore active={active} def={world} back={()=>choose(undefined)}/>
  if(!active)return null
  if(archive)return <><button className="back" onClick={()=>setArchive(false)}>← Worlds</button><Scenarios active/></>
  return <section className="campus world-index">
    <div className="world-bar"><h1>Select a world</h1>
      <button onClick={()=>setArchive(true)}><History/>Scenario archive</button></div>
    <div className="world-list">{worlds.map(w=><Cover key={w.id} def={w} enter={()=>{last.current=w.title;choose(w)}}/>)}</div>
  </section>
}
