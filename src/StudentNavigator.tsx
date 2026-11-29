import { Box, Button, Collapsible, Container, Flex, Heading, Link, Stack, Text, chakra } from '@chakra-ui/react'
import { useEffect, useRef, useState, type FormEvent, type RefObject } from 'react'
import { ActivitySearch } from './ActivitySearch.tsx'
import { Campaign, CourseTile, EventTile } from './NavigatorCards.tsx'
import { VoiceField } from './VoiceField.tsx'
import {
  campaignCourses, loadNavigatorCourses, matchesSearch, navigatorStorageKey, orderForContext, restoreNavigator, usesStarterProfile,
  type CourseChoice, type EventProgress, type NavigatorCourse, type NavigatorState,
} from './studentNavigator.ts'
import { officialCatalogUrl } from './officialCatalog.ts'
import { eventCalendarUrl, studentEvents, type EventId } from './studentEvents.ts'

type HeadingRef = RefObject<HTMLHeadingElement | null>
const courseTypes = [['Все', 'all'], ['Факультативы', 'elective'], ['Другие ОП', 'program']] as const
const navigation = {
  '#/home': { label: 'Лента', icon: 'M19 12H5m6-6-6 6 6 6' },
  '#/courses': { label: 'Курсы', icon: 'M12 6v14M12 6C10 4 7 4 3 5v13c4-1 7-1 9 2m0-14c2-2 5-2 9-1v13c-4-1-7-1-9 2' },
  '#/profile': { label: 'Профиль', icon: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM5 20v-1a7 5 0 0 1 14 0v1' },
} as const

function NavigatorEdgeBlur({ edge }: { edge: 'top' | 'bottom' }) {
  const atTop = edge === 'top'
  const inset = atTop ? 'safe-area-inset-top' : 'safe-area-inset-bottom'
  return (
    <Box aria-hidden="true" data-edge-blur={edge} position={atTop ? 'absolute' : 'fixed'}
      insetInline="0" top={atTop ? '0' : undefined} bottom={atTop ? undefined : '0'} zIndex={atTop ? undefined : 'docked'}
      h={{ base: `calc(6rem + env(${inset}))`, md: `calc(7rem + env(${inset}))` }}
      pointerEvents="none" bg="whiteAlpha.300" backdropFilter="blur(18px)"
      maskImage={`linear-gradient(to ${atTop ? 'bottom' : 'top'}, black 15%, transparent 100%)`}
    />
  )
}

function NavigatorNavigation({ route }: { route: keyof typeof navigation }) {
  const left = route === '#/home' ? '#/profile' : '#/home'
  const right = route === '#/courses' ? '#/profile' : '#/courses'

  return (
    <Box as="header" position="sticky" top="0" zIndex="sticky">
      <NavigatorEdgeBlur edge="top" />
      <Container as="nav" aria-label="Разделы" maxW="52rem" px={{ base: '4', md: '6' }}
        pt="max(0.375rem, env(safe-area-inset-top))" pb="1" position="relative" display="flex" justifyContent="space-between"
      >
        {([left, right] as const).map(href => {
          const { label, icon } = navigation[href]
          return <Button key={href} asChild variant="ghost" colorPalette="hse" minW="11" minH="11" px="0" borderRadius="full">
            <a href={href} aria-label={label} title={label}>
              <chakra.svg aria-hidden="true" viewBox="0 0 24 24" boxSize="5" fill="none" stroke="currentColor"
                strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d={icon} />
              </chakra.svg>
            </a>
          </Button>
        })}
      </Container>
    </Box>
  )
}

function PageHeading({ headingRef, title, description }: { headingRef: HeadingRef; title: string; description?: string }) {
  return (
    <Stack gap="2">
      <Heading
        as="h1" ref={headingRef} tabIndex={-1} size={{ base: '4xl', md: '6xl' }} letterSpacing="-0.045em" fontWeight="semibold"
        lineHeight="1.08" _focusVisible={{ outline: 'none' }}
      >
        {title}
      </Heading>
      {description && <Text fontSize={{ base: 'md', md: 'lg' }} color="catalog.muted" maxW="2xl">{description}</Text>}
    </Stack>
  )
}

function Intro({ stage, headingRef, onComplete }: {
  stage: 'about' | 'goals'
  headingRef: HeadingRef
  onComplete: (answer: string) => void
}) {
  const [answer, setAnswer] = useState('')
  const about = stage === 'about'

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onComplete(answer.trim())
  }

  return (
    <chakra.form onSubmit={submit} width="full">
      <Stack gap={{ base: '6', md: '8' }} pt={{ base: '4', md: '8' }}>
        <Text color="gsb.fg" fontSize="sm" fontWeight="semibold">Шаг {about ? '1' : '2'} из 2 · По желанию</Text>
        <PageHeading headingRef={headingRef} title={about ? 'Расскажи о себе' : 'Какие у тебя карьерные цели?'}
          description={about ? 'Твои интересы помогут подобрать события и факультативы.' : 'Лента учтёт навыки, которые ты хочешь применить или развить.'} />
        <VoiceField label={about ? 'О себе' : 'Карьерные цели'} value={answer} setValue={setAnswer} multiline hideLabel
          placeholder={about ? 'Например, интересуюсь аналитикой и студенческими проектами' : 'Например, хочу научиться проводить интервью с клиентами'} />
        <Flex gap="2" justify={{ base: 'space-between', md: 'start' }} wrap="wrap">
          <Button type="button" variant="ghost" colorPalette="hse" minH="12" onClick={() => onComplete('')}>Пропустить</Button>
          <Button type="submit" colorPalette="hse" borderRadius="full" minH="12" disabled={!answer.trim()}>Продолжить</Button>
        </Flex>
      </Stack>
    </chakra.form>
  )
}

function EventFeed({ state, courses, headingRef, onCourse, onEvent }: {
  state: NavigatorState
  headingRef: HeadingRef
  courses: readonly NavigatorCourse[]
  onCourse: (id: string, choice: CourseChoice) => void
  onEvent: (id: EventId, next: EventProgress | undefined) => void
}) {
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState('')
  const events = orderForContext(studentEvents, state).filter(event =>
    state.events[event.id] !== 'visited' && matchesSearch([event.title, event.category, event.description, event.location, event.keywords], search),
  )

  return (
    <Stack gap={{ base: '5', md: '10' }}>
      <Heading as="h1" ref={headingRef} tabIndex={-1} srOnly>Твоя лента</Heading>
      <Campaign state={state} courses={campaignCourses(courses, state)} onChoice={onCourse} />
      <Stack as="section" aria-labelledby="events-heading" gap={{ base: '3', md: '4' }}>
        <Collapsible.Root lazyMount unmountOnExit>
          <Flex justify="space-between" align="center" wrap="wrap" gap="2">
            <Heading as="h2" id="events-heading" size={{ base: 'xl', md: '3xl' }} fontWeight="semibold" letterSpacing="tight">События ВШЭ</Heading>
            <Flex align="center" gap="2">
              <Link href={eventCalendarUrl} target="_blank" rel="noreferrer" color="hse.fg" textDecoration="underline"
                display="inline-flex" alignItems="center" minH="11" whiteSpace="nowrap" fontSize="sm"
              >Календарь ВШЭ</Link>
              <Collapsible.Trigger asChild>
                <Button type="button" aria-label="Фильтр событий" size="sm" variant={search.trim() ? 'solid' : 'ghost'}
                  colorPalette="hse" minW="11" minH="11" px="2" borderRadius="full">
                  <chakra.svg aria-hidden="true" viewBox="0 0 24 24" boxSize="5" fill="none" stroke="currentColor" strokeWidth="1.7"
                    strokeLinecap="round" strokeLinejoin="round"><path d="M4 6h16l-6 7v5l-4 2v-7z" /></chakra.svg>
                  <Text as="span" display={{ base: 'none', md: 'inline' }}>Фильтр</Text>
                </Button>
              </Collapsible.Trigger>
            </Flex>
          </Flex>
          <Collapsible.Content>
            <Box maxW="xl" pt="2">
              <VoiceField label="Поиск событий" placeholder="Название, тема или формат" value={search} setValue={setSearch} maxLength={120} search hideLabel />
            </Box>
          </Collapsible.Content>
        </Collapsible.Root>
        {notice && <Text role="status" color="hse.fg">{notice}</Text>}
        {!events.length && <Text color="catalog.muted">{search.trim() ? 'События не найдены. Попробуй другую тему.' : 'В ленте нет новых событий.'}</Text>}
        <Stack gap={{ base: '3', md: '5' }}>
          {events.map(event => <EventTile key={event.id} event={event} state={state} onStatus={status => {
            onEvent(event.id, status)
            setNotice(status === 'visited' ? `«${event.title}» добавлено в историю профиля.` : '')
          }} />)}
        </Stack>
      </Stack>
      <NavigatorEdgeBlur edge="bottom" />
      <ActivitySearch />
    </Stack>
  )
}

function Courses({ state, headingRef, catalog, onChoice }: {
  state: NavigatorState
  headingRef: HeadingRef
  catalog: readonly NavigatorCourse[] | 'unavailable' | null
  onChoice: (id: string, choice: CourseChoice) => void
}) {
  const [search, setSearch] = useState('')
  const [visible, setVisible] = useState(8)
  const [type, setType] = useState<(typeof courseTypes)[number][1]>('all')
  const courses = catalog && catalog !== 'unavailable' ? orderForContext(catalog, state).filter(course =>
    (type === 'all' || course.kind === type) && matchesSearch([
      course.title, course.teacher ?? '', course.faculty ?? '', course.department ?? '', course.summary ?? '',
      course.kind === 'program' ? `ОП ${course.programme.title}` : 'Факультатив',
    ], search),
  ) : []

  return (
    <Stack gap="6">
      <PageHeading headingRef={headingRef} title="Курсы ВШЭ"
        description="Факультативы и курсы образовательных программ на 2026/2027 учебный год." />
      <Link href={officialCatalogUrl} target="_blank" rel="noreferrer" color="hse.fg" fontWeight="semibold" alignSelf="start" textDecoration="underline">
        Факультативы на сайте ВШЭ <Box as="span" aria-hidden="true">↗</Box>
      </Link>
      <Box maxW="xl">
        <VoiceField label="Поиск курсов" placeholder="Название курса или ОП" value={search} setValue={setSearch} maxLength={120} search hideLabel />
      </Box>
      <Flex role="group" aria-label="Тип курса" gap="1" wrap="wrap" alignSelf="start" bg="catalog.surface" p="1" borderRadius="2xl">
        {courseTypes.map(([label, key]) => (
          <Button key={key} type="button" colorPalette="hse" variant={key === type ? 'subtle' : 'ghost'}
            size="sm" minW="11" minH="11" px="3" borderRadius="xl" aria-pressed={key === type} onClick={() => {
              setType(key)
              setVisible(8)
            }}>{label}</Button>
        ))}
      </Flex>
      {type === 'program' && (
        <Link href="https://electives.hse.ru/sw/" target="_blank" rel="noreferrer"
          color="hse.fg" textDecoration="underline" alignSelf="start" fontSize="sm" display="inline-flex" alignItems="center" minH="11">
          Как согласовать курс другой ОП
        </Link>
      )}
      {catalog === null && <Text role="status" color="catalog.muted">Загружаем курсы ВШЭ…</Text>}
      {catalog === 'unavailable' && <Text role="alert" color="catalog.muted">Каталог не загрузился. Открой его на сайте ВШЭ.</Text>}
      {Array.isArray(catalog) && !courses.length && <Text color="catalog.muted">Курсы не найдены. Попробуй другое название или тему.</Text>}
      <Stack gap="4">
        {courses.slice(0, visible).map(course => <CourseTile key={course.id} course={course} state={state}
          onChoice={choice => onChoice(course.id, choice)} />)}
      </Stack>
      {courses.length > visible && <Button type="button" minH="11" variant="outline" colorPalette="hse" alignSelf="start"
        onClick={() => setVisible(previous => previous + 8)}>Показать ещё</Button>}
    </Stack>
  )
}

function Profile({ state, headingRef, onSave }: {
  state: NavigatorState
  headingRef: HeadingRef
  onSave: (about: string, goals: string) => void
}) {
  const [about, setAbout] = useState(state.about)
  const [goals, setGoals] = useState(state.goals)
  const [saved, setSaved] = useState(false)
  const changed = about.trim() !== state.about || goals.trim() !== state.goals

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSave(about.trim(), goals.trim())
    setSaved(true)
  }

  return (
    <Stack gap="7">
      <PageHeading headingRef={headingRef} title="Твой профиль" />
      <chakra.form onSubmit={submit}>
        <Stack layerStyle="navigatorSurface" p={{ base: '4', md: '7' }} gap="5">
          <Heading as="h2" size="xl">Интересы и цели</Heading>
          {usesStarterProfile(state) && (
            <Text color="catalog.muted" fontSize="sm">Стартовый профиль · Бизнес-информатика, машинное обучение и продуктовая разработка</Text>
          )}
          <VoiceField label="О себе" placeholder="Чем занимаешься и что хочешь попробовать" value={about} setValue={setAbout} multiline />
          <VoiceField label="Карьерные цели" placeholder="Какие навыки хочешь развить" value={goals} setValue={setGoals} multiline />
          <Flex align="center" wrap="wrap" gap="3">
            <Button type="submit" colorPalette="hse" minH="12" borderRadius="xl" disabled={!changed}>Сохранить профиль</Button>
            {saved && !changed && <Text role="status" color="hse.fg">Профиль сохранён.</Text>}
          </Flex>
        </Stack>
      </chakra.form>
      <Stack as="section" layerStyle="navigatorSurface" aria-labelledby="history-heading" p={{ base: '4', md: '7' }} gap="4">
        <Heading as="h2" id="history-heading" size="xl">История событий</Heading>
        {(['planned', 'visited'] as const).map(status => {
          const events = studentEvents.filter(event => state.events[event.id] === status)
          return <Stack key={status} gap="2">
            <Heading as="h3" size="md">{status === 'planned' ? 'В планах' : 'Посещённые'}</Heading>
            {events.length > 0 ? (
              <Stack as="ul" listStyle="none" gap="2">
                {events.map(event => <Stack as="li" key={event.id} gap="0.5" py="3" borderTopWidth="1px" borderColor="catalog.border">
                  <Text fontWeight="semibold">{event.title}</Text>
                  <chakra.time dateTime={event.dateTime} color="catalog.muted" fontSize="sm">{event.date}</chakra.time>
                </Stack>)}
              </Stack>
            ) : <Text color="catalog.muted" fontSize="sm">Пока пусто.</Text>}
          </Stack>
        })}
      </Stack>
    </Stack>
  )
}

export function StudentNavigator({ hash }: { hash: string }) {
  const [state, setState] = useState(restoreNavigator)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const [catalog, setCatalog] = useState<readonly NavigatorCourse[] | 'unavailable' | null>(null)
  const ready = state.stage === 'ready'
  const route = hash === '#/official' || hash === '#/courses' ? '#/courses' : hash === '#/profile' ? '#/profile' : '#/home'
  const screen = state.stage === 'ready' ? route : state.stage
  const previousScreen = useRef(screen)

  useEffect(() => {
    if (!ready) return
    let active = true
    void loadNavigatorCourses().then(
      courses => { if (active) setCatalog(courses) },
      () => { if (active) setCatalog('unavailable') },
    )
    return () => { active = false }
  }, [ready])

  useEffect(() => {
    try {
      localStorage.setItem(navigatorStorageKey, JSON.stringify(state))
    } catch {
      // The prototype also runs without browser storage.
    }
  }, [state])

  useEffect(() => {
    if (previousScreen.current === screen) return
    previousScreen.current = screen
    headingRef.current?.focus()
  }, [screen])

  function finishIntro(answer: string) {
    if (state.stage === 'about') {
      setState({ ...state, about: answer, stage: 'goals' })
    } else {
      if (window.location.hash) window.location.hash = '#/home'
      setState({ ...state, goals: answer, stage: 'ready' })
    }
  }

  function chooseCourse(id: string, choice: CourseChoice) {
    setState(current => ({
      ...current,
      courses: { ...current.courses, [id]: current.courses[id] === choice ? undefined : choice },
    }))
  }

  function changeEvent(id: EventId, status: EventProgress | undefined) {
    setState(current => ({ ...current, events: { ...current.events, [id]: status } }))
  }

  return (
    <Box minH="100dvh" color="catalog.ink" bg="catalog.canvas"
      bgImage="radial-gradient(ellipse 44rem 22rem at 53% 0%, {colors.gsb.50} 0%, transparent 100%)"
      bgRepeat="no-repeat"
    >
      {ready && <NavigatorNavigation route={route} />}

      <Container as="main" maxW={ready ? '52rem' : '44rem'} px={{ base: '4', md: '6' }}
        pt={{ base: '5', md: '14' }}
        pb={ready && route === '#/home' ? 'max(0.5rem, env(safe-area-inset-bottom))' : 'max(2.5rem, env(safe-area-inset-bottom))'}>
        {state.stage === 'login' && (
          <Stack pt={{ base: '7', md: '12' }} gap="6">
            <PageHeading headingRef={headingRef} title="Студенческий навигатор"
              description="Находи события и факультативы по темам, которые тебе интересны." />
            <Button type="button" colorPalette="hse" minH="12" borderRadius="full" alignSelf="start" px="6"
              onClick={() => setState(previous => ({ ...previous, stage: 'about' }))}>Войти через LMS</Button>
            <Text color="catalog.muted" fontSize="sm">Демовход. Учётные данные LMS не нужны.</Text>
          </Stack>
        )}
        {(state.stage === 'about' || state.stage === 'goals') && (
          <Intro key={state.stage} stage={state.stage} headingRef={headingRef} onComplete={finishIntro} />
        )}
        {ready && route === '#/home' && (
          <EventFeed state={state} courses={Array.isArray(catalog) ? catalog : []}
            headingRef={headingRef} onCourse={chooseCourse} onEvent={changeEvent} />
        )}
        {ready && route === '#/courses' && <Courses state={state} catalog={catalog} headingRef={headingRef} onChoice={chooseCourse} />}
        {state.stage === 'ready' && route === '#/profile' && (
          <Profile state={state} headingRef={headingRef} onSave={(about, goals) => setState(current => ({ ...current, about, goals }))} />
        )}
      </Container>
    </Box>
  )
}
