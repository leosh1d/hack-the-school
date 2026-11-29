import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true })
const heading = (page: Page, name: string) => page.getByRole('heading', { name, level: 1 })

async function capture(page: Page, name: string, fullPage = true) {
  await page.mouse.move(0, 0)
  const screenshot = await page.screenshot({ animations: 'disabled', caret: 'hide', fullPage, scale: 'css' })
  expect(screenshot).toMatchSnapshot(name)
}

async function start(page: Page) {
  await page.goto('/')
  await button(page, 'Войти через LMS').click()
  await expect(heading(page, 'Расскажи о себе')).toBeFocused()
  await expect(page.getByRole('textbox', { name: 'О себе' })).toHaveCSS('resize', 'none')
}

async function openFeed(page: Page, goals = '') {
  await page.clock.setFixedTime(new Date('2026-11-29T12:00:00+03:00'))
  await page.route('**/api/hse-catalog', route => route.fulfill({ status: 204 }))
  await start(page)
  await button(page, 'Пропустить').click()
  await expect(heading(page, 'Какие у тебя карьерные цели?')).toBeFocused()
  await expect(page.getByRole('textbox', { name: 'Карьерные цели' })).toHaveCSS('resize', 'none')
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

const riskName = 'Искусство управления рисками: наука против неопределенности'
const festivalName = 'Фестиваль студенческого творчества MEDIAJAM 4ever'
const chartName = 'Анализ данных и инфографика в корпоративных системах управления'
const forumName = 'V Всероссийский форум технологического предпринимательства'
const agentCourseName = 'Разработка ИИ-агентов с Python: архитектура и реализация'

test('лента официальных событий и кампания факультативов', async ({ page, isMobile }) => {
  await openFeed(page)
  await expect(page.getByRole('timer', { name: 'До первой волны' })).toHaveText(/15д 22ч/)
  const nav = page.getByRole('navigation', { name: 'Разделы' })
  await expect(nav.getByRole('link')).toHaveCount(2)
  await expect(page.getByText('Навигатор', { exact: true })).toHaveCount(0)
  await expect(link(page, 'Календарь ВШЭ')).toHaveCount(0)
  await expect(button(page, 'Фильтр событий')).toHaveCount(0)
  const hiddenTitle = (await heading(page, 'Твоя лента').boundingBox())!
  expect(hiddenTitle.height).toBeLessThanOrEqual(1)
  expect(hiddenTitle.width).toBeLessThanOrEqual(1)
  const profile = nav.getByRole('link', { name: 'Профиль' })
  const courses = nav.getByRole('link', { name: 'Курсы' })
  await expect(profile).toHaveText('')
  await expect(courses).toHaveText('')
  const leftIcon = (await profile.boundingBox())!
  const rightIcon = (await courses.boundingBox())!
  expect(leftIcon.x + leftIcon.width).toBeLessThan(rightIcon.x)
  expect([leftIcon.width, leftIcon.height, rightIcon.width, rightIcon.height].every(size => size >= 44)).toBe(true)
  const campaign = page.getByRole('region', { name: 'Выбор факультативов' })
  const track = campaign.getByRole('region', { name: 'Рекомендации факультативов' })
  await expect(track).toHaveCSS('scroll-snap-type', 'x mandatory')
  const campaignBounds = (await campaign.boundingBox())!
  expect(campaignBounds.x).toBe(0)
  expect(campaignBounds.width).toBe(page.viewportSize()!.width)
  await expect(button(page, `Сохранить курс «${agentCourseName}»`)).toBeVisible()
  await expect(button(page, `Сохранить курс «${chartName}»`)).toBeVisible()
  const forum = page.getByRole('region', { name: 'События ВШЭ' }).getByRole('article').first()
  if (isMobile) {
    await track.focus()
    await track.press('ArrowRight')
    await expect.poll(() => track.evaluate(element => element.scrollLeft)).toBeGreaterThan(0)
    await track.press('ArrowLeft')
    await expect.poll(() => track.evaluate(element => element.scrollLeft)).toBe(0)
    await forum.scrollIntoViewIfNeeded()
    const composer = (await page.getByRole('region', { name: 'Поиск по активностям' }).boundingBox())!
    for (const element of [forum.getByRole('heading', { level: 3 }), forum.locator('time')]) {
      const bound = (await element.boundingBox())!
      expect(bound.y).toBeGreaterThanOrEqual(0)
      expect(bound.y + bound.height).toBeLessThanOrEqual(composer.y)
    }
  }
  await expect(forum).toHaveAccessibleName(forumName)
  await expect(forum.getByRole('link', { name: 'Анонс ВШЭ' }))
    .toHaveAttribute('href', 'https://extra.hse.ru/announcements/1221726587.html')
  await expect(forum.getByRole('heading', { name: 'Почему полезно' })).toBeVisible()
  await expect(forum.getByRole('heading', { name: 'Что подучить' })).toBeVisible()
  const card = (await forum.boundingBox())!
  const title = (await forum.getByRole('heading', { level: 3 }).boundingBox())!
  await forum.getByRole('button', { name: 'Планирую', exact: true }).click()
  await expect(forum.getByText('В твоих планах')).toBeVisible()
  const plannedCard = (await forum.boundingBox())!
  const plannedTitle = (await forum.getByRole('heading', { level: 3 }).boundingBox())!
  expect(plannedCard.height).toBe(card.height)
  expect(plannedTitle.y - plannedCard.y).toBeCloseTo(title.y - card.y, 1)
  await expect(link(page, 'Открыть каталог')).toHaveAttribute('href', '#/courses')
  await expect(link(page, 'График выбора дисциплин')).toHaveAttribute('href', 'https://electives.hse.ru/OF_GI')
  await expect(page.getByRole('textbox', { name: 'Спросить об активностях' })).toBeInViewport({ ratio: 1 })
  await expect(page.locator('article img')).toHaveCount(0)
  await page.evaluate('window.scrollTo(0, 0)')
  await capture(page, '16-navigator-feed.png')
})

test('факультативы ВШЭ с реальной нагрузкой и сохранением из кампании', async ({ page }) => {
  await openFeed(page, 'Хочу научиться представлять данные')
  await button(page, `Сохранить курс «${chartName}»`).click()
  await link(page, 'Открыть каталог').click()
  await expect(heading(page, 'Курсы ВШЭ')).toBeFocused()
  await expect(link(page, 'Лента')).toHaveAttribute('href', '#/home')
  await page.getByRole('searchbox', { name: 'Поиск курсов' }).fill('инфографика')
  const course = page.getByRole('article', { name: chartName })
  await expect(course.getByText('Екатерина Николаевна Прокофьева')).toBeVisible()
  await expect(course.getByText('100 контактных ч')).toBeVisible()
  await expect(course.getByRole('button', { name: 'Сохранён' })).toHaveAttribute('aria-pressed', 'true')
  await expect(course.getByRole('link', { name: 'На сайте ВШЭ' }))
    .toHaveAttribute('href', 'https://www.hse.ru/edu/courses/1189299392')
  await expect(page.locator('article img')).toHaveCount(0)
  await capture(page, '17-navigator-courses.png')
})

test('профиль с планом и отмеченным посещением', async ({ page }) => {
  await openFeed(page, 'Хочу узнать о предпринимательстве')
  await page.evaluate(`{
    const key = 'hse-student-navigator-v1';
    const state = JSON.parse(localStorage.getItem(key));
    state.events['1221085874'] = 'visited';
    localStorage.setItem(key, JSON.stringify(state));
  }`)
  await page.reload()
  await page.getByRole('article', { name: festivalName }).getByRole('button', { name: 'Планирую', exact: true }).click()
  await link(page, 'Профиль').click()
  await expect(heading(page, 'Твой профиль')).toBeFocused()
  await expect(link(page, 'Лента')).toHaveAttribute('href', '#/home')
  await expect(page.getByRole('textbox', { name: 'О себе' })).toHaveCSS('resize', 'vertical')
  await page.getByRole('textbox', { name: 'О себе' }).fill('Готовлю презентации для студенческой команды')
  await button(page, 'Сохранить профиль').click()
  await expect(page.getByText('Профиль сохранён.')).toBeVisible()
  const history = page.getByRole('region', { name: 'История событий' })
  await expect(history.getByText(riskName)).toBeVisible()
  await expect(history.getByText(festivalName)).toBeVisible()
  await capture(page, '18-navigator-profile.png')
})

const mixedSearchReply = {
  answer: 'Для первого знакомства с консалтингом подойдёт встреча. Для практики с данными начни с курса.',
  results: [
    { id: '1221086143', rationale: 'Познакомишься с первыми задачами консультанта.' },
    { id: '1189299392', rationale: 'Потренируешься объяснять выводы по данным.' },
  ],
  sources: [
    {
      kind: 'event', id: '1221086143', title: 'YnP Talks: как начать карьеру в консалтинге',
      url: 'https://extra.hse.ru/announcements/1221086143.html', date: '2 декабря · 18:30',
      dateTime: '2026-12-02T18:30:00+03:00', location: 'Покровский бульвар, 11 · аудитория уточняется',
      description: 'Кейс Клуб ВШЭ и «Яков и Партнеры» обсудят первые проекты.',
    },
    {
      kind: 'course', id: '1189299392', title: chartName, url: 'https://www.hse.ru/edu/courses/1189299392',
      courseType: 'elective', typeLabel: 'Факультатив', otherProgram: false,
      campus: 'Москва', term: '3, 4 модуль', contactHours: 100, description: 'Работа с данными из CRM и ERP.',
    },
  ],
}

test('поиск заменяет ввод точками и открывает экран со ссылками на событие и курс', async ({ page }) => {
  let finish: () => void = () => {}
  const waiting = new Promise<void>(resolve => { finish = resolve })
  await page.route('**/api/activity-search', async route => {
    await waiting
    await route.fulfill({ json: mixedSearchReply })
  })
  await openFeed(page)
  const composer = page.getByRole('region', { name: 'Поиск по активностям' })
  const search = page.getByRole('textbox', { name: 'Спросить об активностях' })
  const form = await composer.locator('form').elementHandle()
  await search.fill('События и курсы про консалтинг и инфографику')
  await expect(button(page, 'Найти активности')).toHaveCount(0)
  await expect(search).toHaveAttribute('enterkeyhint', 'search')
  await search.press('Enter')
  try {
    const loading = page.getByRole('status', { name: 'Ищем события и курсы' })
    await expect(loading).toHaveClass(/(?:^|\s)lg-glass(?:\s|$)/)
    await expect(loading.locator('span[aria-hidden="true"]')).toHaveCount(3)
    await expect(search).toHaveCount(0)
    await expect(button(page, 'Продиктовать «Спросить об активностях»')).toHaveCount(0)
    expect(await form?.evaluate(element => element.isConnected)).toBe(true)
  } finally {
    finish()
  }
  const dialog = page.getByRole('dialog', { name: 'Результаты поиска' })
  await expect(dialog.getByText('Ответ ИИ')).toBeVisible()
  await expect(dialog.getByRole('textbox', { name: 'Уточнить поиск' })).toBeVisible()
  await expect(dialog.getByRole('link', { name: 'Анонс ВШЭ' }))
    .toHaveAttribute('href', 'https://extra.hse.ru/announcements/1221086143.html')
  await expect(dialog.getByRole('link', { name: 'Курс на сайте ВШЭ' }))
    .toHaveAttribute('href', 'https://www.hse.ru/edu/courses/1189299392')
  const cards = dialog.getByRole('article')
  await expect(cards).toHaveCount(2)
  for (const card of await cards.all()) await expect(card).toHaveCSS('animation-name', 'none')
  await expect(dialog.getByRole('button', { name: 'Закрыть результаты' })).toBeFocused()
  await capture(page, '19-activity-answer.png', false)
})

test('уточнение анимирует ожидание и только новые части ответа', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Проверка анимаций с обычной настройкой движения')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  let finish: () => void = () => {}
  const waiting = new Promise<void>(resolve => { finish = resolve })
  const firstAnswer = 'Начни со встречи по консалтингу.'
  await page.route('**/api/activity-search', async route => {
    if (!route.request().postDataJSON().previousQuestions) {
      await route.fulfill({ json: { ...mixedSearchReply, answer: firstAnswer } })
      return
    }
    await waiting
    await route.fulfill({ json: mixedSearchReply })
  })
  await openFeed(page)
  const search = page.getByRole('textbox', { name: 'Спросить об активностях' })
  await search.fill('Где узнать о консалтинге?')
  await search.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Результаты поиска' })
  const firstReply = dialog.getByText(firstAnswer, { exact: true })
  const cards = dialog.getByRole('article')
  await expect(firstReply).toHaveCSS('animation-name', 'navigator-reply-enter')
  await expect(cards).toHaveCount(2)
  const originalElements = [firstReply, ...await cards.all()]
  await expect.poll(() => Promise.all(originalElements.map(locator =>
    locator.evaluate(element => element.getAnimations().length)
  ))).toEqual([0, 0, 0])
  const originalHandles = await Promise.all(originalElements.map(locator => locator.elementHandle()))
  const followUp = dialog.getByRole('textbox', { name: 'Уточнить поиск' })
  await followUp.fill('А где потренироваться на данных?')
  await followUp.press('Enter')
  try {
    const thinking = dialog.getByRole('status').filter({ hasText: 'ИИ ищет подходящие варианты…' })
    await expect(thinking).toBeVisible()
    const dots = thinking.locator('span[aria-hidden="true"]')
    await expect(dots).toHaveCount(3)
    await expect(dots.first()).toHaveCSS('animation-name', 'navigator-search-dot')
  } finally {
    finish()
  }
  await expect(dialog.getByText(mixedSearchReply.answer, { exact: true })).toHaveCSS('animation-name', 'navigator-reply-enter')
  await expect(cards).toHaveCount(4)
  await expect(cards.nth(2)).toHaveCSS('animation-name', 'navigator-reply-enter')
  await expect(cards.nth(3)).toHaveCSS('animation-name', 'navigator-reply-enter')
  await expect(cards.nth(2)).toHaveCSS('animation-delay', '0.052s')
  await expect(cards.nth(3)).toHaveCSS('animation-delay', '0.104s')
  for (const [index, locator] of originalElements.entries()) {
    expect(await locator.evaluate((element, original) => element === original && !element.getAnimations().length, originalHandles[index])).toBe(true)
  }
})

test('нижний поиск на узком экране оставляет последнее событие доступным', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Проверка на ширине 320 px')
  await page.setViewportSize({ width: 320, height: 610 })
  await page.route('**/api/activity-search', route => route.fulfill({ json: {
    answer: 'Что интереснее в каллиграфии — практика письма или история?', results: [], sources: [],
  } }))
  await openFeed(page)
  const search = page.getByRole('textbox', { name: 'Спросить об активностях' })
  const lens = search.locator('..')
  await expect(lens).toHaveClass(/(?:^|\s)lg-glass(?:\s|$)/)
  await expect(lens).toHaveCSS('backdrop-filter', /^blur\(8px\)/)
  const composer = page.getByRole('region', { name: 'Поиск по активностям' })
  const composerBounds = (await composer.boundingBox())!
  const idle = (await lens.boundingBox())!
  expect(idle.width).toBeLessThan(composerBounds.width)
  expect(idle.x + idle.width / 2).toBeCloseTo(composerBounds.x + composerBounds.width / 2, 0)
  await expect(search).toHaveAttribute('placeholder', 'События и курсы')
  await expect(composer.locator('form')).toHaveCSS('transition-duration', '0s')
  const navigation = page.getByRole('navigation', { name: 'Разделы' })
  const topFade = page.locator('[data-edge-blur="top"]')
  const bottomFade = page.locator('[data-edge-blur="bottom"]')
  for (const fade of [topFade, bottomFade]) {
    await expect(fade).toHaveCSS('background-color', 'rgba(255, 255, 255, 0.16)')
    await expect(fade).toHaveCSS('background-image', 'none')
    await expect(fade).toHaveCSS('backdrop-filter', 'blur(18px)')
    await expect(fade).toHaveCSS('pointer-events', 'none')
    const bounds = (await fade.boundingBox())!
    expect(bounds.width).toBe(320)
    expect(bounds.height).toBeGreaterThanOrEqual(96)
  }
  expect((await bottomFade.boundingBox())!.y + (await bottomFade.boundingBox())!.height).toBe(610)
  await expect(topFade).toHaveCSS('mask-image', /to bottom|linear-gradient\(rgb/)
  await expect(bottomFade).toHaveCSS('mask-image', /to top/)
  const firstPosition = (await navigation.boundingBox())!
  await expect(search).toBeInViewport({ ratio: 1 })
  await page.evaluate('window.scrollTo(0, document.body.scrollHeight)')
  expect(await page.evaluate<number>('window.scrollY')).toBeGreaterThan(0)
  await expect(search).toBeInViewport({ ratio: 1 })
  expect((await navigation.boundingBox())!.y).toBe(firstPosition.y)
  for (const name of ['Профиль', 'Курсы']) {
    const icon = navigation.getByRole('link', { name })
    await expect(icon).toBeInViewport({ ratio: 1 })
    await icon.click({ trial: true })
  }
  const lastEvent = page.getByRole('region', { name: 'События ВШЭ' }).getByRole('article').last()
  const lastAction = lastEvent.getByRole('button', { name: 'Планирую', exact: true })
  const area = (await composer.boundingBox())!
  const action = (await lastAction.boundingBox())!
  expect(action.y + action.height).toBeLessThanOrEqual(area.y)
  await lastAction.click()
  const planned = lastEvent.getByRole('button', { name: 'Убрать из планов' })
  await expect(planned).toHaveAttribute('aria-pressed', 'true')
  await expect(planned).toHaveCSS('animation-name', 'none')
  await expect(lastEvent.getByText('В твоих планах')).toHaveCSS('animation-name', 'none')
  await expect(planned.locator('[aria-hidden="true"]')).toBeHidden()
  await search.click()
  await expect(search).toBeFocused()
  expect((await lens.boundingBox())!.width).toBe(composerBounds.width)
  await expect(lens).toHaveCSS('outline-style', 'none')
  await expect(search).toHaveCSS('outline-style', 'none')
  await expect(lens).toHaveCSS('border-color', 'rgba(0, 0, 0, 0.36)')
  await search.press('Tab')
  const mic = button(page, 'Продиктовать «Спросить об активностях»')
  await expect(mic).toBeFocused()
  await expect(mic).toHaveCSS('outline-color', 'rgba(0, 0, 0, 0.64)')
  await expect(mic).toHaveCSS('outline-width', '2px')
  expect((await lens.boundingBox())!.width).toBe(composerBounds.width)
  await mic.press('Shift+Tab')
  await expect(search).toBeFocused()
  await search.fill('Китайская каллиграфия')
  await planned.click()
  expect((await lens.boundingBox())!.width).toBe(idle.width)
  await expect(search).toHaveValue('Китайская каллиграфия')
  await search.focus()
  const scroll = await page.evaluate<number>('window.scrollY')
  await search.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Результаты поиска' })
  const answer = dialog.getByText('Что интереснее в каллиграфии — практика письма или история?')
  await expect(answer).toBeVisible()
  await expect(answer).toHaveCSS('animation-name', 'none')
  const followUp = dialog.getByRole('textbox', { name: 'Уточнить поиск' })
  const followUpField = followUp.locator('..')
  await followUp.click()
  await expect(followUp).toBeFocused()
  await expect(followUpField).toHaveCSS('outline-style', 'none')
  await expect(followUp).toHaveCSS('outline-style', 'none')
  await expect(followUpField).toHaveCSS('border-color', 'rgba(0, 0, 0, 0.36)')
  await followUp.press('Tab')
  const followUpMic = dialog.getByRole('button', { name: 'Продиктовать «Уточнить поиск»' })
  await expect(followUpMic).toBeFocused()
  await expect(followUpMic).toHaveCSS('outline-color', 'rgba(0, 0, 0, 0.64)')
  await expect(followUpMic).toHaveCSS('outline-width', '2px')
  const grip = (await dialog.locator('[data-result-swipe]').boundingBox())!
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2)
  await page.mouse.down()
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2 + 96, { steps: 6 })
  await page.mouse.up()
  await expect(dialog).toBeHidden()
  await expect(composer).toBeFocused()
  expect(await page.evaluate<number>('window.scrollY')).toBe(scroll)
  expect((await lens.boundingBox())!.width).toBe(idle.width)
  await lastAction.click()
  await page.evaluate(() => {
    Object.defineProperty(globalThis, 'SpeechRecognition', {
      configurable: true,
      value: class { start() {} abort() {} },
    })
  })
  await mic.click({ delay: 180 })
  await expect(button(page, 'Остановить диктовку «Спросить об активностях»')).toBeFocused()
  expect((await lens.boundingBox())!.width).toBe(composerBounds.width)
  await link(page, 'Курсы').click()
  await expect(bottomFade).toHaveCount(0)
})

test('каталог курсов других ОП показывает программу и условие посещения', async ({ page }) => {
  await openFeed(page, 'Хочу разбираться в продуктовой аналитике')
  await link(page, 'Открыть каталог').click()
  await expect(heading(page, 'Курсы ВШЭ')).toBeFocused()
  const types = page.getByRole('group', { name: 'Тип курса' })
  const filter = types.getByRole('button', { name: 'Другие ОП' })
  await filter.click()
  await expect(filter).toHaveAttribute('aria-pressed', 'true')
  const search = page.getByRole('searchbox', { name: 'Поиск курсов' })
  await search.fill('Управление бизнесом')
  const course = page.getByRole('article', { name: 'Управление продуктом и продуктовая аналитика' })
  await expect(course).toBeVisible()
  const notice = course.getByRole('button', { name: 'Условия посещения курса другой ОП' })
  const card = (await course.boundingBox())!
  const trigger = (await notice.boundingBox())!
  expect(trigger.width).toBeGreaterThanOrEqual(44)
  expect(trigger.height).toBeGreaterThanOrEqual(44)
  expect(trigger.y - card.y).toBeLessThanOrEqual(12)
  expect(card.x + card.width - trigger.x - trigger.width).toBeLessThanOrEqual(12)
  await notice.click()
  await expect(course.getByText('Уточни возможность посещения вольнослушателем или согласуй с руководителем своей ОП')).toBeVisible()
  await expect(course.getByRole('link', { name: 'ОП «Управление бизнесом»' })).toHaveAttribute('href', 'https://www.hse.ru/ba/bba/')
  await capture(page, '20-program-courses.png')
})
