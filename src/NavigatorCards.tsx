import { Avatar, Box, Button, Container, Flex, Heading, Link, Stack, Text, chakra } from '@chakra-ui/react'
import { useId, useRef, useState, type PointerEvent } from 'react'
import { CampaignCountdown } from './CampaignCountdown.tsx'
import { courseBenefit, courseTypeLabel, isOtherProgram, teacherNames } from './navigatorCatalog.ts'
import { ProgramCourseNotice } from './ProgramCourseNotice.tsx'
import { announcementUrl, type StudentEvent } from './studentEvents.ts'
import {
  campaignScheduleUrl, reasonForContext,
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
const udalovPortrait = 'https://www.hse.ru/data/2025/10/10/156274075/6photo_526416287747909598_c.jpg'

function BenefitCallout({ text, preparation, heading, model = false }: {
  text: string; preparation?: string; heading: 'h3' | 'h4'; model?: boolean
}) {
  return (
    <Stack gap="1" fontSize="sm" bg="hse.50" borderStartWidth="2px" borderColor="hse.200" borderRadius="lg" px="3" py="2">
      <Heading as={heading} size="sm" fontWeight="semibold" color="hse.fg">
        Почему полезно{model && ' · ИИ'}
      </Heading>
      <Text>{text}</Text>
      {preparation && (
        <Stack gap="1" mt="1" pt="2" borderTopWidth="1px" borderColor="hse.200" color="catalog.muted">
          <Heading as={heading} size="sm" fontWeight="semibold">Что подучить</Heading>
          <Text>{preparation}</Text>
        </Stack>
      )}
    </Stack>
  )
}

export function Campaign({ state, courses, onChoice }: {
  state: NavigatorState
  courses: readonly NavigatorCourse[]
  onChoice: (id: string, choice: CourseChoice) => void
}) {
  return (
    <Stack as="section" aria-labelledby="campaign-heading" bg="catalog.surface" gap="3" py={{ base: '4', md: '6' }}>
      <Container maxW="52rem" px={{ base: '4', md: '6' }}>
        <Stack gap="2">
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
      </Container>
      {courses.length > 0 && (
        <Container maxW="52rem" px={{ base: '0', md: '6' }}>
          <Flex role="region" aria-label="Рекомендации факультативов" tabIndex={0}
            gap="3" px={{ base: '4', md: '0' }} pb="1" minW="0" overflowX="auto" overscrollBehaviorX="contain" touchAction="pan-x pan-y pinch-zoom"
            scrollSnapType="x mandatory" scrollPaddingInline={{ base: '4', md: '0' }} scrollbarWidth="thin"
            _focusVisible={{ outline: '2px solid', outlineColor: 'hse.700', outlineOffset: '-2px' }}
            onKeyDown={event => {
              if (event.target !== event.currentTarget || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return
              event.preventDefault()
              const track = event.currentTarget
              track.scrollBy({ left: track.clientWidth * (event.key === 'ArrowRight' ? 1 : -1) })
            }}
          >
            {courses.map(course =>
              <Flex key={course.id} flex={{ base: '0 0 calc(100% - 2.5rem)', md: '1 1 0%' }} minW="0" scrollSnapAlign="start">
                <CourseTile course={course} state={state} campaign onChoice={choice => onChoice(course.id, choice)} />
              </Flex>
            )}
          </Flex>
        </Container>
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
      <Flex gap="2" align="center" wrap="wrap" minH="5">
        <Text fontWeight="semibold" fontSize="xs" lineHeight="1rem" color="gsb.fg">{event.category}</Text>
        {planned && <Text fontSize="xs" lineHeight="1rem" fontWeight="semibold" borderRadius="full" px="2" py="0.5"
          color="hse.fg" bg="hse.50" _motionSafe={animatePlan ? { animation: 'navigator-plan-badge 220ms ease-out' } : undefined}
        >В твоих планах</Text>}
      </Flex>
      <Heading as="h3" id={headingId} size={{ base: 'xl', md: '2xl' }} fontWeight="semibold" letterSpacing="tight">{event.title}</Heading>
      <Flex align="baseline" gapX="4" gapY="1" wrap="wrap" color="catalog.muted" fontSize="sm">
        <chakra.time dateTime={event.dateTime} fontWeight="semibold">{event.date}</chakra.time>
        <Text>{event.location}</Text>
      </Flex>
      <Text>{event.description}</Text>
      <BenefitCallout heading="h4" text={event.benefit} preparation={'preparation' in event ? event.preparation : undefined} />
      {reason && <Text color="catalog.muted" fontSize="sm">По твоим интересам · {reason}</Text>}
      <Flex gap="2" wrap="wrap" mt="auto" pt="1">
        <Button type="button" minH="11" size="sm" variant={planned ? 'ghost' : 'outline'} borderColor="catalog.border"
          bg={planned ? 'hse.50' : undefined} borderRadius="full" colorPalette="hse" position="relative" px="2.5"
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
        <Button asChild minH="11" size="sm" variant="plain" colorPalette="hse" px="2">
          <a href={announcementUrl(event.id)} target="_blank" rel="noreferrer">Анонс ВШЭ <span aria-hidden="true">↗</span></a>
        </Button>
      </Flex>
    </Stack>
  )
}

export function CourseTile({ course, state, onChoice, campaign = false }: {
  course: NavigatorCourse
  state: NavigatorState
  onChoice: (choice: CourseChoice) => void
  campaign?: boolean
}) {
  const headingId = useId()
  const decision = state.courses[course.id]
  const otherProgram = isOtherProgram(course)
  const reason = reasonForContext(course, state)
  const benefit = courseBenefit(course, state)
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
    <Stack as="article" layerStyle="navigatorSurface" position="relative" aria-labelledby={headingId} gap={campaign ? '3' : '4'}
      p={{ base: '4', md: campaign ? '5' : '7' }} flex={campaign ? '1' : undefined} minW="0"
      borderWidth={campaign ? '1px' : undefined} borderColor="catalog.border"
      touchAction={campaign ? undefined : 'pan-y pinch-zoom'} onPointerDown={campaign ? undefined : rememberPointer}
      onPointerUp={campaign ? undefined : releasePointer}
      onPointerCancel={() => { start.current = null }}
    >
      {otherProgram && <ProgramCourseNotice />}
      <Stack gap="1" pe={otherProgram ? '10' : undefined}>
        <Flex gapX="3" gapY="1" wrap="wrap" fontSize="sm">
          <Flex align="center" gap="1">
            <Text color="gsb.fg" fontWeight="semibold">{courseTypeLabel(course)}</Text>
          </Flex>
          <Text color="catalog.muted">
            {[course.campus, course.level, course.kind === 'program' && course.year, course.term].filter(Boolean).join(' · ')}
          </Text>
        </Flex>
        <Heading as={campaign ? 'h3' : 'h2'} id={headingId} size={{ base: 'lg', md: campaign ? 'xl' : '2xl' }}
          fontWeight="semibold" letterSpacing="tight" overflowWrap="anywhere">{course.title}</Heading>
        {course.kind === 'program' && (
          <Link href={course.programme.url} target="_blank" rel="noreferrer" color="hse.fg" fontSize="sm" alignSelf="start" textDecoration="underline">
            ОП «{course.programme.title}»
          </Link>
        )}
        {(course.faculty || course.department) && <Text color="catalog.muted" fontSize="sm">{course.faculty ?? course.department}</Text>}
      </Stack>
      <Flex align="center" wrap="wrap" gapX="3" gapY="1" fontSize="sm">
        {teacherNames(course.teacher).map(name => {
          const portrait = course.teacherPortraits?.[name]
            ?? (/^(Удалов Антон Олегович|Антон Олегович Удалов)$/u.test(name) ? udalovPortrait : undefined)
          return (
            <Flex key={name} align="center" gap="2">
              <Avatar.Root size="xs" colorPalette="hse" aria-hidden="true" flexShrink="0">
                <Avatar.Fallback name={name} />
                {portrait && <Avatar.Image src={portrait} alt="" referrerPolicy="no-referrer" loading="lazy" />}
              </Avatar.Root>
              <Text fontWeight="semibold">{name}</Text>
            </Flex>
          )
        })}
        {course.contactHours !== undefined && <Text>{course.contactHours} контактных ч</Text>}
        {course.credits !== undefined && <Text>Кредиты: {course.credits}</Text>}
        {course.language && <Text color="catalog.muted">{course.language}</Text>}
      </Flex>
      {course.summary && <Text>{course.summary}</Text>}
      <BenefitCallout heading={campaign ? 'h4' : 'h3'} {...benefit} />
      {reason && <Text color="catalog.muted" fontSize="sm">По твоим интересам · {reason}</Text>}
      <Flex gap="2" wrap="wrap" mt={campaign ? 'auto' : undefined}>
        <Button type="button" aria-pressed={decision === 'saved'} variant={decision === 'saved' ? 'solid' : 'outline'}
          colorPalette="hse" size="sm" minH="11" borderRadius="full" borderColor="catalog.border" onClick={() => onChoice('saved')}
          aria-label={campaign
            ? decision === 'saved' ? `Убрать курс «${course.title}» из сохранённых` : `Сохранить курс «${course.title}»`
            : undefined}
        >{decision === 'saved' ? 'Сохранён' : 'Сохранить курс'}</Button>
        {!campaign && (
          <Button type="button" aria-pressed={decision === 'skipped'} variant="ghost" bg={decision === 'skipped' ? 'hse.50' : undefined}
            colorPalette="hse" size="sm" minH="11" borderRadius="full" onClick={() => onChoice('skipped')}
          >{decision === 'skipped' ? 'Пропущен' : 'Пропустить курс'}</Button>
        )}
        <Button asChild colorPalette="hse" variant="plain" size="sm" minH="11">
          <a href={course.url} target="_blank" rel="noreferrer">На сайте ВШЭ <span aria-hidden="true">↗</span></a>
        </Button>
      </Flex>
    </Stack>
  )
}
