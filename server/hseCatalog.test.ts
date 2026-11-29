import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, vi } from 'vitest'
import { answerActivityQuestion } from './activitySearch.ts'
import { createLocalCatalogStore } from './hseCatalog.ts'

test('поиск и каталог читают один локальный снимок, а без файла остаются официальные курсы из проекта', async () => {
  const root = await mkdtemp(join(tmpdir(), 'hse-catalog-test-'))
  const local = join(root, '.local')
  const loadCatalog = createLocalCatalogStore(root)
  try {
    const fallback = await loadCatalog()
    expect(fallback).not.toHaveProperty('source')
    expect(fallback.courses.some(course => course.id === '1189260444')).toBe(true)
    await mkdir(local)
    await writeFile(join(local, 'hse-catalog.json'), JSON.stringify({
      source: 'https://www.hse.ru/edu/courses/?year=2026', campus: 'Москва', academicYear: '2026/2027',
      collectedAt: '2026-11-29T13:00:00+03:00', pagesCollected: 12, expectedPages: 799,
      courses: [{
        id: '99990001', title: 'Стохастические микросервисы', url: 'https://www.hse.ru/edu/courses/99990001',
        campus: 'Москва', academicYear: '2026/2027', status: 'Курс обязательный',
      }],
    }))
    await writeFile(join(local, 'hse-course-reasons.json'), JSON.stringify({ '99990001': 'Сравни способы моделировать сбои.' }))
    const catalog = await loadCatalog()
    expect(catalog.source).toMatchObject({ pagesCollected: 12, expectedPages: 799 })
    expect(catalog.courses.find(course => course.id === '99990001'))
      .toMatchObject({ kind: 'catalog', generatedReason: { text: 'Сравни способы моделировать сбои.' } })
    const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json({
      output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify({
        answer: 'Можно начать с этого курса.', results: [{ id: '99990001', rationale: 'Курс совпадает по теме.' }],
      }) }] }],
    }))
    expect(await answerActivityQuestion({ question: 'Курс про стохастические микросервисы' }, {
      apiKey: 'mock-key', request,
      loadCourses: async () => (await loadCatalog()).courses,
    })).toMatchObject({ results: [{ id: '99990001' }], sources: [{ id: '99990001' }] })
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
