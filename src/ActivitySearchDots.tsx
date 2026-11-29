import { Box, Flex } from '@chakra-ui/react'

export function ActivitySearchDots({ initialDelay = 0 }: { initialDelay?: number }) {
  return (
    <Flex aria-hidden="true" flexShrink="0" gap="2"
      _motionSafe={{ animation: `fade-in 100ms ease-out ${initialDelay}ms both` }}>
      {[0, 90, 180].map(delay =>
        <Box as="span" aria-hidden="true" key={delay} boxSize="1.5" bg="hse.600" borderRadius="full"
          _motionSafe={{ animation: 'navigator-search-dot 650ms ease-in-out infinite', animationDelay: `${delay + initialDelay}ms` }} />
      )}
    </Flex>
  )
}
