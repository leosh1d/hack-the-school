import { Flex, Text } from '@chakra-ui/react'
import { useEffect, useState } from 'react'

const waves = [
  {
    start: Date.parse('2026-12-15T10:50:00+03:00'),
    end: Date.parse('2026-12-16T00:00:00+03:00'),
    upcoming: 'До первой волны',
    active: 'Первая волна идёт',
  },
  {
    start: Date.parse('2026-12-18T10:50:00+03:00'),
    end: Date.parse('2026-12-19T00:00:00+03:00'),
    upcoming: 'До второй волны',
    active: 'Вторая волна идёт',
  },
] as const
const finalDeadline = waves[1].end

function statusAt(now: number): { label: string; remaining?: number } {
  for (const wave of waves) {
    if (now < wave.start) return { label: wave.upcoming, remaining: Math.ceil((wave.start - now) / 1000) }
    if (now < wave.end) return { label: wave.active }
  }
  return { label: 'Обе волны завершились' }
}

function formatRemaining(seconds: number) {
  const hours = Math.floor(seconds / 3600)
  const days = Math.floor(hours / 24)
  if (days) return `${days}д ${hours % 24}ч`
  return hours ? `${hours}ч` : 'Меньше часа'
}

export function CampaignCountdown() {
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    if (Date.now() >= finalDeadline) return
    const timer = window.setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (current >= finalDeadline) window.clearInterval(timer)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  const { label, remaining } = statusAt(now)
  const ticking = remaining !== undefined
  return (
    <Flex role={ticking ? 'timer' : undefined} aria-label={ticking ? label : undefined} aria-live={ticking ? 'off' : undefined}
      align="baseline" gap="2" wrap="wrap" bg="hse.50" color="hse.fg" borderRadius="lg" px="2.5" py="1.5" fontSize="xs"
    >
      <Text>{label}</Text>
      {ticking && <Text fontVariantNumeric="tabular-nums" fontWeight="semibold" whiteSpace="nowrap">{formatRemaining(remaining)}</Text>}
    </Flex>
  )
}
