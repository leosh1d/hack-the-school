import { expect, test, vi } from 'vitest'
import { answerActivityQuestion } from './activitySearch.ts'

function modelReply(answer: string, ids: string[] = []) {
  return Response.json({
    output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify({
      answer, results: ids.map(id => ({ id, rationale: 'Помогает сравнить варианты по выбранной цели.' })),
    }) }] }],
  })
}

test('обращается к ИИ без лексических совпадений и принимает ответ для уточнения', async () => {
  const request = vi.fn<typeof fetch>().mockResolvedValue(modelReply('Какую сторону каллиграфии хочешь изучить?'))
  const reply = await answerActivityQuestion({ question: 'Китайская каллиграфия' }, { apiKey: 'mock-key', request })
  expect(reply).toEqual({ answer: 'Какую сторону каллиграфии хочешь изучить?', results: [], sources: [] })
  const input = JSON.parse(JSON.parse(request.mock.calls[0][1]?.body as string).input)
  expect(input.candidates).toEqual([])
})

test('уточнение использует известные предыдущие источники, а новая тема ищется заново', async () => {
  const firstId = '1189260444'
  const secondId = '1189299392'
  const eventId = '1221086143'
  const request = vi.fn<typeof fetch>().mockResolvedValue(modelReply('Сравни цели обучения.', [firstId]))
  const previousQuestions = ['Курс по продуктовой аналитике']
  const previousSourceIds = [firstId, secondId, '999999999999']
  const inputIds = () => {
    const input = JSON.parse(JSON.parse(request.mock.calls.at(-1)?.[1]?.body as string).input)
    expect(input.previousQuestions).toEqual(previousQuestions)
    return input.candidates.map((candidate: { id: string }) => candidate.id)
  }
  for (const question of ['А какой из этих лучше начать?', 'А второй подходит новичку?', 'Сколько часов у первого?', 'А что насчёт него?']) {
    const selected = question.includes('второй') ? secondId : firstId
    request.mockResolvedValue(modelReply('Сверь программу со своей целью.', [selected]))
    const answer = await answerActivityQuestion({ question, previousQuestions, previousSourceIds }, { apiKey: 'mock-key', request })
    expect(answer?.sources.map(source => source.id), question).toEqual([selected])
    expect(inputIds(), question).toEqual([firstId, secondId])
  }
  request.mockResolvedValue(modelReply('Это встреча о консалтинге.', [eventId]))
  expect(await answerActivityQuestion({ question: 'Куда сходить про консалтинг?', previousQuestions, previousSourceIds }, {
    apiKey: 'mock-key', request,
  })).toMatchObject({ sources: [{ id: eventId }] })
  expect(inputIds()).toEqual([eventId])
  request.mockResolvedValue(modelReply('Уточни, что хочешь узнать о Python.'))
  await answerActivityQuestion({ question: 'Как на втором курсе изучать Python?', previousQuestions, previousSourceIds }, {
    apiKey: 'mock-key', request,
  })
  expect(inputIds().filter((id: string) => previousSourceIds.includes(id))).toEqual([])
})

test('при недоступности модели и неверном источнике не выдаёт локальную подборку за ответ ИИ', async () => {
  const question = { question: 'Курс по продуктовой аналитике' }
  expect(await answerActivityQuestion(question, {})).toBeNull()
  const request = vi.fn<typeof fetch>().mockResolvedValue(modelReply('Пояснение.', ['999999999999']))
  expect(await answerActivityQuestion(question, { apiKey: 'mock-key', request })).toBeNull()
})
