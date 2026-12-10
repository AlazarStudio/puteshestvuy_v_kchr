import { useCookieConsent } from '@/contexts/CookieConsentContext'
import { hasMetrika } from '@/lib/externalServices'
import { LEGAL_PATHS } from '@/lib/legal'
import CookieSettingsModal from './CookieSettingsModal'
import styles from './CookieBanner.module.css'

export default function CookieBanner() {
  const { isDecided, isSettingsOpen, acceptAll, rejectOptional, openSettings } = useCookieConsent()
  // Состав сервисов в тексте баннера меняется вместе с ними: пока счётчик не задан,
  // обещать статистику нельзя
  const optionalList = hasMetrika
    ? 'статистику посещаемости, онлайн-чат и переводчик'
    : 'онлайн-чат и переводчик'

  return (
    <>
      {!isDecided && !isSettingsOpen && (
        <div className={styles.banner} role="dialog" aria-label="Использование файлов cookie">
          <div className={styles.inner}>
            <div className={styles.copy}>
              <p className={styles.text}>
                Мы используем необходимые cookie для работы и безопасности сайта. С вашего согласия мы
                также можем включить {optionalList}, которые передают технические данные внешним
                поставщикам. Вы можете принять все, отклонить необязательные или настроить выбор.
              </p>

              <div className={styles.links}>
                <a href={LEGAL_PATHS.cookiePolicy} target="_blank" rel="noopener noreferrer" className={styles.link}>
                  Политика cookie
                </a>
                <a href={LEGAL_PATHS.privacyPolicy} target="_blank" rel="noopener noreferrer" className={styles.link}>
                  Политика обработки персональных данных
                </a>
              </div>
            </div>

            <div className={styles.actions}>
              <button type="button" className={styles.btn} onClick={acceptAll}>
                Принять все
              </button>
              <button type="button" className={styles.btn} onClick={rejectOptional}>
                Отклонить необязательные
              </button>
              <button type="button" className={styles.btnGhost} onClick={openSettings}>
                Настроить
              </button>
            </div>
          </div>
        </div>
      )}

      <CookieSettingsModal />
    </>
  )
}
