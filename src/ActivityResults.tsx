import { Box, Button, Container, Drawer, Flex, Heading, Link, Portal, Stack, Text, chakra } from '@chakra-ui/react'
import { useRef, type PointerEvent } from 'react'
import type { ActivityAnswer, ActivityCandidate } from './activitySearch.ts'
import { programCourseParticipation } from './studentNavigator.ts'

export type ActivitySearchResult = {
  question: string
  answer: ActivityAnswer
  candidates: ActivityCandidate[]
}

export function ActivityResults({ result, open, onClose, finalFocusEl }: {
  result: ActivitySearchResult | null
  open: boolean
  onClose: () => void
  finalFocusEl: () => HTMLElement | null
}) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const swipe = useRef<{ id: number; x: number; y: number } | null>(null)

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
    if (distance > 64 && distance > Math.abs(event.clientX - origin.x) * 1.5) onClose()
  }

  return (
    <Drawer.Root open={open} onOpenChange={({ open }) => { if (!open) onClose() }}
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
            <Drawer.Body p="0" minH="0" overscrollBehavior="contain">
              {result && (
                <Container maxW="52rem" px={{ base: '4', md: '6' }} pt={{ base: '4', md: '8' }}
                  pb="max(2rem, env(safe-area-inset-bottom))">
                  <Stack gap="4">
                    <Stack gap="1">
                      <Text color="gsb.fg" fontSize="sm" fontWeight="semibold">
                        {result.answer.mode === 'model' ? 'Подборка ИИ' : 'Подборка по каталогу'}
                      </Text>
                      <Drawer.Description color="catalog.muted" overflowWrap="anywhere">{result.question}</Drawer.Description>
                    </Stack>
                    {!result.answer.results.length && (
                      <Text>По этому запросу нет совпадений в событиях и курсах ВШЭ.</Text>
                    )}
                    {result.answer.results.map(item => {
                      const source = result.candidates.find(candidate => item.id === candidate.id)
                      if (!source) return null
                      return (
                        <Stack key={source.id} as="article" layerStyle="navigatorSurface" gap="2" p={{ base: '4', md: '6' }}>
                          <Text fontSize="xs" fontWeight="semibold" color="gsb.fg">
                            {source.kind === 'event' ? 'Событие' : source.courseType === 'elective' ? 'Факультатив' : 'Курс другой ОП'}
                          </Text>
                          <Heading as="h3" size="lg">{source.title}</Heading>
                          <Flex gapX="3" gapY="1" wrap="wrap" color="catalog.muted" fontSize="sm">
                            {source.kind === 'event'
                              ? <><chakra.time dateTime={source.dateTime}>{source.date}</chakra.time><Text>{source.location}</Text></>
                              : <Text>{[source.campus, source.term, source.programme,
                                source.contactHours !== undefined ? `${source.contactHours} контактных ч` : undefined,
                              ].filter(Boolean).join(' · ')}</Text>}
                          </Flex>
                          {source.description && source.description !== item.rationale && <Text>{source.description}</Text>}
                          <Stack gap="1" fontSize="sm" bg="hse.50" borderRadius="lg" px="3" py="2">
                            <Text fontWeight="semibold" color="hse.fg">Почему подходит</Text>
                            <Text overflowWrap="anywhere">{item.rationale}</Text>
                          </Stack>
                          {source.kind === 'course' && source.courseType === 'program' && (
                            <Text color="hse.fg" fontSize="sm" ps="3" borderStartWidth="2px" borderColor="gsb.200">
                              {programCourseParticipation}
                            </Text>
                          )}
                          <Link alignSelf="start" minH="11" display="inline-flex" alignItems="center"
                            color="hse.fg" textDecoration="underline" href={source.url} target="_blank" rel="noreferrer">
                            {source.kind === 'event' ? 'Анонс ВШЭ' : 'Курс на сайте ВШЭ'}
                          </Link>
                        </Stack>
                      )
                    })}
                  </Stack>
                </Container>
              )}
            </Drawer.Body>
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  )
}
