import { Box, Button, Flex, Heading, Link, Stack, Text, chakra } from '@chakra-ui/react'
import { useId, useRef, useState, type PointerEvent } from 'react'
import { CampaignCountdown } from './CampaignCountdown.tsx'
import { announcementUrl, type StudentEvent } from './studentEvents.ts'
import {
  campaignScheduleUrl, programCourseParticipation, reasonForContext, usesStarterProfile,
  type CourseChoice, type NavigatorCourse, type NavigatorState,
} from './studentNavigator.ts'

const planParticles = [
  ['-44px', '-30px', 'hse.400'],
  ['-23px', '-42px', 'gsb.400'],
  ['0px', '-43px', 'hse.500'],
  ['25px', '-40px', 'hse.400'],
  ['44px', '-32px', 'gsb.400'],
  ['32px', '32px', 'hse.400'],
] as const

export function Campaign({ state, courses, onChoice }: {
  state: NavigatorState
  courses: readonly NavigatorCourse[]
  onChoice: (id: string, choice: CourseChoice) => void
}) {
  return (
    <Stack as="section" aria-labelledby="campaign-heading" layerStyle="navigatorSurface" gap="0" px={{ base: '4', md: '7' }}>
      <Stack gap="2" pt={{ base: '4', md: '6' }}>
        <Flex align="center" justify="space-between" gap="2">
          <Text fontSize="xs" fontWeight="semibold" color="gsb.fg">Второе полугодие · 2026/2027</Text>
          <Button asChild colorPalette="hse" variant="ghost" borderRadius="full" minH="11" size="sm" flexShrink="0" px="2">
            <a href="#/courses">Открыть каталог</a>
          </Button>
        </Flex>
        <Heading as="h2" id="campaign-heading" size={{ base: 'xl', md: '2xl' }} fontWeight="semibold" letterSpacing="tight">
          Выбор факультативов
        </Heading>
        <Text color="catalog.muted" fontSize="sm">
          Просмотр с 14 декабря 10:50. Волны 15 и 18 декабря, 10:50–23:59 мск.
        </Text>
        <Flex align="center" justify="space-between" wrap="wrap" gapX="3">
          <CampaignCountdown />
          <Link href={campaignScheduleUrl} target="_blank" rel="noreferrer" color="hse.fg"
            display="inline-flex" alignItems="center" minH="11" fontSize="sm" textDecoration="underline"
          >График выбора дисциплин</Link>
        </Flex>
      </Stack>
      {courses.length > 0 && (
        <Stack gap="0" pb={{ base: '2', md: '3' }}>
          {courses.map(course => {
            const saved = state.courses[course.id] === 'saved'
            return (
              <Flex key={course.id} align="center" justify="space-between" gap="3" minW="0" py={{ base: '0.5', md: '1' }}
                borderTopWidth="1px" borderColor="catalog.border">
                <Text fontWeight="medium" fontSize="sm">{course.title}</Text>
                <Button type="button" size="sm" minH="11" flexShrink="0" borderRadius="full" colorPalette="hse"
                  variant="ghost" bg={saved ? 'hse.50' : undefined} aria-pressed={saved}
                  onClick={() => onChoice(course.id, 'saved')}
                  aria-label={saved ? `Убрать курс «${course.title}» из сохранённых` : `Сохранить курс «${course.title}»`}
                >{saved ? 'Сохранён' : 'Сохранить'}</Button>
              </Flex>
            )
          })}
        </Stack>
      )}
    </Stack>
  )
}

export function EventTile({ event, state, onStatus }: {
  event: StudentEvent
  state: NavigatorState
  onStatus: (status: 'planned' | undefined) => void
}) {
  const headingId = useId()
  const planned = state.events[event.id] === 'planned'
  const [justPlanned, setJustPlanned] = useState(false)
  const animatePlan = planned && justPlanned
  const reason = reasonForContext(event, state)

  return (
    <Stack as="article" layerStyle="navigatorSurface" aria-labelledby={headingId} gap={{ base: '2', md: '3' }} p={{ base: '4', md: '7' }}>
      <Flex gap="2" align="center" wrap="wrap">
        <Text fontWeight="semibold" fontSize="xs" color="gsb.fg">{event.category}</Text>
        {planned && <Text fontSize="xs" fontWeight="semibold" borderRadius="full" px="2" py="0.5"
          color="hse.fg" bg="hse.50" _motionSafe={animatePlan ? { animation: 'navigator-plan-badge 220ms ease-out' } : undefined}
        >В твоих планах</Text>}
      </Flex>
      <Heading as="h3" id={headingId} size={{ base: 'xl', md: '2xl' }} fontWeight="semibold" letterSpacing="tight">{event.title}</Heading>
      <Flex align="baseline" gapX="4" gapY="1" wrap="wrap" color="catalog.muted" fontSize="sm">
        <chakra.time dateTime={event.dateTime} fontWeight="semibold">{event.date}</chakra.time>
        <Text>{event.location}</Text>
      </Flex>
      <Text>{event.description}</Text>
      <Stack gap="1" fontSize="sm" bg="hse.50" borderStartWidth="2px" borderColor="hse.200" borderRadius="lg" px="3" py="2">
        <Heading as="h4" size="sm" fontWeight="semibold" color="hse.fg">Почему полезно</Heading>
        <Text>{event.benefit}</Text>
        {'preparation' in event && (
          <Stack gap="1" mt="1" pt="2" borderTopWidth="1px" borderColor="hse.200" color="catalog.muted">
            <Heading as="h4" size="sm" fontWeight="semibold">Что подучить</Heading>
            <Text>{event.preparation}</Text>
          </Stack>
        )}
      </Stack>
      {reason && <Text color="catalog.muted" fontSize="sm">По твоим интересам · {reason}</Text>}
      <Flex gap="2" wrap="wrap" mt="auto" pt="1">
        <Button type="button" minH="11" size="sm" variant={planned ? 'ghost' : 'outline'} borderColor="catalog.border"
          bg={planned ? 'hse.50' : undefined} borderRadius="full" colorPalette="hse" position="relative"
          aria-pressed={planned} onClick={() => {
            setJustPlanned(!planned)
            onStatus(planned ? undefined : 'planned')
          }}
          _motionSafe={animatePlan ? { animation: 'navigator-plan-pop 240ms ease-out' } : undefined}
        >
          {planned ? 'Убрать из планов' : 'Планирую'}
          {animatePlan && (
            <Box as="span" aria-hidden="true" position="absolute" inset="0" pointerEvents="none" display="none"
              _motionSafe={{ display: 'block' }}>
              {planParticles.map(([x, y, color]) =>
                <Box as="span" key={x} position="absolute" top="50%" left="50%" boxSize="1" borderRadius="full" bg={color}
                  css={{ '--plan-x': x, '--plan-y': y }} animation="navigator-plan-particle 360ms ease-out both" />
              )}
            </Box>
          )}
        </Button>
        <Button asChild minH="11" size="sm" variant="plain" colorPalette="hse">
          <a href={announcementUrl(event.id)} target="_blank" rel="noreferrer">Анонс ВШЭ <span aria-hidden="true">↗</span></a>
        </Button>
      </Flex>
    </Stack>
  )
}

export function CourseTile({ course, state, onChoice }: {
  course: NavigatorCourse
  state: NavigatorState
  onChoice: (choice: CourseChoice) => void
}) {
  const headingId = useId()
  const decision = state.courses[course.id]
  const reason = reasonForContext(course, state)
  const starterReason = usesStarterProfile(state) ? course.starterReason : undefined
  const start = useRef<{ id: number; x: number; y: number } | null>(null)

  function rememberPointer(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== 'touch' || (event.target as HTMLElement).closest('a, button')) return
    start.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
  }

  function releasePointer(event: PointerEvent<HTMLElement>) {
    const origin = start.current
    start.current = null
    if (!origin || origin.id !== event.pointerId) return
    const horizontal = event.clientX - origin.x
    const vertical = event.clientY - origin.y
    if (Math.abs(horizontal) >= 60 && Math.abs(horizontal) > Math.abs(vertical) * 1.5) {
      const choice = horizontal > 0 ? 'saved' : 'skipped'
      if (decision !== choice) onChoice(choice)
    }
  }

  return (
    <Stack as="article" layerStyle="navigatorSurface" aria-labelledby={headingId} gap="4" p={{ base: '4', md: '7' }}
      touchAction="pan-y pinch-zoom" onPointerDown={rememberPointer} onPointerUp={releasePointer}
      onPointerCancel={() => { start.current = null }}
    >
      <Stack gap="1">
        <Flex gapX="3" gapY="1" wrap="wrap" fontSize="sm">
          <Text color="gsb.fg" fontWeight="semibold">{course.kind === 'program' ? 'Курс другой ОП' : 'Факультатив'}</Text>
          <Text color="catalog.muted">{[course.campus, course.kind === 'program' && course.year, course.term].filter(Boolean).join(' · ')}</Text>
        </Flex>
        <Heading as="h2" id={headingId} size={{ base: 'lg', md: '2xl' }} fontWeight="semibold" letterSpacing="tight" overflowWrap="anywhere">{course.title}</Heading>
        {course.kind === 'program' && (
          <Link href={course.programme.url} target="_blank" rel="noreferrer" color="hse.fg" fontSize="sm" alignSelf="start" textDecoration="underline">
            ОП «{course.programme.title}»
          </Link>
        )}
        {(course.faculty || course.department) && <Text color="catalog.muted" fontSize="sm">{course.faculty ?? course.department}</Text>}
      </Stack>
      <Flex wrap="wrap" gapX="3" gapY="1" fontSize="sm">
        {course.teacher && <Text fontWeight="semibold">{course.teacher}</Text>}
        {course.contactHours !== undefined && <Text>{course.contactHours} контактных ч</Text>}
        {course.credits !== undefined && <Text>Кредиты: {course.credits}</Text>}
        {course.language && <Text color="catalog.muted">{course.language}</Text>}
      </Flex>
      {course.summary && <Text>{course.summary}</Text>}
      {starterReason && (
        <Stack gap="1" fontSize="sm">
          <Text fontWeight="semibold" color="hse.fg">Почему в подборке</Text>
          <Text>{starterReason}</Text>
        </Stack>
      )}
      {reason && <Text color="catalog.muted" fontSize="sm">По твоим интересам · {reason}</Text>}
      {course.kind === 'program' && (
        <Text color="hse.fg" fontSize="sm" ps="3" borderStartWidth="2px" borderColor="gsb.200">
          {programCourseParticipation}
        </Text>
      )}
      <Flex gap="2" wrap="wrap">
        <Button type="button" aria-pressed={decision === 'saved'} variant={decision === 'saved' ? 'solid' : 'outline'}
          colorPalette="hse" size="sm" minH="11" borderRadius="full" borderColor="catalog.border" onClick={() => onChoice('saved')}
        >{decision === 'saved' ? 'Сохранён' : 'Сохранить курс'}</Button>
        <Button type="button" aria-pressed={decision === 'skipped'} variant="ghost" bg={decision === 'skipped' ? 'hse.50' : undefined}
          colorPalette="hse" size="sm" minH="11" borderRadius="full" onClick={() => onChoice('skipped')}
        >{decision === 'skipped' ? 'Пропущен' : 'Пропустить курс'}</Button>
        <Button asChild colorPalette="hse" variant="plain" size="sm" minH="11">
          <a href={course.url} target="_blank" rel="noreferrer">На сайте ВШЭ <span aria-hidden="true">↗</span></a>
        </Button>
      </Flex>
    </Stack>
  )
}
