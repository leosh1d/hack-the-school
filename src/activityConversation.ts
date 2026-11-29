import { maxActivityQuestionLength, readActivityResults, type ActivityCandidate } from './activitySearch.ts'

const historyLimit = 3
const sourcesLimit = 4
export type ActivityQuery = { question: string; previousQuestions?: string[]; previousSourceIds?: string[] }
export type ActivityReply = {
  answer: string
  results: NonNullable<ReturnType<typeof readActivityResults>>
  sources: ActivityCandidate[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function questionText(value: unknown) {
  if (typeof value !== 'string') return
  const text = value.trim()
  if (text && text.length <= maxActivityQuestionLength) return text
}

export function parseActivityQuery(value: unknown): ActivityQuery | undefined {
  if (!isRecord(value)) return
  const question = questionText(value.question)
  if (!question) return
  const rawQuestions = value.previousQuestions ?? []
  const rawIds = value.previousSourceIds ?? []
  if (!Array.isArray(rawQuestions) || rawQuestions.length > historyLimit || !Array.isArray(rawIds) || rawIds.length > sourcesLimit) return
  const previousQuestions = rawQuestions.map(questionText)
  if (previousQuestions.some(text => !text) || rawIds.some(id => typeof id !== 'string' || !/^\d{1,18}$/u.test(id))) return
  return { question, previousQuestions: previousQuestions.filter((text): text is string => Boolean(text)), previousSourceIds: [...new Set<string>(rawIds)] }
}

export function readActivityModelReply(value: unknown, ids: readonly string[]) {
  if (!isRecord(value) || typeof value.answer !== 'string' || !value.answer.trim() || value.answer.length > 1600
    || /https?:\/\/|www\.|\[[^\]]*\]\(|\b\d{1,2}:\d{2}\b|свободн\p{L}*\s+мест|запись\s+открыта/iu.test(value.answer)) return null
  const results = readActivityResults(value.results, ids)
  return results ? { answer: value.answer.trim(), results } : null
}

function isOfficialCandidate(value: unknown): value is ActivityCandidate {
  if (!isRecord(value) || typeof value.id !== 'string' || !/^\d{1,18}$/u.test(value.id)
    || typeof value.title !== 'string' || typeof value.description !== 'string' || typeof value.url !== 'string') return false
  try {
    const url = new URL(value.url)
    if (url.protocol !== 'https:' || url.username || url.password
      || (url.hostname !== 'hse.ru' && !url.hostname.endsWith('.hse.ru'))) return false
  } catch {
    return false
  }
  if (value.kind === 'event') return typeof value.date === 'string' && typeof value.dateTime === 'string' && typeof value.location === 'string'
  return value.kind === 'course' && ['elective', 'program', 'catalog'].includes(String(value.courseType))
    && typeof value.typeLabel === 'string' && typeof value.campus === 'string' && typeof value.otherProgram === 'boolean'
    && (value.term === undefined || typeof value.term === 'string')
    && (value.programme === undefined || typeof value.programme === 'string')
    && (value.contactHours === undefined || typeof value.contactHours === 'number')
}

export function readActivityReply(value: unknown): ActivityReply | null {
  if (!isRecord(value) || !Array.isArray(value.sources) || value.sources.length > sourcesLimit
    || !value.sources.every(isOfficialCandidate)) return null
  const sources = value.sources
  const ids = sources.map(source => source.id)
  if (new Set(ids).size !== ids.length) return null
  const reply = readActivityModelReply(value, ids)
  return reply && reply.results.length === ids.length ? { ...reply, sources } : null
}

export function followUpQuery(question: string, previousQuestions: string[], previousSourceIds: string[]): ActivityQuery {
  return {
    question, previousQuestions: previousQuestions.slice(-historyLimit), previousSourceIds: previousSourceIds.slice(0, sourcesLimit),
  }
}
