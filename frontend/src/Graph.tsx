import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, BookOpen, Focus, LoaderCircle, Minus, Network, Plus, ScanLine } from 'lucide-react'
import { get } from './api'
import './graph.css'
import { Branches, type Branch } from './Branches'

import { layout, type GraphData, type Point } from './graphLayout'

type Neighborhood = {
  aliases: string[]
  neighbors: { id: number; name: string; hops: number }[]
  evidence: { relationship_id: number; entry_id: number; number: number; quote: string
    title: string; url: string; excerpt: string }[]
}
const home = { x: 0, y: 0, scale: 1 }
const palette = { entity: '#62daff', concept: '#af9aff', property: '#ffbe79', event: '#62e4b4' }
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

function NetworkMap({ data, selected, select, focused, diagram }: Selection & {
  diagram: ReturnType<typeof layout>
}) {
  const { points, paths, width, height, adjacent } = diagram
  const names = new Map(data.nodes.map(n => [n.id, n.name]))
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
    setView(v => v === home ? v : Math.abs(p.x * v.scale + v.x) > width/2 - 100 || Math.abs(p.y * v.scale + v.y) > height/2 - 28
      ? { ...v, x: -p.x * v.scale, y: -p.y * v.scale } : v)
  }, [points, width, height, selected])

  const colors = { active: '#6bd9f8', base: '#9fb7d1', conflict: '#ffa46e' }
  return <div className="network-map">
    <svg ref={svg} viewBox={[-width/2, -height/2, width, height].join(' ')}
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
        {paths.map(({ edge, x, y, path }) => {
          const active = focused === edge.id || (!focused && (selected === edge.subject || selected === edge.object))
          const color = edge.conflicts.length ? 'conflict' : active ? 'active' : 'base'
          const label = (edge.negated ? 'NOT ' : '') + edge.predicate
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
            {active && <rect x="-110" y="-32" width="220" height="64" rx="18" fill="#65def919"/>}
            <rect x="-105" y="-27" width="210" height="54" rx="13"
              fill={active ? '#102a3b' : '#101a2a'} stroke={active ? '#66defd' : 'currentColor'}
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
        <button title="Fit graph" aria-label="Fit graph" onClick={() => setView(home)}><Focus/></button>
      </div>
    </div>
  </div>
}

function Inspector({ data, selected, select, focused, open }: Selection & {
  open: (id: number) => void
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
    <select aria-label="Select concept" value={selected} onChange={e => select(Number(e.target.value))}>
      {[...data.nodes].sort((a,b) => a.name.localeCompare(b.name)).map(n =>
        <option key={n.id} value={n.id}>{n.name}</option>)}
    </select>
    {!!aliases.length && <div className="aliases">Also recorded as {aliases.join(' · ')}</div>}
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
        {evidence && <details open={edge.id === focused || undefined}>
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
    {!!matches.length && <>
      <div className="graph-kicker">Similar names</div>
      <div className="nearby">{matches.map(n =>
        <button key={n.id} onClick={() => select(n.id)}>{n.name} · {n.score.toFixed(2)}</button>)}</div>
      <small>Local cosine similarity only. These records remain separate.</small>
    </>}
    {unavailable && <small>Local name comparison unavailable.</small>}
  </aside>
}

export function KnowledgeGraph({ count, open, busy }: {
  count: number; open: (id: number) => void; busy: boolean
}) {
  const [data, setData] = useState<GraphData>()
  const [branch, setBranch] = useState<Branch>()
  const [choice, choose] = useState<number>()
  const [focused, focus] = useState<number>()
  function select(id: number, edge?: number) {
    choose(id)
    focus(edge)
  }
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
        if (live) { setData(graph); setBranch(undefined) }
      } catch {
        if (live) setError('Could not load the graph.')
      } finally {
        if (live) setScanning(false)
      }
    }
    void load()
    return () => { live = false }
  }, [count, revision, busy])
  const visible = useMemo(() => {
    if (!data || !branch) return data
    const ids = new Set(branch.concepts)
    const edges = data.edges.filter(e => ids.has(e.subject) || ids.has(e.object))
    const context = new Set(edges.flatMap(e => [e.subject, e.object]))
    return { ...data, edges, nodes: data.nodes.filter(n => context.has(n.id)) }
  }, [data, branch])
  const diagram = useMemo(() => visible && layout(visible), [visible])
  const selected = choice ?? branch?.concepts[0] ?? diagram?.hub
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
    {data && <Branches data={data} current={branch} choose={(folder, id) => {
      setBranch(folder); choose(id); focus(undefined)
    }}/>}
    {data && visible && diagram && selected !== undefined ? <div className="graph-body">
      <NetworkMap key={branch?.id} diagram={diagram} focused={focused} data={visible} selected={selected} select={select}/>
      <Inspector key={selected + '-' + focused} focused={focused} data={data} selected={selected} select={id => {
        if (!visible.nodes.some(n => n.id === id)) setBranch(undefined)
        select(id)
      }} open={open}/>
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
