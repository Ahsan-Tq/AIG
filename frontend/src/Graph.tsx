import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, BookOpen, Focus, LoaderCircle, Minus, Network, Plus, ScanLine } from 'lucide-react'
import { get } from './api'
import './graph.css'

type Concept = { id: number; name: string }
type Relation = {
  id: number; subject: number; predicate: string; object: number
  negated: boolean; conflicts: number[]
}
type GraphData = { nodes: Concept[]; edges: Relation[]; pending: number }
type Neighborhood = {
  neighbors: (Concept & { hops: number })[]
  evidence: { relationship_id: number; entry_id: number; number: number; quote: string
    title: string; url: string; excerpt: string }[]
}
type Point = { x: number; y: number }
const home = { x: 0, y: 0, scale: 1 }

// Start with the hub and keep branches together as we fill successive rings.
function layout(data: GraphData) {
  const degree = new Map<number, number>()
  const neighbors = new Map<number, Set<number>>()
  const lanes = new Map<string, number[]>()
  for (const { subject: a, object: b, id } of data.edges) {
    for (const n of [a, b]) degree.set(n, (degree.get(n) ?? 0) + 1)
    for (const [from, to] of [[a,b], [b,a]]) {
      if (!neighbors.has(from)) neighbors.set(from, new Set())
      neighbors.get(from)!.add(to)
    }
    const key = [Math.min(a, b), Math.max(a, b)].join('-')
    if (!lanes.has(key)) lanes.set(key, [])
    lanes.get(key)!.push(id)
  }
  const offsets = new Map<number, number>()
  for (const group of lanes.values()) {
    group.forEach((id, i) => offsets.set(id, (i - (group.length - 1) / 2) * 45))
  }
  const byId = new Map(data.nodes.map(n => [n.id, n]))
  const nodes: Concept[] = []
  const visited = new Set<number>()
  for (const root of [...data.nodes].sort((a, b) => degree.get(b.id)! - degree.get(a.id)!)) {
    const stack = [root.id]
    while (stack.length) {
      const id = stack.pop()!
      if (visited.has(id)) continue
      visited.add(id)
      nodes.push(byId.get(id)!)
      stack.push(...neighbors.get(id) ?? [])
    }
  }
  const points = new Map<number, Point>()
  let ring = 0
  for (let start = 0; start < nodes.length;) {
    const size = Math.min(ring ? ring * 6 : 1, nodes.length - start)
    for (let j = 0; j < size; j++) {
      const angle = 2 * Math.PI * j / size - (size <= 2 ? 0.34 : Math.PI / 2)
      const p = nodes.length === 2
        ? { x: start ? 116 : -116, y: start ? -48 : 48 }
        : { x: ring * 176 * Math.cos(angle), y: ring * 137 * Math.sin(angle) }
      points.set(nodes[start + j].id, p)
    }
    start += size
    ring++
  }
  return { nodes, points, offsets, radius: Math.max(1, (ring - 1) * .86) }
}

function NetworkMap({ data, selected, select }: {
  data: GraphData; selected: number; select: (id: number) => void
}) {
  const { nodes, points, offsets, radius } = useMemo(() => layout(data), [data])
  const [view, setView] = useState(home)
  const svg = useRef<SVGSVGElement>(null)
  const drag = useRef<Point | null>(null)
  const moved = useRef(false)
  function zoom(factor: number) {
    setView(v => {
      const scale = Math.max(0.45, Math.min(12, v.scale * factor))
      return { scale, x: v.x * scale / v.scale, y: v.y * scale / v.scale }
    })
  }
  useEffect(() => {
    const target = svg.current!
    function wheel(event: WheelEvent) {
      event.preventDefault()
      zoom(Math.exp(-event.deltaY * 0.0015))
    }
    target.addEventListener('wheel', wheel, { passive: false })
    return () => target.removeEventListener('wheel', wheel)
  }, [])
  useEffect(() => {
    const p = points.get(selected)
    if (!p) return
    setView(v => v === home ? v : Math.abs(p.x * v.scale + v.x) > 208 * radius || Math.abs(p.y * v.scale + v.y) > 158 * radius
      ? { ...v, x: -p.x * v.scale, y: -p.y * v.scale } : v)
  }, [points, radius, selected])

  const factor = Math.min(radius, 1.38)
  const colors = { active: '#6bd9f8', base: '#7998b9', conflict: '#ffa46e' }
  return <div className="network-map">
    <svg ref={svg} viewBox={[-270 * radius, -206 * radius, 540 * radius, 412 * radius].join(' ')}
      aria-label="Directed concept graph" role="group"
      onPointerDown={e => {
        drag.current = { x: e.clientX, y: e.clientY }
        moved.current = false
      }}
      onPointerMove={e => {
        if (!drag.current) return
        const dx = e.clientX - drag.current.x, dy = e.clientY - drag.current.y
        if (!moved.current && Math.hypot(dx, dy) < 4) return
        moved.current = true
        e.currentTarget.setPointerCapture(e.pointerId)
        const ratio = e.currentTarget.getScreenCTM()?.a || 1
        setView(v => ({ ...v, x: v.x + dx / ratio, y: v.y + dy / ratio }))
        drag.current = { x: e.clientX, y: e.clientY }
      }}
      onPointerUp={() => { drag.current = null }}
      onPointerLeave={() => { drag.current = null }}
      onPointerCancel={() => { drag.current = null }}>
      <defs>
        {Object.entries(colors).map(([id, color]) => <marker key={id} id={'arrow-' + id}
          markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse">
          <path d="M0 0L8 4L0 8Z" fill={color}/>
        </marker>)}
      </defs>
      <g transform={`translate(${view.x} ${view.y}) scale(${view.scale})`}>
        {data.edges.map(edge => {
          const a = points.get(edge.subject)!, b = points.get(edge.object)!
          const length = Math.hypot(b.x - a.x, b.y - a.y)
          const ux = (b.x - a.x) / length, uy = (b.y - a.y) / length
          // Curve chords around the central concept when they would pass through it.
          const distance = uy * a.x - ux * a.y
          const bypass = a.x * b.x + a.y * b.y < 0 && Math.abs(distance) < 38
            ? (distance > 0 ? -1 : 1) * 136 : 0
          const bend = offsets.get(edge.id)! * (edge.subject < edge.object ? 1 : -1) + bypass
          const cx = (a.x + b.x) / 2 - uy * bend, cy = (a.y + b.y) / 2 + ux * bend
          const stop = factor * (edge.object === selected ? 22 : 16) / Math.hypot(b.x - cx, b.y - cy)
          const active = selected === edge.subject || selected === edge.object
          const color = edge.conflicts.length ? 'conflict' : active ? 'active' : 'base'
          return <path key={edge.id} fill="none" stroke={colors[color]} opacity={active ? 1 : .82}
            strokeWidth={factor * (active ? 2 : 1.5)} strokeDasharray={edge.negated ? '5 5' : undefined}
            markerEnd={'url(#arrow-' + color + ')'}
            d={`M${a.x} ${a.y} Q${cx} ${cy} ${b.x + (cx - b.x)*stop} ${b.y + (cy - b.y)*stop}`}>
            <title>{edge.negated ? 'Negated · ' : ''}{edge.predicate}</title>
          </path>
        })}
        {nodes.map(n => {
          const { x, y } = points.get(n.id)!
          const active = selected === n.id
          const label = n.name.length > 20 ? n.name.slice(0, 18) + '…' : n.name
          return <g key={n.id} transform={`translate(${x} ${y}) scale(${factor})`} role="button" tabIndex={0}
            aria-label={n.name} aria-pressed={active} className="concept-node"
            onClick={() => { if (!moved.current) select(n.id) }}
            onKeyDown={e => { if (['Enter', ' '].includes(e.key)) { e.preventDefault(); select(n.id) } }}>
            <title>{n.name}</title>
            <rect x="-22" y="-18" width="44" height="58" fill="transparent"/>
            {active && <circle r="25" fill="#5fddff12" stroke="#65def944"/>}
            <circle r={active ? 16 : 11} fill="#101d30" stroke="currentColor"/>
            <circle r={active ? 7 : 4.5} fill="currentColor"/>
            <text textAnchor="middle" y={active ? 42 : 32}>{label}</text>
          </g>
        })}
      </g>
    </svg>
    <div className="map-tools">
      <button title="Zoom in" aria-label="Zoom in" onClick={() => zoom(1.3)}><Plus/></button>
      <button title="Zoom out" aria-label="Zoom out" onClick={() => zoom(1/1.3)}><Minus/></button>
      <button title="Fit graph" aria-label="Fit graph" onClick={() => setView(home)}><Focus/></button>
    </div>
  </div>
}

function Inspector({ data, selected, select, open }: {
  data: GraphData; selected: number; select: (id: number) => void; open: (id: number) => void
}) {
  const [info, setInfo] = useState<Neighborhood>()
  const [error, setError] = useState(false)
  useEffect(() => {
    let live = true
    get<Neighborhood>('graph/concepts/' + selected).then(n => {
      if (live) setInfo(n)
    }).catch(() => { if (live) setError(true) })
    return () => { live = false }
  }, [selected, data])
  const names = new Map(data.nodes.map(n => [n.id, n.name]))
  const direct = data.edges.filter(e => e.subject === selected || e.object === selected)
  const indirect = info?.neighbors.filter(n => n.hops === 2) ?? []
  return <aside className="graph-detail" aria-label="Concept details">
    <select aria-label="Select concept" value={selected} onChange={e => select(Number(e.target.value))}>
      {[...data.nodes].sort((a,b) => a.name.localeCompare(b.name)).map(n =>
        <option key={n.id} value={n.id}>{n.name}</option>)}
    </select>
    <div className="graph-kicker">Explicit relationships · {direct.length}</div>
    {error && <p role="alert">Could not load the evidence.</p>}
    {direct.map(edge => {
      const evidence = info?.evidence.filter(s => s.relationship_id === edge.id)
      const term = (id: number) => id === selected ? <strong>{names.get(id)}</strong>
        : <button className="related" onClick={() => select(id)}>{names.get(id)}</button>
      return <div key={edge.id} className="relation">
        {!!edge.conflicts.length && <div className="conflict">Conflicting evidence</div>}
        {term(edge.subject)} <span className={'verb' + (edge.negated ? ' conflict' : '')}>
          {edge.negated ? 'NOT ' : ''}{edge.predicate} →</span> {term(edge.object)}
        {evidence && <details>
          <summary>Evidence ({evidence.length})</summary>
          {evidence.map((s,i) => <div className="graph-source" key={i}>
            <blockquote>“{s.quote}”</blockquote>
            <a href={s.url} target="_blank" rel="noopener noreferrer">{s.title} <ArrowUpRight size={13}/></a>
            <button onClick={() => open(s.entry_id)}><BookOpen size={13}/> Entry #{s.entry_id} · Source [{s.number}]</button>
            <details><summary>Original excerpt</summary>{s.excerpt}</details>
          </div>)}
        </details>}
      </div>
    })}
    {!!indirect.length && <>
      <div className="graph-kicker">Two hops away · {indirect.length}</div>
      <div className="nearby">{indirect.map(n =>
        <button key={n.id} onClick={() => select(n.id)}>{n.name}</button>)}</div>
      <small>Connected by a path. No direct claim is implied.</small>
    </>}
  </aside>
}

export function KnowledgeGraph({ count, open, busy }: {
  count: number; open: (id: number) => void; busy: boolean
}) {
  const [data, setData] = useState<GraphData>()
  const [choice, select] = useState<number>()
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [revision, refresh] = useState(0)
  const [more, setMore] = useState(false)
  const [scanning, setScanning] = useState(false)
  // A small local pass can recover explicit statements from answers that arrived
  // without usable model metadata. Never call the hosted provider on navigation.
  useEffect(() => {
    let live = true
    async function load() {
      if (count && !busy) {
        setScanning(true)
        try {
          const response = await fetch('/api/graph/local', { method: 'POST' })
          if (!response.ok) throw new Error()
          const result = await response.json()
          if (live) setMore(result.more)
        } catch {
          if (live) setError('Could not index local evidence. Check the backend and retry.')
        }
      }
      if (!live) return
      try {
        const graph = await get<GraphData>('graph')
        if (live) setData(graph)
      } catch {
        if (live) setError('Could not load the graph.')
      } finally {
        if (live) setScanning(false)
      }
    }
    void load()
    return () => { live = false }
  }, [count, revision, busy])
  const selected = choice ?? data?.nodes[0]?.id
  async function backfill() {
    setLoading(true); setError(''); setMessage('')
    try {
      const res = await fetch('/api/graph/backfill?limit=3', { method: 'POST' })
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
      <h2><Network/>Knowledge graph</h2>
      {data && <div className="graph-counts"><span><b>{data.nodes.length}</b> concepts</span>
        <span><b>{data.edges.length}</b> relationships</span></div>}
    </div>
    {data && selected !== undefined ? <div className="graph-body">
      <NetworkMap data={data} selected={selected} select={select}/>
      <Inspector key={selected} data={data} selected={selected} select={select} open={open}/>
    </div> : <div className="graph-empty">
      {scanning ? 'Checking saved evidence locally…' : !data ? (error ? 'Graph unavailable' : 'Loading graph…')
        : !count ? 'Research a question to start building your graph.'
        : 'No supported relationships found yet. Saved answers are still available below.'}
    </div>}
    {more && <div className="graph-actions row">
      <span>More saved answers are available to scan without API calls.</span>
      <button disabled={scanning || loading || busy} onClick={() => refresh(v => v + 1)}>
        <ScanLine/>Scan more locally
      </button>
    </div>}
    {!!data?.pending && <div className="graph-actions row">
      <span>Optional · Send excerpts from up to 3 entries to Groq for review</span>
      <button disabled={scanning || loading || busy} onClick={backfill}>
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
