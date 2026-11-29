import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App.tsx'
import { renderWithChakra } from './test/render.tsx'

const button = (name: string) => screen.getByRole('button', { name })
const link = (name: string) => screen.getByRole('link', { name })
type User = ReturnType<typeof userEvent.setup>

async function skipIntro(user: User) {
  await user.click(button('Войти через LMS'))
  expect(screen.getByRole('heading', { name: 'Расскажи о себе' })).toBeVisible()
  await user.click(button('Пропустить'))
  expect(screen.getByRole('heading', { name: 'Какие у тебя карьерные цели?' })).toBeVisible()
  await user.click(button('Пропустить'))
  expect(screen.getByRole('heading', { name: 'Твоя лента' })).toBeVisible()
}

class MockRecognition {
  static latest: MockRecognition
  lang = ''
  onresult: ((event: { resultIndex: number; results: { transcript: string }[][] }) => void) | null = null
  onend: (() => void) | null = null
  onerror: ((event: { error: string }) => void) | null = null
  start() { MockRecognition.latest = this }
  stop() { this.onend?.() }
  abort() {}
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
  expect(screen.getByRole('heading', { name: 'Предстоящие события' })).toBeVisible()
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
  const event = within(screen.getByRole('article', { name: 'Клуб визуализации данных' }))
  expect(event.getByText(/По интересу к данным и аналитике/)).toBeVisible()
  const search = screen.getByRole('searchbox', { name: 'Поиск событий' })
  await user.click(button('Продиктовать «Поиск событий»'))
  act(() => {
    MockRecognition.latest.onresult?.({ resultIndex: 0, results: [[{ transcript: 'Продуктовый спринт.' }]] })
    MockRecognition.latest.onend?.()
  })
  expect(search).toHaveValue('Продуктовый спринт.')
  expect(screen.getAllByRole('article')).toHaveLength(1)
  expect(screen.getByRole('article', { name: 'Продуктовый спринт' })).toBeVisible()
  await user.clear(search)
  await user.type(search, 'микрофон')
  expect(screen.getAllByRole('article')).toHaveLength(1)
  expect(screen.getByRole('article', { name: 'Вечер публичных выступлений' })).toBeVisible()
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
  await user.type(screen.getByRole('textbox', { name: 'Карьерные цели' }), 'Хочу работать в продукте')
  await user.click(button('Сохранить профиль'))
  expect(screen.getByText('Профиль сохранён.')).toBeVisible()
  await user.click(link('Курсы'))
  const course = within(await screen.findByRole('article', { name: 'Продуктовые исследования' }))
  expect(course.getByText(/По интересу к продуктовым исследованиям/)).toBeVisible()
})

test('сохраняет отметки курсов, запись и завершение события между открытиями', async () => {
  const user = userEvent.setup()
  const initial = renderWithChakra(<App />)
  await skipIntro(user)
  await user.click(button('Сохранить курс «Инфографика и работа с данными»'))
  const sprint = within(screen.getByRole('article', { name: 'Продуктовый спринт' }))
  await user.click(sprint.getByRole('button', { name: 'Записаться' }))
  expect(sprint.getByText('Демозапись активна')).toBeVisible()
  await user.click(sprint.getByRole('button', { name: 'Отменить запись' }))
  await user.click(sprint.getByRole('button', { name: 'Записаться' }))
  await user.click(sprint.getByRole('button', { name: 'Отметить как пройденное' }))
  expect(screen.queryByRole('article', { name: 'Продуктовый спринт' })).not.toBeInTheDocument()
  const stage = within(screen.getByRole('article', { name: 'Вечер публичных выступлений' }))
  await user.click(stage.getByRole('button', { name: 'Записаться' }))
  await user.click(link('Открыть каталог'))
  const chart = within(await screen.findByRole('article', { name: 'Инфографика и работа с данными' }))
  expect(chart.getByRole('button', { name: 'Сохранён' })).toHaveAttribute('aria-pressed', 'true')
  await user.click(chart.getByRole('button', { name: 'Пропустить курс' }))
  expect(chart.getByRole('button', { name: 'Пропущен' })).toHaveAttribute('aria-pressed', 'true')
  await user.click(link('Профиль'))
  await screen.findByRole('heading', { name: 'Твой профиль' })
  initial.unmount()
  renderWithChakra(<App />)
  const history = within(screen.getByRole('region', { name: 'История событий' }))
  expect(history.getByText('Продуктовый спринт')).toBeVisible()
  expect(history.getByText('Вечер публичных выступлений')).toBeVisible()
  await user.click(link('Курсы'))
  const savedCourse = within(await screen.findByRole('article', { name: 'Инфографика и работа с данными' }))
  expect(savedCourse.getByRole('button', { name: 'Пропущен' })).toHaveAttribute('aria-pressed', 'true')
  await user.click(link('Официальный каталог ВШЭ'))
  expect(await screen.findByRole('heading', { name: 'Каталог ВШЭ', level: 1 })).toBeVisible()
  expect(button('Продиктовать «Запрос по каталогу»')).toBeVisible()
  const catalogSearch = screen.getByRole('searchbox', { name: 'Запрос по каталогу' })
  await user.type(catalogSearch, 'анализ дан инфограф{Enter}')
  const actualCourse = within(await screen.findByRole('article', { name: 'Анализ данных и инфографика в корпоративных системах управления' }))
  expect(actualCourse.getByRole('link', { name: 'Открыть на сайте ВШЭ' }))
    .toHaveAttribute('href', 'https://www.hse.ru/edu/courses/1189299392')
})
