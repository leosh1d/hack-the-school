import { Box, Flex, Text, chakra } from '@chakra-ui/react'
import { Glass } from 'glisse'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ActivityResults, type ActivitySearchResult } from './ActivityResults.tsx'
import { VoiceField } from './VoiceField.tsx'
import {
  activitySearchPath, localActivityAnswer, maxActivityQuestionLength, readActivityResults, retrieveActivityCandidates,
} from './activitySearch.ts'
import { loadNavigatorCourses } from './studentNavigator.ts'

function SearchLoading() {
  return (
    <Flex as={Glass} data-theme="light" role="status" aria-label="Ищем события и курсы"
      justifySelf="center" align="center" justify="center" h="50px" w="24" gap="2" borderRadius="full"
      css={{ '--lg-glass': '{colors.whiteAlpha.700}', '--lg-edge': '{colors.catalog.border}', '--lg-drop': 'transparent' }}
    >
      <Text srOnly>Ищем события и курсы</Text>
      {[0, 90, 180].map(delay =>
        <Box as="span" aria-hidden="true" key={delay} boxSize="1.5" bg="hse.600" borderRadius="full"
          _motionSafe={{ animation: 'navigator-search-dot 650ms ease-in-out infinite', animationDelay: `${delay}ms` }} />
      )}
    </Flex>
  )
}

export function ActivitySearch() {
  const [input, setInput] = useState('')
  const [result, setResult] = useState<ActivitySearchResult | null>(null)
  const [resultsOpen, setResultsOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const activeRequest = useRef<AbortController | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const launcherRef = useRef<HTMLElement>(null)

  useEffect(() => () => {
    const request = activeRequest.current
    activeRequest.current = null
    request?.abort()
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const question = input.trim()
    if (!question || activeRequest.current) return

    const request = new AbortController()
    activeRequest.current = request
    inputRef.current?.blur()
    setLoading(true)
    const courses = await loadNavigatorCourses().catch(() => [])
    if (activeRequest.current !== request) return
    const candidates = retrieveActivityCandidates(question, courses)
    let answer = localActivityAnswer(candidates)
    const timeout = window.setTimeout(() => request.abort(), 9000)
    try {
      if (candidates.length) {
        const response = await fetch(activitySearchPath, {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ question }), signal: request.signal,
        })
        if (response.ok) {
          const payload = await response.json()
          const results = readActivityResults(payload?.results, candidates.map(item => item.id))
          if (results && (payload.mode === 'model' || payload.mode === 'local')) answer = { mode: payload.mode, results }
        }
      }
    } catch {
      // The same local sources are available if the server is offline.
    } finally {
      window.clearTimeout(timeout)
      if (activeRequest.current === request) {
        activeRequest.current = null
        setLoading(false)
        setResult({ question, answer, candidates })
        setResultsOpen(true)
      }
    }
  }

  return (
    <chakra.section aria-label="Поиск по активностям" ref={launcherRef} tabIndex={-1}
      outline="none" position="sticky" bottom="max(0.5rem, env(safe-area-inset-bottom))" zIndex="sticky"
      display="grid" gridTemplateColumns="minmax(0, 1fr)"
    >
      {loading ? <SearchLoading /> : (
        <chakra.form onSubmit={submit} w="min(14rem, 100%)"
          maxW="calc(100% + 0.5rem)" justifySelf="unsafe center"
          _focusWithin={{ w: 'full' }}
          _motionSafe={{
            transition: 'width 160ms ease-out',
            _focusWithin: {
              transitionDuration: '210ms',
              transitionTimingFunction: 'linear(0, 0.36 14%, 0.68 29%, 0.92 47%, 1.02 72%, 1)',
              animationName: 'navigator-search-lift',
              animationDuration: '210ms',
              animationTimingFunction: 'ease-in-out',
            },
          }}
          onMouseDown={event => {
            // Keep the dictation button under the pointer until the click completes.
            if (event.button === 0 && event.target instanceof Element && event.target.closest('button')) event.preventDefault()
          }}
          onClickCapture={event => {
            if (event.target instanceof Element) event.target.closest('button')?.focus()
          }}
        >
          <VoiceField label="Спросить об активностях" placeholder="События и курсы" hideLabel enterKeyHint="search" glass
            value={input} setValue={setInput} maxLength={maxActivityQuestionLength} inputRef={inputRef} />
        </chakra.form>
      )}
      <ActivityResults result={result} open={resultsOpen} onClose={() => setResultsOpen(false)}
        finalFocusEl={() => launcherRef.current} />
    </chakra.section>
  )
}
