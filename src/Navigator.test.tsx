import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App.tsx'
import { retrieveActivityCandidates } from './activitySearch.ts'
import { campaignCourses, loadNavigatorCourses, navigatorStorageKey } from './studentNavigator.ts'
import { renderWithChakra } from './test/render.tsx'

const button = (name: string) => screen.getByRole('button', { name })
const link = (name: string) => screen.getByRole('link', { name })
const feedEvents = () => within(screen.getByRole('region', { name: 'События ВШЭ' }))
type User = ReturnType<typeof userEvent.setup>

async function skipIntro(user: User) {
  await user.click(button('Войти через LMS'))
  expect(screen.getByRole('heading', { name: 'Расскажи о себе' })).toBeVisible()
  await user.click(button('Пропустить'))
  expect(screen.getByRole('heading', { name: 'Какие у тебя карьерные цели?' })).toBeVisible()
  await user.click(button('Пропустить'))
  expect(screen.getByRole('heading', { name: 'Твоя лента' })).toBeVisible()
}

async function activityResponse(question: string, answer: string, ids: string[] = []) {
  const sources = retrieveActivityCandidates(question, await loadNavigatorCourses()).filter(source => ids.includes(source.id))
  return Response.json({
    answer, sources, results: sources.map(source => ({ id: source.id, rationale: 'Поможет выбрать тему для практики.' })),
  })
}

class MockRecognition {
  static latest: MockRecognition
  lang = ''
  onresult: ((event: { resultIndex: number; results: { transcript: string }[][] }) => void) | null = null
  onend: (() => void) | null = null
  onerror: ((event: { error: string }) => void) | null = null
  start() { MockRecognition.latest = this }
  stop() { this.onend?.() }
  abort = vi.fn()
}

beforeEach(() => {
  localStorage.clear()
  window.history.replaceState(null, '', '/')
})
afterEach(() => vi.unstubAllGlobals())

test('пропускает два отдельных шага и после перезагрузки открывает ленту событий', async () => {
  const user = userEvent.setup()
  const initial = renderWithChakra(<App />)
  await skipIntro(user)
  initial.unmount()
  renderWithChakra(<App />)
  expect(screen.getByRole('heading', { name: 'Твоя лента' })).toBeVisible()
  const event = within(screen.getByRole('article', { name: /Искусство управления рисками/ }))
  expect(event.getByRole('link', { name: 'Анонс ВШЭ' })).toHaveAttribute('href', 'https://extra.hse.ru/announcements/1221085874.html')
  expect(screen.queryByText('Продуктовый спринт')).not.toBeInTheDocument()
})

test('подбирает события и курсы для стартового профиля и объясняет их пользу', async () => {
  const user = userEvent.setup()
  renderWithChakra(<App />)
  await skipIntro(user)

  const events = feedEvents().getAllByRole('article')
  expect(events[0]).toHaveAccessibleName('V Всероссийский форум технологического предпринимательства')
  expect(events[1]).toHaveAccessibleName(/Искусство управления рисками/)
  const forum = within(events[0])
  expect(forum.getByRole('heading', { name: 'Почему полезно', level: 4 })).toBeVisible()
  expect(forum.getByText(/формулировать проблему пользователя/i)).toBeVisible()
  expect(forum.getByRole('link', { name: 'Анонс ВШЭ' })).toHaveAttribute('href', 'https://extra.hse.ru/announcements/1221726587.html')
  for (const event of events) expect(within(event).getByRole('heading', { name: 'Почему полезно', level: 4 })).toBeVisible()
  const equity = within(screen.getByRole('article', { name: 'Карьера в Equity Research' }))
  expect(equity.getByRole('heading', { name: 'Что подучить', level: 4 })).toBeVisible()
  expect(equity.getByText(/выручка, прибыль и денежный поток/)).toBeVisible()
  const folklore = within(screen.getByRole('article', { name: 'Лекция «Фольклор Таиланда»' }))
  expect(folklore.queryByRole('heading', { name: 'Что подучить' })).not.toBeInTheDocument()

  const campaign = within(screen.getByRole('region', { name: 'Выбор факультативов' }))
  const carousel = within(campaign.getByRole('region', { name: 'Рекомендации факультативов' }))
  const recommendation = within(await carousel.findByRole('article', {
    name: 'Разработка ИИ-агентов с Python: архитектура и реализация',
  }))
  expect(recommendation.getByText('Почему полезно')).toBeVisible()
  expect(recommendation.getByRole('link', { name: 'На сайте ВШЭ' })).toHaveAttribute('href', 'https://www.hse.ru/edu/courses/1189299825')
  expect(recommendation.queryByRole('button', { name: 'Пропустить курс' })).not.toBeInTheDocument()
  const electives = await campaign.findAllByRole('button', { name: /^Сохранить курс/ })
  expect(electives.map(elective => elective.getAttribute('aria-label'))).toEqual([
    'Сохранить курс «Разработка ИИ-агентов с Python: архитектура и реализация»',
    'Сохранить курс «Анализ данных и инфографика в корпоративных системах управления»',
  ])
  await user.click(link('Открыть каталог'))
  const [agentCourse, productCourse] = await screen.findAllByRole('article')
  expect(agentCourse).toHaveAccessibleName('Разработка ИИ-агентов с Python: архитектура и реализация')
  expect(within(agentCourse).getByText(/как устроен ИИ-агент на Python/i)).toBeVisible()
  expect(productCourse).toHaveAccessibleName('Управление продуктом и продуктовая аналитика')
})

test('свои темы влияют на ленту сильнее стартового профиля', async () => {
  const user = userEvent.setup()
  renderWithChakra(<App />)
  await skipIntro(user)
  await user.click(link('Профиль'))
  expect(screen.getByText('Стартовый профиль')).toBeVisible()
  expect(screen.getByRole('textbox', { name: 'О себе' })).toHaveValue(
    'Учусь на 2-м курсе «Бизнес-информатики» в ВШЭ. Учился в Лицее НИУ ВШЭ на математико-экономическом направлении. Поступил по олимпиаде по экономике.',
  )
  const starterGoals = screen.getByRole('textbox', { name: 'Карьерные цели' })
  expect(starterGoals).toHaveValue('Хочу развиваться в продуктовом ML и рассматриваю работу в Яндексе.')
  await user.clear(starterGoals)
  await user.type(starterGoals, 'Хочу изучать литературу и языки')
  await user.click(button('Сохранить профиль'))
  expect(screen.queryByText('Стартовый профиль')).not.toBeInTheDocument()
  await user.click(link('Лента'))
  expect(feedEvents().getAllByRole('article')[0]).toHaveAccessibleName('Лекция «Фольклор Таиланда»')

  await user.click(link('Профиль'))
  const goals = screen.getByRole('textbox', { name: 'Карьерные цели' })
  await user.clear(goals)
  await user.type(goals, 'Хочу изучать ML')
  await user.click(button('Сохранить профиль'))
  await user.click(link('Курсы'))
  expect((await screen.findAllByRole('article'))[0])
    .toHaveAccessibleName('Разработка ИИ-агентов с Python: архитектура и реализация')
})

test('сохраняет свой интерес без подмены стартовым профилем, если не распознаёт тему', async () => {
  const user = userEvent.setup()
  renderWithChakra(<App />)
  await skipIntro(user)
  await user.click(link('Профиль'))
  const about = screen.getByRole('textbox', { name: 'О себе' })
  await user.clear(about)
  await user.type(about, 'Собираю модели кораблей')
  await user.click(button('Сохранить профиль'))
  expect(about).toHaveValue('Собираю модели кораблей')
  expect(screen.queryByText(/Стартовый профиль/)).not.toBeInTheDocument()
  await user.click(link('Лента'))
  expect(feedEvents().getAllByRole('article')[0]).toHaveAccessibleName('Карьера в Equity Research')
  expect(screen.queryByText(/По твоим интересам/)).not.toBeInTheDocument()
})

test('сохраняет прежний текст профиля и осознанно очищенные поля', async () => {
  window.history.replaceState(null, '', '/#/profile')
  localStorage.setItem(navigatorStorageKey, JSON.stringify({ stage: 'ready', about: 'Изучаю историю искусства', goals: '' }))
  const user = userEvent.setup()
  const initial = renderWithChakra(<App />)
  const about = () => screen.getByRole('textbox', { name: 'О себе' })
  const goals = () => screen.getByRole('textbox', { name: 'Карьерные цели' })
  expect(about()).toHaveValue('Изучаю историю искусства')
  expect(goals()).toHaveValue('')
  await user.clear(about())
  await user.click(button('Сохранить профиль'))
  initial.unmount()
  renderWithChakra(<App />)
  expect(about()).toHaveValue('')
  expect(goals()).toHaveValue('')
})

test('ставит Венчурный капитал выше других бизнес-курсов при соответствующей цели', async () => {
  const user = userEvent.setup()
  renderWithChakra(<App />)
  await user.click(button('Войти через LMS'))
  await user.click(button('Пропустить'))
  await user.type(screen.getByRole('textbox', { name: 'Карьерные цели' }), 'Хочу понять венчурный капитал')
  await user.click(button('Продолжить'))
  await user.click(link('Открыть каталог'))
  const [first] = await screen.findAllByRole('article')
  expect(first).toHaveAccessibleName('Венчурный капитал')
  expect(within(first).getByText('По твоим интересам · Бизнес и управление')).toBeVisible()
})

test('поднимает курс с точным совпадением названия без отдельного правила темы', async () => {
  const user = userEvent.setup()
  renderWithChakra(<App />)
  await user.click(button('Войти через LMS'))
  await user.click(button('Пропустить'))
  await user.type(screen.getByRole('textbox', { name: 'Карьерные цели' }), 'Хочу изучать операционные системы')
  await user.click(button('Продолжить'))
  await user.click(link('Открыть каталог'))
  const [first] = await screen.findAllByRole('article')
  expect(first).toHaveAccessibleName('Архитектура компьютера и операционные системы')
  expect(within(first).getByRole('link', { name: 'На сайте ВШЭ' }))
    .toHaveAttribute('href', 'https://www.hse.ru/edu/courses/1163531392')
})

test('добавляет распознанную речь к ручному вводу и использует интерес в ленте', async () => {
  vi.stubGlobal('SpeechRecognition', MockRecognition)
  const user = userEvent.setup()
  renderWithChakra(<App />)
  await user.click(button('Войти через LMS'))
  const about = screen.getByRole('textbox', { name: 'О себе' })
  await user.type(about, 'Интересуюсь')
  await user.click(button('Продиктовать «О себе»'))
  expect(MockRecognition.latest.lang).toBe('ru-RU')
  act(() => {
    MockRecognition.latest.onresult?.({ resultIndex: 0, results: [[{ transcript: ' аналитикой ' }]] })
    MockRecognition.latest.onend?.()
  })
  expect(about).toHaveValue('Интересуюсь аналитикой')
  expect(screen.getByRole('status')).toHaveTextContent('Диктовка завершена')
  await user.click(button('Продолжить'))
  await user.click(button('Пропустить'))
  const event = within(screen.getByRole('article', { name: 'Карьера в Equity Research' }))
  expect(event.getByText('По твоим интересам · Данные и математика')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Фильтр событий' })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Календарь ВШЭ' })).not.toBeInTheDocument()
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(await activityResponse(
    'Искусство управления рисками.', 'Можно начать с открытой дискуссии ВШЭ.', ['1221085874'],
  )))
  const search = screen.getByRole('textbox', { name: 'Спросить об активностях' })
  await user.click(button('Продиктовать «Спросить об активностях»'))
  act(() => {
    MockRecognition.latest.onresult?.({ resultIndex: 0, results: [[{ transcript: 'Искусство управления рисками.' }]] })
    MockRecognition.latest.onend?.()
  })
  expect(search).toHaveValue('Искусство управления рисками.')
  await user.type(search, '{Enter}')
  const results = within(await screen.findByRole('dialog', { name: 'Результаты поиска' }))
  expect(results.getByRole('heading', { name: /Искусство управления рисками/ })).toBeVisible()
})

test('при отказе микрофона и без Speech API позволяет сохранить введённый вручную профиль', async () => {
  vi.stubGlobal('SpeechRecognition', undefined)
  vi.stubGlobal('webkitSpeechRecognition', MockRecognition)
  const user = userEvent.setup()
  renderWithChakra(<App />)
  await skipIntro(user)
  await user.click(link('Профиль'))
  await screen.findByRole('heading', { name: 'Твой профиль' })
  const about = screen.getByRole('textbox', { name: 'О себе' })
  await user.clear(about)
  await user.type(about, 'Готовлю презентации')
  await user.click(button('Продиктовать «О себе»'))
  act(() => {
    MockRecognition.latest.onerror?.({ error: 'not-allowed' })
    MockRecognition.latest.onend?.()
  })
  expect(screen.getByText(/Доступ к микрофону закрыт/)).toBeVisible()
  expect(about).toHaveValue('Готовлю презентации')
  vi.stubGlobal('webkitSpeechRecognition', undefined)
  await user.click(button('Продиктовать «Карьерные цели»'))
  expect(screen.getByText(/Диктовка недоступна в этом браузере/)).toBeVisible()
  const goals = screen.getByRole('textbox', { name: 'Карьерные цели' })
  await user.clear(goals)
  await user.type(goals, 'Хочу работать в продукте')
  await user.click(button('Сохранить профиль'))
  expect(screen.getByText('Профиль сохранён.')).toBeVisible()
  await user.click(link('Курсы'))
  await user.type(await screen.findByRole('searchbox', { name: 'Поиск курсов' }), 'венчурный капитал')
  const course = within(await screen.findByRole('article', { name: 'Венчурный капитал' }))
  expect(course.getByText('По твоим интересам · Бизнес и управление')).toBeVisible()
})

test('сохраняет курс, план и посещение между открытиями', async () => {
  const user = userEvent.setup()
  localStorage.setItem(navigatorStorageKey, JSON.stringify({ stage: 'ready', events: { '1221085874': 'visited' } }))
  const initial = renderWithChakra(<App />)
  const title = 'Анализ данных и инфографика в корпоративных системах управления'
  const riskName = 'Искусство управления рисками: наука против неопределенности'
  const festivalName = 'Фестиваль студенческого творчества MEDIAJAM 4ever'
  await user.click(await screen.findByRole('button', { name: `Сохранить курс «${title}»` }))
  expect(link('График выбора дисциплин')).toHaveAttribute('href', 'https://electives.hse.ru/OF_GI')
  expect(screen.getByText(/14 декабря 10:50.*15 и 18 декабря/)).toBeVisible()
  expect(screen.queryByRole('article', { name: riskName })).not.toBeInTheDocument()
  const festival = within(screen.getByRole('article', { name: festivalName }))
  await user.click(festival.getByRole('button', { name: 'Планирую' }))
  expect(festival.getByText('В твоих планах')).toBeVisible()
  expect(festival.queryByRole('button', { name: 'Отметить как посещённое' })).not.toBeInTheDocument()
  await user.click(festival.getByRole('button', { name: 'Убрать из планов' }))
  expect(festival.queryByText('В твоих планах')).not.toBeInTheDocument()
  await user.click(festival.getByRole('button', { name: 'Планирую' }))
  await user.click(link('Открыть каталог'))
  const chart = within(await screen.findByRole('article', { name: title }))
  expect(chart.getByRole('button', { name: 'Сохранён' })).toHaveAttribute('aria-pressed', 'true')
  expect(chart.getByText('Екатерина Николаевна Прокофьева')).toBeVisible()
  expect(chart.getByText('100 контактных ч')).toBeVisible()
  expect(chart.getByRole('link', { name: 'На сайте ВШЭ' })).toHaveAttribute('href', 'https://www.hse.ru/edu/courses/1189299392')
  await user.click(chart.getByRole('button', { name: 'Пропустить курс' }))
  expect(chart.getByRole('button', { name: 'Пропущен' })).toHaveAttribute('aria-pressed', 'true')
  await user.click(link('Профиль'))
  await screen.findByRole('heading', { name: 'Твой профиль' })
  initial.unmount()
  renderWithChakra(<App />)
  const history = within(screen.getByRole('region', { name: 'История событий' }))
  expect(history.getByText(riskName)).toBeVisible()
  expect(history.getByText(festivalName)).toBeVisible()
  await user.click(link('Курсы'))
  const savedCourse = within(await screen.findByRole('article', { name: title }))
  expect(savedCourse.getByRole('button', { name: 'Пропущен' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getAllByRole('article')).toHaveLength(8)
  await user.click(button('Показать ещё'))
  expect(screen.getAllByRole('article')).toHaveLength(16)
})

test('ждёт ИИ, останавливает диктовку и даёт повторить запрос при сбое', async () => {
  let failRequest: (reason: Error) => void = () => {}
  const question = 'Куда сходить про консалтинг?'
  const request = vi.fn().mockImplementationOnce(() => new Promise((_resolve, reject) => { failRequest = reject }))
  request.mockResolvedValueOnce(await activityResponse(question, 'Можно послушать дискуссию о старте в консалтинге.', ['1221086143']))
  const missing = 'Китайская каллиграфия'
  request.mockResolvedValueOnce(await activityResponse(missing, 'Тебе интереснее практика письма или история?'))
  vi.stubGlobal('fetch', request)
  vi.stubGlobal('SpeechRecognition', MockRecognition)
  const user = userEvent.setup()
  renderWithChakra(<App />)
  await skipIntro(user)
  const search = () => screen.getByRole('textbox', { name: 'Спросить об активностях' })
  expect(screen.queryByRole('button', { name: 'Найти активности' })).not.toBeInTheDocument()
  expect(search()).toHaveAttribute('enterkeyhint', 'search')
  await user.click(button('Продиктовать «Спросить об активностях»'))
  await user.type(search(), question + '{Enter}')
  expect(await screen.findByRole('status', { name: 'Ищем события и курсы' })).toBeVisible()
  expect(screen.queryByRole('textbox', { name: 'Спросить об активностях' })).not.toBeInTheDocument()
  expect(MockRecognition.latest.abort).toHaveBeenCalledOnce()
  failRequest(new Error('offline'))
  const dialog = within(await screen.findByRole('dialog', { name: 'Результаты поиска' }))
  expect(dialog.getByRole('alert')).toHaveTextContent('ИИ сейчас не отвечает')
  expect(dialog.queryByRole('link', { name: 'Анонс ВШЭ' })).not.toBeInTheDocument()
  await user.click(dialog.getByRole('button', { name: 'Повторить запрос' }))
  expect(await dialog.findByRole('link', { name: 'Анонс ВШЭ' }))
    .toHaveAttribute('href', 'https://extra.hse.ru/announcements/1221086143.html')
  await user.keyboard('{Escape}')
  expect(await screen.findByRole('region', { name: 'Поиск по активностям' })).toHaveFocus()
  await user.clear(search())
  await user.type(search(), missing + '{Enter}')
  expect(await screen.findByText('Тебе интереснее практика письма или история?')).toBeVisible()
  expect(request).toHaveBeenCalledTimes(3)
  expect(request).toHaveBeenNthCalledWith(3, '/api/activity-search', expect.objectContaining({ body: JSON.stringify({ question: missing }) }))
})

test('показывает события и курсы ИИ и продолжает разговор на этом экране', async () => {
  const question = 'События и курсы про консалтинг и инфографику'
  const followUp = 'А какой из этих поможет сделать дашборд?'
  const courseId = '1189299392'
  const eventId = '1221086143'
  const request = vi.fn().mockResolvedValueOnce(await activityResponse(question, 'Выбери между встречей и курсом.', [eventId, courseId]))
    .mockResolvedValueOnce(await activityResponse(question, 'Для практики с данными подойдёт курс по инфографике.', [courseId]))
    .mockResolvedValueOnce(await activityResponse('Курс по продуктовой аналитике', 'Открой программу курса.', ['1189260444']))
  vi.stubGlobal('fetch', request)
  const user = userEvent.setup()
  renderWithChakra(<App />)
  await skipIntro(user)
  await user.type(screen.getByRole('textbox', { name: 'Спросить об активностях' }), question + '{Enter}')
  const dialog = within(await screen.findByRole('dialog', { name: 'Результаты поиска' }))
  expect(dialog.getByText('Выбери между встречей и курсом.')).toBeVisible()
  expect(dialog.getByRole('link', { name: 'Курс на сайте ВШЭ' })).toHaveAttribute('href', 'https://www.hse.ru/edu/courses/1189299392')
  expect(dialog.getByRole('link', { name: 'Анонс ВШЭ' })).toHaveAttribute('href', 'https://extra.hse.ru/announcements/1221086143.html')
  await user.type(dialog.getByRole('textbox', { name: 'Уточнить поиск' }), followUp + '{Enter}')
  expect(await dialog.findByText('Для практики с данными подойдёт курс по инфографике.')).toBeVisible()
  expect(dialog.getByText(followUp)).toBeVisible()
  expect(dialog.getByText(question)).toBeVisible()
  expect(JSON.parse(request.mock.calls[1][1].body)).toEqual({ question: followUp, previousQuestions: [question], previousSourceIds: [eventId, courseId] })
  await user.click(dialog.getByRole('button', { name: 'Закрыть результаты' }))
  expect(await screen.findByRole('region', { name: 'Поиск по активностям' })).toHaveFocus()

  const search = screen.getByRole('textbox', { name: 'Спросить об активностях' })
  await user.clear(search)
  await user.type(search, 'Курс по продуктовой аналитике{Enter}')
  const course = within(await screen.findByRole('dialog', { name: 'Результаты поиска' }))
  expect(course.queryByText(/вольнослушателем/)).not.toBeInTheDocument()
  const notice = course.getByRole('button', { name: 'Условия посещения курса другой ОП' })
  await user.click(notice)
  expect(notice).toHaveAttribute('aria-expanded', 'true')
  expect(course.getByText('Уточни возможность посещения вольнослушателем или согласуй с руководителем своей ОП')).toBeInTheDocument()
  expect(course.getByRole('link', { name: 'Курс на сайте ВШЭ' })).toHaveAttribute('href', 'https://www.hse.ru/edu/courses/1189260444')
  expect(course.queryByRole('link', { name: 'Анонс ВШЭ' })).not.toBeInTheDocument()
  await user.keyboard('{Escape}')
  expect(screen.getByRole('dialog', { name: 'Результаты поиска' })).toBeVisible()
})

test('отделяет курсы других ОП от факультативов в каталоге и в кампании', async () => {
  const user = userEvent.setup()
  renderWithChakra(<App />)
  await skipIntro(user)
  await user.click(link('Открыть каталог'))
  expect(await screen.findByRole('heading', { name: 'Курсы ВШЭ' })).toBeVisible()
  const types = within(screen.getByRole('group', { name: 'Тип курса' }))
  const electives = types.getByRole('button', { name: 'Факультативы' })
  const programs = types.getByRole('button', { name: 'Другие ОП' })
  const condition = 'Уточни возможность посещения вольнослушателем или согласуй с руководителем своей ОП'
  expect(types.getByRole('button', { name: 'Все' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.queryByText(condition)).not.toBeInTheDocument()
  const elective = await screen.findByRole('article', { name: /Анализ данных и инфографика в корпоративных системах управления/ })
  expect(elective).toBeVisible()
  await user.click(programs)
  expect(elective).not.toBeInTheDocument()
  const program = within(screen.getByRole('article', { name: 'Управление продуктом и продуктовая аналитика' }))
  const notice = program.getByRole('button', { name: 'Условия посещения курса другой ОП' })
  notice.focus()
  await user.keyboard('{Enter}')
  expect(notice).toHaveAttribute('aria-expanded', 'true')
  expect(program.getByText(condition)).toBeInTheDocument()
  await user.keyboard('{Escape}')
  expect(notice).toHaveAttribute('aria-expanded', 'false')
  expect(program.getByRole('link', { name: 'ОП «Управление бизнесом»' })).toHaveAttribute('href', 'https://www.hse.ru/ba/bba/')
  expect(program.getByRole('link', { name: 'На сайте ВШЭ' })).toHaveAttribute('href', 'https://www.hse.ru/edu/courses/1189260444')
  await user.click(program.getByRole('button', { name: 'Сохранить курс' }))
  expect(program.getByRole('button', { name: 'Сохранён' })).toHaveAttribute('aria-pressed', 'true')
  await user.click(electives)
  expect(screen.queryByText(condition)).not.toBeInTheDocument()
  await user.click(programs)
  await user.type(screen.getByRole('searchbox', { name: 'Поиск курсов' }), 'управление бизнесом')
  const savedProgram = within(screen.getByRole('article', { name: 'Управление продуктом и продуктовая аналитика' }))
  expect(savedProgram.getByRole('button', { name: 'Сохранён' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.queryByRole('article', { name: 'Переговорный процесс и коммуникативные технологии' })).not.toBeInTheDocument()
})

test('кампания не предлагает курс другой ОП даже из третьего модуля', async () => {
  const choice = (await loadNavigatorCourses()).filter(course => ['1189260444', '1189299392'].includes(course.id))
  expect(choice).toHaveLength(2)
  expect(campaignCourses(choice, { stage: 'ready', about: 'Продуктовая аналитика', goals: '', events: {}, courses: {} })
    .map(course => course.id)).toEqual(['1189299392'])
})


test('переключает экраны через подписанные иконки и возвращает фокус в ленту', async () => {
  const user = userEvent.setup()
  renderWithChakra(<App />)
  await skipIntro(user)
  const nav = () => within(screen.getByRole('navigation', { name: 'Разделы' }))
  const profile = nav().getByRole('link', { name: 'Профиль' })
  expect(nav().getAllByRole('link')).toHaveLength(2)
  expect(profile).not.toHaveTextContent('Профиль')
  expect(nav().getByRole('link', { name: 'Курсы' })).not.toHaveTextContent('Курсы')
  await user.click(profile)
  expect(await screen.findByRole('heading', { name: 'Твой профиль' })).toHaveFocus()
  await user.click(nav().getByRole('link', { name: 'Курсы' }))
  expect(await screen.findByRole('heading', { name: 'Курсы ВШЭ' })).toHaveFocus()
  await user.click(nav().getByRole('link', { name: 'Лента' }))
  expect(await screen.findByRole('heading', { name: 'Твоя лента' })).toHaveFocus()
})
