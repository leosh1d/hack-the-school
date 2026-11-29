import { Box, Flex, Text, chakra } from '@chakra-ui/react'
import { Glass } from 'glisse'
import { useRef, useState, type FormEvent } from 'react'
import { ActivityResults } from './ActivityResults.tsx'
import { maxActivityQuestionLength } from './activitySearch.ts'
import { useActivityConversation } from './useActivityConversation.ts'
import { VoiceField, voiceGlassStyle } from './VoiceField.tsx'

function SearchLoading() {
  return (
    <Flex as={Glass} data-theme="light" role="status" aria-label="Ищем события и курсы"
      align="center" justify="center" h="50px" w="full" borderWidth="1px" borderColor="transparent" borderRadius="full"
      css={voiceGlassStyle}
    >
      <Text srOnly>Ищем события и курсы</Text>
      <Flex gap="2" _motionSafe={{ animation: 'fade-in 100ms ease-out 65ms both' }}>
        {[0, 90, 180].map(delay =>
          <Box as="span" aria-hidden="true" key={delay} boxSize="1.5" bg="hse.600" borderRadius="full"
            _motionSafe={{ animation: 'navigator-search-dot 650ms ease-in-out infinite', animationDelay: `${delay + 65}ms` }} />
        )}
      </Flex>
    </Flex>
  )
}

export function ActivitySearch() {
  const [input, setInput] = useState('')
  const conversation = useActivityConversation()
  const loading = conversation.initialPending
  const inputRef = useRef<HTMLInputElement>(null)
  const launcherRef = useRef<HTMLElement>(null)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!input.trim() || loading) return
    inputRef.current?.blur()
    void conversation.send(input, 'initial')
  }

  return (
    <chakra.section aria-label="Поиск по активностям" ref={launcherRef} tabIndex={-1}
      outline="none" position="sticky" bottom="max(0.5rem, env(safe-area-inset-bottom))" zIndex="sticky"
      w={{ base: 'calc(100% - 2rem)', md: 'calc(100% - 3rem)' }} maxW="49rem" mx="auto" mt={{ base: '5', md: '10' }}
      display="grid" gridTemplateColumns="minmax(0, 1fr)"
    >
      <chakra.form onSubmit={submit} w={loading ? '6rem' : 'min(14rem, 100%)'}
        maxW="calc(100% + 0.5rem)" justifySelf="unsafe center"
        _focusWithin={{ w: 'full' }}
        _motionSafe={{
          transition: 'width 160ms ease-out',
          _focusWithin: {
            transitionDuration: '210ms',
            transitionTimingFunction: 'linear(0, 0.36 14%, 0.68 29%, 0.92 47%, 1.02 72%, 1)',
            animationName: 'navigator-search-lift',
            animationDuration: '210ms',
            animationTimingFunction: 'ease-in-out',
          },
        }}
        onMouseDown={event => {
          // Keep the dictation button under the pointer until the click completes.
          if (event.button === 0 && event.target instanceof Element && event.target.closest('button')) event.preventDefault()
        }}
        onClickCapture={event => {
          if (event.target instanceof Element) event.target.closest('button')?.focus()
        }}
      >
        {loading ? <SearchLoading /> : (
          <VoiceField label="Спросить об активностях" placeholder="События и курсы" hideLabel enterKeyHint="search" glass
            value={input} setValue={setInput} maxLength={maxActivityQuestionLength} inputRef={inputRef} />
        )}
      </chakra.form>
      <ActivityResults turns={conversation.turns} open={conversation.open} onClose={conversation.dismiss}
        onFollowUp={question => { void conversation.send(question, 'follow-up') }} onRetry={conversation.retryLast}
        finalFocusEl={() => launcherRef.current} />
    </chakra.section>
  )
}
