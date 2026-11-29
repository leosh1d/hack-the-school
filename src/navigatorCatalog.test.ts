import { expect, test } from 'vitest'
import { retrieveActivityCandidates } from './activitySearch.ts'
import {
  courseBenefit, courseTypeLabel, isOtherProgram, mergeNavigatorCatalog, orderCatalogCourses,
  parseLocalCatalog, parseLocalReasons, parseLocalTeacherPortraits,
} from './navigatorCatalog.ts'

const source = 'https://www.hse.ru/edu/courses/?filial=22723&year=2026'
const row = (id: string, title: string, status = 'Курс обязательный') => ({
  id, title, status, url: `https://www.hse.ru/edu/courses/${id}`, campus: 'Москва', academicYear: '2026/2027',
})

test('показывает курсы московской бизнес-информатики как свою ОП и исключает их из других ОП', () => {
  const programme = { title: 'Бизнес-информатика', url: 'https://www.hse.ru/org/url/122764450' }
  const local = parseLocalCatalog({
    source, campus: 'Москва', academicYear: '2026/2027', collectedAt: '2026-11-29T10:00:00+03:00',
    pagesCollected: 140, expectedPages: 799, courses: [
      { ...row('1163601843', 'Алгоритмы и структуры данных'), programme },
      { ...row('1163608668', 'Продуктовая аналитика'), programme },
      { ...row('1189260444', 'Управление продуктом и продуктовая аналитика'),
        programme: { title: 'Управление бизнесом', url: 'https://www.hse.ru/ba/bba/' } },
    ],
  })!
  const { courses } = mergeNavigatorCatalog([], local)
  expect(courses.map(courseTypeLabel)).toEqual(['Твоя ОП', 'Твоя ОП', 'Курс другой ОП'])
  expect(courses.filter(isOtherProgram).map(course => course.id)).toEqual(['1189260444'])
  expect(retrieveActivityCandidates('Курсы других ОП', courses).map(course => course.id)).toEqual(['1189260444'])
  expect(retrieveActivityCandidates('Курс про алгоритмы', courses)[0]).toMatchObject({
    id: '1163601843', typeLabel: 'Твоя ОП', otherProgram: false,
  })
})

test('сопоставляет официальные портреты при различном порядке имени и фамилии', () => {
  const portrait = 'https://www.hse.ru/data/2025/10/10/156274075/6photo_526416287747909598_c.jpg'
  const portraits = parseLocalTeacherPortraits({
    'Удалов Антон Олегович': portrait,
    'Прокофьева Екатерина Николаевна': 'https://example.org/person.jpg',
  })
  const local = parseLocalCatalog({
    source, campus: 'Москва', academicYear: '2026/2027', collectedAt: '2026-11-29T10:00:00+03:00',
    pagesCollected: 140, expectedPages: 799, courses: [{
      ...row('1163650364', 'Внедрение больших языковых моделей в маркетинг и управление продуктом'),
      teacher: 'Антон Олегович Удалов; Екатерина Николаевна Прокофьева',
    }],
  })!
  const { courses } = mergeNavigatorCatalog([], local, {}, portraits)
  expect(courses[0].teacherPortraits).toEqual({ 'Антон Олегович Удалов': portrait })
})
test('принимает только официальный HTTPS адрес портрета с числовым cimage', () => {
  const portrait = 'https://cs.hse.ru/org/persons/cimage/175674529'
  expect(Object.values(parseLocalTeacherPortraits({
    'Первый преподаватель': portrait,
    'Второй преподаватель': 'https://example.org/org/persons/cimage/175674529',
    'Третий преподаватель': 'http://cs.hse.ru/org/persons/cimage/175674529',
    'Четвёртый преподаватель': 'https://cs.hse.ru/org/persons/cimage/avatar',
    'Пятый преподаватель': 'https://cs.hse.ru/org/persons/cimage/175674529/extra',
  }))).toEqual([portrait])
})

const context = { about: '', goals: '' }

test('сохраняет проверенную кампанию, разделяет типы и ставит продуктовый ML первым', () => {
  const bundled = [{ ...row('51', 'ИИ на Python', 'Общеуниверситетский факультатив'), kind: 'elective' as const, topics: [] }]
  const local = parseLocalCatalog({
    source, campus: 'Москва', academicYear: '2026/2027', collectedAt: '2026-11-29T10:00:00+03:00',
    pagesCollected: 20, expectedPages: 799, courses: [
      row('51', 'ИИ на Python', 'Общеуниверситетский факультатив'),
      row('52', 'Эконометрика'),
      row('53', 'Продуктовое машинное обучение'),
      row('54', 'Машинное обучение'),
      { ...row('55', 'Продуктовая аналитика'), programme: { title: 'Бизнес-информатика', url: 'https://www.hse.ru/ba/bi/' } },
      row('56', 'История театра'),
      { ...row('57', 'Некорректная запись'), url: 'https://example.org/57' },
    ],
  })!
  const reasons = parseLocalReasons({
    '53': { text: 'Свяжи прогноз модели с метрикой продукта.', preparation: 'Освежи основы статистики.' },
    '54': 'Выбери задачу для сравнения подходов.',
  })
  const catalog = mergeNavigatorCatalog(bundled, local, reasons)
  const ordered = orderCatalogCourses(catalog, context)
  expect(ordered.map(course => course.id).slice(0, 4)).toEqual(['53', '54', '55', '52'])
  expect(catalog.courses.find(course => course.id === '51')).toMatchObject({ kind: 'elective', campaignEligible: true })
  expect(catalog.courses.find(course => course.id === '53')).toMatchObject({ kind: 'catalog' })
  expect(catalog.courses.find(course => course.id === '55')).toMatchObject({ kind: 'program' })
  expect(catalog.courses.some(course => course.id === '57')).toBe(false)
  expect(courseBenefit(ordered[0], context))
    .toEqual({ text: 'Свяжи прогноз модели с метрикой продукта.', preparation: 'Освежи основы статистики.', model: true })
  expect(courseBenefit(ordered[1], context)).toEqual({ text: 'Выбери задачу для сравнения подходов.', model: true })
  const manual = { about: '', goals: 'Хочу изучать историю театра' }
  expect(orderCatalogCourses(catalog, manual)[0].id).toBe('56')
  expect(courseBenefit(ordered[0], manual).model).toBe(false)
})

test('учитывает курс обучения и ОП, оставляя варианты курса за первыми уникальными рекомендациями', () => {
  const local = parseLocalCatalog({
    source, campus: 'Москва', academicYear: '2026/2027', collectedAt: '2026-11-29T10:00:00+03:00',
    pagesCollected: 140, expectedPages: 799, courses: [
      { ...row('82', 'Основы машинного обучения'), term: '2 модуль' },
      { ...row('83', 'Практика машинного обучения'), term: '2-й курс, 3 модуль', level: 'Бакалавриат',
        programme: { title: 'Бизнес-информатика', url: 'https://www.hse.ru/ba/bi/' } },
      { ...row('84', 'Практика машинного обучения'), term: '2-й курс, 4 модуль', level: 'Бакалавриат',
        programme: { title: 'Бизнес-информатика', url: 'https://www.hse.ru/ba/bi/' } },
      { ...row('85', 'Машинное обучение для агробиотеха'), level: 'Магистратура' },
      row('86', 'Эксперименты в цифровых продуктах', 'Факультатив'),
      row('87', 'Продуктовое машинное обучение'),
    ],
  })!
  const catalog = mergeNavigatorCatalog([], local)
  expect(orderCatalogCourses(catalog, context).map(course => course.id)).toEqual(['87', '83', '86', '82', '85', '84'])
})
