/// <reference types="vite/client" />
import {useEffect,useRef,useState} from 'react'
import {sail,docks,distance,type Point} from './routes'
import {paths} from './paths'
import './chart.css'

const art=import.meta.glob('./*.webp',{eager:true,query:'?url',import:'default'}) as Record<string,string>
type Mode='sea'|'dock'|'shore'|'ground'|'upper'
const spawn:Point=[756,470]
function mooring(name:string):Point{
 const [x,y]=paths[name][0]
 return [x+26,y+35]
}
function routeOnPath(p:Point,t:Point,line:Point[],limit:number){
 const project=(a:Point)=>{
 let best=Infinity,at=0,hit:Point=line[0]
 for(let i=1;i<line.length;i++){const u=line[i-1],v=line[i],x=v[0]-u[0],y=v[1]-u[1]
 const k=Math.max(0,Math.min(1,((a[0]-u[0])*x+(a[1]-u[1])*y)/(x*x+y*y)))
 const q:Point=[u[0]+k*x,u[1]+k*y],d=distance(q,a)
 if(d<best){best=d;hit=q;at=i-1+k}}
 return {d:best,q:hit,at}}
 const a=project(p),b=project(t)
 if(b.d>limit)return []
 const middle=line.filter((_,i)=>i>Math.min(a.at,b.at)&&i<Math.max(a.at,b.at))
 return [...(a.at>b.at?middle.reverse():middle),b.q]
}
export function Archipelago(){
 const svg=useRef<SVGSVGElement>(null),actor=useRef<SVGGElement>(null)
 const state=useRef({mode:'sea' as Mode,name:'',p:[...spawn] as Point,path:[] as Point[],destination:'',camera:[768,512,1],goal:[768,512,1],follow:false,arrival:null as null|(()=>void)})
 const s=state.current
 const [version,render]=useState(0),update=()=>render(v=>v+1)
 const [message,say]=useState('Choose a dock or click open water.')
 const [selection,choose]=useState('Home')
 const [chart,setChart]=useState(false)
 const [showPaths,setPaths]=useState(false)
 const sea=s.mode==='sea',interior=s.mode==='ground'||s.mode==='upper'
 const line=paths[interior?s.mode:s.name]??[]
 const scene=sea||chart?'overview':interior?s.mode:s.name
 function view(x=768,y=512,z=1){s.goal=[x,y,z]}
 function zoom(k:number){s.goal[2]=Math.max(1,Math.min(3.4,s.goal[2]*k))}
 function enter(mode:Mode,p:Point){
 s.mode=mode;s.p=p;s.path=[];s.arrival=null;s.destination='';s.follow=false;s.camera=[768,512,1];view();if(mode==='dock')view(768,590,1.18);update()
 }
 function voyage(target:Point,name=''){
 const path=sail(s.p,target,name?22:11)
 if(!path.length){say('Choose clear water or a marked dock.');return}
 s.path=path;s.arrival=null;s.destination=name;say(name?'Sailing to '+name+' Island':'Sailing')
 if(name){
 for(const suffix of ['', '-building', '-front']){
 const image=new Image();image.src=art['./'+name+suffix+'.webp']
 }
 }
 if(name)s.arrival=()=>{s.name=name;enter('dock',mooring(name));say('Docked at '+name+' Island.')}
 }
 function walk(target:Point,arrive?:()=>void){
 const branches=interior?(s.mode==='ground'?[
 [[169,119],[169,108],[176,103]],[[210,119],[213,108],[215,99]],[[150,119],[120,119],[96,119],[74,119],[74,111],[65,108],[60,113],[57,119],[46,121]]
 ]:[[[174,101],[168,92],[156,90]],[[219,101],[223,90],[226,82]],[[150,101],[122,101],[104,101],[92,105],[86,106],[82,98],[80,89]]]):[]
 const routes=[line,...branches.map(branch=>branch.map(([x,y]):Point=>[x*5.12,y*5.12]))]
 const closest=(pt:Point)=>routes.reduce((best,road)=>{const q=routeOnPath(pt,pt,road,Infinity).at(-1)!
 const old=routeOnPath(pt,pt,best,Infinity).at(-1)!
 return distance(pt,q)<distance(pt,old)?road:best},line)
 const start=closest(s.p),end=closest(target)
 let path=routeOnPath(s.p,target,end,75)
 if(path.length&&start!==end){
 const leave=start===line?[]:routeOnPath(s.p,start[0],start,Infinity)
 const across=routeOnPath(leave.at(-1)??s.p,end===line?target:end[0],line,Infinity)
 path=[...leave,...across,...(end===line?[]:routeOnPath(end[0],target,end,75))]
 }
 if(!path.length){say('Choose a point on the walking path.');return}
 s.path=path;s.arrival=arrive??null;say('Walking')
 }
 function board(){const last=sail(spawn,docks[s.name],22).at(-1)!
 enter('sea',last);say('Aboard · choose a destination.')}
 function overview(){s.follow=false;view();if(!sea)setChart(true);update()}
 function shoreside(){enter('shore',line[0]);say('Click the path to walk.')}
 function inside(){walk(line.at(-1)!,()=>{enter('ground',paths.ground[0]);say('Villa · ground floor')})}
 useEffect(()=>{
 let frame=0,last=performance.now()
 const tick=(now:number)=>{
 const dt=Math.min(.06,(now-last)/1000);last=now
 let step=dt*(s.mode==='sea'?140:180)
 while(step>0&&s.path.length){const t=s.path[0],d=distance(s.p,t)
 if(d<=step){s.p=t;s.path.shift();step-=d}else{s.p=[s.p[0]+(t[0]-s.p[0])*step/d,s.p[1]+(t[1]-s.p[1])*step/d];step=0}
 if(!s.path.length){const done=s.arrival;s.arrival=null;if(done)done();else say('Arrived')}}
 if(s.mode==='sea'&&s.destination&&s.path.length>0&&s.path.length<17&&!s.follow){
 const port=docks[s.destination];view(port[0],port[1],1.45)
 }
 if(s.follow&&!chart){s.goal[0]=s.p[0];s.goal[1]=s.p[1]}
 for(let i=0;i<3;i++)s.camera[i]+=(s.goal[i]-s.camera[i])*(1-Math.exp(-dt*7))
 const w=1536/s.camera[2],h=1024/s.camera[2],x=Math.max(0,Math.min(1536-w,s.camera[0]-w/2)),y=Math.max(0,Math.min(1024-h,s.camera[1]-h/2))
 svg.current?.setAttribute('viewBox',[x,y,w,h].join(' '))
 const place=chart&&!sea?docks[s.name]:s.p
 actor.current?.setAttribute('transform','translate('+place.join(' ')+') scale('+(s.mode==='sea'?.63:1)+')')
 frame=requestAnimationFrame(tick)}
 frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame)
 },[s,chart,sea])
 const drag=useRef<{x:number,y:number,moved:boolean}|null>(null)
 function point(x:number,y:number):Point{const m=svg.current!.getScreenCTM()!.inverse(),p=new DOMPoint(x,y).matrixTransform(m);return [p.x,p.y]}
 return <section className="archipelago" aria-label="Archipelago"><div className="chartbar"><strong>{sea?'Archipelago':interior?'Home / '+s.mode+' floor':s.name+' Island'}</strong>
 {sea&&<><select aria-label="Island destination" value={selection} onChange={e=>choose(e.target.value)}>{Object.keys(docks).map(n=><option key={n}>{n}</option>)}</select><button onClick={()=>voyage(docks[selection],selection)}>Sail to dock</button></>}
 {!sea&&<button onClick={()=>{setChart(!chart);view()}}>{chart?'Return to island':'World chart'}</button>}
 {!chart&&!sea&&<button aria-pressed={showPaths} onClick={()=>setPaths(!showPaths)}>Paths</button>}
 {!chart&&s.mode==='dock'&&<><button onClick={shoreside}>Disembark</button><button onClick={board}>Set sail</button></>}
 {!chart&&s.mode==='shore'&&<><button onClick={()=>walk(line[0],board)}>Return to boat</button>{s.name==='Home'&&<button onClick={inside}>Enter villa</button>}</>}
 {!chart&&interior&&<><button onClick={()=>walk(line.at(-1)!,()=>{const next=s.mode==='ground'?'upper':'ground';enter(next,paths[next].at(-1)!);say('Villa · '+next+' floor')})}>Use stairs</button><button onClick={()=>walk(s.mode==='upper'?line.at(-1)!:line[0],()=>{if(s.mode==='upper'){enter('ground',paths.ground.at(-1)!);say('Villa · ground floor')}else{enter('shore',paths.Home.at(-1)!);say('Villa entrance')}})}>{s.mode==='upper'?'Downstairs':'Exit villa'}</button></>}
 <button aria-label="Zoom in" onClick={()=>zoom(1.35)}>＋</button><button aria-label="Zoom out" onClick={()=>zoom(1/1.35)}>−</button><button aria-pressed={s.follow} onClick={()=>{s.follow=!s.follow;if(s.follow)s.goal[2]=2;update()}}>Follow</button><button onClick={overview}>Overview</button></div>
 <svg ref={svg} aria-label="Navigable island chart" viewBox="0 0 1536 1024" onWheel={e=>zoom(e.deltaY<0?1.1:1/1.1)}
 onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag.current={x:e.clientX,y:e.clientY,moved:false}}}
 onPointerMove={e=>{const d=drag.current;if(!d)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;if(!d.moved&&Math.hypot(dx,dy)<4)return
 if(!d.moved){s.goal=[...s.camera];if(s.follow){s.follow=false;update()}}d.moved=true;const a=point(d.x,d.y),b=point(e.clientX,e.clientY);s.goal[0]+=a[0]-b[0];s.goal[1]+=a[1]-b[1];d.x=e.clientX;d.y=e.clientY}}
 onPointerCancel={()=>drag.current=null} onPointerUp={e=>{const moved=drag.current?.moved;drag.current=null;if(moved)return
 const t=point(e.clientX,e.clientY);if(chart&&!sea){setChart(false);view();return}if(sea){const dock=Object.entries(docks).find(([,p])=>distance(t,p)<30);if(dock)voyage(dock[1],dock[0]);else voyage(t)}else if(s.mode==='dock')shoreside();else walk(t)}}>
 <image key={scene} className="chartArt" href={art['./'+scene+'.webp']} width="1536" y={interior&&!chart?256:0} height={interior&&!chart?512:1024} preserveAspectRatio="none"/>
 {!chart&&!sea&&!interior&&<image href={art['./'+scene+'-building.webp']} width="1536" height="1024" preserveAspectRatio="none"/>}
 {!chart&&!sea&&showPaths&&<polyline points={line.map(p=>p.join(',')).join(' ')} fill="none" stroke="#fff0b8" strokeDasharray="6 7" strokeWidth="4" opacity=".8"/>}
 {sea&&Object.entries(docks).map(([n,p])=><circle key={n} cx={p[0]} cy={p[1]} r="7" fill="#f6dc86" stroke="#614d36" strokeWidth="2"><title>{n} dock</title></circle>)}
 {s.mode==='shore'&&!chart&&<image href={new URL('./boat.svg',import.meta.url).href} x={mooring(s.name)[0]-45} y={mooring(s.name)[1]-80} width="90" height="90"/>}
 <g ref={actor} data-version={version}>{(sea||s.mode==='dock')&&<image href={new URL('./boat.svg',import.meta.url).href} x="-45" y="-80" width="90" height="90"/>}<image href={new URL('./aig.svg',import.meta.url).href} x="-12" y="-25" width="24" height="25"/></g>
 {!chart&&!sea&&!interior&&<image href={art['./'+scene+'-front.webp']} width="1536" height="1024" preserveAspectRatio="none" pointerEvents="none"/>}
 </svg><footer role="status">{message}</footer></section>
}
