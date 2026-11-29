import { Button, Field, Flex, Input, Text, Textarea, chakra } from '@chakra-ui/react'
import { useEffect, useRef, useState, type Dispatch, type RefObject, type SetStateAction } from 'react'

type Recognition = {
  lang: string
  onresult: ((event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type SpeechPlatform = {
  SpeechRecognition?: new () => Recognition
  webkitSpeechRecognition?: new () => Recognition
}

export function VoiceField({ label, placeholder, value, setValue, multiline = false, maxLength = 1000, search = false, inputRef }: {
  label: string
  placeholder: string
  value: string
  setValue: Dispatch<SetStateAction<string>>
  multiline?: boolean
  maxLength?: number
  search?: boolean
  inputRef?: RefObject<HTMLInputElement | null>
}) {
  const active = useRef<Recognition | null>(null)
  const [listening, setListening] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => () => {
    const recognition = active.current
    active.current = null
    recognition?.abort()
  }, [])

  function toggleDictation() {
    if (active.current) {
      active.current.stop()
      return
    }
    const platform = globalThis as SpeechPlatform
    const Recognition = platform.SpeechRecognition ?? platform.webkitSpeechRecognition
    if (!Recognition) {
      setNotice('Диктовка недоступна в этом браузере. Введи текст вручную.')
      return
    }

    try {
      const recognition = new Recognition()
      active.current = recognition
      recognition.lang = 'ru-RU'
      let heard = false

      recognition.onresult = event => {
        if (active.current !== recognition) return
        const transcript = Array.from(event.results).slice(event.resultIndex)
          .map(result => result[0]?.transcript.trim()).filter(Boolean).join(' ')
        if (!transcript) return
        heard = true
        setValue(previous => [previous.trimEnd(), transcript].filter(Boolean).join(' ').slice(0, maxLength))
      }
      recognition.onerror = ({ error }) => {
        if (active.current !== recognition) return
        active.current = null
        setListening(false)
        setNotice(error === 'not-allowed' || error === 'service-not-allowed'
          ? 'Доступ к микрофону закрыт. Введи текст вручную или измени разрешение браузера.'
          : error === 'no-speech' ? 'Речь не распознана. Повтори попытку или введи текст.'
            : 'Диктовка прервалась. Повтори попытку или введи текст.')
      }
      recognition.onend = () => {
        if (active.current !== recognition) return
        active.current = null
        setListening(false)
        setNotice(heard ? 'Диктовка завершена.' : 'Речь не распознана. Повтори попытку или введи текст.')
      }
      recognition.start()
      setListening(true)
      setNotice('Говори. Речь обрабатывает браузер или его сервис распознавания.')
    } catch {
      active.current = null
      setListening(false)
      setNotice('Не получилось начать диктовку. Введи текст вручную.')
    }
  }

  const attributes = {
    value, placeholder, maxLength, minW: 0, bg: 'catalog.surface', borderColor: 'catalog.border', borderRadius: 'xl',
    onChange: (event: { target: { value: string } }) => setValue(event.target.value),
  }

  return (
    <Field.Root gap="1.5">
      <Field.Label fontWeight="semibold">{label}</Field.Label>
      <Flex align="start" gap="2" w="full">
        {multiline ? <Textarea {...attributes} minH="28" resize="vertical" py="3" />
          : <Input {...attributes} ref={inputRef} type={search ? 'search' : 'text'} minH="12" />}
        <Button
          type="button" variant={listening ? 'solid' : 'ghost'} colorPalette={listening ? 'gsb' : 'hse'}
          minW="12" minH="12" flexShrink="0" borderRadius="full" bg={listening ? undefined : 'hse.50'}
          aria-label={listening ? `Остановить диктовку «${label}»` : `Продиктовать «${label}»`}
          aria-pressed={listening} onClick={toggleDictation}
        >
          <chakra.svg aria-hidden="true" viewBox="0 0 24 24" boxSize="5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
            {listening ? <rect x="7" y="7" width="10" height="10" rx="1" />
              : <path d="M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM6 11a6 6 0 0 0 12 0m-6 6v4m-3 0h6" />}
          </chakra.svg>
        </Button>
      </Flex>
      {notice && <Text role="status" color="catalog.muted" fontSize="sm">{notice}</Text>}
    </Field.Root>
  )
}
