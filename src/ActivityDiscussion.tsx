import { Box, Button, Flex, Heading, Link, Stack, Text, chakra } from '@chakra-ui/react'
import type { RefObject } from 'react'
import { ActivitySearchDots } from './ActivitySearchDots.tsx'
import type { ActivityCandidate } from './activitySearch.ts'
import { ProgramCourseNotice } from './ProgramCourseNotice.tsx'
import type { ActivityTurn } from './useActivityConversation.ts'

const replyEntrance = 'navigator-reply-enter 220ms ease-out backwards'

function ResultCard({ source, rationale, index }: { source: ActivityCandidate; rationale: string; index: number }) {
  const otherProgram = source.kind === 'course' && source.otherProgram
  return (
    <Stack as="article" layerStyle="navigatorSurface" position="relative" gap="2" p={{ base: '4', md: '6' }}
      _motionSafe={{ animation: replyEntrance, animationDelay: `${(index + 1) * 52}ms` }}>
      {otherProgram && <ProgramCourseNotice />}
      <Stack gap="1" pe={otherProgram ? '10' : undefined}>
        <Text fontSize="xs" fontWeight="semibold" color="gsb.fg">
          {source.kind === 'event' ? 'Событие' : source.typeLabel}
        </Text>
        <Heading as="h3" size="lg">{source.title}</Heading>
      </Stack>
      <Flex gapX="3" gapY="1" wrap="wrap" color="catalog.muted" fontSize="sm">
        {source.kind === 'event'
          ? <><chakra.time dateTime={source.dateTime}>{source.date}</chakra.time><Text>{source.location}</Text></>
          : <Text>{[source.campus, source.term, source.programme,
            source.contactHours !== undefined ? `${source.contactHours} контактных ч` : undefined,
          ].filter(Boolean).join(' · ')}</Text>}
      </Flex>
      {source.description && source.description !== rationale && <Text>{source.description}</Text>}
      <Stack gap="1" fontSize="sm" bg="hse.50" borderRadius="lg" px="3" py="2">
        <Text fontWeight="semibold" color="hse.fg">Почему подходит</Text>
        <Text overflowWrap="anywhere">{rationale}</Text>
      </Stack>
      <Link alignSelf="start" minH="11" display="inline-flex" alignItems="center"
        color="hse.fg" textDecoration="underline" href={source.url} target="_blank" rel="noreferrer">
        {source.kind === 'event' ? 'Анонс ВШЭ' : 'Курс на сайте ВШЭ'}
      </Link>
    </Stack>
  )
}

export function ActivityDiscussion({ turns, latestRef, onRetry }: {
  turns: ActivityTurn[]
  latestRef: RefObject<HTMLDivElement | null>
  onRetry: () => void
}) {
  return (
    <Stack gap="6">
      {turns.map((turn, index) => {
        const latest = index === turns.length - 1
        return (
          <Stack key={index} ref={latest ? latestRef : undefined} gap="3">
            <Box alignSelf="end" maxW="95%" bg="hse.100" color="hse.fg" borderRadius="2xl" px="4" py="2">
              <Text overflowWrap="anywhere">{turn.question}</Text>
            </Box>
            {turn.status === 'waiting' && (
              <Flex role="status" gap="3" align="center" color="catalog.muted">
                <ActivitySearchDots />
                <Text>ИИ ищет подходящие варианты…</Text>
              </Flex>
            )}
            {turn.status === 'unavailable' && (
              <Stack align="start" gap="2">
                <Text role="alert">ИИ сейчас не отвечает. Попробуй ещё раз.</Text>
                {latest && (
                  <Button type="button" variant="outline" colorPalette="hse" minH="11" borderRadius="full" onClick={onRetry}>
                    Повторить запрос
                  </Button>
                )}
              </Stack>
            )}
            {turn.status === 'ready' && (
              <>
                <Stack gap="1" aria-live={latest ? 'polite' : undefined}>
                  <Text color="gsb.fg" fontSize="sm" fontWeight="semibold">Ответ ИИ</Text>
                  <Text overflowWrap="anywhere" whiteSpace="pre-line" _motionSafe={{ animation: replyEntrance }}>
                    {turn.reply.answer}
                  </Text>
                </Stack>
                {turn.reply.results.map(({ id, rationale }, index) => {
                  const source = turn.reply.sources.find(item => item.id === id)
                  return source ? <ResultCard key={id} source={source} rationale={rationale} index={index} /> : null
                })}
              </>
            )}
          </Stack>
        )
      })}
    </Stack>
  )
}
