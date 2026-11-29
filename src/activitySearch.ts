import { catalogSearchWords } from './discovery.ts'
import { courseBenefit, courseTypeLabel, isOtherProgram } from './navigatorCatalog.ts'
import { announcementUrl, studentEvents, type StudentEvent } from './studentEvents.ts'
import type { NavigatorCourse } from './studentNavigator.ts'

export const activitySearchPath = '/api/activity-search'
export const maxActivityQuestionLength = 400
const resultLimit = 4

type ActivitySource = { id: string; title: string; url: string; description: string; rationale: string }
export type ActivityCandidate = ActivitySource & (
  | { kind: 'event'; date: string; dateTime: string; location: string }
  | { kind: 'course'; courseType: NavigatorCourse['kind']; typeLabel: string; otherProgram: boolean; campus: string; term?: string; programme?: string; contactHours?: number }
)
type ActivityMatch = { id: string; rationale: string }

const searchNoise = /^(мероприят|активност|событ|какие|покаж|посовет|куда|пойти|сходи|студент|вшэ|вышк|этой|следующ|недел|ноябр|декабр|сегодня|завтра|будет|намеча)/u
const moscowDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit' })
const dayMs = 24 * 60 * 60 * 1000
const explicitDate = /(?<![\p{L}\p{N}])(\d{1,2})\s+(ноябр|декабр)\p{L}*(?:\s*[,]?\s+(\d{4})(?!\d)(?:\s+год\p{L}*)?)?/u

function requestedDates(question: string, now: Date): [string, string] | undefined {
  const moscowToday = new Date(`${moscowDate.format(now)}T00:00:00Z`)
  const explicit = question.match(explicitDate)
  if (explicit) {
    const month = explicit[2] === 'ноябр' ? '11' : '12'
    const iso = `${explicit[3] ?? moscowToday.getUTCFullYear()}-${month}-${explicit[1].padStart(2, '0')}`
    return [iso, iso]
  }

  const dateAt = (offset: number) => new Date(moscowToday.getTime() + offset * dayMs).toISOString().slice(0, 10)
  if (question.includes('сегодня')) return [dateAt(0), dateAt(0)]
  if (question.includes('послезавтра')) return [dateAt(2), dateAt(2)]
  if (question.includes('завтра')) return [dateAt(1), dateAt(1)]
  const currentMonday = -((moscowToday.getUTCDay() + 6) % 7)
  if (/на этой недел/u.test(question)) return [dateAt(currentMonday), dateAt(currentMonday + 6)]
  if (/на следующей недел/u.test(question)) return [dateAt(currentMonday + 7), dateAt(currentMonday + 13)]
}

export function retrieveActivities(question: string, now = new Date()): StudentEvent[] {
  const normalized = question.toLowerCase()
  const dates = requestedDates(normalized, now)
  const query = catalogSearchWords(normalized.replace(explicitDate, ' '), 3).filter(word => !searchNoise.test(word) && word !== 'послезавтра')
  const candidates = dates ? studentEvents.filter(event => {
    const start = event.dateTime.slice(0, 10)
    const end = 'endDate' in event ? event.endDate : start
    return start <= dates[1] && end >= dates[0]
  }) : studentEvents

  if (!query.length) {
    return dates || /мероприяти|активност|куда сходить|афиша|событи/iu.test(question)
      ? candidates.slice(0, resultLimit)
      : []
  }

  return candidates.map(event => {
    const title = catalogSearchWords(event.title, 3)
    const context = catalogSearchWords(`${event.category} ${event.description} ${event.keywords} ${event.location}`, 3)
    const score = query.reduce((total, term) => {
      const prefix = term.length > 5 ? term.slice(0, Math.max(5, term.length - 3)) : term
      return total + (title.some(word => word.startsWith(prefix)) ? 3 : context.some(word => word.startsWith(prefix)) ? 1 : 0)
    }, 0)
    return { event, score }
  }).filter(item => item.score > 0)
    .sort((first, second) => second.score - first.score)
    .slice(0, resultLimit)
    .map(({ event }) => event)
}

const courseMention = /(?:^|[^\p{L}])(?:курс|факультатив|дисциплин)\p{L}*/u
const electiveMention = /(?:^|[^\p{L}])факультатив\p{L}*/u
const otherProgramMention = /(?:^|[^\p{L}])(?:друг|чуж)\p{L}*\s+(?:оп(?!\p{L})|(?:образовательн\p{L}*\s+)?программ\p{L}*)/u
const eventMention = /мероприят|активност|событи|куда сходить|афиш/u
const courseNoise = /^(курс|факультатив|дисциплин|како|выбра|изуч|ищу|подбер|науч|подойд|модул|порекоменд|подскаж|разобра|разбира|освои)/u

function rankCourses(question: string, courses: readonly NavigatorCourse[], requested: boolean, mixed: boolean) {
  const normalized = question.replace(explicitDate, ' ').replace(otherProgramMention, ' ').replace(/\bml\b/gu, 'машинное обучение')
  const groups = normalized.split(mixed ? /\s+(?:и|или)\s+|,/u : /\s+или\s+|,/u)
    .map(part => catalogSearchWords(part).filter(word => !searchNoise.test(word) && !courseNoise.test(word)))
    .filter(terms => terms.length)
  const available = otherProgramMention.test(question) ? courses.filter(isOtherProgram)
    : electiveMention.test(question) ? courses.filter(course => course.kind === 'elective') : courses
  if (!groups.length) return requested ? available.slice(0, resultLimit) : []

  return available.map(course => {
    const title = catalogSearchWords(course.title)
    const details = catalogSearchWords([course.summary, course.starterReason, course.faculty,
      course.kind === 'program' ? course.programme.title : undefined].filter(Boolean).join(' '))
    const scoreTerm = (term: string) => {
      const prefix = term.length > 5 ? term.slice(0, Math.max(5, term.length - 3)) : term
      if (title.includes(term)) return 4
      if (title.some(word => word.startsWith(prefix))) return 3
      return Number(details.some(word => word.startsWith(prefix)))
    }
    const score = Math.max(...groups.map(terms => {
      const matches = terms.map(scoreTerm)
      return matches.every(Boolean) ? matches.reduce((sum, points) => sum + points, 0) : 0
    }))
    return { course, score }
  }).filter(item => item.score > 0).sort((first, second) => second.score - first.score)
    .slice(0, resultLimit).map(({ course }) => course)
}

export function retrieveActivityCandidates(question: string, courses: readonly NavigatorCourse[], now = new Date()): ActivityCandidate[] {
  const normalized = question.toLowerCase()
  const asksCourses = courseMention.test(normalized) || otherProgramMention.test(normalized)
  const asksEvents = eventMention.test(normalized)
  const dates = requestedDates(normalized, now)
  const mixed = asksCourses && asksEvents
  const events = asksCourses && !asksEvents ? [] : retrieveActivities(question, now)
  const matchingCourses = (asksEvents || dates) && !mixed ? [] : rankCourses(normalized, courses, asksCourses, mixed)
  const results: ActivityCandidate[] = []
  for (let index = 0; index < resultLimit && results.length < resultLimit; index++) {
    const event = events[index]
    if (event) results.push(eventCandidate(event))
    const course = matchingCourses[index]
    if (course && results.length < resultLimit) results.push(courseCandidate(course, question))
  }
  return results
}

function eventCandidate(event: StudentEvent): ActivityCandidate {
  return {
    kind: 'event', id: event.id, title: event.title, url: announcementUrl(event.id),
    date: event.date, dateTime: event.dateTime, location: event.location,
    description: event.description, rationale: event.benefit,
  }
}

function courseCandidate(course: NavigatorCourse, question: string): ActivityCandidate {
  return {
    kind: 'course', courseType: course.kind, typeLabel: courseTypeLabel(course), id: course.id, title: course.title, url: course.url,
    campus: course.campus, term: course.term, otherProgram: isOtherProgram(course),
    programme: course.kind === 'program' ? course.programme.title : undefined,
    contactHours: course.contactHours, description: course.summary ?? '',
    rationale: courseBenefit(course, { about: '', goals: question }).text,
  }
}

const earlierChoice = /из\s+(?:этих|них)|об\s+этом|про\s+этот|сравни\s+(?:их|эти)|эти\s+(?:курсы|события)|(?:первый|второй)\s+курс(?=[.!?]?\s*$)/iu
const earlierPronoun = /(?:^|[^\p{L}])(?:у|для|насч[её]т|относительно|про|о|об)\s+(?:него|не[её]|них|этого|этой)(?!\p{L})|^\s*а\s+(?:он|она|они)(?!\p{L})/iu
const earlierOrdinal = /(?:^|[^\p{L}])(?:перв|втор|трет(?:ь)?|четв[её]рт|последн)(?:ый|ий|ой|ая|я|ое|е|ого|его|ому|ему|ом|ем|ём|ую|ю|ым|им|ей)(?!\p{L})(?!\s+(?:курс|модул|семестр|волн|год)\p{L}*)/iu

export function retrieveConversationCandidates(
  question: string, courses: readonly NavigatorCourse[], previousIds: readonly string[] = [],
) {
  const refersBack = [earlierChoice, earlierPronoun, earlierOrdinal].some(pattern => pattern.test(question))
  if (!previousIds.length || !refersBack) return retrieveActivityCandidates(question, courses)
  const previous = previousIds.slice(0, resultLimit).flatMap(id => {
    const event = studentEvents.find(item => item.id === id)
    if (event) return [eventCandidate(event)]
    const course = courses.find(item => item.id === id)
    return course ? [courseCandidate(course, question)] : []
  })
  return previous.length
    ? [...new Map(previous.map(candidate => [candidate.id, candidate])).values()]
    : retrieveActivityCandidates(question, courses)
}

export function readActivityResults(value: unknown, sourceIds: readonly string[]) {
  if (!Array.isArray(value) || value.length > resultLimit) return null
  const unused = new Set(sourceIds)
  const results: ActivityMatch[] = []
  for (const item of value) {
    if (
      !item || typeof item.id !== 'string' || !unused.delete(item.id)
      || typeof item.rationale !== 'string' || !item.rationale.trim() || item.rationale.length > 450
      || /https?:\/\/|www\.|\[[^\]]*\]\(|\b\d{1,2}:\d{2}\b|свободн\p{L}*\s+мест|запись\s+открыта/iu.test(item.rationale)
    ) return null
    results.push({ id: item.id, rationale: item.rationale.trim() })
  }
  return results
}
