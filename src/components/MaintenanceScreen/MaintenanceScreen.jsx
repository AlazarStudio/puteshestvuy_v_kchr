import { useEffect, useState } from 'react'
import Seo from '@/components/Seo/Seo'
import { publicHomeAPI, getImageUrl } from '@/lib/api'
import styles from './MaintenanceScreen.module.css'

const DEFAULT_PHOTO = '/mountainBG.png'

// Заглушка на время техработ: сайт закрыт для всех, кроме авторизованных.
// Включается/выключается через VITE_MAINTENANCE_MODE (см. src/lib/maintenance.js).
export default function MaintenanceScreen() {
  // Фон берём из настроек главной, если удалось спросить (ручка открыта и под техработами)
  const [photo, setPhoto] = useState(DEFAULT_PHOTO)

  useEffect(() => {
    let cancelled = false
    publicHomeAPI.getBackground()
      .then(({ data }) => {
        const background = data?.backgroundImage
        if (!cancelled && background) setPhoto(getImageUrl(background))
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [])

  return (
    <>
      <Seo
        noindex
        title="Ведутся технические работы — Путешествуй КЧР"
        description="Сайт временно недоступен: ведутся технические работы. Скоро вернёмся."
      />
      <main className={styles.page}>
        <img
          className={styles.photo}
          src={photo}
          alt=""
          aria-hidden="true"
          onError={() => { if (photo !== DEFAULT_PHOTO) setPhoto(DEFAULT_PHOTO) }}
        />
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
