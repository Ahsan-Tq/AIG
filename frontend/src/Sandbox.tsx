import { useRef, useState } from 'react'
import { ArrowUp, Plus, Terminal, X } from 'lucide-react'
import { Formation, type Motion } from './Formation'
import './sandbox.css'

type Event = { time: string; label: string; text: string }
const previews: Motion[] = ['Generating', 'Retrieving', 'Acquiring', 'Curious', 'Calm']

export function Sandbox() {
  const [status, setStatus] = useState<'Dormant' | 'Active' | 'Suspended'>('Dormant')
  const [scenario, setScenario] = useState('')
  const [draft, setDraft] = useState('')
  const [message, setMessage] = useState('')
  const [events, setEvents] = useState<Event[]>([])
  const [preview, setPreview] = useState<Motion>()
  const dialog = useRef<HTMLDialogElement>(null)
  const log = useRef<HTMLOListElement>(null)
  const active = status === 'Active'
  function record(label: string, text: string) {
    const time = new Date().toLocaleTimeString('en-GB')
    setEvents(previous => [...previous, { time, label, text }])
    requestAnimationFrame(() => log.current?.lastElementChild?.scrollIntoView({ block: 'nearest' }))
  }
  function change(next: typeof status) {
    setPreview(undefined)
    setStatus(next)
    if (next === 'Dormant') {
      record('System', 'Experiment terminated.')
      setScenario('')
      setMessage('')
    } else if (status === 'Dormant') {
      setEvents([])
      record('System', scenario ? 'Scenario experiment initiated.' : 'Free conversation initiated.')
      if (scenario) record('Scenario', scenario)
    } else record('System', next === 'Suspended' ? 'Experiment suspended.' : 'Experiment resumed.')
  }
  return <section className="sandbox" aria-label="Sandbox">
    <div className="sb-head">
      <h1>{scenario ? 'Scenario experimentation' : 'Free conversation'}</h1>
      <div className="sb-controls">
        <button onClick={() => change(active ? 'Suspended' : 'Active')}>
          {active ? 'Suspend' : status === 'Suspended' ? 'Resume' : 'Initiate'} Experiment
        </button>
        <button disabled={status === 'Dormant'} onClick={() => change('Dormant')}>Terminate Experiment</button>
      </div>
    </div>
    <div className="sb-stage">
      <div className="sb-portrait">
        <div className="sb-visual"><Formation motion={preview ?? status}/></div>
        <div className="sb-response" aria-live="polite">
          <span className="sb-label">AIG · {preview ? 'Preview / ' + preview : status}</span>
          <p>Responses are offline. Messages stay in this tab.</p>
        </div>
      </div>
      <aside className="sb-activity">
        <h2><Terminal size={16}/> Cognitive activity</h2>
        <ol ref={log} role="log" aria-label="Experiment events">
          {events.length === 0 && <li>Awaiting experiment events.</li>}
          {events.map((event, i) => <li key={i}>
            <span className="sb-label">{event.time} · {event.label}</span>
            <p>{event.text}</p>
          </li>)}
        </ol>
        <div className="sb-preview">
          <label>Motion preview
            <select disabled={status === 'Suspended'} value={preview ?? ''} onChange={e => setPreview(e.target.value as Motion || undefined)}>
              <option value="">Follow experiment</option>
              {previews.map(name => <option key={name}>{name}</option>)}
            </select>
          </label>
          <p>Observations, actions, outcomes, memory and expression are disconnected.</p>
        </div>
      </aside>
    </div>
    <form onSubmit={e => {
      e.preventDefault()
      if (!active || !message.trim()) return
      record('You · local', message.trim())
      setMessage('')
    }}>
      <input aria-label="Conversation message" placeholder={active ? 'Write a message…' : 'Initiate an experiment to write a message'} disabled={!active} maxLength={2000} value={message} onChange={e => setMessage(e.target.value)}/>
      <button className="sb-send" disabled={!active || !message.trim()}>Send <ArrowUp size={16}/></button>
    </form>
    <button className="sb-scenario" disabled={status === 'Suspended'} onClick={() => {
      setDraft(scenario)
      dialog.current?.showModal()
    }}><Plus size={15}/> Introduce scenario</button>
    <dialog className="panel" ref={dialog} aria-labelledby="scenario-title">
      <div className="row"><h2 id="scenario-title">Introduce scenario</h2><button aria-label="Close" onClick={() => dialog.current?.close()}><X size={18}/></button></div>
      <textarea aria-label="Scenario description" placeholder="Describe a situation or dilemma…" value={draft} maxLength={2000} onChange={e => setDraft(e.target.value)}/>
      <div className="row">
        <button onClick={() => {
          setScenario('')
          if (active) record('System', 'Returned to free conversation.')
          dialog.current?.close()
        }}>Free conversation</button>
        <button disabled={!draft.trim()} onClick={() => {
          setScenario(draft.trim())
          if (active) record('Scenario', draft.trim())
          dialog.current?.close()
        }}>Set scenario</button>
      </div>
    </dialog>
  </section>
}
