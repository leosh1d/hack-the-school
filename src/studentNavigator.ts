import { catalogSearchWords } from './discovery.ts'
import { loadOfficialCourses, type OfficialCourse } from './officialCatalog.ts'
import { courseModules, loadOfficialCourseThemes, topics, type Topic } from './officialRecommendations.ts'
import { studentEvents, type EventId } from './studentEvents.ts'

export const navigatorStorageKey = 'hse-student-navigator-v1'
export const campaignScheduleUrl = 'https://electives.hse.ru/OF_GI'
export const programCourseParticipation = 'Уточни возможность посещения вольнослушателем или согласуй с руководителем своей ОП'

const interestWords: Record<Topic, RegExp> = {
  business: /продукт|custdev|стартап|предприним|бизнес|консалт|финанс|карьер|клиент|венчур/iu,
  data: /аналит|данны|инфограф|визуализ|sql|дашборд|математик/iu,
  tech: /программ|разработк|кодинг|технолог|интеллект|нейросет|ии-агент|машинн\p{L}*\s+обучен|\bml\b/iu,
  society: /обществ|международ|политик|право|социолог/iu,
  culture: /истори|музык|культур|творче|литератур|фильм|медиа/iu,
  language: /лингвист|язык|реч|английск|литератур/iu,
  science: /наук|здоров|медицин|биолог|физик/iu,
  people: /выступ|оратор|презентац|переговор|сторителлинг|психолог|команд/iu,
}

const starterTopics: readonly Topic[] = ['business', 'data', 'tech']
type Context = Pick<NavigatorState, 'about' | 'goals'>
type Recommendation = { title: string; topics: readonly Topic[]; starterPriority?: number }
const starterProfile: Context = {
  about: 'Учусь на 2-м курсе «Бизнес-информатики» в ВШЭ. Учился в Лицее НИУ ВШЭ на математико-экономическом направлении. Поступил по олимпиаде по экономике.',
  goals: 'Хочу развиваться в продуктовом ML и рассматриваю работу в Яндексе.',
}

export function personalContext({ about, goals }: Context) {
  return [about.trim() === starterProfile.about ? '' : about.trim(), goals.trim() === starterProfile.goals ? '' : goals.trim()]
    .filter(Boolean).join(' ')
}

export function topicsForText(text: string) {
  return (Object.keys(interestWords) as Topic[]).filter(topic => interestWords[topic].test(text))
}

function contextTopics(context: Context) {
  return topicsForText(personalContext(context))
}

export function usesStarterProfile(context: Context) {
  return !personalContext(context)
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

const starterCourseDetails: Record<string, { starterPriority: number; starterReason: string }> = {
  '1189299825': {
    starterPriority: 7,
    starterReason: 'Разберёшься, как устроен ИИ-агент на Python, и сможешь применить это в прототипе.',
  },
  '1189260444': {
    starterPriority: 6,
    starterReason: 'Потренируешься проверять потребности пользователей и выбирать метрики для продукта.',
  },
  '1189299392': {
    starterPriority: 5,
    starterReason: 'Научишься визуализировать данные из CRM и ERP, чтобы объяснять выводы команде продукта.',
  },
  '1189299432': {
    starterPriority: 4,
    starterReason: 'Освоишь быстрый путь от идеи продукта до первого прототипа.',
  },
  '1189299799': {
    starterPriority: 3,
    starterReason: 'Проследишь, как идея превращается в ИТ-продукт и какие решения нужны до написания кода.',
  },
  '1189299530': {
    starterPriority: 2,
    starterReason: 'Сможешь проверить идею ИИ-агента без программирования.',
  },
  '1189299671': {
    starterPriority: 1,
    starterReason: 'Потренируешься применять линейную алгебру на Python. Она пригодится в машинном обучении.',
  },
}

export type CourseAdvice = { text: string; preparation?: string }

export type NavigatorCourse = OfficialCourse & Recommendation & {
  teacher?: string
  summary?: string
  starterReason?: string
  level?: string
  generatedReason?: CourseAdvice
  teacherPortraits?: Record<string, string>
  campaignEligible?: boolean
} & (
  | { kind: 'elective' }
  | { kind: 'program'; programme: { title: string; url: string }; year?: string }
  | { kind: 'catalog' }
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

const initialState: NavigatorState = { stage: 'login', ...starterProfile, events: {}, courses: {} }

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function restoreNavigator(): NavigatorState {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(navigatorStorageKey) ?? 'null')
    if (!isObject(saved)) return initialState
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
    const about = typeof saved.about === 'string' ? saved.about : ''
    const goals = typeof saved.goals === 'string' ? saved.goals : ''
    const context = saved.profileInitialized === true || about.trim() || goals.trim() ? { about, goals } : starterProfile
    return {
      stage: saved.stage === 'about' || saved.stage === 'goals' || saved.stage === 'ready' ? saved.stage : 'login',
      ...context, events, courses,
    }
  } catch {
    return initialState
  }
}

export function persistNavigator(state: NavigatorState) {
  try {
    localStorage.setItem(navigatorStorageKey, JSON.stringify({ ...state, profileInitialized: true }))
  } catch {
    // The prototype also runs without browser storage.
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
    .map(course => ({ ...course, ...starterCourseDetails[course.id] }))
}

export function orderForContext<Item extends Recommendation>(items: readonly Item[], context: Context) {
  const starter = usesStarterProfile(context)
  const activeTopics = starter ? starterTopics : contextTopics(context)
  const contextWords = new Set(catalogSearchWords(personalContext(context), 4))
  return items.map(item => {
    const matches = item.topics.filter(topic => activeTopics.includes(topic)).length
    const priority = item.starterPriority ?? 0
    const titleMatches = contextWords.size
      ? catalogSearchWords(item.title, 4).filter(word => contextWords.has(word)).length
      : 0
    return { item, titleMatches, matches, priority: starter || matches > 0 ? priority : 0 }
  }).sort((first, second) => {
    const byTopic = second.matches - first.matches
    const byPriority = second.priority - first.priority
    return starter ? byPriority || byTopic : second.titleMatches - first.titleMatches || byTopic || byPriority
  })
    .map(({ item }) => item)
}

export function campaignCourses(courses: readonly NavigatorCourse[], context: NavigatorState) {
  const relevant = courses.filter(course => {
    if (course.kind !== 'elective' || course.campaignEligible === false) return false
    const modules = courseModules(course.term)
    return modules.length > 0 && modules.every(module => module === '3' || module === '4')
  })
  const enriched = [...relevant].sort((first, second) => Number(Boolean(second.summary)) - Number(Boolean(first.summary)))
  return orderForContext(enriched, context).slice(0, 2)
}

export function reasonForContext(item: Recommendation, context: Context) {
  const interests = contextTopics(context)
  return item.topics.filter(topic => interests.includes(topic)).map(topic => topics[topic]).join(' · ')
}
