import { expect, test, vi } from 'vitest'
import { retrieveActivities } from '../src/activitySearch.ts'
import { answerActivityQuestion } from './activitySearch.ts'

const question = 'Что есть про консалтинг?'
const selectedId = '1221086143'

function modelResponse(sourceId: string) {
  return Response.json({
    output: [{ type: 'message', content: [{
      type: 'output_text',
      text: JSON.stringify({ paragraphs: [{ text: 'Встреча о первых шагах в консалтинге.', sourceIds: [sourceId] }] }),
    }] }],
  })
}

test('для Luna задаёт низкое усилие рассуждения', async () => {
  const request = vi.fn<typeof fetch>().mockResolvedValue(modelResponse(selectedId))
  const answer = await answerActivityQuestion(question, { apiKey: 'mock-key', request })

  expect(answer.mode).toBe('model')
  expect(JSON.parse(request.mock.calls[0][1]?.body as string)).toMatchObject({
    model: 'gpt-6-luna',
    reasoning: { effort: 'low' },
    store: false,
  })
})

test('генерирует ответ с допустимым источником и передаёт модели только вопрос и найденные анонсы', async () => {
  const request = vi.fn<typeof fetch>().mockResolvedValue(modelResponse(selectedId))
  const answer = await answerActivityQuestion(question, { apiKey: 'mock-key', model: 'test-model', request })

  expect(answer).toEqual({
    mode: 'model', paragraphs: [{ text: 'Встреча о первых шагах в консалтинге.', sourceIds: [selectedId] }],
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
    events: [expect.objectContaining({ id: selectedId, location: expect.stringContaining('Покровский') })],
  })
  expect(body.text.format.schema.properties.paragraphs.items.properties.sourceIds.items.enum).toEqual([selectedId])
})

test('возвращает локальные факты при неизвестной цитате, сбое модели и без ключа', async () => {
  const request = vi.fn<typeof fetch>().mockResolvedValue(modelResponse('unknown-source'))
  const local = await answerActivityQuestion(question, { request })
  expect(request).not.toHaveBeenCalled()
  expect(local).toMatchObject({ mode: 'local', paragraphs: [{ sourceIds: [selectedId] }] })
  expect(await answerActivityQuestion(question, { apiKey: 'mock-key', request })).toEqual(local)
  request.mockRejectedValue(new Error('timeout'))
  expect(await answerActivityQuestion(question, { apiKey: 'mock-key', request })).toEqual(local)
})

test('не вызывает модель, если поиск по анонсам пуст', async () => {
  const request = vi.fn<typeof fetch>()
  expect(await answerActivityQuestion('Китайская каллиграфия', { apiKey: 'mock-key', request }))
    .toEqual({ mode: 'local', paragraphs: [] })
  expect(request).not.toHaveBeenCalled()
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
