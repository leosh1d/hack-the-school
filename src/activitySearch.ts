import { catalogSearchWords } from './discovery.ts'
import { studentEvents, type EventId, type StudentEvent } from './studentEvents.ts'

export const activitySearchPath = '/api/activity-search'
export const maxActivityQuestionLength = 400
const resultLimit = 4

export type ActivityParagraph = { text: string; sourceIds: EventId[] }
export type ActivityAnswer = { mode: 'local' | 'model'; paragraphs: ActivityParagraph[] }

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

export function localActivityAnswer(events: readonly StudentEvent[]): ActivityAnswer {
  return {
    mode: 'local',
    paragraphs: events.map(event => ({
      text: `${event.title}. ${event.date}, ${event.location}. ${event.description}`,
      sourceIds: [event.id],
    })),
  }
}

export function readActivityParagraphs(value: unknown, sourceIds: readonly EventId[]) {
  if (!Array.isArray(value) || !value.length || value.length > resultLimit) return null
  const allowed = new Set<string>(sourceIds)
  const paragraphs: ActivityParagraph[] = []
  for (const item of value) {
    if (
      !item || typeof item.text !== 'string' || !item.text.trim() || item.text.length > 900
      || /https?:\/\/|www\.|\[[^\]]*\]\(/iu.test(item.text)
      || !Array.isArray(item.sourceIds) || !item.sourceIds.length || item.sourceIds.length > resultLimit
      || !item.sourceIds.every((id: unknown) => typeof id === 'string' && allowed.has(id))
    ) return null
    paragraphs.push({ text: item.text.trim(), sourceIds: [...new Set<EventId>(item.sourceIds)] })
  }
  return paragraphs
}
