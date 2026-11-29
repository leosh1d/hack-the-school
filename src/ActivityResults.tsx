import { Box, Button, Container, Drawer, Flex, Portal, Text, chakra } from '@chakra-ui/react'
import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react'
import { ActivityDiscussion } from './ActivityDiscussion.tsx'
import { maxActivityQuestionLength } from './activitySearch.ts'
import type { ActivityTurn } from './useActivityConversation.ts'
import { VoiceField } from './VoiceField.tsx'

export function ActivityResults({ turns, open, onClose, onFollowUp, onRetry, finalFocusEl }: {
  turns: ActivityTurn[]
  open: boolean
  onClose: () => void
  onFollowUp: (question: string) => void
  onRetry: () => void
  finalFocusEl: () => HTMLElement | null
}) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const swipe = useRef<{ id: number; x: number; y: number } | null>(null)

  const bodyRef = useRef<HTMLDivElement>(null)
  const latestRef = useRef<HTMLDivElement>(null)
  const followUpRef = useRef<HTMLInputElement>(null)
  const [input, setInput] = useState('')
  const waiting = turns.at(-1)?.status === 'waiting'

  useEffect(() => {
    if (!open || turns.length < 2 || !bodyRef.current || !latestRef.current) return
    const body = bodyRef.current
    body.scrollTop += latestRef.current.getBoundingClientRect().top - body.getBoundingClientRect().top - 16
  }, [open, turns])

  function continueSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const question = input.trim()
    if (!question || waiting) return
    followUpRef.current?.blur()
    setInput('')
    onFollowUp(question)
  }

  function close() {
    setInput('')
    onClose()
  }

  function startSwipe(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return
    swipe.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  function endSwipe(event: PointerEvent<HTMLDivElement>) {
    const origin = swipe.current
    swipe.current = null
    if (!origin || origin.id !== event.pointerId) return
    const distance = event.clientY - origin.y
    if (distance > 64 && distance > Math.abs(event.clientX - origin.x) * 1.5) close()
  }

  return (
    <Drawer.Root open={open} onOpenChange={({ open }) => { if (!open) close() }}
      placement="bottom" size="full" initialFocusEl={() => closeRef.current} finalFocusEl={finalFocusEl}
      lazyMount unmountOnExit>
      <Portal>
        <Drawer.Positioner>
          <Drawer.Content bg="catalog.canvas" color="catalog.ink" boxShadow="none"
            _motionReduce={{ animation: 'none' }}
          >
            <Box bg="catalog.surface" borderBottomWidth="1px" borderColor="catalog.border" flexShrink="0">
              <Flex aria-hidden="true" data-result-swipe="" h="calc(2rem + env(safe-area-inset-top))"
                pt="env(safe-area-inset-top)" align="center" justify="center" touchAction="none"
                onPointerDown={startSwipe} onPointerUp={endSwipe} onPointerCancel={() => { swipe.current = null }}
              >
                <Box w="9" h="1" bg="hse.200" borderRadius="full" pointerEvents="none" />
              </Flex>
              <Drawer.Header maxW="52rem" mx="auto" px={{ base: '4', md: '6' }} pt="0" pb="3" alignItems="center">
                <Drawer.Title fontSize={{ base: '2xl', md: '3xl' }} letterSpacing="tight">Результаты поиска</Drawer.Title>
                <Drawer.CloseTrigger asChild position="static">
                  <Button ref={closeRef} type="button" variant="ghost" colorPalette="hse" borderRadius="full"
                    minW="11" minH="11" px="0" aria-label="Закрыть результаты">
                    <chakra.svg aria-hidden="true" viewBox="0 0 24 24" boxSize="5" fill="none" stroke="currentColor"
                      strokeWidth="1.7" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></chakra.svg>
                  </Button>
                </Drawer.CloseTrigger>
              </Drawer.Header>
            </Box>
            <Drawer.Body ref={bodyRef} p="0" minH="0" overscrollBehavior="contain">
              <Container maxW="52rem" px={{ base: '4', md: '6' }} py={{ base: '4', md: '8' }}>
                <ActivityDiscussion turns={turns} latestRef={latestRef} onRetry={onRetry} />
              </Container>
            </Drawer.Body>
            <Drawer.Footer bg="catalog.surface" borderTopWidth="1px" borderColor="catalog.border"
              px="0" pt="3" pb="max(0.75rem, env(safe-area-inset-bottom))">
              <Container maxW="52rem" px={{ base: '4', md: '6' }}>
                <chakra.form onSubmit={continueSearch}>
                  {waiting ? <Text aria-hidden="true" minH="50px" display="flex" alignItems="center" color="catalog.muted">
                    ИИ готовит ответ…
                  </Text> : (
                    <VoiceField label="Уточнить поиск" placeholder="Спроси ещё" value={input} setValue={setInput}
                      hideLabel neutralFocus enterKeyHint="send" inputRef={followUpRef} maxLength={maxActivityQuestionLength} />
                  )}
                </chakra.form>
              </Container>
            </Drawer.Footer>
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  )
}
