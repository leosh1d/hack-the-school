import { expect, test, vi } from 'vitest'
import { retrieveActivities, retrieveActivityCandidates } from '../src/activitySearch.ts'
import { loadNavigatorCourses } from '../src/studentNavigator.ts'
import { answerActivityQuestion } from './activitySearch.ts'

const question = 'Что есть про консалтинг?'
const selectedId = '1221086143'

function modelResponse(sourceId: string, rationale = 'Встреча о первых шагах в консалтинге.') {
  return Response.json({
    output: [{ type: 'message', content: [{
      type: 'output_text',
      text: JSON.stringify({ answer: 'Вот подходящий вариант.', results: [{ id: sourceId, rationale }] }),
    }] }],
  })
}

test('для Luna задаёт низкое усилие рассуждения', async () => {
  const request = vi.fn<typeof fetch>().mockResolvedValue(modelResponse(selectedId))
  const answer = await answerActivityQuestion({ question }, { apiKey: 'mock-key', request })

  expect(answer?.answer).toBe('Вот подходящий вариант.')
  expect(JSON.parse(request.mock.calls[0][1]?.body as string)).toMatchObject({
    model: 'gpt-6-luna',
    reasoning: { effort: 'low' },
    store: false,
  })
})

test('генерирует ответ с допустимым источником и передаёт модели только вопрос и найденные анонсы', async () => {
  const request = vi.fn<typeof fetch>().mockResolvedValue(modelResponse(selectedId))
  const answer = await answerActivityQuestion({ question }, { apiKey: 'mock-key', model: 'test-model', request })

  expect(answer).toMatchObject({
    answer: 'Вот подходящий вариант.', results: [{ id: selectedId, rationale: 'Встреча о первых шагах в консалтинге.' }],
    sources: [{ id: selectedId, url: 'https://extra.hse.ru/announcements/1221086143.html' }],
  })
  const [url, options] = request.mock.calls[0]
  expect(url).toBe('https://api.openai.com/v1/responses')
  expect(options?.signal).toBeDefined()
  const body = JSON.parse(options?.body as string)
  expect(body).toMatchObject({ model: 'test-model', store: false })
  expect(body).not.toHaveProperty('reasoning')
  const input = JSON.parse(body.input)
  expect(input).toEqual({
    question,
    previousQuestions: [],
    candidates: [expect.objectContaining({ id: selectedId, kind: 'event', location: expect.stringContaining('Покровский') })],
  })
  expect(body.text.format.schema.properties.results.items.properties.id.enum).toEqual([selectedId])
})

test('отклоняет обещания записи и неподтверждённые даты', async () => {
  const request = vi.fn<typeof fetch>().mockResolvedValue(modelResponse(selectedId, 'Запись открыта. Приходи к 17:00.'))
  expect(await answerActivityQuestion({ question }, { apiKey: 'mock-key', request })).toBeNull()
  request.mockRejectedValue(new Error('timeout'))
  expect(await answerActivityQuestion({ question }, { apiKey: 'mock-key', request })).toBeNull()
})

test('находит курсы в естественном русском запросе и умеет смешивать их с событиями', async () => {
  const courses = await loadNavigatorCourses()
  const courseOnly = retrieveActivityCandidates('Какой курс выбрать по продуктовой аналитике?', courses)
  expect(courseOnly[0].id).toBe('1189260444')
  const naturalGoal = retrieveActivityCandidates('Хочу изучать продуктовую аналитику — какие есть курсы?', courses)
  expect(naturalGoal[0].id).toBe('1189260444')
  for (const question of ['Факультатив по ML', 'Посоветуй факультатив по ML', 'Порекомендуй факультатив по ML']) {
    const foundations = retrieveActivityCandidates(question, courses)
    expect(foundations[0].id).toBe('1189299671')
  }
  const mixed = retrieveActivityCandidates('События и курсы про консалтинг и инфографику', courses)
  expect(mixed.map(result => result.id)).toEqual(expect.arrayContaining([selectedId, '1189299392']))
  const dated = retrieveActivityCandidates('Какие события 8 декабря 2026?', courses)
  expect(dated.map(result => result.id)).toEqual(['1221726587'])
})

test('валидирует результат ИИ по идентификатору официального курса', async () => {
  const id = '1189260444'
  const request = vi.fn<typeof fetch>().mockResolvedValue(modelResponse(id))
  expect(await answerActivityQuestion({ question: 'Курс по продуктовой аналитике' }, { apiKey: 'mock-key', request }))
    .toMatchObject({ results: [{ id }], sources: [{ id }] })
  const body = JSON.parse(request.mock.calls[0][1]?.body as string)
  expect(JSON.parse(body.input).candidates[0]).toMatchObject({ kind: 'course', id })
})

test('понимает запросы об интересах и курсы других образовательных программ', async () => {
  const courses = await loadNavigatorCourses()
  for (const [question, expected] of [
    ['Хочу разобраться в венчурном капитале', '1189299498'],
    ['Хочу разобраться в продуктовой аналитике', '1189260444'],
    ['Хочу освоить Python', '1189299825'],
  ]) {
    expect(retrieveActivityCandidates(question, courses)).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: expected, kind: 'course' }),
    ]))
  }
  for (const question of ['Какие курсы других ОП есть?', 'Курсы других образовательных программ']) {
    const results = retrieveActivityCandidates(question, courses)
    expect(results).toHaveLength(4)
    expect(results.every(item => item.kind === 'course' && item.courseType === 'program')).toBe(true)
  }
  expect(retrieveActivityCandidates('Хочу разобраться в китайской каллиграфии', courses)).toEqual([])
})

test('понимает «завтра» и текущую неделю по московскому времени', () => {
  const now = new Date('2026-11-29T21:30:00Z')
  expect(retrieveActivities('Что есть завтра?', now).map(event => event.id)).toEqual(['1221085874', '1221726355'])
  const week = retrieveActivities('Какие события на этой неделе?', now)
  expect(week).toHaveLength(4)
  expect(week.every(event => event.dateTime.slice(0, 10) <= '2026-12-06')).toBe(true)
  expect(retrieveActivities('Какие события намечаются завтра?', now).map(event => event.id)).toEqual(['1221085874', '1221726355'])
  for (const question of ['Какие события 8 декабря?', 'Какие события 8 декабря 2026?', 'Какие события (8 декабря)?']) {
    expect(retrieveActivities(question, now).map(event => event.id)).toEqual(['1221726587'])
  }
})
