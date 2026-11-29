import { catalogSearchWords } from './discovery.ts'
import { loadOfficialCourses, type OfficialCourse } from './officialCatalog.ts'
import { courseModules, loadOfficialCourseThemes, topics, type Topic } from './officialRecommendations.ts'
import { studentEvents, type EventId } from './studentEvents.ts'

export const navigatorStorageKey = 'hse-student-navigator-v1'
export const campaignScheduleUrl = 'https://electives.hse.ru/OF_GI'

const interestWords: Record<Topic, RegExp> = {
  business: /продукт|custdev|стартап|предприним|бизнес|консалт|финанс|карьер|клиент/iu,
  data: /аналит|данны|инфограф|визуализ|sql|дашборд|математик/iu,
  tech: /программ|разработк|кодинг|технолог|интеллект|нейросет|ии-агент/iu,
  society: /обществ|международ|политик|право|социолог/iu,
  culture: /истори|музык|культур|творче|литератур|фильм|медиа/iu,
  language: /лингвист|язык|реч|английск|литератур/iu,
  science: /наук|здоров|медицин|биолог|физик/iu,
  people: /выступ|оратор|презентац|переговор|сторителлинг|психолог|команд/iu,
}

const courseDetails: Record<string, { teacher: string; summary: string }> = {
  '1189299392': {
    teacher: 'Екатерина Николаевна Прокофьева',
    summary: 'Работа с данными из CRM и ERP, визуализация выводов на диаграммах и картах.',
  },
  '1189299498': {
    teacher: 'Александр Сергеевич Семенов',
    summary: 'Финансирование технологических компаний, оценка бизнеса и условия сделки с инвестором.',
  },
  '1189299929': {
    teacher: 'Дарья Павловна Попова',
    summary: 'Как контекст и интонация помогают понять собеседника.',
  },
  '1189299807': {
    teacher: 'Елизавета Владимировна Ларина, Сергей Ростиславович Яголковский',
    summary: 'Как придумывать, оценивать и дорабатывать идеи.',
  },
  '1189299913': {
    teacher: 'Александра Максимовна Михайловская',
    summary: 'Как строятся персонажи и сюжет художественного текста.',
  },
}

export type NavigatorCourse = OfficialCourse & { topics: readonly Topic[]; teacher?: string; summary?: string } & (
  | { kind: 'elective' }
  | { kind: 'program'; programme: { title: string; url: string }; year?: string }
)
export type EventProgress = 'planned' | 'visited'
export type CourseChoice = 'saved' | 'skipped'

export type NavigatorState = {
  stage: 'login' | 'about' | 'goals' | 'ready'
  about: string
  goals: string
  events: Partial<Record<EventId, EventProgress>>
  courses: Partial<Record<string, CourseChoice>>
}

const emptyState: NavigatorState = { stage: 'login', about: '', goals: '', events: {}, courses: {} }

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function restoreNavigator(): NavigatorState {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(navigatorStorageKey) ?? 'null')
    if (!isObject(saved)) return emptyState
    const events: NavigatorState['events'] = {}
    const courses: NavigatorState['courses'] = {}
    if (isObject(saved.events)) {
      for (const { id } of studentEvents) {
        const progress = saved.events[id]
        if (progress === 'planned' || progress === 'visited') events[id] = progress
      }
    }
    if (isObject(saved.courses)) {
      for (const [id, choice] of Object.entries(saved.courses)) {
        if (/^\d+$/u.test(id) && (choice === 'saved' || choice === 'skipped')) courses[id] = choice
      }
    }
    return {
      stage: saved.stage === 'about' || saved.stage === 'goals' || saved.stage === 'ready' ? saved.stage : 'login',
      about: typeof saved.about === 'string' ? saved.about : '',
      goals: typeof saved.goals === 'string' ? saved.goals : '',
      events, courses,
    }
  } catch {
    return emptyState
  }
}

export async function loadNavigatorCourses(): Promise<NavigatorCourse[]> {
  const [courses, themes, { programCourses }] = await Promise.all([
    loadOfficialCourses(), loadOfficialCourseThemes(), import('./programCourses.ts'),
  ])
  const electives: NavigatorCourse[] = courses.map(course => ({
    ...course, kind: 'elective', topics: themes[course.id]?.topics ?? [], ...courseDetails[course.id],
  }))
  return [...electives.slice(0, 2), ...programCourses, ...electives.slice(2)]
}

function matchingTopics(item: { topics: readonly Topic[] }, context: Pick<NavigatorState, 'about' | 'goals'>) {
  const text = `${context.about} ${context.goals}`
  return item.topics.filter(topic => interestWords[topic].test(text))
}

export function orderForContext<Item extends { topics: readonly Topic[] }>(
  items: readonly Item[], context: Pick<NavigatorState, 'about' | 'goals'>,
) {
  return items.map(item => ({ item, matches: matchingTopics(item, context).length }))
    .sort((first, second) => second.matches - first.matches).map(({ item }) => item)
}

export function campaignCourses(courses: readonly NavigatorCourse[], context: NavigatorState) {
  const relevant = courses.filter(course => {
    if (course.kind !== 'elective') return false
    const modules = courseModules(course.term)
    return modules.length > 0 && modules.every(module => module === '3' || module === '4')
  })
  const enriched = [...relevant].sort((first, second) => Number(Boolean(second.summary)) - Number(Boolean(first.summary)))
  return orderForContext(enriched, context).slice(0, 2)
}

export function reasonForContext(
  item: { topics: readonly Topic[] }, context: Pick<NavigatorState, 'about' | 'goals'>,
) {
  const matched = matchingTopics(item, context)
  return matched.map(topic => topics[topic]).join(' · ')
}

export function matchesSearch(fields: readonly string[], query: string) {
  const words = catalogSearchWords(query, 1)
  const target = fields.join(' ').toLowerCase().replaceAll('ё', 'е')
  return words.every(word => target.includes(word))
}
