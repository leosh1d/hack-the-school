import { useEffect, useRef, useState } from 'react'
import { followUpQuery, readActivityReply, type ActivityReply } from './activityConversation.ts'
import { activitySearchPath } from './activitySearch.ts'

export type ActivityTurn = { question: string } & (
  | { status: 'waiting' | 'unavailable' }
  | { status: 'ready'; reply: ActivityReply }
)

export function useActivityConversation() {
  const [turns, setTurns] = useState<ActivityTurn[]>([])
  const [open, setOpen] = useState(false)
  const [initialPending, setInitialPending] = useState(false)
  const activeRequest = useRef<AbortController | null>(null)

  useEffect(() => () => {
    const request = activeRequest.current
    activeRequest.current = null
    request?.abort()
  }, [])

  async function send(question: string, origin: 'initial' | 'follow-up' | 'retry') {
    const trimmed = question.trim()
    if (!trimmed || activeRequest.current) return
    const previous = origin === 'initial' ? [] : origin === 'retry' ? turns.slice(0, -1) : turns
    const lastSources = [...previous].reverse().find(turn => turn.status === 'ready' && turn.reply.sources.length)
    const query = origin === 'initial' ? { question: trimmed } : followUpQuery(
      trimmed, previous.map(turn => turn.question),
      lastSources?.status === 'ready' ? lastSources.reply.sources.map(source => source.id) : [],
    )
    const request = new AbortController()
    activeRequest.current = request
    setTurns([...previous, { question: trimmed, status: 'waiting' }])
    if (origin === 'initial') setInitialPending(true)
    const timeout = window.setTimeout(() => request.abort(), 9000)
    let reply: ActivityReply | null = null
    try {
      const response = await fetch(activitySearchPath, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(query), signal: request.signal,
      })
      if (response.ok) reply = readActivityReply(await response.json())
    } catch {
      // The question stays visible and can be retried when the model is unavailable.
    } finally {
      window.clearTimeout(timeout)
      if (activeRequest.current === request) {
        activeRequest.current = null
        const next: ActivityTurn = reply
          ? { question: trimmed, status: 'ready', reply }
          : { question: trimmed, status: 'unavailable' }
        setTurns([...previous, next])
        setInitialPending(false)
        setOpen(true)
      }
    }
  }

  function dismiss() {
    const request = activeRequest.current
    activeRequest.current = null
    request?.abort()
    setOpen(false)
  }

  function retryLast() {
    const last = turns.at(-1)
    if (last?.status === 'unavailable') void send(last.question, 'retry')
  }

  return { turns, open, initialPending, send, dismiss, retryLast }
}
