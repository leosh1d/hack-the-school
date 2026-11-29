import type { Topic } from './officialRecommendations.ts'

type EventRecord = {
  id: string
  title: string
  category: string
  date: string
  dateTime: string
  endDate?: string
  location: string
  description: string
  topics: readonly Topic[]
  keywords: string
}

export const studentEvents = [
  {
    id: '1219820058', title: 'Карьера в Equity Research', category: 'Карьера',
    date: '30 ноября · 19:30', dateTime: '2026-11-30T19:30:00+03:00',
    location: 'Покровский бульвар, 11 · аудитория уточняется',
    description: 'Финансовый клуб расскажет о финансовых моделях и первых шагах в работе инвестиционного аналитика.',
    topics: ['business', 'data'], keywords: 'финансы инвестиции финансмодели карьера аналитик экономика equity research',
  },
  {
    id: '1221085874', title: 'Искусство управления рисками: наука против неопределенности', category: 'Карьера',
    date: '1 декабря · 18:00', dateTime: '2026-12-01T18:00:00+03:00',
    location: 'Покровский бульвар, 11 · R205',
    description: 'Открытая дискуссия об оценке рисков и способах управлять ими в компаниях.',
    topics: ['business', 'data'], keywords: 'оценка риск менеджмент компании аналитика неопределённость',
  },
  {
    id: '1221726355', title: 'Как развивать музыкальные проекты', category: 'Культура',
    date: '1 декабря · 19:00', dateTime: '2026-12-01T19:00:00+03:00',
    location: 'ДК «Альфа Кристалл» · Самокатная, 4, стр. 11',
    description: 'Музыканты и продюсеры обсудят, как найти аудиторию и развивать музыкальные проекты.',
    topics: ['culture'], keywords: 'музыка музыканты продюсеры звук аудитория культура',
  },
  {
    id: '1221086143', title: 'YnP Talks: как начать карьеру в консалтинге', category: 'Карьера',
    date: '2 декабря · 18:30', dateTime: '2026-12-02T18:30:00+03:00',
    location: 'Покровский бульвар, 11 · аудитория уточняется',
    description: 'Кейс Клуб ВШЭ и «Яков и Партнеры» обсудят первые проекты и навыки начинающего консультанта.',
    topics: ['business'], keywords: 'кейсы работа профессия консалтинг консультант карьера кейс интервью',
  },
  {
    id: '1217576474', title: 'Фестиваль студенческого творчества MEDIAJAM 4ever', category: 'Культура',
    date: '3 декабря · 18:00', dateTime: '2026-12-03T18:00:00+03:00',
    location: 'Центр культур НИУ ВШЭ · Покровский бульвар, 11, стр. 6',
    description: 'На концерте Института медиа студенты и преподаватели покажут творческие номера.',
    topics: ['culture'], keywords: 'медиа концерт сцена культура выступление фестиваль музыка',
  },
  {
    id: '1221726533', title: 'Лекция «Фольклор Таиланда»', category: 'Культура',
    date: '4 декабря · 18:00', dateTime: '2026-12-04T18:00:00+03:00',
    location: 'Старая Басманная, 21/4',
    description: 'Мария Буянова расскажет о тайских сказках. После лекции пройдёт викторина.',
    topics: ['culture', 'language'], keywords: 'таиланд сказки фольклор литература игры викторина культура',
  },
  {
    id: '1221726587', title: 'V Всероссийский форум технологического предпринимательства', category: 'Бизнес',
    date: '7–8 декабря', dateTime: '2026-12-07', endDate: '2026-12-08',
    location: 'Кластер «Ломоносов» · Раменский бульвар, 1',
    description: 'В программе дискуссии и выставка студенческих стартапов. Расписание по ссылке на анонс.',
    topics: ['business', 'tech'], keywords: 'стартап инновации форум выставка предпринимательство бизнес технологии идеи',
  },
  {
    id: '1221726617', title: '«Блокмарк»: как в России XIX века слушали Шопена', category: 'Культура',
    date: '9 декабря · 18:00', dateTime: '2026-12-09T18:00:00+03:00',
    location: 'Старая Басманная, 21/4 · Л-401',
    description: 'На семинаре разберут музыкальную критику по материалам русской прессы XIX века.',
    topics: ['culture'], keywords: 'шопен музыка классика история пресса семинар культура',
  },
  {
    id: '1221089298', title: 'Кинопоказ «Бизнесу быть!» с Точка Банком', category: 'Бизнес и культура',
    date: '10 декабря · сбор в 18:00', dateTime: '2026-12-10T18:00:00+03:00',
    location: 'Центр культур · Покровский бульвар, 11, стр. 6',
    description: 'Посмотрите фильм о предпринимателях и обсудите опыт запуска стартапа.',
    topics: ['business', 'culture'], keywords: 'кино фильм стартап банк бизнес предпринимательство',
  },
] as const satisfies readonly EventRecord[]

export type StudentEvent = (typeof studentEvents)[number]
export type EventId = StudentEvent['id']
export const eventCalendarUrl = 'https://extra.hse.ru/announcements/stud/'
export const announcementUrl = (id: EventId) => `https://extra.hse.ru/announcements/${id}.html`
