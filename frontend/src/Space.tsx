import { useEffect, useRef } from 'react'
import {
  BufferAttribute, BufferGeometry, LineBasicMaterial, LineSegments, PerspectiveCamera,
  Points, Scene, ShaderMaterial, Vector3, WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Focus, Minus, Plus } from 'lucide-react'
import { CameraTrail, duration, poseAt, phase, type Pose, type Visit } from './navigation'
import { constellation } from './constellation'
import type { Branch } from './Branches'
import type { GraphData } from './graphLayout'

type Props = {
  data: GraphData; roots: Branch[]; visit: Visit; selected?: number; arrivals: Set<number>
  choose: (branch?: Branch) => void; select: (id: number) => void; fallback: () => void
}
type Hit = { x: number; y: number; w: number; h: number; branch?: Branch; id?: number; radius?: number }

type Memory = { pose?: Pose; trail: CameraTrail }

function mount(canvas: HTMLCanvasElement, labels: HTMLCanvasElement, props: {current: Props}, memory: Memory) {
  const {data, roots, arrivals} = props.current
  const gl = canvas.getContext('webgl2', {alpha:true, antialias:true})
  if (!gl) throw Error('WebGL 2 unavailable')
  const renderer = new WebGLRenderer({canvas, context:gl, alpha:true, antialias:true})
  const ctx = labels.getContext('2d')!
  const scene = new Scene()
  const camera = new PerspectiveCamera(42,1,.02,150)
  const controls = new OrbitControls(camera, canvas)
  controls.minDistance = .25
  controls.maxDistance = 70
  controls.dampingFactor = .14
  controls.zoomSpeed = .85
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  controls.enableDamping = !reduced.matches
  const dpi = Math.min(devicePixelRatio, 1.6)
  renderer.setPixelRatio(dpi)
  let width = 0, height = 0, distance = 10
  let map = constellation(roots, data, 1)
  const indices = new Map(data.nodes.map((node, i) => [node.id, i]))
  const coordinates = new Float32Array(data.nodes.length * 3)
  const brightness = new Float32Array(data.nodes.length)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(coordinates,3))
  geometry.setAttribute('light', new BufferAttribute(brightness,1))
  const material = new ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{ dpi:{value:dpi} },
    vertexShader: `
      uniform float dpi;
      attribute float light;
      varying float strength;
      void main(){
        strength=light;
        vec4 view=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=dpi*(light>1.1?48.:32.)*clamp(9./-view.z,.85,1.4);
      }`,
    fragmentShader: `
      varying float strength;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        float a=(1.-smoothstep(.135,.205,r))+.56*exp(-r*r*6.);
        gl_FragColor=vec4(.98,.98,.96,min(1.,a*strength));
      }`,
  })
  const points = new Points(geometry,material)
  points.frustumCulled = false
  scene.add(points)
  // Indexed line segments reuse point positions, including during arrival.
  const links = new BufferGeometry()
  links.setAttribute('position',geometry.getAttribute('position'))
  links.setIndex(data.edges.flatMap(e => [indices.get(e.subject)!,indices.get(e.object)!]))
  const linkMaterial = new LineBasicMaterial({color:0xe8e8e3,transparent:true,opacity:.47,depthWrite:false})
  const lines = new LineSegments(links,linkMaterial)
  lines.frustumCulled = false
  lines.renderOrder = -1
  scene.add(lines)
  let shells = new BufferGeometry()
  const shellMaterial = new LineBasicMaterial({color:0xe8e8e3,transparent:true,vertexColors:true,opacity:.103,depthWrite:false})
  const outlines = new LineSegments(shells,shellMaterial)
  outlines.renderOrder = -2
  scene.add(outlines)
  const ranges: {branch:Branch;start:number;end:number}[] = []
  let lit:Branch|undefined
  function buildOutlines() {
    ranges.length=0
    lit=undefined
    const path:number[] = []
    for (const {branch,center,radius,depth} of map.zones) {
      const start=path.length
      const full = !!branch.concepts.length
      const layers = depth ? 1 : full ? 22 : 3
      for (let k=0;k<layers;k++) {
        const tilt = k*.061 + branch.id*1.62
        const trace = (i:number) => {
          const a = i*Math.PI/48
          const r = radius*(.83 + .13*Math.sin(a*3+tilt)+.06*Math.cos(a*5-k*.15)+.08*Math.sin(k*.21))
          const x = r*Math.cos(a), y = r*Math.sin(a)*(.81+.15*Math.cos(k*.23))
          path.push(center.x+x*Math.cos(tilt)-y*Math.sin(tilt),
                    center.y+x*Math.sin(tilt)+y*Math.cos(tilt),
                    center.z+.56*r*Math.sin(2*a+tilt+k*.2))
        }
        for (let i=0;i<96;i+=full && !depth ? 1 : 2) { trace(i);trace(i+1) }
      }
      ranges.push({branch,start,end:path.length})
    }
    shells.dispose()
    shells = new BufferGeometry()
    shells.setAttribute('position',new BufferAttribute(new Float32Array(path),3))
    shells.setAttribute('color',new BufferAttribute(new Float32Array(path.length).fill(1),3))
    outlines.geometry = shells
  }

  let frame = 0, start = performance.now()
  const trail = memory.trail
  let ready = false
  let flight: {from:Pose; to:Pose; time:number; ms:number} | undefined
  let hover:Hit|undefined, hits:Hit[] = []
  let active:Branch|undefined
  let targets:Vector3[] = [], origins:Vector3[] = []
  let motion = 0
  const schedule = () => { if (!frame) frame=requestAnimationFrame(render) }
  function focus(visit:Visit, instant=false) {
    const {branch}=visit
    const previous=active
    active = branch
    const zone = map.zones.find(z => z.branch === branch)
    const aim = zone?.center.clone() ?? new Vector3()
    const z = zone ? zone.radius*3.95/Math.min(1,camera.aspect) : distance
    const to = aim.clone().add(new Vector3(0,0,z))
    const locations = new Set<number>()
    function collect(b:Branch) { locations.add(b.id); b.children.forEach(collect) }
    if (branch) collect(branch)
    const from = {position:camera.position.clone(),target:controls.target.clone()}
    const goal = {position:to,target:aim}
    const dest = instant ? goal : trail.visit(previous,visit,from,goal)
    const t=phase(performance.now()-motion,reduced.matches)
    origins = targets.map((v,i)=>origins[i] ? origins[i].clone().lerp(v,t) : v)
    targets = map.nodes.map(n =>
      (n.sites.find(s => locations.has(s.zone.branch.id)) ?? n.sites[0]).center)
    motion = instant ? -Infinity : performance.now()
    hover = undefined
    if (instant || reduced.matches) {
      flight=undefined
      camera.position.copy(dest.position)
      controls.target.copy(dest.target)
      controls.update()
    } else {
      flight={from,to:dest,time:motion,ms:duration}
    }
    schedule()
  }
  function resize() {
    width=canvas.clientWidth
    height=canvas.clientHeight
    if (!width || !height) return
    labels.width=width*dpi
    labels.height=height*dpi
    ctx.setTransform(dpi,0,0,dpi,0,0)
    renderer.setSize(width,height,false)
    camera.aspect=width/height
    camera.updateProjectionMatrix()
    const portrait = camera.aspect < 1
    map=constellation(roots,data,camera.aspect)
    distance=(portrait ? Math.max(15,9/camera.aspect) : Math.max(10,15/camera.aspect))
    buildOutlines()
    focus(props.current.visit,true)
    // Fresh data rebuilds the scene. Return to the view the person had.
    if (!ready && memory.pose) {
      camera.position.copy(memory.pose.position)
      controls.target.copy(memory.pose.target)
      controls.update()
    }
    ready = true
  }
  const cursor = new Vector3()
  function project(v:Vector3) {
    cursor.copy(v).project(camera)
    return {x:(cursor.x+1)*width/2,y:(1-cursor.y)*height/2,front:Math.abs(cursor.z)<1}
  }
  const smooth = (v:number) => {
    const f = reduced.matches ? 1 : Math.min(1, Math.max(0,v))
    return f*f*(3-2*f)
  }
  function render(now:number) {
    frame=0
    if (!width || !height) return
    if (flight) {
      const t=phase((now-flight.time)*duration/flight.ms,reduced.matches)
      const pose=poseAt(flight.from,flight.to,t)
      camera.position.copy(pose.position)
      controls.target.copy(pose.target)
      controls.update()
      if (t===1) flight=undefined
      else schedule()
    } else controls.update() // Drag momentum. A change schedules the next frame.
    camera.updateMatrixWorld()
    const zoom=distance/controls.getDistance()
    const moving=phase(now-motion,reduced.matches)
    const arriving=smooth((now-start)/1350)
    if (moving<1 || (arrivals.size && arriving<1)) schedule()
    const selected=props.current.selected
    const hot=hover?.id ?? selected
    const branch=hover?.branch ?? active
    const ids=new Set(branch?.concepts)
    if (lit!==branch) {
      lit=branch
      const family = new Set<number>()
      function include(b:Branch) { family.add(b.id); b.children.forEach(include) }
      if (branch) include(branch)
      const colors=shells.getAttribute('color')
      for (const range of ranges) {
        colors.array.fill(!branch || family.has(range.branch.id) ? 1 : .045,range.start,range.end)
      }
      colors.needsUpdate=true
    }
    const members=new Set(active?.concepts)
    const neighbors=new Set<number>()
    if (hover?.id) for (const edge of data.edges) {
      if (edge.subject===hot) neighbors.add(edge.object)
      if (edge.object===hot) neighbors.add(edge.subject)
    }
    hits=[]
    ctx.clearRect(0,0,width,height)
    const occupied:Hit[]=[]
    const areas:Hit[]=[]
    function label(text:string, hit:Hit, opacity:number, major=false) {
      ctx.font=(major && width>500?'500 12px':'11px')+' "IBM Plex Mono", monospace'
      hit.w=ctx.measureText(text).width/2+6
      hit.h=10
      hit.x=Math.max(hit.w+3, Math.min(width-hit.w-3,hit.x))
      const y = Math.max(13, Math.min(height-14,hit.y))
      const offset = [0,-23,23,-46,46,-69,69].find(d => {
        if (y+d < 12 || y+d > height-12) return false
        if (y+d < 50 && hit.x+hit.w > width-150) return false
        return !occupied.some(h=>Math.abs(h.x-hit.x)<h.w+hit.w && Math.abs(h.y-y-d)<h.h+12)
      })
      if (offset===undefined) return
      hit.y=y+offset
      occupied.push(hit)
      hits.push(hit)
      ctx.globalAlpha=opacity
      ctx.fillStyle='#141416ed'
      ctx.fillRect(hit.x-hit.w,hit.y-10,hit.w*2,20)
      ctx.textAlign='center'
      ctx.fillStyle='#e8e8e3'
      ctx.fillText(text,hit.x,hit.y+4)
      ctx.globalAlpha=1
    }
    const captions: Array<{text:string;hit:Hit;alpha:number;priority:number}> = []
    map.nodes.forEach((node,i) => {
      const p = cursor.copy(targets[i])
      if (moving<1 && origins[i]) p.lerp(origins[i],1-moving)
      if (arrivals.has(node.id) && arriving<1) {
        p.y+=2*(1-arriving)
        p.z+=1-arriving
      }
      p.toArray(coordinates, i*3)
      if (active && !members.has(node.id)) { brightness[i]=.035; return }
      const highlight=node.id===hot
      const dim=hover?.id ? !neighbors.has(node.id) : branch && !ids.has(node.id)
      brightness[i]=highlight && !hover?.branch ? 1.6 : dim ? .15 : 1
      const {x,y,front}=project(p)
      if (!front || x<0 || x>width || y<0 || y>height) return
      hits.push({x,y,w:10,h:10,id:node.id})
      occupied.push({x,y,w:6,h:4})
      if ((highlight || active?.direct.includes(node.id) || (!active && zoom>2.5)) && (!dim || highlight)) {
        captions.push({text:node.name,hit:{x,y:y-17,w:0,h:0,id:node.id},alpha:highlight?1:.86,priority:highlight?4:2})
      }
    })
    for (const zone of map.zones) {
      const {center,depth,branch:b}=zone
      if (active ? !active.children.includes(b) : depth>0) continue
      const {x,y,front}=project(center)
      if (!front || x<0 || x>width || y<0 || y>height) continue
      const r=zone.radius*height/(.77*camera.position.distanceTo(center))
      if (r < height*.43) areas.push({x,y,w:r,h:r,radius:r*.9,branch:b})
      const chosen=b===branch
      const alpha=chosen ? 1 : hover?.branch ? .26 : b.concepts.length ? .95 : .6
      if (chosen) {
        ctx.strokeStyle='#ffffff55'
        ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.stroke()
      }
      const offset=Math.min(r+14, height*.38)
      const top=y-offset<14 ? y+offset : y-offset
      captions.push({text:b.name,hit:{x,y:top,w:0,h:0,branch:b},alpha,priority:chosen?5:3})
    }
    // Limit text measurement in dense views. All concepts remain available in the inspector.
    captions.sort((a,b)=>b.priority-a.priority).slice(0,100)
      .forEach(c=>label(c.text,c.hit,c.alpha,c.priority>=3))
    hits.push(...areas.sort((a,b)=>a.w-b.w))
    geometry.getAttribute('position').needsUpdate=true
    geometry.getAttribute('light').needsUpdate=true
    linkMaterial.opacity=branch || hover?.id ? .26 : .52
    renderer.render(scene,camera)
  }

  let down: {x:number; y:number}|undefined
  function pick(event:MouseEvent) {
    const box=canvas.getBoundingClientRect()
    return hits.find(h=>h.radius ? Math.hypot(event.clientX-box.left-h.x,event.clientY-box.top-h.y)<h.radius : Math.abs(event.clientX-box.left-h.x)<h.w && Math.abs(event.clientY-box.top-h.y)<h.h)
  }
  function move(event:PointerEvent) {
    const hit=event.buttons ? undefined : pick(event)
    if (hit?.id===hover?.id && hit?.branch===hover?.branch) return
    hover=hit
    canvas.style.cursor=hit?'pointer':'grab'
    schedule()
  }
  function leave() { hover=undefined; schedule() }
  function press(e:PointerEvent) { down={x:e.clientX,y:e.clientY} }
  function click(e:MouseEvent) {
    if (!down || Math.hypot(e.clientX-down.x,e.clientY-down.y)>5) return
    const hit=pick(e)
    if (hit?.id) props.current.select(hit.id)
    else props.current.choose(hit?.branch)
  }
  function zoom(scale:number) {
    // Rapid clicks add up from where the current movement would end.
    const end = flight?.to ?? {position:camera.position.clone(),target:controls.target.clone()}
    const offset = end.position.clone().sub(end.target).multiplyScalar(scale)
    offset.clampLength(controls.minDistance,controls.maxDistance)
    flight = {from:{position:camera.position.clone(),target:controls.target.clone()},
      to:{position:offset.add(end.target),target:end.target.clone()},time:performance.now(),ms:260}
    schedule()
  }
  function key(e:KeyboardEvent) {
    const delta = camera.position.clone().sub(controls.target)
    if (e.shiftKey && e.key.startsWith('Arrow')) {
      e.preventDefault()
      flight=undefined
      const shift = new Vector3(Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft'),
        Number(e.key==='ArrowUp')-Number(e.key==='ArrowDown'),0)
        .applyQuaternion(camera.quaternion).multiplyScalar(delta.length()*.06)
      camera.position.add(shift)
      controls.target.add(shift)
      controls.update()
      return
    }
    const step = .13
    switch(e.key) {
      case 'ArrowLeft': case 'ArrowRight':
        delta.applyAxisAngle(camera.up,e.key==='ArrowLeft'?step:-step); break
      case 'ArrowUp': case 'ArrowDown':
        delta.applyAxisAngle(new Vector3(1,0,0).applyQuaternion(camera.quaternion),e.key==='ArrowUp'?-step:step); break
      case '+': case '=': zoom(.8); e.preventDefault(); return
      case '-': zoom(1.25); e.preventDefault(); return
      case 'Home': props.current.choose(); e.preventDefault(); return
      default: return
    }
    e.preventDefault()
    flight=undefined
    camera.position.copy(controls.target).add(delta)
    controls.update()
  }
  function interrupt() { flight=undefined }
  const lost=()=>props.current.fallback()
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  controls.addEventListener('change',schedule)
  controls.addEventListener('start',interrupt)
  canvas.addEventListener('pointerdown',press)
  canvas.addEventListener('pointermove',move)
  canvas.addEventListener('pointerleave',leave)
  canvas.addEventListener('click',click)
  canvas.addEventListener('keydown',key)
  canvas.addEventListener('webglcontextlost',lost)
  return {
    zoom, focus, schedule,
    destroy() {
      if (ready) memory.pose = flight?.to ?? {position:camera.position.clone(),target:controls.target.clone()}
      observer.disconnect()
      cancelAnimationFrame(frame)
      controls.dispose()
      canvas.removeEventListener('pointerdown',press)
      canvas.removeEventListener('pointermove',move)
      canvas.removeEventListener('pointerleave',leave)
      canvas.removeEventListener('click',click)
      canvas.removeEventListener('keydown',key)
      canvas.removeEventListener('webglcontextlost',lost)
      geometry.dispose(); links.dispose(); shells.dispose()
      material.dispose(); linkMaterial.dispose(); shellMaterial.dispose()
      renderer.dispose()
    },
  }
}

export default function Space(props: Props) {
  const canvas=useRef<HTMLCanvasElement>(null)
  const labels=useRef<HTMLCanvasElement>(null)
  const scene=useRef<ReturnType<typeof mount> | null>(null)
  const current=useRef(props)
  const memory=useRef<Memory>({trail:new CameraTrail()})
  current.current=props
  useEffect(()=>{
    try {
      scene.current=mount(canvas.current!,labels.current!,current,memory.current)
    } catch {
      current.current.fallback()
    }
    return ()=>{ scene.current?.destroy(); scene.current=null }
  },[props.data, props.roots])
  useEffect(()=>{ if (!props.visit.keep) scene.current?.focus(props.visit) },[props.visit])
  useEffect(()=>{ scene.current?.schedule() },[props.selected])
  return <div className="space">
    <canvas ref={canvas} tabIndex={0} aria-label="3D memory network. Arrow keys rotate, Shift plus arrows pan, plus and minus zoom, Escape goes back, Home resets. Browse domains or switch to 2D to navigate by keyboard."/>
    <canvas ref={labels} aria-hidden="true"/>
    <div className="space-tools">
      <span>Drag to orbit · Right-drag to pan · Scroll to zoom</span>
      <div className="map-tools">
        <button aria-label="Zoom in" onClick={()=>scene.current?.zoom(.8)}><Plus/></button>
        <button aria-label="Zoom out" onClick={()=>scene.current?.zoom(1.25)}><Minus/></button>
        <button aria-label="Fit graph" onClick={()=>props.choose()}><Focus/></button>
      </div>
    </div>
  </div>
}
