import { useRef, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { get, type Entry } from './api'

type Memory = { topic: string; action: string; finding: string; source: string; created_at: string }
type Quote = { quote: string; title: string; url: string; entry_id: number }
type Concept = { mentions: Quote[]; evidence: Quote[]; experiences?: Memory[] }
const kinds: Record<string, string> = { USER_TAUGHT: 'Taught by you', EXPERIMENTAL: 'Simulated experiment' }

function Experience({ item }: { item: Memory }) {
  return <>
    <p className="sb-label">{kinds[item.source] ?? item.source} · {item.created_at.slice(0, 10)}</p>
    <p>{item.finding}</p>
    <p className="sb-label">Topic · {item.topic}</p>
  </>
}

function Sources({ items }: { items: Quote[] }) {
  return <ul>{items.slice(0, 8).map((s, i) => <li key={i}>
    “{s.quote}” <a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a> · Entry #{s.entry_id}
  </li>)}</ul>
}

// Show local evidence in the page. The API behind it returns raw JSON.
export function EvidenceLink({ link, children }: { link: string; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [body, setBody] = useState<ReactNode>()
  async function open() {
    setBody(<p>Loading…</p>)
    dialog.current?.showModal()
    const path = link.replace(/^\/api\//, '')
    try {
      if (path.startsWith('knowledge/')) {
        const entry = await get<Entry>(path)
        setBody(<><h3>{entry.question}</h3><p>{entry.answer}</p>
          <ul>{entry.sources.map(s => <li key={s.number}>[{s.number}] <a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a></li>)}</ul></>)
      } else if (path.startsWith('chamber/')) {
        setBody(<Experience item={await get<Memory>(path)}/>)
      } else {
        const concept = await get<Concept>(path)
        setBody(<><Sources items={[...concept.evidence, ...concept.mentions]}/>
          {concept.experiences?.slice(0, 8).map((item, i) => <Experience key={i} item={item}/>)}</>)
      }
    } catch { setBody(<p role="alert">This evidence is no longer available.</p>) }
  }
  return <>
    <button type="button" className="evidence-link" onClick={open}>{children}</button>
    <dialog className="panel evidence" ref={dialog} aria-label="Evidence"
      onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
      <div className="row"><h2>Evidence</h2>
        <button type="button" aria-label="Close" onClick={() => dialog.current?.close()}><X size={18}/></button></div>
      {body}
    </dialog>
  </>
}
