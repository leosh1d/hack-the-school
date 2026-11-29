import { act, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { Campaign } from './NavigatorCards.tsx'
import { renderWithChakra } from './test/render.tsx'

afterEach(() => vi.useRealTimers())

test('считает до волн записи по московскому времени и завершает отсчёт после второй волны', () => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
  vi.setSystemTime(new Date('2026-12-14T07:50:00Z'))
  const campaign = renderWithChakra(
    <Campaign state={{ stage: 'ready', about: '', goals: '', events: {}, courses: {} }} courses={[]} onChoice={vi.fn()} />,
  )
  expect(screen.getByRole('timer', { name: 'До первой волны' })).toHaveTextContent('1д 0ч')

  function advanceTo(instant: string) {
    vi.setSystemTime(new Date(instant))
    act(() => { vi.advanceTimersByTime(1000) })
  }

  advanceTo('2026-12-15T07:49:58Z')
  expect(screen.getByRole('timer', { name: 'До первой волны' })).toHaveTextContent('Меньше часа')
  act(() => { vi.advanceTimersByTime(1000) })
  expect(screen.getByText('Первая волна идёт')).toBeVisible()
  expect(screen.queryByRole('timer')).not.toBeInTheDocument()

  advanceTo('2026-12-15T20:59:59Z')
  expect(screen.getByRole('timer', { name: 'До второй волны' })).toBeVisible()
  advanceTo('2026-12-18T07:49:59Z')
  expect(screen.getByText('Вторая волна идёт')).toBeVisible()
  advanceTo('2026-12-18T20:59:58Z')
  expect(screen.getByText('Вторая волна идёт')).toBeVisible()
  act(() => { vi.advanceTimersByTime(1000) })
  expect(screen.getByText('Обе волны завершились')).toBeVisible()
  expect(screen.getByRole('link', { name: 'График выбора дисциплин' })).toHaveAttribute('href', 'https://electives.hse.ru/OF_GI')
  campaign.unmount()
  expect(vi.getTimerCount()).toBe(0)
})
