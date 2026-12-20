import { Activity, ArrowUpRight, Check, ChevronRight, Database, ExternalLink, LoaderCircle, RefreshCw, X } from 'lucide-react'
import type { Entry, Library, Progress } from './api'

type ResponseProps = {
  entry: Entry
  origin?: Progress['origin']
  busy: boolean
  onResearch: (question: string) => void
}

const labels = {
  memory: 'Recalled from memory',
  synthesis: 'From saved evidence',
  hybrid: 'Memory + new research',
  research: 'New research',
}

export function Response({ entry, origin, busy, onResearch }: ResponseProps) {
  const label = origin ? labels[origin] : 'Saved answer'
  return <article className="panel answer">
    <div className="row mb-4 flex-wrap gap-3">
      <span className="badge">{label} · {entry.created_at.slice(0, 10)}</span>
      <button className="inline-flex items-center gap-2 text-sm text-cyan-200 disabled:opacity-50"
        disabled={busy} onClick={() => onResearch(entry.question)}
        title="Search the web and save a new version">
        <RefreshCw size={15}/> Research again
      </button>
    </div>
    <h2>{entry.question}</h2>
    <p className="whitespace-pre-wrap">{entry.answer.split(/(\[\d+\])/).map((chunk, i) => {
      const link = entry.sources.find(s => '[' + s.number + ']' === chunk)
      return link ? <a key={i} href={link.url} target="_blank" rel="noopener noreferrer">{chunk}</a> : chunk
    })}</p>
    <h3>Cited sources</h3>
    {entry.sources.map(source => <details key={source.number}>
      <summary>[{source.number}] {source.title}</summary>
      {source.original_entry && <p>From entry #{source.original_entry}, source [{source.original_number}]</p>}
      <p>{source.excerpt}</p>
      <a href={source.url} target="_blank" rel="noopener noreferrer">
        {new URL(source.url).hostname} <ExternalLink size={13} className="inline" />
      </a>
    </details>)}
  </article>
}

export function Feed({ events, busy }: { events: Progress[]; busy: boolean }) {
  const status = busy ? 'Running' : events.at(-1)?.stage === 'error' ? 'Stopped' : events.length ? 'Complete' : 'Idle'
  return <section className="panel">
    <div className="row"><h2><Activity />Research activity</h2>
      <span className={'badge ' + status}><i />{status}</span>
    </div>
    <div className="feed" role="log" aria-label="Research events">
      {!events.length && <p><ChevronRight />Waiting for a question<span className="cursor" /></p>}
      {events.map(({ stage, message, score, entry_id }, i) => {
        const active = busy && i === events.length - 1
        return <p key={i} className={stage === 'error' ? 'warning' : ''}>
          {stage === 'error' ? <X /> : active ? <LoaderCircle className="animate-spin"/> : <Check />}
          {score === undefined ? message : `#${entry_id} · ${score.toFixed(3)} cosine · ${message}`}
        </p>
      })}
    </div>
  </section>
}

export function Counter({ library, open }: { library: Library | null; open: () => void }) {
  return <button className="panel counter" onClick={open}>
    <span className="row"><span className="card-title"><Database />Knowledge base</span>
      <ArrowUpRight size={18} color="#8a9bb1" />
    </span>
    <span className="metrics">
      <span><strong>{library?.count ?? '–'}</strong>{library?.count === 1 ? 'Entry' : 'Entries'}</span>
      <span><strong>{library?.unique_sources ?? '–'}</strong>{library?.unique_sources === 1 ? 'Source' : 'Sources'}</span>
    </span>
  </button>
}
