import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true })
const heading = (page: Page, name: string) => page.getByRole('heading', { name, level: 1 })

async function capture(page: Page, name: string) {
  await page.mouse.move(0, 0)
  const screenshot = await page.screenshot({ animations: 'disabled', caret: 'hide', fullPage: true, scale: 'css' })
  expect(screenshot).toMatchSnapshot(name)
}

async function start(page: Page) {
  await page.goto('/')
  await button(page, 'Войти через LMS').click()
  await expect(heading(page, 'Расскажи о себе')).toBeFocused()
}

async function openFeed(page: Page, goals = '') {
  await start(page)
  await button(page, 'Пропустить').click()
  await expect(heading(page, 'Какие у тебя карьерные цели?')).toBeFocused()
  if (goals) {
    await page.getByRole('textbox', { name: 'Карьерные цели' }).fill(goals)
    await button(page, 'Продолжить').click()
  } else await button(page, 'Пропустить').click()
  await expect(heading(page, 'Твоя лента')).toBeFocused()
}

test('демовход через LMS', async ({ page }) => {
  await page.goto('/')
  await expect(heading(page, 'Студенческий навигатор')).toBeVisible()
  await expect(button(page, 'Войти через LMS')).toBeInViewport({ ratio: 1 })
  await capture(page, '14-navigator-login.png')
})

test('отдельный шаг онбординга с диктовкой', async ({ page }) => {
  await start(page)
  await page.getByRole('textbox', { name: 'О себе' }).fill('Хочу лучше разбираться в данных и участвовать в студенческих проектах')
  await expect(button(page, 'Продиктовать «О себе»')).toBeVisible()
  await expect(button(page, 'Пропустить')).toBeVisible()
  await capture(page, '15-navigator-onboarding.png')
})

test('лента событий и кампания факультативов', async ({ page, isMobile }) => {
  await openFeed(page, 'Хочу проводить интервью с клиентами')
  const sprint = page.getByRole('article', { name: 'Продуктовый спринт' })
  const leadImage = sprint.locator('img')
  await expect(leadImage).toHaveJSProperty('naturalWidth', 960)
  if (isMobile) await expect(leadImage).toBeInViewport({ ratio: 0.65 })
  const stage = page.getByRole('article', { name: 'Вечер публичных выступлений' })
  await expect(stage.locator('img')).toHaveJSProperty('naturalWidth', 960)
  await expect(sprint.getByText(/По интересу к продуктовым исследованиям/)).toBeVisible()
  await sprint.getByRole('button', { name: 'Записаться', exact: true }).click()
  await expect(sprint.getByText('Демозапись активна')).toBeVisible()
  await expect(link(page, 'Открыть каталог')).toHaveAttribute('href', '#/courses')
  await capture(page, '16-navigator-feed.png')
})

test('факультативы с преподавателями и сохранением из кампании', async ({ page }) => {
  await openFeed(page, 'Хочу научиться представлять данные')
  await button(page, 'Сохранить курс «Инфографика и работа с данными»').click()
  await link(page, 'Открыть каталог').click()
  await expect(heading(page, 'Факультативы')).toBeFocused()
  const course = page.getByRole('article', { name: 'Инфографика и работа с данными' })
  await expect(course.getByText('Мария Волкова · 24 акад. ч')).toBeVisible()
  await expect(course.getByRole('button', { name: 'Сохранён' })).toHaveAttribute('aria-pressed', 'true')
  for (const image of await page.locator('article img').all()) await expect(image).toHaveJSProperty('naturalWidth', 192)
  await capture(page, '17-navigator-courses.png')
})

test('профиль с сохранённой записью и пройденным событием', async ({ page }) => {
  await openFeed(page, 'Хочу участвовать в публичных выступлениях')
  const sprint = page.getByRole('article', { name: 'Продуктовый спринт' })
  await sprint.getByRole('button', { name: 'Записаться', exact: true }).click()
  await sprint.getByRole('button', { name: 'Отметить как пройденное' }).click()
  await page.getByRole('article', { name: 'Вечер публичных выступлений' })
    .getByRole('button', { name: 'Записаться', exact: true }).click()
  await link(page, 'Профиль').click()
  await expect(heading(page, 'Твой профиль')).toBeFocused()
  await page.getByRole('textbox', { name: 'О себе' }).fill('Готовлю презентации для студенческой команды')
  await button(page, 'Сохранить профиль').click()
  await expect(page.getByText('Профиль сохранён.')).toBeVisible()
  const history = page.getByRole('region', { name: 'История событий' })
  await expect(history.getByText('Продуктовый спринт')).toBeVisible()
  await expect(history.getByText('Вечер публичных выступлений')).toBeVisible()
  await capture(page, '18-navigator-profile.png')
})
