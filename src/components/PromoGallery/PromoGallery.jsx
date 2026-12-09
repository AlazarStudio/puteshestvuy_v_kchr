import NewsGalleryBlock from '@/components/NewsGalleryBlock'
import styles from './PromoGallery.module.css'

/**
 * Фотогалерея акции: пока фотографий нет — плашка с текстом-заглушкой из админки.
 * Отдельно можно дать ссылку на полный фотобанк мероприятия.
 */
export default function PromoGallery({ images = [], stub, photoBankUrl, photoBankLabel }) {
  const text = (stub || '').trim()
  const bankUrl = String(photoBankUrl || '').trim()
  const bankLabel = String(photoBankLabel || '').trim() || 'Ссылка на фотобанк'

  // Ни фотографий, ни заглушки, ни фотобанка — блок не нужен целиком
  if (images.length === 0 && !text && !bankUrl) return null

  return (
    <section className={styles.section}>
      <div className={styles.head}>
        <h2 className={styles.title}>Фотогалерея</h2>
        {bankUrl && (
          <a
            href={bankUrl}
            className={styles.bankLink}
            target="_blank"
            rel="noopener noreferrer"
          >
            {bankLabel}
          </a>
        )}
      </div>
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
