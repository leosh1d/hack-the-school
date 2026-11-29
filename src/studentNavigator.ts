import { catalogSearchWords } from './discovery.ts'

export const navigatorStorageKey = 'hse-student-navigator-v1'

const subjects = {
  product: { label: 'продуктовым исследованиям', words: /продукт|custdev|стартап|интервью|клиент/iu },
  analytics: { label: 'данным и аналитике', words: /аналит|данны|инфограф|визуализ|sql|дашборд/iu },
  speaking: { label: 'публичным выступлениям', words: /выступ|оратор|презентац|переговор|сторителлинг/iu },
} as const

type Subject = keyof typeof subjects

type StudentEvent = {
  id: string
  title: string
  category: string
  date: string
  dateTime: string
  location: string
  description: string
  subjects: readonly Subject[]
  purpose: string
  image?: string
}

export const studentEvents = [
  {
    id: 'sprint', title: 'Продуктовый спринт', category: 'Командная практика',
    date: '9 декабря · 18:30', dateTime: '2026-12-09T18:30:00+03:00', location: 'Кампус · аудитория 302',
    description: 'Проведи короткое интервью, предложи решение для студенческого сервиса и обсуди его с командой.',
    subjects: ['product'], purpose: 'На спринте можно проверить гипотезу на коротком интервью.',
    image: 'event-1.webp',
  },
  {
    id: 'stage', title: 'Вечер публичных выступлений', category: 'Открытый микрофон',
    date: '11 декабря · 19:00', dateTime: '2026-12-11T19:00:00+03:00', location: 'Кампус · малый зал',
    description: 'Расскажи историю за три минуты и получи обратную связь от других выступающих.',
    subjects: ['speaking'], purpose: 'Трёхминутное выступление помогает потренировать структуру рассказа и подачу.',
    image: 'event-2.webp',
  },
  {
    id: 'data', title: 'Клуб визуализации данных', category: 'Студенческий клуб',
    date: '16 декабря · 18:00', dateTime: '2026-12-16T18:00:00+03:00', location: 'Онлайн · встреча клуба',
    description: 'Принеси график или выбери готовый пример. Вместе разберём, что мешает читать данные.',
    subjects: ['analytics'], purpose: 'Разбор на примере графика помогает сделать вывод по данным заметнее.',
  },
] as const satisfies readonly StudentEvent[]

export const studentCourses = [
  {
    id: 'charts', title: 'Инфографика и работа с данными', teacher: 'Мария Волкова', image: 'teacher-1.webp',
    faculty: 'Факультет аналитики', hours: 24,
    description: 'Соберёшь инфографику из набора данных и представишь главный вывод на одном слайде.',
    subjects: ['analytics', 'speaking'], purpose: 'Итоговая работа помогает объяснять выводы из данных аудитории.',
  },
  {
    id: 'interviews', title: 'Продуктовые исследования', teacher: 'Илья Соколов', image: 'teacher-2.webp',
    faculty: 'Факультет управления', hours: 32,
    description: 'Проведёшь интервью, разберёшь ответы и сформулируешь гипотезу для продукта.',
    subjects: ['product'], purpose: 'На курсе можно отработать путь от вопроса к гипотезе на интервью.',
  },
  {
    id: 'speech', title: 'Публичные выступления', teacher: 'Анна Крылова', image: 'teacher-3.webp',
    faculty: 'Факультет коммуникаций', hours: 18,
    description: 'Подготовишь короткое выступление, подберёшь примеры и проверишь, что запомнили слушатели.',
    subjects: ['speaking'], purpose: 'Практика с обратной связью помогает улучшить структуру выступления.',
  },
] as const

export type EventId = (typeof studentEvents)[number]['id']
export type CourseId = (typeof studentCourses)[number]['id']
export type EventProgress = 'registered' | 'completed'
export type CourseChoice = 'saved' | 'skipped'

export type NavigatorState = {
  stage: 'login' | 'about' | 'goals' | 'ready'
  about: string
  goals: string
  events: Partial<Record<EventId, EventProgress>>
  courses: Partial<Record<CourseId, CourseChoice>>
}

const emptyState: NavigatorState = { stage: 'login', about: '', goals: '', events: {}, courses: {} }

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function restoreMap<Key extends string, Value extends string>(
  value: unknown, entries: readonly { id: Key }[], statuses: readonly Value[],
) {
  const result: Partial<Record<Key, Value>> = {}
  if (isObject(value)) {
    for (const { id } of entries) {
      const status = statuses.find(status => status === value[id])
      if (status) result[id] = status
    }
  }
  return result
}

export function restoreNavigator(): NavigatorState {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(navigatorStorageKey) ?? 'null')
    if (isObject(saved)) return {
      stage: saved.stage === 'about' || saved.stage === 'goals' || saved.stage === 'ready' ? saved.stage : 'login',
      about: typeof saved.about === 'string' ? saved.about : '',
      goals: typeof saved.goals === 'string' ? saved.goals : '',
      events: restoreMap(saved.events, studentEvents, ['registered', 'completed']),
      courses: restoreMap(saved.courses, studentCourses, ['saved', 'skipped']),
    }
  } catch {
    // The prototype can run without browser storage.
  }
  return emptyState
}

function matchingSubjects(item: { subjects: readonly Subject[] }, context: Pick<NavigatorState, 'about' | 'goals'>) {
  const text = `${context.about} ${context.goals}`
  return item.subjects.filter(subject => subjects[subject].words.test(text))
}

export function orderForContext<Item extends { subjects: readonly Subject[] }>(
  items: readonly Item[], context: Pick<NavigatorState, 'about' | 'goals'>,
) {
  return items.map(item => ({ item, matches: matchingSubjects(item, context).length }))
    .sort((first, second) => second.matches - first.matches).map(({ item }) => item)
}

export function reasonForContext(
  item: { subjects: readonly Subject[]; purpose: string }, context: Pick<NavigatorState, 'about' | 'goals'>,
) {
  const matched = matchingSubjects(item, context)
  const labels = matched.map(subject => subjects[subject].label)
  return labels.length ? `По интересу к ${labels.join(' и ')}. ${item.purpose}` : item.purpose
}

export function matchesSearch(fields: readonly string[], query: string) {
  const words = catalogSearchWords(query, 1)
  const target = fields.join(' ').toLowerCase().replaceAll('ё', 'е')
  return words.every(word => target.includes(word))
}

export const navigatorImage = (file: string) => `${import.meta.env.BASE_URL}navigator/${file}`
