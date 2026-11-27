import Seo from '@/components/Seo/Seo'
import styles from './MaintenanceScreen.module.css'

// Заглушка на время техработ: сайт закрыт для всех, кроме авторизованных.
// Включается/выключается через VITE_MAINTENANCE_MODE (см. src/lib/maintenance.js).
export default function MaintenanceScreen() {
  return (
    <>
      <Seo
        noindex
        title="Ведутся технические работы — Путешествуй КЧР"
        description="Сайт временно недоступен: ведутся технические работы. Скоро вернёмся."
      />
      <main className={styles.page}>
        <img className={styles.photo} src="/mountainBG.png" alt="" aria-hidden="true" />
        <div className={styles.overlay} aria-hidden="true" />

        <div className={styles.content}>
          <img
            className={styles.logo}
            src="/white_logo.png"
            alt="Путешествуй в КЧР"
            width={232}
            height={50}
          />

          <p className={styles.badge}>
            <span className={styles.dot} aria-hidden="true" />
            Технические работы
          </p>

          <h1 className={styles.title}>Сайт скоро вернётся</h1>

          <p className={styles.text}>
            Мы обновляем путеводитель по Карачаево-Черкесии: добавляем новые места,
            маршруты и услуги. Загляните чуть позже — приносим извинения за временные
            неудобства.
          </p>

          <div className={styles.progress} aria-hidden="true">
            <span className={styles.progressBar} />
          </div>
        </div>

        <p className={styles.foot}>Путешествуй в КЧР</p>
      </main>
    </>
  )
}
