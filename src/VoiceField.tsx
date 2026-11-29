import { Button, Field, Flex, Input, Text, Textarea, chakra } from '@chakra-ui/react'
import { Glass } from 'glisse'
import { useEffect, useRef, useState, type Dispatch, type HTMLAttributes, type RefObject, type SetStateAction } from 'react'

export const voiceGlassStyle = {
  '--lg-glass': '{colors.whiteAlpha.700}',
  '--lg-edge': '{colors.catalog.border}',
  '--lg-drop': 'transparent',
  '--lg-blur': '8px',
  '--lg-glass-bend': '0.22',
  '--lg-glass-dispersion': '0.04',
  '--lg-rim-shine': '0.18',
}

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

export function VoiceField({
  label, placeholder, value, setValue, multiline = false, autoGrow = false, resize = 'vertical', maxLength = 1000,
  search = false, inputRef, hideLabel = false, enterKeyHint, glass = false, neutralFocus = glass,
}: {
  label: string
  placeholder: string
  value: string
  setValue: Dispatch<SetStateAction<string>>
  multiline?: boolean
  autoGrow?: boolean
  resize?: 'none' | 'vertical'
  maxLength?: number
  search?: boolean
  inputRef?: RefObject<HTMLInputElement | null>
  hideLabel?: boolean
  enterKeyHint?: HTMLAttributes<HTMLInputElement>['enterKeyHint']
  glass?: boolean
  neutralFocus?: boolean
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
    value, placeholder, maxLength, minW: 0, width: 'full', flex: '1', fontSize: 'md', outline: 'none',
    bg: 'transparent', ps: '4', pe: '1',
    _placeholder: { color: 'catalog.muted' },
    onChange: (event: { target: { value: string } }) => setValue(event.target.value),
  }

  return (
    <Field.Root gap="1.5">
      <Field.Label fontWeight="semibold" srOnly={hideLabel}>{label}</Field.Label>
      <Flex as={glass ? Glass : undefined} data-theme={glass ? 'light' : undefined}
        align={multiline ? 'start' : 'center'} width="full" bg={glass ? undefined : 'catalog.surface'} pe="1"
        borderWidth="1px" borderColor={glass ? 'transparent' : 'catalog.border'} borderRadius={multiline ? '2xl' : 'full'}
        css={glass ? voiceGlassStyle : undefined}
        _focusWithin={neutralFocus
          ? { borderColor: 'blackAlpha.500' }
          : { outline: '2px solid', outlineColor: 'hse.700', outlineOffset: '1px' }}>
        {multiline ? <Textarea {...attributes} unstyled minH="32" resize={resize} py="3.5"
          fieldSizing={autoGrow ? 'content' : undefined} maxH={autoGrow ? '80' : undefined} />
          : <Input {...attributes} unstyled ref={inputRef} type={search ? 'search' : 'text'} enterKeyHint={enterKeyHint} minH="12" />}
        <Button
          type="button" variant="ghost" colorPalette={listening ? 'gsb' : 'hse'}
          size="sm" minW="11" minH="11" px="0" flexShrink="0" borderRadius="full" mt={multiline ? '1' : undefined}
          bg={listening ? 'gsb.50' : undefined}
          _focusVisible={neutralFocus ? { outline: '2px solid', outlineColor: 'blackAlpha.700', outlineOffset: '-2px' } : undefined}
          aria-label={listening ? `Остановить диктовку «${label}»` : `Продиктовать «${label}»`}
          aria-pressed={listening} onClick={toggleDictation}
        >
          <chakra.svg aria-hidden="true" viewBox="0 0 24 24" boxSize="5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
            {listening ? <path d="M5 10v4m3.5-7v10m3.5-13v16m3.5-13v10m3.5-7v4" />
              : <path d="M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM6 11a6 6 0 0 0 12 0m-6 6v4m-3 0h6" />}
          </chakra.svg>
        </Button>
      </Flex>
      {notice && <Text role="status" color="catalog.muted" fontSize="sm">{notice}</Text>}
    </Field.Root>
  )
}
