import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react'
import { useLocation } from 'react-router-dom'
import { loadService, isServiceLoaded, clearGoogleTranslateCookies, clearMetrikaCookies, hasMetrika } from '@/lib/externalServices'

const STORAGE_KEY = 'cookie_consent_v2'
// Старый ключ хранил строку 'accepted' от баннера с единственной кнопкой.
// Тот выбор не был согласием на внешние сервисы, поэтому не переносится.
const LEGACY_STORAGE_KEY = 'cookie_consent'

export const OPTIONAL_SERVICES = [
  {
    id: 'jivo',
    title: 'Онлайн-чат JivoSite',
    description:
      'Виджет чата на страницах сайта. Поставщику передаются IP-адрес, сведения о браузере и устройстве, адрес страницы, дата и время, а также введённые вами сообщения и контакты.',
  },
  {
    id: 'googleTranslate',
    title: 'Переводчик Google Translate',
    description:
      'Перевод интерфейса на английский язык. Поставщику передаются IP-адрес, сведения о браузере и устройстве, адрес страницы, дата и время.',
  },
  // Метрика появляется в панели только когда задан номер счётчика (VITE_YANDEX_METRIKA_ID);
  // до утверждения текста политики куки на проде он не задаётся
  ...(hasMetrika
    ? [
        {
          id: 'metrika',
          title: 'Яндекс.Метрика',
          description:
            'Статистика посещаемости: просмотры страниц, источник перехода, глубина просмотра и запись действий на странице (Вебвизор). Поставщику передаются IP-адрес, сведения о браузере и устройстве, адреса просмотренных страниц, дата и время; используются cookie _ym_uid, _ym_d, _ym_isad, _ym_visorc сроком до 1 года.',
        },
      ]
    : []),
]

const NONE = OPTIONAL_SERVICES.reduce((acc, service) => ({ ...acc, [service.id]: false }), {})
const ALL = OPTIONAL_SERVICES.reduce((acc, service) => ({ ...acc, [service.id]: true }), {})

function readStoredServices() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    // Появился сервис, о котором пользователь ещё не решал (например, Метрика) —
    // решение считается неполным, баннер показывается заново
    const decided = parsed.services || {}
    if (OPTIONAL_SERVICES.some(({ id }) => !(id in decided))) return null
    return { ...NONE, ...decided }
  } catch {
    return null
  }
}

const CookieConsentContext = createContext(null)

export function CookieConsentProvider({ children }) {
  const [services, setServices] = useState(() => readStoredServices() || NONE)
  const [isDecided, setIsDecided] = useState(() => readStoredServices() !== null)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const { pathname } = useLocation()
  // В админке внешние сервисы не подключаем: чат перекрывает интерфейс, Метрика там всё равно
  // не считает хиты. Вернулись на сайт — эффект догоняет загрузку по тому же согласию.
  const isAdminPath = pathname?.startsWith('/admin')

  useEffect(() => {
    localStorage.removeItem(LEGACY_STORAGE_KEY)
  }, [])

  useEffect(() => {
    if (!isDecided || isAdminPath) return
    OPTIONAL_SERVICES.forEach(({ id }) => {
      if (services[id]) loadService(id)
    })
  }, [isDecided, services, isAdminPath])

  const save = useCallback((next) => {
    // Уже загруженный виджет со страницы не убрать — отзыв применяем перезагрузкой
    const needsReload = OPTIONAL_SERVICES.some(({ id }) => !next[id] && isServiceLoaded(id))

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: 1, decidedAt: new Date().toISOString(), services: next })
    )
    setServices(next)
    setIsDecided(true)
    setIsSettingsOpen(false)

    if (!next.googleTranslate) clearGoogleTranslateCookies()
    // Отказ от статистики: идентификаторы счётчика убираем сразу, до перезагрузки —
    // после неё скрипт уже не загрузится, и отзыв будет действовать на будущее
    if (!next.metrika) clearMetrikaCookies()
    if (needsReload) window.location.reload()
  }, [])

  const value = useMemo(
    () => ({
      services,
      isDecided,
      isSettingsOpen,
      isAllowed: (id) => Boolean(services[id]),
      acceptAll: () => save({ ...ALL }),
      rejectOptional: () => save({ ...NONE }),
      save,
      openSettings: () => setIsSettingsOpen(true),
      closeSettings: () => setIsSettingsOpen(false),
    }),
    [services, isDecided, isSettingsOpen, save]
  )

  return <CookieConsentContext.Provider value={value}>{children}</CookieConsentContext.Provider>
}

export function useCookieConsent() {
  const context = useContext(CookieConsentContext)
  if (!context) throw new Error('useCookieConsent должен использоваться внутри CookieConsentProvider')
  return context
}
