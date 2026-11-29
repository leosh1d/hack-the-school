import { Button, Flex, Grid, Heading, Link, Stack, Text, chakra } from '@chakra-ui/react'
import { useId, useRef, type PointerEvent } from 'react'
import { announcementUrl, type StudentEvent } from './studentEvents.ts'
import {
  campaignScheduleUrl, reasonForContext, type CourseChoice, type EventProgress, type NavigatorCourse, type NavigatorState,
} from './studentNavigator.ts'

export function Campaign({ state, courses, onChoice }: {
  state: NavigatorState
  courses: readonly NavigatorCourse[]
  onChoice: (id: string, choice: CourseChoice) => void
}) {
  return (
    <Stack as="section" aria-labelledby="campaign-heading" layerStyle="navigatorSurface" overflow="hidden" gap="0">
      <Stack gap={{ base: '2', md: '3' }} px={{ base: '4', md: '7' }} py={{ base: '3', md: '5' }}
        bgGradient="to-br" gradientFrom="hse.100" gradientTo="gsb.50"
      >
        <Flex align="center" justify="space-between" gap="2">
          <Text fontSize={{ base: 'xs', md: 'sm' }} fontWeight="semibold" color="gsb.fg">Второе полугодие · 2026/2027</Text>
          <Button asChild colorPalette="hse" variant="outline" bg="whiteAlpha.800" borderRadius="xl" minH="11" size="sm" flexShrink="0">
            <a href="#/courses">Открыть каталог</a>
          </Button>
        </Flex>
        <Heading as="h2" id="campaign-heading" size={{ base: 'xl', md: '3xl' }} letterSpacing="tight">
          Выбор факультативов
        </Heading>
        <Text color="catalog.muted" fontSize="sm">
          Просмотр с 14 декабря 10:50. Волны 15 и 18 декабря, 10:50–23:59 мск.
        </Text>
        <Link href={campaignScheduleUrl} target="_blank" rel="noreferrer" color="hse.fg" textDecoration="underline"
          alignSelf="start" display="inline-flex" alignItems="center" minH="11" fontSize="sm"
        >График выбора дисциплин</Link>
      </Stack>
      {courses.length > 0 && (
        <Grid gap="2" px={{ base: '4', md: '7' }} py="2" templateColumns={{ base: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' }}>
          {courses.map(course => {
            const saved = state.courses[course.id] === 'saved'
            return (
              <Flex key={course.id} align="center" justify="space-between" gap="2" minW="0" px="3" borderRadius="xl" bg="hse.50">
                <Text fontWeight="semibold" fontSize="sm">{course.title}</Text>
                <Button type="button" size="sm" minH="11" flexShrink="0" borderRadius="lg" colorPalette="hse"
                  variant={saved ? 'subtle' : 'ghost'} aria-pressed={saved} onClick={() => onChoice(course.id, 'saved')}
                  aria-label={saved ? `Убрать курс «${course.title}» из сохранённых` : `Сохранить курс «${course.title}»`}
                >{saved ? 'Сохранён' : 'Сохранить'}</Button>
              </Flex>
            )
          })}
        </Grid>
      )}
    </Stack>
  )
}

export function EventTile({ event, state, onStatus }: {
  event: StudentEvent
  state: NavigatorState
  onStatus: (status: EventProgress | undefined) => void
}) {
  const headingId = useId()
  const planned = state.events[event.id] === 'planned'
  const reason = reasonForContext(event, state)

  return (
    <Stack as="article" layerStyle="navigatorSurface" aria-labelledby={headingId} gap="3" p={{ base: '4', md: '6' }}>
      <Flex gap="2" align="center" wrap="wrap">
        <Text fontWeight="semibold" fontSize="sm" color="gsb.fg">{event.category}</Text>
        {planned && <Text fontSize="xs" fontWeight="semibold" borderRadius="full" px="2" py="0.5"
          color="hse.fg" bg="hse.100">В твоих планах</Text>}
      </Flex>
      <Heading as="h3" id={headingId} size={{ base: 'xl', md: '2xl' }} letterSpacing="tight">{event.title}</Heading>
      <Stack gap="1" color="catalog.muted" fontSize="sm">
        <chakra.time dateTime={event.dateTime} fontWeight="semibold">{event.date}</chakra.time>
        <Text>{event.location}</Text>
      </Stack>
      <Text>{event.description}</Text>
      {reason && <Text color="hse.fg" fontSize="sm">По твоим интересам · {reason}</Text>}
      <Flex gap="2" wrap="wrap" mt="auto" pt="1">
        <Button type="button" minH="11" size="sm" variant={planned ? 'subtle' : 'outline'} borderRadius="lg" colorPalette="hse"
          aria-pressed={planned} onClick={() => onStatus(planned ? undefined : 'planned')}
        >{planned ? 'Убрать из планов' : 'Планирую'}</Button>
        {planned && (
          <Button type="button" minH="11" size="sm" variant="ghost" borderRadius="lg" colorPalette="hse"
            onClick={() => onStatus('visited')}>Отметить как посещённое</Button>
        )}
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
    <Stack as="article" layerStyle="navigatorSurface" aria-labelledby={headingId} gap="4" p={{ base: '4', md: '6' }}
      touchAction="pan-y pinch-zoom" onPointerDown={rememberPointer} onPointerUp={releasePointer}
      onPointerCancel={() => { start.current = null }}
    >
      <Stack gap="1">
        <Text color="gsb.fg" fontWeight="semibold" fontSize="sm">{[course.campus, course.term].filter(Boolean).join(' · ')}</Text>
        <Heading as="h2" id={headingId} size={{ base: 'lg', md: 'xl' }} letterSpacing="tight" overflowWrap="anywhere">{course.title}</Heading>
        {(course.faculty || course.department) && <Text color="catalog.muted" fontSize="sm">{course.faculty ?? course.department}</Text>}
      </Stack>
      <Flex wrap="wrap" gapX="3" gapY="1" fontSize="sm">
        {course.teacher && <Text fontWeight="semibold">{course.teacher}</Text>}
        {course.contactHours !== undefined && <Text>{course.contactHours} контактных ч</Text>}
        {course.credits !== undefined && <Text>Кредиты: {course.credits}</Text>}
        {course.language && <Text color="catalog.muted">{course.language}</Text>}
      </Flex>
      {course.summary && <Text>{course.summary}</Text>}
      {reason && <Text bg="hse.50" color="hse.fg" borderRadius="xl" p="3" fontSize="sm">По твоим интересам · {reason}</Text>}
      <Flex gap="2" wrap="wrap">
        <Button type="button" aria-pressed={decision === 'saved'} variant={decision === 'saved' ? 'solid' : 'outline'}
          colorPalette="hse" size="sm" minH="11" borderRadius="lg" onClick={() => onChoice('saved')}
        >{decision === 'saved' ? 'Сохранён' : 'Сохранить курс'}</Button>
        <Button type="button" aria-pressed={decision === 'skipped'} variant={decision === 'skipped' ? 'subtle' : 'ghost'}
          colorPalette="hse" size="sm" minH="11" borderRadius="lg" onClick={() => onChoice('skipped')}
        >{decision === 'skipped' ? 'Пропущен' : 'Пропустить курс'}</Button>
        <Button asChild colorPalette="hse" variant="plain" size="sm" minH="11">
          <a href={course.url} target="_blank" rel="noreferrer">На сайте ВШЭ <span aria-hidden="true">↗</span></a>
        </Button>
      </Flex>
    </Stack>
  )
}
