export type Summary = { id: number; question: string; created_at: string }
export type Library = { count: number; unique_sources: number; entries: Summary[] }
export type Entry = Summary & {
  answer: string
  sources: {
    number: number; url: string; title: string; excerpt: string
    original_entry?: number; original_number?: number
  }[]
}
export type Progress = {
  stage: string; message: string; entry?: Entry
  origin?: 'memory' | 'synthesis' | 'hybrid' | 'research'
  score?: number; entry_id?: number
}

export async function get<T>(path: string): Promise<T> {
  const response = await fetch('/api/' + path)
  if (!response.ok) throw new Error('API request failed')
  return response.json()
}

export async function research(question: string, receive: (event: Progress) => void, forceResearch = false) {
  const response = await fetch('/api/research', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, force_research: forceResearch }),
  })
  if (!response.ok || !response.body) {
    const error = await response.json().catch(() => null)
    receive({ stage: 'error', message: typeof error?.detail === 'string'
      ? error.detail : 'Unable to start research. Check your question and backend.' })
    return
  }
  await readEvents(response.body, receive)
}

export async function readEvents<T extends { stage: string }>(
  body: NonNullable<Response['body']>, receive: (event: T) => void
) {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) throw new Error('Incomplete event stream')
    buffer += value
    const lines = buffer.split('\n')
    buffer = lines.pop()!
    for (const line of lines) {
      if (!line.trim()) continue
      const event: T = JSON.parse(line)
      receive(event)
      if (['error', 'complete'].includes(event.stage)) return
    }
  }
}
