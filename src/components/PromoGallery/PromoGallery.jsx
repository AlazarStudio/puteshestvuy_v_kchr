import NewsGalleryBlock from '@/components/NewsGalleryBlock'
import styles from './PromoGallery.module.css'

/** Фотогалерея акции: пока фотографий нет — плашка с текстом-заглушкой из админки */
export default function PromoGallery({ images = [], stub }) {
  const text = (stub || '').trim()

  // Ни фотографий, ни заглушки — блок не нужен целиком (вместе с заголовком)
  if (images.length === 0 && !text) return null

  return (
    <section className={styles.section}>
      <h2 className={styles.title}>Фотогалерея</h2>
      {images.length > 0 ? (
        <NewsGalleryBlock images={images} />
      ) : text ? (
        <div className={styles.stub}>
          <div className={styles.stubText}>{text}</div>
        </div>
      ) : null}
    </section>
  )
}
