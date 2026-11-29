import type { NavigatorCourse } from './studentNavigator.ts'

export const programCourses = [
  {
    kind: 'program', id: '1189260444', title: 'Управление продуктом и продуктовая аналитика',
    url: 'https://www.hse.ru/edu/courses/1189260444', campus: 'Москва', academicYear: '2026/2027',
    programme: { title: 'Управление бизнесом', url: 'https://www.hse.ru/ba/bba/' },
    status: 'Обязательный курс', faculty: 'Высшая школа бизнеса', department: 'Департамент стратегического и международного менеджмента',
    term: '3 модуль', year: '3-й курс', teacher: 'Николай Александрович Водолазский', language: 'Русский',
    contactHours: 48, credits: 4, topics: ['business', 'data'],
    summary: 'Исследование потребностей клиентов, разработка и тестирование продуктов, анализ продуктовых метрик.',
  },
  {
    kind: 'program', id: '1163588408', title: 'Переговорный процесс и коммуникативные технологии',
    url: 'https://www.hse.ru/ba/media/courses/1163588408.html', campus: 'Москва', academicYear: '2026/2027',
    programme: { title: 'Медиакоммуникации', url: 'https://www.hse.ru/ba/media/' },
    status: 'Курс по выбору', faculty: 'Факультет креативных индустрий', department: 'Институт медиа',
    term: '1 модуль', year: '3-й курс', teacher: 'Светлана Андреевна Шомова', language: 'Русский', contactHours: 40, credits: 3,
    topics: ['people'], summary: 'Стратегии переговоров, разбор кейсов креативных индустрий и деловые игры.',
  },
  {
    kind: 'program', id: '1163531392', title: 'Архитектура компьютера и операционные системы',
    url: 'https://www.hse.ru/edu/courses/1163531392', campus: 'Москва', academicYear: '2026/2027',
    programme: { title: 'Программная инженерия', url: 'https://www.hse.ru/ba/se/' },
    status: 'Курс по выбору', faculty: 'Факультет компьютерных наук', department: 'Департамент программной инженерии',
    term: '1–2 модули', year: '2-й курс', language: 'Русский', contactHours: 56, credits: 4, topics: ['tech'],
    teacher: 'Аташ Алекперов, Даниил Бураков, Анна Бывальцева, Александр Легалов, Кирилл Пашигорев, Олег Сидоренков',
    summary: 'Управление процессами и памятью, файловые системы и практика в Linux.',
  },
  {
    kind: 'program', id: '1163561004', title: 'Визуальная культура XX века',
    url: 'https://www.hse.ru/ba/hist/courses/1163561004.html', campus: 'Москва', academicYear: '2026/2027',
    programme: { title: 'История', url: 'https://www.hse.ru/ba/hist/' },
    status: 'Курс по выбору', faculty: 'Факультет гуманитарных наук', department: 'Школа исторических наук',
    term: '3 модуль', year: '5-й курс', teacher: 'Валериан Валерианович Анашвили', language: 'Русский',
    contactHours: 28, credits: 4, topics: ['culture'],
    summary: 'Анализ изображений и связи визуальной культуры с историей общества и идентичностью.',
  },
] as const satisfies readonly Extract<NavigatorCourse, { kind: 'program' }>[]
