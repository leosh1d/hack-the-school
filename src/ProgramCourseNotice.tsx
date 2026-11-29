import { Button, Popover, Text } from '@chakra-ui/react'
import { programCourseParticipation } from './studentNavigator.ts'

export function ProgramCourseNotice() {
  return (
    <Popover.Root lazyMount unmountOnExit autoFocus={false}
      positioning={{ placement: 'bottom-start', strategy: 'fixed', hideWhenDetached: true }}>
      <Popover.Trigger asChild>
        <Button type="button" aria-label="Условия посещения курса другой ОП"
          position="absolute" top="2" insetEnd="2" variant="plain" minW="11" minH="11" px="0" borderRadius="full">
          <Text as="span" aria-hidden="true" display="grid" placeItems="center" boxSize="5"
            borderRadius="full" bg="yellow.100" color="yellow.900" borderWidth="1px" borderColor="yellow.300"
            fontSize="xs" fontWeight="bold"
          >!</Text>
        </Button>
      </Popover.Trigger>
      <Popover.Positioner>
        <Popover.Content width="19rem" maxW="calc(100vw - 2rem)" aria-label="Условия посещения">
          <Popover.Body fontSize="sm">{programCourseParticipation}</Popover.Body>
        </Popover.Content>
      </Popover.Positioner>
    </Popover.Root>
  )
}
