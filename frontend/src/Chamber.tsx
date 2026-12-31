import {useEffect,useRef,useState} from 'react'
import {Armchair,Table2,RectangleVertical,LampDesk,Clock,Square,Vault,Coffee,Volleyball,KeyRound,Sprout,GitBranch,Flower2,Bean,Mountain,Droplets,Waves,Bug,Cat,Bird,Magnet,Timer,Triangle,Microscope,BatteryFull,Box,Flame,Lightbulb,Scale,Compass,Orbit,Earth,Eclipse,Sun,Gem,Sparkles,Satellite,Rocket,Telescope,BookOpen,Newspaper,Map as MapIcon,Monitor,Smartphone,Camera,Radio,Bot,Speaker,Calculator,Search,Plus,X} from 'lucide-react'
import {Profile} from './Profile'
import {Miniature,miniatures} from './Miniature'
import './chamber.css'
const icons={Armchair,Table2,RectangleVertical,LampDesk,Clock,Pillow:Square,Vault,Coffee,Volleyball,KeyRound,Sprout,GitBranch,Flower2,Bean,Mountain,Droplets,Waves,Bug,Cat,Bird,Magnet,Timer,Triangle,Microscope,BatteryFull,IceCreamBowl:Box,Flame,Lightbulb,Scale,Compass,Orbit,Earth,Eclipse,Sun,Gem,Sparkles,Satellite,Rocket,Telescope,BookOpen,Newspaper,Map:MapIcon,Monitor,Smartphone,Camera,Radio,Bot,Speaker,Calculator}
type Spec={name:string;icon:keyof typeof icons;size:number;category:string}
type Body={angle?:number;z?:number;x:number;y:number;id:string;name:string;state:string}
type Event={seq:number;time:number;text:string;category:string;ref?:string}
type Frame={activity:string;status:string;clock:number;look:number;agent:Body;objects:Body[];events:Event[];ready:boolean}
const base='/api/chamber'
async function call(path:string,method='GET',body?:unknown){
 const r=await fetch(base+path,{method,headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined})
 if(!r.ok)throw Error((await r.json()).detail||'Chamber unavailable')
 return r.json()
}
function Room({f,library,pick,selected}:{f?:Frame;library:Spec[];pick:(id:string)=>void;selected:string}){
 const agent=f?.agent||{x:.5,y:.57}
 const orb=(gaze:number,blink:boolean)=><g transform={`translate(0,${Math.sin((f?.clock||0)*2)*.55})`}><circle cy="-14" r="15" fill="url(#orb-shell)" stroke="#777a7b" strokeWidth=".85"/>{[-4.8,4.8].map(x=><ellipse key={x} cx={x+gaze} cy="-16" rx="2.05" ry={blink?.6:3.25} fill="#f5f6f3"/>)}</g>
 const clock=f?.clock||0
 return <svg className="ch-view" viewBox="0 0 720 408" role="img" aria-label="Observation window into the chamber">
 <defs><linearGradient id="ch-material" x2=".65" y2="1"><stop stopColor="#d0cfc4"/><stop offset=".44" stopColor="#92948c"/><stop offset="1" stopColor="#525651"/></linearGradient><radialGradient id="metal" cx=".32" cy=".28" r=".8"><stop stopColor="#d4d4c8"/><stop offset=".5" stopColor="#a4a59c"/><stop offset="1" stopColor="#515550"/></radialGradient>
 <linearGradient id="back-wall" x2="0" y2="1"><stop stopColor="#343637"/><stop offset=".45" stopColor="#555655"/><stop offset="1" stopColor="#303232"/></linearGradient>
 <linearGradient id="floor" x2=".1" y2="1"><stop stopColor="#555655"/><stop offset="1" stopColor="#262728"/></linearGradient>
 <radialGradient id="orb-shell" cx=".35" cy=".21" r=".75"><stop stopColor="#424445"/><stop offset=".39" stopColor="#191a1b"/><stop offset="1" stopColor="#070708"/></radialGradient>
 <radialGradient id="pool"><stop stopColor="#cfcebf" stopOpacity=".19"/><stop offset="1" stopColor="#cfcebf" stopOpacity="0"/></radialGradient>
 <radialGradient id="shadow"><stop stopColor="#080909" stopOpacity=".8"/><stop offset="1" stopOpacity="0"/></radialGradient>
 </defs>
 <rect width="720" height="408" fill="#242627"/><path d="M0 0H720L604 50H116Z" fill="#191b1c"/>
 <path d="M116 50H604V217H116Z" fill="url(#back-wall)"/>
 <path d="M0 0L116 50V217L0 318Z" fill="#303233"/><path d="M720 0L604 50V217L720 318Z" fill="#292b2c"/>
 {[180,302,424,546].map(x=><path key={x} d={'M'+x+' 51v165'} stroke="#272929" opacity=".55"/>)}
 <path d="M0 318L116 217H604L720 318V408H0Z" fill="url(#floor)"/>
 {[0,1,2,3,4,5,6].map(i=><path key={i} d={`M${120+i*80} 218L${-130+i*165} 408`} stroke="#343636" opacity=".4"/>)}
 {[239,273,326,392].map(y=><path key={y} d={`M${Math.max(0,116-(y-217)*1.15)} ${y}H${Math.min(720,604+(y-217)*1.15)}`} stroke="#272928" opacity=".24"/>)}
 <path d="M243 20H477L460 28H260Z" fill="#bfc0b9"/><path d="M260 28H460L594 222H126Z" fill="url(#pool)"/>
 <path d="M0 314l116-101h488l116 101v6l-116-100H116L0 321Z" fill="#161819"/><path d="M4 4H716V404H4Z" fill="none" stroke="#151618" strokeWidth="8"/>{[0,1,2,3,4,5,6].map(i=><path key={i} d={`M132 ${74+i*3}h39`} stroke="#262828" strokeWidth="1.5"/>)}<ellipse cx="360" cy="293" rx="295" ry="100" fill="url(#pool)"/>
 {[...(f?.objects||[]),{...agent,id:'agent',name:'AIG',state:''}].sort((a,b)=>a.y-b.y).map(b=>{
 const spec=library.find(s=>s.name===b.name)
 const h=spec?.size||30,scale=.72+b.y*.56,x=360+(b.x-.5)*(470+b.y*210),y=222+b.y*162
 const glow=['Flame','Sun model','Light bulb','Desk lamp'].includes(b.name)&&b.state!=='off'
 return <g key={b.id} style={{transform:`translate(${x}px,${y}px) scale(${scale})`,transition:f?.status==='active'?'transform .16s linear':'none'}} onClick={()=>pick(b.id)}>
 <title>{b.name}</title><ellipse rx={h*.65} ry={h*.13} fill="url(#shadow)"/>
 {glow&&<ellipse rx={h*1.4} ry={h*.36} fill="url(#pool)"/>}
 {selected===b.id&&<ellipse rx={h*.6} ry={h*.14} fill="none" stroke="#b7bab3" strokeDasharray="3 4"/>}
 <g transform={`translate(0,${-('z' in b?Number(b.z||0):0)*85})`}>{b.id==='agent'?orb(Math.sign((f?.look||.5)-b.x)*2,clock%4.7>.1&&clock%4.7<.27):b.name==='Black hole anomaly'?<g transform="translate(0,-27) rotate(-13)"><ellipse rx="38" ry="10" fill="none" stroke="#949797" strokeWidth="4"/><circle r="19" fill="#040404" stroke="#e1ded4"/><path d="M-37 0Q0 19 37 0" fill="none" stroke="#dedbd0" strokeWidth="3"/></g>:b.name==='Mirror'?<g><path d="M-18 0L-16 -75L19 -70L16 0Z" fill="#797e7f" stroke="#242626" strokeWidth="4"/><g transform={`translate(${Math.max(-6,Math.min(6,(agent.x-b.x)*22))},-16) scale(.67)`} opacity=".68">{orb(0,false)}</g></g>:miniatures.has(b.name)?<svg x={-h/2} y={b.state==='melted'?-h/4:-h} width={h} height={b.state==='melted'?h/4:h} viewBox="0 0 48 48" preserveAspectRatio="none"><g transform={['Earth model','Moon model','Saturn model'].includes(b.name)?`rotate(${Math.sin(clock*.25)*12} 24 24)`:undefined}><Miniature name={b.name} t={b.state==='oscillating'?clock:0}/></g></svg>:<svg x={-h/2} y={-h} width={h} height={h} viewBox="0 0 48 48"><g transform={b.name==='Compass'&&'angle' in b?`rotate(${b.angle||0} 24 24)`:undefined}><Profile name={b.name}/></g></svg>}</g>
 {b.name==='Glass prism'&&<path d="M0 -12l60 -5 -1 12z" fill="#e3e1d5" opacity=".32"/>}</g>})}</svg>
}
export function Chamber(){
 const [lib,L]=useState<Spec[]>([]),[frame,F]=useState<Frame>(),[events,E]=useState<Event[]>([]),[err,ErrorText]=useState(''),[filter,Filter]=useState('All'),[search,SearchText]=useState(''),[choice,Choose]=useState('Chair'),[selected,Select]=useState(''),[message,Message]=useState(''),[teach,Teach]=useState(false),[generation,Restart]=useState(0)
 const pinned=useRef(true)
 const session=useRef(''),last=useRef(0),feed=useRef<HTMLDivElement>(null)
 useEffect(()=>{let alive=true,timer:ReturnType<typeof setTimeout>,busy=false,key=''
 last.current=0;E([]);F(undefined)
 async function poll(){try{
 const f:Frame=await call('/'+key+'?after='+last.current)
 if(!alive)return
 F(f);if(f.events.length){last.current=f.events.at(-1)!.seq;E(prev=>[...prev,...f.events].slice(-180))}
 if(f.ready&&!busy){busy=true;call('/'+key+'/decision','POST').catch(e=>alive&&ErrorText(e.message)).finally(()=>{busy=false})}
 }catch(e){if(alive&&String(e).includes("Experiment expired")){alive=false;session.current="";Restart(n=>n+1)}else if(alive)ErrorText(String(e))}finally{if(alive)timer=setTimeout(poll,160)}}
 async function init(){try{const catalog=await call('/catalog');if(!alive)return;L(catalog);key=(await call('','POST')).id;if(!alive){await call('/'+key,'DELETE');return}session.current=key;await poll()}catch(e){if(alive)ErrorText(String(e))}}
 void init();return()=>{alive=false;clearTimeout(timer);session.current='';if(key)void call('/'+key,'DELETE').catch(()=>{})}
 },[generation])
 useEffect(()=>{if(feed.current&&pinned.current)feed.current.scrollTop=feed.current.scrollHeight},[events])
 async function command(op:string,value=''){try{await call('/'+session.current+'/command','POST',{op,value});ErrorText('');return true}catch(e){ErrorText(String(e));return false}}
 const status=frame?.status||'connecting',items=lib.filter(s=>(filter==='All'||filter===s.category)&&s.name.toLowerCase().includes(search.toLowerCase()))
 return <section className="chamber"><header className="ch-head"><div><small>SANDBOX / EXPERIMENTAL SYSTEMS</small><h1>Observation chamber</h1></div><span className="ch-status">● {frame?.activity||status}</span></header>
 <div className="ch-grid"><aside><h2>Object library</h2><label className="ch-search"><Search size={14}/><input aria-label="Search objects" placeholder="Search objects" value={search} onChange={e=>SearchText(e.target.value)}/></label>
 <select aria-label="Category" value={filter} onChange={e=>Filter(e.target.value)}>{['All',...new Set(lib.map(s=>s.category))].map(n=><option key={n}>{n}</option>)}</select>
 <div className="ch-list">{items.map(s=>{const I=icons[s.icon];return <div className="ch-catalog-row" key={s.name}><button aria-pressed={choice===s.name} key={s.name} onClick={()=>Choose(s.name)}>{miniatures.has(s.name)?<svg width="22" height="22" viewBox="0 0 48 48"><Miniature name={s.name} t={0}/></svg>:<I size={22}/>} {s.name}</button><button aria-label={"Add "+s.name} disabled={!frame||status==="ended"} onClick={()=>command("spawn",s.name)}><Plus size={14}/></button></div>})}</div>
 <button className="ch-intro" disabled={!frame||status==='ended'} onClick={()=>command('spawn',choice)}><Plus size={14}/>Introduce {choice}</button>
 <h3>Present objects · {frame?.objects.length||0}</h3><div className="ch-present">{frame?.objects.map(b=><div key={b.id}><button onClick={()=>Select(b.id)}>{b.name} · {b.id}</button><button aria-label={'Remove '+b.id} onClick={()=>command('remove',b.id)}><X size={13}/></button></div>)}</div></aside>
 <div className="ch-centre"><div className="ch-caption">Observation window <span>Fixed perspective</span></div><Room f={frame} library={lib} pick={Select} selected={selected}/>
 <div className="ch-controls">{status==='ended'?<button onClick={()=>Restart(n=>n+1)}>New experiment</button>:<button disabled={!frame} onClick={()=>command(status==='active'?'suspend':status==='suspended'?'resume':'initiate')}>{status==='active'?'Suspend Experiment':status==='suspended'?'Resume Experiment':'Initiate Experiment'}</button>}
 <button disabled={!frame||status==='ended'} onClick={()=>command('terminate')}>Terminate Experiment</button><button onClick={()=>command('clear')}>Clear Chamber</button></div>
 <details className="ch-settings"><summary>Experiment settings</summary><label className="ch-cadence">Decision interval <select defaultValue="16" onChange={e=>command('interval',e.target.value)}>{[5,16,30,60,120].map(n=><option key={n} value={n}>{n}s</option>)}</select></label>
 <label className="ch-research"><input key={generation} type="checkbox" onChange={e=>command('research_permission',e.target.checked?'yes':'no')}/> Allow one research request this experiment</label></details>
 <h2>Communication</h2><div className="ch-history" aria-label="Conversation history">{events.filter(e=>['AIG','USER'].includes(e.category)).map(e=><p key={e.seq}><small>{e.category}</small> {e.text}</p>)}</div>
 <form onSubmit={async e=>{e.preventDefault();if(await command(teach?'teach':'message',message))Message('')}}><input aria-label="Message" placeholder="Speak to AIG…" maxLength={500} value={message} onChange={e=>Message(e.target.value)}/><button disabled={status!=='active'||!message.trim()}>Send</button></form><label><input type="checkbox" checked={teach} onChange={e=>Teach(e.target.checked)}/> Save as observer testimony</label></div>
 <aside><h2>Cognitive monitor</h2><div className="ch-log" ref={feed} onScroll={e=>{const el=e.currentTarget;pinned.current=el.scrollHeight-el.clientHeight-el.scrollTop<28}} role="log">{events.length===0&&<p>Awaiting experiment events.</p>}{events.map(e=><article key={e.seq} data-category={e.category}><small>{e.category} · {new Date(e.time*1000).toLocaleTimeString()}</small><p>{e.text}</p>{e.ref&&(/^[CER]\d+$/.test(e.ref)?<a target="_blank" rel="noreferrer" href={(e.ref[0]==='E'?'/api/chamber/memory/':e.ref[0]==='C'?'/api/graph/concepts/':'/api/knowledge/')+e.ref.slice(1)}>{e.ref}</a>:<small>{e.ref}</small>)}</article>)}</div></aside></div>{err&&<p role="alert">{err}</p>}</section>
}
