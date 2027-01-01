import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight, Atom, BrainCircuit, ChevronRight, Database, LoaderCircle,
  Orbit, Terminal, Settings2, X,
} from 'lucide-react'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import { get, research, type Entry, type Library, type Progress } from './api'
import { Counter, Feed, Response } from './Panels'
import { KnowledgeGraph, rememberGraph } from './Graph'
import { Orb } from './Orb'
import './style.css'
import { Sandbox } from './Sandbox'
import { pageNames, parseRoute, toHash, type Page } from './route'

const suggestions = [
  { topic: 'Quantum computing', icon: Atom, question: 'How does quantum computing work?' },
  { topic: 'Neural networks', icon: BrainCircuit, question: 'How do neural networks learn?' },
  { topic: 'Black holes', icon: Orbit, question: 'How do black holes form?' },
]

function App() {
  const [page, setPage] = useState<Page>(() => parseRoute(location.hash).page)
  const [library, setLibrary] = useState<Library | null>(null)
  const [missing, setMissing] = useState<string[] | null>(null)
  const [offline, setOffline] = useState(false)
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const [events, setEvents] = useState<Progress[]>([])
  const result = events.at(-1)
  const [saved, setSaved] = useState<Entry>()
  const [loadError, setLoadError] = useState(false)
  const settings = useRef<HTMLDialogElement>(null)
  const [confirm, setConfirm] = useState('')
  const [resetting, setResetting] = useState(false)
  const [resetNotice, setResetNotice] = useState('')
  async function resetMemory() {
    if (resetting || confirm !== 'RESET AIG MEMORY') return
    setResetting(true)
    try {
      const response = await fetch('/api/memory/reset', {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({confirmation: confirm})
      })
      if (!response.ok) throw Error()
      const {backup} = await response.json()
      sessionStorage.setItem('aig-reset-note', 'Memory reset. Backup saved in backups/' + backup)
      localStorage.setItem('aig-reset', String(Date.now()))
      history.replaceState(null, '', toHash('Research'))
      location.reload()
    } catch {
      setResetNotice('Could not confirm reset. Check the server and saved entries.')
      setResetting(false)
    }
  }
  const field = useRef<HTMLInputElement>(null)
  const submitted = useRef('')
  const selection = useRef(0)

  async function refresh() {
    try {
      const [health, db] = await Promise.all([
        get<{ missing: string[] }>('health'), get<Library>('knowledge'),
      ])
      setMissing(health.missing)
      setLibrary(db)
      setOffline(false)
    } catch {
      setOffline(true)
      setLibrary(null)
      setMissing(null)
    }
  }
  useEffect(() => {
    void refresh()
    const notice = sessionStorage.getItem('aig-reset-note')
    if (notice) {
      setResetNotice(notice)
      sessionStorage.removeItem('aig-reset-note')
    }
    function invalidate(event: StorageEvent) {
      if (event.key === 'aig-reset') location.reload()
    }
    window.addEventListener('storage', invalidate)
    void rememberGraph()
    window.addEventListener('focus', refresh)
    const follow = () => arrive.current()
    window.addEventListener('hashchange', follow)
    follow()
    return () => {
      window.removeEventListener('focus', refresh)
      window.removeEventListener('hashchange', follow)
      window.removeEventListener('storage', invalidate)
    }
  }, [])

  async function submit(text: string, forceResearch = false) {
    if (busy || !text.trim()) return
    submitted.current = text.trim()
    setBusy(true)
    setEvents([])
    history.replaceState(null, '', toHash('Research'))
    try {
      await research(text.trim(), event => {
        // Reloading or sharing this address brings the finished answer back.
        if (event.entry && parseRoute(location.hash).page === 'Research')
          history.replaceState(null, '', toHash('Research', event.entry.id))
        setEvents(previous => [...previous, event])
      }, forceResearch)
    } catch {
      setEvents(prev => [...prev, { stage: 'error', message: 'Connection interrupted. Check the backend and saved entries.' }])
    } finally {
      setBusy(false)
      void refresh()
    }
  }
  function researchAgain(original: string) {
    navigate('Research')
    setQuestion(original)
    window.scrollTo(0, 0)
    void submit(original, true)
  }
  function navigate(next: Page) {
    if (location.hash === toHash(next)) arrive.current()
    else location.hash = toHash(next)
  }
  // The address is the source of truth, including Back, Forward and reload.
  const arrive = useRef(() => {})
  arrive.current = () => {
    const { page: next, id } = parseRoute(location.hash)
    selection.current++
    window.scrollTo(0,0)
    setPage(next)
    document.title = next === 'Research' ? 'AIG — AI That Grows' : next + ' · AIG'
    setLoadError(false)
    if (next === 'Knowledge') {
      void refresh()
      if (id) void read(id)
      else setSaved(undefined)
    } else {
      setSaved(undefined)
      if (next === 'Research' && id && !busy && result?.entry?.id !== id) void restore(id)
    }
  }
  async function restore(id: number) {
    const request = selection.current
    try {
      const entry = await get<Entry>('knowledge/' + id)
      if (selection.current !== request) return
      submitted.current = entry.question
      setQuestion(entry.question)
      setEvents([{ stage: 'complete', message: 'Saved answer reopened', entry }])
    } catch { history.replaceState(null, '', toHash('Research')) }
  }
  async function read(id: number) {
    const request = ++selection.current
    setLoadError(false)
    try {
      const entry = await get<Entry>('knowledge/' + id)
      if (selection.current === request) setSaved(entry)
    } catch {
      if (selection.current === request) setLoadError(true)
    }
  }
  const openEntry = (id: number) => { location.hash = toHash('Knowledge', id) }
  const online = offline ? 'Offline' : missing ? 'Online' : 'Connecting'
  return <>
    <header><div className="bar">
      <button className="brand" onClick={() => navigate('Research')} aria-label="AIG home">
        <img src="/aig.svg?v=mono" width="36" alt=""/>AIG <small>AI THAT GROWS</small>
      </button>
      <nav aria-label="Workspace">
        {pageNames.map((label, i) =>
          <button key={label} onClick={() => navigate(label)}
            aria-current={page === label ? 'page' : undefined}>
            <small aria-hidden="true">0{i + 1}</small>{label}
          </button>)}
      </nav>
      <div className="tools">
        <span className={online}><i />API {online.toLowerCase()}</span>
        <button title="Provider settings" aria-label="Provider settings"
          onClick={() => { void refresh(); settings.current?.showModal() }}><Settings2 size={19}/></button>
      </div>
    </div></header>
    <main>
      {resetNotice && <p className="notice" role="status">{resetNotice}</p>}
      {offline && page !== 'Sandbox' && <p className="notice warning" role="alert">Cannot reach the local API.
        <button className="underline ml-2" onClick={refresh}>Retry</button></p>}
      {page === 'Research' && <>
        <section className={'hero' + (events.length || busy ? ' compact' : '')}>
          <h1 className="sr-only">Research</h1>
          <div className="chamber">
            <div className="gauge" aria-hidden="true"/><Orb busy={busy}/>
            <div className="gauge right" aria-hidden="true"/>
          </div>
          <div className="state"><span className="wave" aria-hidden="true">
            {[4,8,14,7,4,10,5].map((v,i) => <i key={i} style={{height:v,animationDelay:-i*.23+'s'}}/>)}
          </span>{busy ? 'Researching' : result && question.trim() === submitted.current ? (result.entry ? 'Response ready' : 'Stopped') : question.trim() ? 'Ready' : 'Awaiting input'}</div>
          <form onSubmit={event => { event.preventDefault(); void submit(question) }}>
            <Terminal className="search" size={19} />
            <input ref={field} placeholder="What should I learn?" aria-label="Research question"
              value={question} onChange={e => setQuestion(e.target.value)} maxLength={400} disabled={busy} />
            <button className="primary" aria-label="Research question" disabled={busy || !question.trim()}>

              {busy ? <LoaderCircle size={19} className="animate-spin" /> : <ArrowRight size={19}/>}
            </button>
          </form>
          {!busy && !events.length && <div className="suggestions">
            {suggestions.map(({ question, topic, icon: Icon }) =>
              <button key={topic} onClick={() => { setQuestion(question); field.current?.focus() }}>
                <Icon size={16}/>{topic}
              </button>)}
          </div>}
        </section>
        <div className="panels">
          <Feed busy={busy} events={events}/>
          <Counter library={library} open={() => navigate('Knowledge')}/>
        </div>
        {result?.entry && <Response entry={result.entry} origin={result.origin} busy={busy}
          onResearch={() => researchAgain(submitted.current)}/>}
        {!!events.length && !busy && <button className="reset" onClick={() => {
          setQuestion(''); setEvents([]); history.replaceState(null, '', toHash('Research')); field.current?.focus()
        }}>New question <ArrowRight size={16}/></button>}
      </>}
      {page === 'Knowledge' && <section className="secondary">
        <h1 className={saved ? undefined : "sr-only"}>Knowledge base</h1>
        {saved ? <>
          <button className="back" onClick={() => navigate('Knowledge')}>← All entries</button>
          <Response entry={saved} busy={busy} onResearch={researchAgain}/>
        </> : <>
          <KnowledgeGraph refreshLibrary={refresh} count={library?.count ?? 0} open={openEntry} busy={busy}/>
          <h2 className="mt-7 saved-title"><Database />Saved entries</h2>
          {library?.count === 0 && <p>Your first sourced answer will appear here.</p>}
          {loadError && <p role="alert" className="warning">Unable to load this entry. Please retry.</p>}
          {library?.entries.map(entry => <button className="panel row item" key={entry.id}
            onClick={() => openEntry(entry.id)}>{entry.question}
            <span>{entry.created_at.slice(0, 10)} <ChevronRight size={16}/></span>
          </button>)}
        </>}
      </section>}
      <Sandbox visible={page === 'Sandbox'}/>
    </main>
    <dialog ref={settings} className="panel" aria-label="Provider settings">
      <div className="row"><h2>Provider settings</h2>
        <button onClick={() => settings.current?.close()} aria-label="Close"><X size={20}/></button>
      </div>
      <p>API {online.toLowerCase()}</p>
      {missing && (missing.length ? <>
        <p>Saved answers are available locally. New research needs {missing.join(' and ')}.</p>
        <p>Add the missing keys to the project .env and restart FastAPI.</p>
      </> : <p>Both keys are configured. Provider access is checked when used.</p>)}
      <p>Exact and equivalent answers are local. Related questions may send saved excerpts to the language model.</p>
      <p>Web search uses Tavily. Explanations use the chat completions endpoint configured on your server.</p>
      <button className="back" onClick={refresh}>Refresh status</button>
      <details className="mt-5" onToggle={e => {if (!e.currentTarget.open) setConfirm('')}}>
        <summary>Reset AIG Memory</summary>
        <p className="my-3">This ends experiments and clears research, sources, embeddings, graph knowledge, experimental memories and records kept from earlier versions. A verified local backup is created first.</p>
        <label>Type RESET AIG MEMORY to confirm
          <input className="block w-full border border-neutral-500 p-2 my-2" value={confirm}
            onChange={e => setConfirm(e.target.value)} disabled={resetting}/>
        </label>
        <button className="border border-neutral-500 p-2 disabled:opacity-40"
          disabled={resetting || confirm !== 'RESET AIG MEMORY'} onClick={resetMemory}>
          {resetting ? 'Resetting…' : 'Reset AIG Memory'}
        </button>
        {resetNotice && <p role="status">{resetNotice}</p>}
      </details>
    </dialog>
  </>
}

createRoot(document.getElementById('root')!).render(<App />)
