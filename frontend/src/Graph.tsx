import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { X, ArrowUpRight, BookOpen, Focus, LoaderCircle, Minus, Network, Plus, ScanLine } from 'lucide-react'
import { get } from './api'
import './graph.css'
import { Branches, type Branch } from './Branches'

import { pathTo, type Visit } from './navigation'
import { EvidenceLink } from './Evidence'
import { layout, type GraphData, type Point } from './graphLayout'

const Space = lazy(() => import('./Space').catch(() => ({default: FailedSpace})))
function FailedSpace({ fallback }: {fallback: () => void}) {
  useEffect(fallback, [fallback])
  return <></>
}
let observed: Set<number> | undefined
export async function rememberGraph() {
  try {
    const data = await get<GraphData>('graph')
    observed ??= new Set(data.nodes.map(n => n.id))
  } catch { /* The first successful graph read will set the baseline. */ }
}

type SyncRow = { id:number; question:string; concept:number|null; status:string }
type Neighborhood = {
  experiences?: {relationship:number;id:number;source:string;finding:string}[]
  mentions: { entry_id:number; number:number; quote:string; title:string; url:string; excerpt:string }[]
  aliases: string[]
  neighbors: { id: number; name: string; hops: number }[]
  evidence: { relationship_id: number; entry_id: number; number: number; quote: string
    title: string; url: string; excerpt: string }[]
}
const home = { x: 0, y: 0, scale: 1 }
const palette = { entity: '#ffffff', concept: '#b4b4b4', property: '#888888', event: '#dddddd' }
type Selection = {
  data: GraphData; selected: number; focused?: number; select: (id: number, edge?: number) => void
}

function splitLabel(name: string) {
  if (name.length <= 19) return [name]
  const space = name.lastIndexOf(' ', 19)
  const split = space < 6 ? 19 : space
  const rest = name.slice(split).trim()
  return [name.slice(0, split), rest.length > 19 ? rest.slice(0, 18) + '…' : rest]
}

function NetworkMap({ data, selected, select, focused, diagram, reset }: Selection & {
  reset: () => void
  diagram: ReturnType<typeof layout>
}) {
  const { points, paths, width, height, adjacent } = diagram
  const names = new Map(data.nodes.map(n => [n.id, n.name]))
  const [view, setView] = useState(home)
  const svg = useRef<SVGSVGElement>(null)
  const drag = useRef<Point | null>(null)
  const moved = useRef(false)
  const [dragging, setDragging] = useState(false)
  function zoom(factor: number, at: Point = { x: 0, y: 0 }) {
    setView(v => {
      const scale = Math.max(0.45, Math.min(12, v.scale * factor))
      const ratio = scale / v.scale
      return { scale, x: at.x - (at.x - v.x) * ratio, y: at.y - (at.y - v.y) * ratio }
    })
  }
  useEffect(() => {
    const target = svg.current!
    function wheel(event: WheelEvent) {
      event.preventDefault()
      const matrix = target.getScreenCTM()
      const at = matrix ? new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse()) : undefined
      zoom(Math.exp(-event.deltaY * 0.0015), at)
    }
    target.addEventListener('wheel', wheel, { passive: false })
    return () => target.removeEventListener('wheel', wheel)
  }, [])
  useEffect(() => {
    const p = points.get(selected)
    if (!p) return
    setView(v => v === home ? v : Math.abs(p.x * v.scale + v.x) > width/2 - 100 || Math.abs(p.y * v.scale + v.y) > height/2 - 28
      ? { ...v, x: -p.x * v.scale, y: -p.y * v.scale } : v)
  }, [points, width, height, selected])

  const colors = { active: '#ffffff', base: '#aaa', conflict: '#edece8' }
  return <div className="network-map">
    <svg ref={svg} viewBox={[-width/2, -height/2, width, height].join(' ')}
      aria-label="Directed concept graph" role="group"
      onClick={e => {
        if (!moved.current && e.target===e.currentTarget) { setView(home); reset() }
      }}
      onPointerDown={e => {
        drag.current = { x: e.clientX, y: e.clientY }
        moved.current = false
      }}
      onPointerMove={e => {
        if (!drag.current) return
        const dx = e.clientX - drag.current.x, dy = e.clientY - drag.current.y
        if (!moved.current && Math.hypot(dx, dy) < 4) return
        moved.current = true
        setDragging(true)
        e.currentTarget.setPointerCapture(e.pointerId)
        const ratio = e.currentTarget.getScreenCTM()?.a || 1
        setView(v => ({ ...v, x: v.x + dx / ratio, y: v.y + dy / ratio }))
        drag.current = { x: e.clientX, y: e.clientY }
      }}
      onPointerUp={() => { drag.current = null; setDragging(false) }}
      onPointerLeave={() => { drag.current = null; setDragging(false) }}
      onPointerCancel={() => { drag.current = null; setDragging(false) }}>
      <defs>
        {Object.entries(colors).map(([id, color]) => <marker key={id} id={'arrow-' + id}
          markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse">
          <path d="M0 0L8 4L0 8Z" fill={color}/>
        </marker>)}
      </defs>
      <g className={dragging ? undefined : 'eased'}
        style={{transform: `translate(${view.x}px,${view.y}px) scale(${view.scale})`}}>
        {paths.map(({ edge, x, y, path }) => {
          const active = focused === edge.id || (!focused && (selected === edge.subject || selected === edge.object))
          const color = edge.conflicts.length ? 'conflict' : active ? 'active' : 'base'
          const label = (edge.conflicts.length ? '! ' : '') + (edge.negated ? 'NOT ' : '') + edge.predicate
          const description = names.get(edge.subject) + ' ' + label + ' → ' + names.get(edge.object)
          const size = Math.min(204, label.length * 7.2 + 24)
          return <g key={edge.id} role="button" tabIndex={0} aria-label={description}
            aria-pressed={focused === edge.id} className="graph-edge" color={colors[color]}
            onClick={() => { if (!moved.current) select(edge.subject, edge.id) }}
            onKeyDown={e => { if (['Enter', ' '].includes(e.key)) { e.preventDefault(); select(edge.subject, edge.id) } }}>
            <title>{description}</title>
            <path d={path} fill="none" stroke="transparent" strokeWidth={18}/>
            <path d={path} fill="none" stroke="currentColor" strokeWidth={active ? 2 : 1.5}
              strokeDasharray={edge.negated ? '5 5' : undefined} markerEnd={'url(#arrow-' + color + ')'}/>
            <rect x={x - size/2} y={y-13} width={size} height="26" rx="12" stroke="currentColor"
              strokeOpacity={active ? .62 : .28}/>
            <text x={x} y={y+4.5} textAnchor="middle">{label.length > 25 ? label.slice(0,24) + '…' : label}</text>
          </g>
        })}
        {data.nodes.map(n => {
          const { x, y } = points.get(n.id)!
          const active = selected === n.id
          const near = adjacent.get(selected)?.has(n.id)
          const lines = splitLabel(n.name)
          return <g key={n.id} transform={`translate(${x} ${y})`} role="button" tabIndex={0}
            aria-label={n.name} aria-pressed={active} className="concept-node" color={palette[n.kind]}
            opacity={active || near ? 1 : .74}
            onClick={() => { if (!moved.current) select(n.id) }}
            onKeyDown={e => { if (['Enter', ' '].includes(e.key)) { e.preventDefault(); select(n.id) } }}>
            <title>{n.name} · {n.kind}</title>
            {active && <rect x="-110" y="-32" width="220" height="64" rx="18" fill="#ffffff19"/>}
            <rect x="-105" y="-27" width="210" height="54" rx="13"
              fill={active ? '#333335' : '#1c1c1f'} stroke={active ? '#e8e8e3' : 'currentColor'}
              strokeWidth={active ? 2 : 1.25} strokeOpacity={active || near ? 1 : .6}/>
            <circle cx="-86" r="5" fill="currentColor"/>
            {lines.map((line, i) => <text key={i} x="-71" y={5 + (i - (lines.length-1)/2)*18}
              textLength={line.length > 19 ? 161 : undefined} lengthAdjust="spacingAndGlyphs">{line}</text>)}
          </g>
        })}
      </g>
    </svg>
    <div className="map-footer">
      <div className="graph-legend">
        {Object.entries(palette).map(([kind, color]) =>
          <span key={kind}><i style={{ background: color }}/>{kind}</span>)}
      </div>
      <div className="map-tools">
        <button title="Zoom in" aria-label="Zoom in" onClick={() => zoom(1.3)}><Plus/></button>
        <button title="Zoom out" aria-label="Zoom out" onClick={() => zoom(1/1.3)}><Minus/></button>
        <button title="Fit graph" aria-label="Fit graph" onClick={() => {setView(home);reset()}}><Focus/></button>
      </div>
    </div>
  </div>
}

function Inspector({ data, selected, select, focused, open, close }: Selection & {
  open: (id: number) => void; close?: () => void
}) {
  const [matches, setMatches] = useState<{ id: number; name: string; score: number }[]>([])
  const [unavailable, setUnavailable] = useState(false)
  const [info, setInfo] = useState<Neighborhood>()
  const [error, setError] = useState(false)
  useEffect(() => {
    let live = true
    get<Neighborhood>('graph/concepts/' + selected).then(n => {
      if (live) setInfo(n)
    }).catch(() => { if (live) setError(true) })
    get<typeof matches>('graph/concepts/' + selected + '/similar').then(items => {
      if (live) setMatches(items)
    }).catch(() => { if (live) setUnavailable(true) })
    return () => { live = false }
  }, [selected, data])
  const names = new Map(data.nodes.map(n => [n.id, n.name]))
  const direct = data.edges.filter(e => e.subject === selected || e.object === selected)
  direct.sort((a,b) => Number(b.id === focused) - Number(a.id === focused))
  const aliases = info?.aliases.filter(a => a !== names.get(selected)) ?? []
  const indirect = info?.neighbors.filter(n => n.hops === 2) ?? []
  return <aside className="graph-detail" aria-label="Concept details">
    <div className="row graph-overline"><span>{data.nodes.find(n=>n.id===selected)?.kind} / Evidence</span>
      {close && <button onClick={close} aria-label="Close inspector"><X size={16}/></button>}</div>
    <select aria-label="Select concept" value={selected} onChange={e => select(Number(e.target.value))}>
      {[...data.nodes].sort((a,b) => a.name.localeCompare(b.name)).map(n =>
        <option key={n.id} value={n.id}>{n.name}</option>)}
    </select>
    {!!aliases.length && <div className="aliases">Also recorded as {aliases.join(' · ')}</div>}
    <div className="graph-kicker">Explicit relationships · {direct.length}</div>
    {error && <p role="alert">Could not load the evidence.</p>}
    {direct.map(edge => {
      const evidence = info?.evidence.filter(s => s.relationship_id === edge.id)
      const experiences=info?.experiences?.filter(row=>row.relationship===edge.id)||[]
      const term = (id: number) => id === selected ? <strong>{names.get(id)}</strong>
        : <button className="related" onClick={() => select(id)}>{names.get(id)}</button>
      return <div key={edge.id} className="relation">
        {!!edge.conflicts.length && <div className="conflict">Conflicting evidence</div>}
        {term(edge.subject)} <span className={'verb' + (edge.negated ? ' conflict' : '')}>
          {edge.negated ? 'NOT ' : ''}{edge.predicate} →</span> {term(edge.object)}
        {evidence && <details open={edge.id === focused || undefined}>
          <summary>Evidence ({evidence.length+experiences.length})</summary>
          {experiences.map(e=><p key={e.id}>{e.source} · <EvidenceLink link={'/api/chamber/memory/'+e.id}>{e.finding}</EvidenceLink></p>)}
          {evidence.map((s,i) => <div className="graph-source" key={i}>
            <blockquote>“{s.quote}”</blockquote>
            <a href={s.url} target="_blank" rel="noopener noreferrer">{s.title} <ArrowUpRight size={13}/></a>
            <button onClick={() => open(s.entry_id)}><BookOpen size={13}/> Entry #{s.entry_id} · Source [{s.number}]</button>
            <details><summary>Original excerpt</summary>{s.excerpt}</details>
          </div>)}
        </details>}
      </div>
    })}
    {!!info?.mentions?.length && <details open={!direct.length || undefined}>
      <summary>Topic mentions ({info.mentions.length})</summary>
      <small>Source wording for this name. A mention alone makes no claim.</small>
      {info.mentions.map(s=><div className="graph-source" key={s.entry_id+'-'+s.number}>
        <blockquote>“{s.quote}”</blockquote>
        <a href={s.url} target="_blank" rel="noopener noreferrer">{s.title} ↗</a>
        <button onClick={()=>open(s.entry_id)}>Entry #{s.entry_id} · Source [{s.number}]</button>
        <details><summary>Original excerpt</summary>{s.excerpt}</details>
      </div>)}
    </details>}
    {!!indirect.length && <>
      <div className="graph-kicker">Two hops away · {indirect.length}</div>
      <div className="nearby">{indirect.map(n =>
        <button key={n.id} onClick={() => select(n.id)}>{n.name}</button>)}</div>
      <small>Connected by a path. No direct claim is implied.</small>
    </>}
    {!!matches.length && <>
      <div className="graph-kicker">Similar names</div>
      <div className="nearby">{matches.map(n =>
        <button key={n.id} onClick={() => select(n.id)}>{n.name} · {n.score.toFixed(2)}</button>)}</div>
      <small>Local cosine similarity only. These records remain separate.</small>
    </>}
    {unavailable && <small>Local name comparison unavailable.</small>}
  </aside>
}

export function KnowledgeGraph({ count, open, busy, refreshLibrary }: {
  refreshLibrary: () => Promise<void>
  count: number; open: (id: number) => void; busy: boolean
}) {
  const [data, setData] = useState<GraphData>()
  const [flat, setFlat] = useState(false)
  const [failed, setFailed] = useState(false)
  const [roots, setRoots] = useState<Branch[]>([])
  const [inspecting, inspect] = useState(false)
  const arrivals = useRef(new Set<number>())
  const [visit,setVisit]=useState<Visit>({})
  const branch=visit.branch
  const path=pathTo(roots,branch?.id)
  function chooseBranch(folder?: Branch, id?: number, restore=false) {
    setVisit({branch:folder,restore}); choose(id); focus(undefined); inspect(id !== undefined)
  }
  function back() { chooseBranch(path.at(-2),undefined,true) }
  useEffect(()=>{
    function escape(e:KeyboardEvent) {
      if (e.key!=='Escape' || document.querySelector('dialog[open]')) return
      if (branch) back()
      else if (inspecting) inspect(false)
    }
    window.addEventListener('keydown',escape)
    return ()=>window.removeEventListener('keydown',escape)
  })
  const [choice, choose] = useState<number>()
  const [focused, focus] = useState<number>()
  function select(id: number, edge?: number) {
    choose(id)
    inspect(true)
    focus(edge)
  }
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [revision, refresh] = useState(0)
  const [statuses, setStatuses] = useState<SyncRow[]>([])
  const [scanning, setScanning] = useState(false)
  const [retry, setRetry] = useState<number>()
  // Compare durable scan state, including writes from another tab. Keep the
  // camera and inspector mounted when a poll returns an unchanged snapshot.
  useEffect(() => {
    let live = true
    let timer: number
    let last = ''
    async function load() {
      try {
        const status = await get<SyncRow[]>('graph/status')
        if (!live || JSON.stringify(status) === last) return
        if (!busy && status.some(row=>row.status === 'pending')) {
          setStatuses(status)
          setScanning(true)
          // Bound each write to three entries. Stop after the initial backlog.
          for (let i=0; live && i<status.length; i+=3) {
            const response = await fetch('/api/graph/local', {method:'POST'})
            if (!response.ok) {
              setError('Local indexing stopped. Retry the pending entries individually.')
              break
            }
            if (!(await response.json()).more) break
          }
        }
        if (!live) return
        const [graph, hierarchy, next] = await Promise.all([
          get<GraphData>('graph'),
          get<{roots: Branch[]}>('graph/hierarchy'),
          get<SyncRow[]>('graph/status'),
        ])
        if (!live) return
        if (next.length!==count) void refreshLibrary()
        const ids = new Set(graph.nodes.map(n=>n.id))
        arrivals.current = new Set([...ids].filter(id=>observed && !observed.has(id)))
        observed = ids
        const roots = hierarchy.roots
        const classified = new Set(roots.flatMap(root => root.concepts))
        if (graph.nodes.some(n=>!classified.has(n.id))) throw new Error()
        setRoots(roots)
        setData(graph)
        setVisit(old=>{
          if (!old.branch) return old
          const branch=pathTo(roots,old.branch.id).at(-1)
          return branch ? {branch,keep:true} : {}
        })
        setStatuses(next)
        if (!next.some(row=>row.status==='pending')) setError('')
        last = JSON.stringify(next)
      } catch {
        last = ''
        if (live) setError('Graph synchronization pending. Check the backend or retry.')
      } finally {
        if (live) {
          setScanning(false)
          timer=window.setTimeout(load,5000)
        }
      }
    }
    void load()
    return () => { live=false; window.clearTimeout(timer) }
  }, [count, revision, busy])

  async function retryLocal(id:number) {
    setRetry(id)
    try {
      const response=await fetch('/api/graph/local?entry_id='+id, {method:'POST'})
      if (!response.ok) throw new Error()
      setMessage('Rechecked saved evidence for entry #'+id+'.')
      refresh(v=>v+1)
    } catch { setError('Could not recheck saved evidence.') }
    finally { setRetry(undefined) }
  }
  const unresolved=statuses.filter(s=>!s.concept)
  const visible = useMemo(() => {
    if (!data || !branch) return data
    const ids = new Set(branch.concepts)
    const edges = data.edges.filter(e => ids.has(e.subject) || ids.has(e.object))
    const context = new Set(edges.flatMap(e => [e.subject, e.object]))
    return { ...data, edges, nodes: data.nodes.filter(n => ids.has(n.id) || context.has(n.id)) }
  }, [data, branch])
  const spatial = !flat && !failed && !!roots.length
  const diagram = useMemo(() => !spatial && visible ? layout(visible) : undefined, [visible, spatial])
  const selected = choice ?? (branch ? branch.concepts[0] : diagram?.hub ?? data?.nodes[0]?.id)
  async function backfill(id?:number) {
    setLoading(true); setError(''); setMessage('')
    try {
      const res = await fetch('/api/graph/backfill?limit=3'+(id?'&entry_id='+id:''), { method: 'POST' })
      const result = await res.json()
      if (!res.ok) { setError(result.detail || 'Indexing failed.'); return }
      const entries = result.reviewed === 1 ? 'entry' : 'entries'
      const claims = result.claims === 1 ? 'claim' : 'claims'
      setMessage(`Reviewed ${result.reviewed} ${entries} · ${result.claims} ${claims} matched the evidence`)
      refresh(v => v + 1)
    } catch {
      setError('Could not reach the backend.')
    } finally { setLoading(false) }
  }
  return <section className="panel knowledge-graph" aria-label="Knowledge graph">
    <div className="graph-header row">
      <h2><Network/>Memory network</h2>
      {data && <div className="graph-counts"><span><b>{data.nodes.length}</b> concepts</span>
        <span><b>{data.edges.length}</b> relationships</span></div>}
      <div className="view-toggle" role="group" aria-label="Network view">
        <button aria-pressed={spatial} disabled={!roots.length || failed} onClick={()=>setFlat(false)}>3D</button>
        <button aria-pressed={!spatial} onClick={()=>{setFlat(true); if (!branch?.concepts.length) chooseBranch()}}>2D</button>
      </div>
    </div>
    {failed && <div role="status" className="graph-note">3D unavailable · Using the accessible 2D map.</div>}
    {data && <Branches data={data} roots={roots} failed={!roots.length} current={branch} choose={chooseBranch}/>}
    {data && visible && (spatial || (diagram && selected !== undefined)) ?
      <div className={'graph-body' + (spatial ? ' spatial' : '')}>
        <div className="trail" role="group" aria-label="Hierarchy path">
          {branch && <button aria-label="Back one level" title="Back one level (Esc)" onClick={back}>←</button>}
          <button aria-label="Reset to all domains" onClick={()=>chooseBranch()}>All domains</button>
          {path.map((b,i)=><span key={b.id}> / <button aria-current={i===path.length-1?'location':undefined}
            onClick={()=>chooseBranch(b,undefined,i<path.length-1)}>{b.name}</button></span>)}
        </div>
        {spatial ? <Suspense fallback={<div className="graph-empty">Loading 3D view…</div>}>
          <Space data={data} roots={roots} arrivals={arrivals.current} visit={visit}
            selected={inspecting ? selected : undefined} select={select} choose={chooseBranch} fallback={()=>setFailed(true)}/>
        </Suspense> : <NetworkMap reset={()=>chooseBranch()} key={branch?.id} diagram={diagram!} focused={focused} data={visible} selected={selected!} select={select}/>}
        {selected !== undefined && (!spatial || inspecting) && <Inspector key={selected + '-' + focused}
          close={spatial ? ()=>inspect(false) : undefined} focused={focused} data={data} selected={selected} select={id => {
            if (!visible.nodes.some(n => n.id === id)) setVisit({})
            select(id)
          }} open={open}/>}
        {spatial && !inspecting && selected !== undefined &&
          <button className="inspect-open" onClick={()=>inspect(true)}>Inspect concept ↗</button>}
        {spatial && !data.nodes.length && <p className="zero">No learned concepts yet · Empty domains</p>}
    </div> : <div className="graph-empty">
      {scanning ? 'Checking saved evidence locally…' : !data ? (error ? 'Graph unavailable' : 'Loading graph…')
        : !count ? 'Research a question to start building your graph.'
        : 'No supported relationships found yet. Saved answers are still available below.'}
    </div>}
    {scanning && <div role="status" className="graph-note">Checking saved topics locally…</div>}
    {statuses.length>0 && <details className="sync-list">
      <summary>Topic index · {statuses.length-unresolved.length}/{statuses.length} linked
        {!!unresolved.length && ' · '+unresolved.length+' need attention'}</summary>
      {[...unresolved,...statuses.filter(row=>row.concept)].map(row=>{
        const node=data?.nodes.find(n=>n.id===row.concept)
        return <div key={row.id} className="sync-row">
          <button onClick={()=>open(row.id)}>#{row.id} {row.question}</button>
          {node ? <button className="topic-link" onClick={()=>{
            const leaf=(items:Branch[]):Branch|undefined=>{
              for (const b of items) {
                if (b.direct.includes(node.id)) return b
                const nested=leaf(b.children)
                if (nested) return nested
              }
            }
            chooseBranch(leaf(roots),node.id)
            document.querySelector('.graph-body')?.scrollIntoView({block:'center'})
          }}>{node.name} ↗</button> : <>
            <span>{row.status==='pending'?'Pending':row.status==='claims'?'Claims only · topic unverified':'No verified topic'}</span>
            <button disabled={busy || loading || !!retry} onClick={()=>retryLocal(row.id)}>Retry locally</button>
            <button disabled={busy || loading || !!retry} onClick={()=>backfill(row.id)}>Review with Groq</button>
          </>}
        </div>
      })}
    </details>}
    {!!data?.pending && <div className="graph-actions row">
      <span>Optional · Send excerpts from up to 3 entries to Groq for review</span>
      <button disabled={scanning || loading || busy} onClick={()=>backfill()}>
        {loading ? <LoaderCircle className="animate-spin"/> : <ScanLine/>}
        {loading ? 'Reviewing…' : 'Review ' + Math.min(3, data.pending) + (data.pending === 1 ? ' entry' : ' entries')}
      </button>
    </div>}
    {message && <div className="graph-note" role="status">{message}</div>}
    {error && <div className="graph-note warning" role="alert">{error} <button onClick={() => {
      setError(''); refresh(v => v + 1)
    }}>Refresh graph</button></div>}
  </section>
}
