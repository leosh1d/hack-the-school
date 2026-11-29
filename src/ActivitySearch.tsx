import { Box, Button, Flex, Grid, Heading, Link, Stack, Text, chakra } from '@chakra-ui/react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { VoiceField } from './VoiceField.tsx'
import {
  activitySearchPath, localActivityAnswer, maxActivityQuestionLength, readActivityParagraphs, retrieveActivities, type ActivityAnswer,
} from './activitySearch.ts'
import { announcementUrl, studentEvents, type EventId } from './studentEvents.ts'

export function ActivitySearch() {
  const [input, setInput] = useState('')
  const [submitted, setSubmitted] = useState('')
  const [answer, setAnswer] = useState<ActivityAnswer | null>(null)
  const [loading, setLoading] = useState(false)
  const activeRequest = useRef<AbortController | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => () => {
    const request = activeRequest.current
    activeRequest.current = null
    request?.abort()
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const question = input.trim()
    if (!question || activeRequest.current) return

    const matches = retrieveActivities(question)
    const local = localActivityAnswer(matches)
    setSubmitted(question)
    setAnswer(null)
    if (!matches.length) {
      setAnswer(local)
      return
    }

    const request = new AbortController()
    activeRequest.current = request
    setLoading(true)
    const timeout = window.setTimeout(() => request.abort(), 9000)
    let result = local
    try {
      const response = await fetch(activitySearchPath, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ question }), signal: request.signal,
      })
      if (response.ok) {
        const payload = await response.json()
        const paragraphs = readActivityParagraphs(payload?.paragraphs, matches.map(item => item.id))
        if (paragraphs && (payload.mode === 'model' || payload.mode === 'local')) result = { mode: payload.mode, paragraphs }
      }
    } catch {
      // The same local sources are available if the server is offline.
    } finally {
      window.clearTimeout(timeout)
      if (activeRequest.current === request) {
        activeRequest.current = null
        setLoading(false)
        setAnswer(result)
      }
    }
  }

  function dismiss() {
    const request = activeRequest.current
    activeRequest.current = null
    request?.abort()
    setLoading(false)
    setAnswer(null)
    inputRef.current?.focus()
  }

  const sources = new Map<EventId, number>()
  for (const paragraph of answer?.paragraphs ?? []) {
    for (const id of paragraph.sourceIds) if (!sources.has(id)) sources.set(id, sources.size + 1)
  }

  return (
    <Box as="section" aria-label="Поиск по активностям" position="sticky" bottom="max(0.5rem, env(safe-area-inset-bottom))" zIndex="sticky"
      layerStyle="navigatorGlass" borderWidth="1px" borderColor="catalog.border" borderRadius="2xl"
      boxShadow="0 6px 24px rgba(15, 45, 105, 0.07)"
    >
      {(loading || answer) && (
        <Stack gap="3" px={{ base: '3', md: '5' }} pt="3" pb="4" maxH="min(52dvh, 25rem)" overflowY="auto"
          overscrollBehavior="contain" aria-live="polite"
        >
          <Flex align="start" justify="space-between" gap="2">
            <Stack gap="1" minW="0">
              <Heading as="h2" size="md">
                {loading ? 'Поиск по анонсам' : answer?.mode === 'model' ? 'Ответ ИИ по анонсам' : 'Локальный ответ по анонсам'}
              </Heading>
              <Text color="catalog.muted" fontSize="sm" overflowWrap="anywhere">{submitted}</Text>
            </Stack>
            <Button type="button" variant="ghost" colorPalette="hse" size="sm" minH="11" onClick={dismiss}>
              {loading ? 'Отменить поиск' : 'Свернуть ответ'}
            </Button>
          </Flex>
          {loading && <Text role="status" color="catalog.muted">Ищем подходящие события…</Text>}
          {answer && !answer.paragraphs.length && <Text>В анонсах нет совпадений по этому запросу.</Text>}
          {answer?.paragraphs.map(({ text, sourceIds }, index) => (
            <Box key={index} overflowWrap="anywhere">
              <Text display="inline">{text}</Text>
              {sourceIds.map(id => {
                const event = studentEvents.find(item => item.id === id)
                return <Link key={id} href={announcementUrl(id)} target="_blank" rel="noreferrer" color="hse.fg"
                  aria-label={`Источник ${sources.get(id)} — ${event?.title}`} ml="1.5" textDecoration="underline"
                  display="inline-flex" justifyContent="center" minW="6"
                >[{sources.get(id)}]</Link>
              })}
            </Box>
          ))}
        </Stack>
      )}
      <chakra.form onSubmit={submit} px={{ base: '3', md: '5' }} pt="2" pb="2"
        borderTopWidth={loading || answer ? '1px' : '0'} borderColor="catalog.border">
        <Grid templateColumns="minmax(0, 1fr) auto" gap="2">
          <VoiceField label="Спросить об активностях" placeholder="Например, где узнать о консалтинге?"
            value={input} setValue={setInput} maxLength={maxActivityQuestionLength} inputRef={inputRef} />
          <Button type="submit" aria-label="Найти активности" colorPalette="hse" minW="12" minH="12" mt="6"
            borderRadius="full" disabled={!input.trim() || loading}
          >
            <chakra.svg aria-hidden="true" viewBox="0 0 24 24" boxSize="5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
              <path d="M12 19V5m-6 6 6-6 6 6" />
            </chakra.svg>
          </Button>
        </Grid>
        <Text color="catalog.muted" fontSize="xs" mt="1.5">Вопрос может передаваться модели.</Text>
      </chakra.form>
    </Box>
  )
}
