import { Activity, ArrowUpRight, Check, ChevronRight, Database, ExternalLink, LoaderCircle, X } from 'lucide-react'
import type { Entry, Library, Progress } from './api'

export function Response({ entry }: { entry: Entry }) {
  return <article className="panel answer">
    <h2>{entry.question}</h2>
    <p className="whitespace-pre-wrap">{entry.answer.split(/(\[\d+\])/).map((chunk, i) => {
      const link = entry.sources.find(s => '[' + s.number + ']' === chunk)
      return link ? <a key={i} href={link.url} target="_blank" rel="noopener noreferrer">{chunk}</a> : chunk
    })}</p>
    <h3>Cited sources</h3>
    {entry.sources.map(source => <details key={source.number}>
      <summary>[{source.number}] {source.title}</summary>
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
      {events.map(({ stage, message }, i) => {
        const active = busy && i === events.length - 1
        return <p key={i} className={stage === 'error' ? 'warning' : ''}>
          {stage === 'error' ? <X /> : active ? <LoaderCircle className="animate-spin"/> : <Check />}
          {message}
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
