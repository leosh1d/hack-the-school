import { catalogSearchWords } from './discovery.ts'
import type { OfficialCourse } from './officialCatalog.ts'
import {
  orderForContext, personalContext, reasonForContext, topicsForText, usesStarterProfile,
  type CourseAdvice, type NavigatorCourse, type NavigatorState,
} from './studentNavigator.ts'

export const hseCatalogPath = '/api/hse-catalog'
type ProfileContext = Pick<NavigatorState, 'about' | 'goals'>
type LocalCourse = OfficialCourse & { teacher?: string; level?: string; programme?: { title: string; url: string } }
export type LocalCatalogSource = {
  source: string
  campus: string
  academicYear: string
  collectedAt: string
  pagesCollected: number
  expectedPages: number
}
export type LocalCatalogSnapshot = LocalCatalogSource & { courses: LocalCourse[] }
export type NavigatorCatalog = { courses: readonly NavigatorCourse[]; source?: LocalCatalogSource }

function objectValue(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function officialUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password
      && (url.hostname === 'hse.ru' || url.hostname.endsWith('.hse.ru'))
  } catch {
    return false
  }
}

function parseCourse(value: unknown): LocalCourse | undefined {
  if (!objectValue(value) || typeof value.id !== 'string' || !/^\d+$/u.test(value.id)
    || typeof value.title !== 'string' || !value.title.trim() || !officialUrl(value.url)
    || typeof value.campus !== 'string' || typeof value.academicYear !== 'string' || typeof value.status !== 'string') return
  const { id, title, url, campus, academicYear, status } = value
  const course: LocalCourse = { id, title, url, campus, academicYear, status }
  for (const field of ['teacher', 'department', 'faculty', 'term', 'audience', 'language', 'level'] as const) {
    if (typeof value[field] === 'string') course[field] = value[field]
  }
  for (const field of ['credits', 'onlineHours', 'contactHours'] as const) {
    if (typeof value[field] === 'number' && Number.isFinite(value[field]) && value[field] >= 0) course[field] = value[field]
  }
  const programme = value.programme
  if (objectValue(programme) && typeof programme.title === 'string' && programme.title.trim() && officialUrl(programme.url)) {
    course.programme = { title: programme.title, url: programme.url }
  }
  return course
}

export function parseLocalCatalog(value: unknown): LocalCatalogSnapshot | undefined {
  if (!objectValue(value) || !officialUrl(value.source) || typeof value.campus !== 'string'
    || typeof value.academicYear !== 'string' || typeof value.collectedAt !== 'string'
    || typeof value.pagesCollected !== 'number' || typeof value.expectedPages !== 'number'
    || !Number.isInteger(value.pagesCollected) || !Number.isInteger(value.expectedPages)
    || value.pagesCollected < 1 || value.pagesCollected > value.expectedPages || !Array.isArray(value.courses)) return
  const { source, campus, academicYear, collectedAt, pagesCollected, expectedPages } = value
  const courses = value.courses.flatMap(row => {
    const course = parseCourse(row)
    return course && course.campus === campus && course.academicYear === academicYear ? [course] : []
  })
  if (courses.length) return { source, campus, academicYear, collectedAt, pagesCollected, expectedPages, courses }
}

function adviceText(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim() && value.length <= 450
    && !/https?:\/\/|www\.|<[^>]+>|\b\d{1,2}:\d{2}\b|свободн\p{L}*\s+мест/iu.test(value)) return value.trim()
}

export function parseLocalReasons(value: unknown): Record<string, CourseAdvice> {
  if (!objectValue(value)) return {}
  return Object.fromEntries(Object.entries(value).flatMap(([id, item]) => {
    if (!/^\d+$/u.test(id)) return []
    const text = adviceText(objectValue(item) ? item.text : item)
    const preparation = objectValue(item) ? adviceText(item.preparation) : undefined
    return text ? [[id, preparation ? { text, preparation } : { text }]] : []
  }))
}

export function teacherNames(text = '') {
  return [...new Set(text.split(/[,;\n]/u).map(name => name.trim()).filter(Boolean))]
}

function teacherKey(name: string) {
  return (name.toLowerCase().replaceAll('ё', 'е').match(/[\p{L}-]+/gu) ?? []).sort().join(' ')
}

export function parseLocalTeacherPortraits(value: unknown): Record<string, string> {
  if (!objectValue(value)) return {}
  return Object.fromEntries(Object.entries(value).flatMap(([name, url]) => {
    const key = teacherKey(name)
    if (!key || !officialUrl(url)) return []
    const path = new URL(url).pathname
    const isPortrait = /\.(?:jpe?g|png|webp|avif)$/iu.test(path) || /^\/org\/persons\/cimage\/\d+$/u.test(path)
    return isPortrait ? [[key, url]] : []
  }))
}

export function mergeNavigatorCatalog(
  bundled: readonly NavigatorCourse[], local?: LocalCatalogSnapshot, reasons: Record<string, CourseAdvice> = {},
  portraits: Record<string, string> = {},
): NavigatorCatalog {
  if (!local) return { courses: bundled }
  const courses = new Map(bundled.map(course => [course.id, course]))
  for (const row of local.courses) {
    const existing = courses.get(row.id)
    const { programme: declaredProgramme, ...fields } = row
    const programme = declaredProgramme ?? (existing?.kind === 'program' ? existing.programme : undefined)
    const elective = /^(?:общеуниверситетский\s+)?факультатив$/iu.test(row.status.trim())
    const course = {
      ...existing, ...fields, topics: [...new Set([...(existing?.topics ?? []), ...topicsForText(row.title)])],
      campaignEligible: existing?.kind === 'elective' && existing.campaignEligible !== false,
    }
    courses.set(row.id, elective ? { ...course, kind: 'elective' }
      : programme ? { ...course, kind: 'program', programme }
        : { ...course, kind: 'catalog' })
  }
  const { courses: _localCourses, ...source } = local
  return {
    source,
    courses: [...courses.values()].map(course => {
      const teacherPortraits = Object.fromEntries(teacherNames(course.teacher).flatMap(name => {
        const url = portraits[teacherKey(name)]
        return url ? [[name, url]] : []
      }))
      return {
        ...course, generatedReason: reasons[course.id],
        ...(Object.keys(teacherPortraits).length ? { teacherPortraits } : {}),
      }
    }),
  }
}

const mlPattern = /машинн\p{L}*\s+обуч|\bml\b|machine learning|deep learning|глубок\p{L}*\s+обуч|нейросет|\bllm\b|языков\p{L}*\s+модел/iu
const productPattern = /продукт|\bproduct\b|\bmvp\b/u
const experimentPattern = /эксперимент|a\s*\/\s*b|causal|причинно-следствен/iu
const dataPattern = /данн|\bdata\b|аналитик|статистик|визуализ|\bsql\b/iu
const programmeAffinity = /бизнес[-\s]информатик|бизнес[-\s]аналитик|продукт|анализ данн|data science|экономик/iu
const specialistDomain = /^(?:английск|немецк|французск)\p{L}*\s+язык|агробио|агроном|сельск|биотех|геном|арт[-\s]практик|игров\p{L}*\s+индустри|компьютерн\p{L}*\s+игр|разработк\p{L}*\s+игр|геопространствен/iu
const academicYearPattern = /(?:^|[^\d])([1-6])(?:[-– ]?(?:й|ый|ий))?\s+(?:курс|год обучения)/iu
const economicsAdvice = 'Свяжи темы курса с реальным бизнес-вопросом и попробуй сформулировать проверяемую гипотезу.'
const mlPreparation = 'Освежи разницу между обучающей и тестовой выборками.'
const focusAreas = [
  { match: mlPattern, weight: 700, advice: 'Сравни подходы к машинному обучению из программы с задачей, которую хочешь решить.', preparation: mlPreparation },
  { match: experimentPattern, weight: 690, advice: 'Примени подходы к экспериментам, чтобы спланировать проверку своей гипотезы.' },
  { match: productPattern, weight: 680, advice: 'Выбери задачу для своего проекта и проверь, какие продуктовые подходы из курса к ней подходят.' },
  { match: dataPattern, weight: 660, advice: 'Подбери задачу для анализа данных и оцени, какие методы курса пригодятся для её решения.' },
  { match: /эконометрик|econometric/iu, weight: 460, advice: economicsAdvice },
  { match: /экономик|economics|финанс/iu, weight: 350, advice: economicsAdvice },
] as const

function courseFocus(course: NavigatorCourse): { weight: number; advice: string; preparation?: string } | undefined {
  const text = `${course.title} ${course.summary ?? ''}`.toLowerCase()
  return mlPattern.test(text) && productPattern.test(text)
    ? { weight: 800, advice: 'Сопоставь задачу для модели и продуктовую метрику, по которой можно проверить пользу решения.', preparation: mlPreparation }
    : focusAreas.find(area => area.match.test(text))
}

function starterFit(course: NavigatorCourse) {
  const priority = courseFocus(course)?.weight ?? (course.topics.includes('tech') ? 200 : 0)
  if (!priority) return 0
  const programme = course.kind === 'program' ? course.programme.title : ''
  const programmeYear = course.kind === 'program' ? course.year : ''
  const description = `${course.title} ${programme}`
  const year = academicYearPattern.exec(`${course.term ?? ''} ${programmeYear ?? ''} ${course.title}`)?.[1]
  const advanced = /магистр|аспиран|доктор|master|\bphd\b/iu.test(course.level ?? '')
  const specialist = specialistDomain.test(description)
  const domainPenalty = specialist ? (priority === 800 ? 25 : 185) : 0
  return priority - domainPenalty - Number(advanced) * 42
    + Number(year === '2' && !advanced) * 24
    - Number(Number(year) > 2 && !advanced) * 14
    + Number(programmeAffinity.test(description)) * 16
    + Number(/яндекс|\byandex\b/iu.test(description)) * 18
    + Number(course.kind === 'elective') * 18
    + (course.starterPriority ?? 0)
}

function diversifyFirstRecommendations(ranked: NavigatorCourse[]) {
  const seen = new Set<string>()
  const head = new Set<string>()
  for (const course of ranked) {
    const programme = course.kind === 'program' ? course.programme.title : ''
    const key = `${course.title}\n${programme}`.toLowerCase().replaceAll('ё', 'е').trim()
    if (seen.has(key)) continue
    seen.add(key)
    head.add(course.id)
    if (head.size === 20) break
  }
  return [...ranked.filter(course => head.has(course.id)), ...ranked.filter(course => !head.has(course.id))]
}

export function orderCatalogCourses(catalog: NavigatorCatalog, context: ProfileContext): NavigatorCourse[] {
  if (!catalog.source || !usesStarterProfile(context)) return orderForContext(catalog.courses, context)
  const ranked = catalog.courses.map(course => ({ course, priority: starterFit(course) }))
    .sort((first, second) => second.priority - first.priority).map(({ course }) => course)
  return diversifyFirstRecommendations(ranked)
}

export function isOtherProgram(course: NavigatorCourse) {
  return course.kind === 'program' && (course.campus !== 'Москва' || !/^бизнес[-–\s]информатика$/iu.test(course.programme.title.trim()))
}

export function courseTypeLabel(course: NavigatorCourse) {
  if (course.kind === 'elective') return 'Факультатив'
  if (course.kind === 'program') return isOtherProgram(course) ? 'Курс другой ОП' : 'Твоя ОП'
  return course.status || 'Курс ВШЭ'
}

export function courseBenefit(course: NavigatorCourse, context: ProfileContext): CourseAdvice & { model: boolean } {
  const starter = usesStarterProfile(context)
  if (starter && course.generatedReason) return { ...course.generatedReason, model: true }
  if (starter && course.starterReason) return { text: course.starterReason, model: false }
  const contextWords = new Set(catalogSearchWords(personalContext(context), 4))
  const relevant = starter ? starterFit(course) > 0 : Boolean(reasonForContext(course, context))
    || catalogSearchWords(course.title, 4).some(word => contextWords.has(word))
  const focus = relevant ? courseFocus(course) : undefined
  const advice = relevant
    ? focus?.advice ?? 'Выбери из программы тему, связанную с твоей целью, и задачу, на которой применишь её.'
    : 'Открой программу и оцени, как темы курса связаны с твоей целью.'
  return { text: advice, preparation: focus?.preparation, model: false }
}
