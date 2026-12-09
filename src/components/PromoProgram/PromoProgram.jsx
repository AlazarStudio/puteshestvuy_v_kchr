import { Link } from 'react-router-dom'
import AppImage from '@/components/ui/AppImage'
import RichTextContent from '@/components/RichTextContent/RichTextContent'
import styles from './PromoProgram.module.css'

/**
 * Афиша мероприятия по образцу генерального партнёра: слева изображение события
 * во всю высоту карточки, справа название, описание и переход на страницу события.
 * Событие не обязательно — без него блока нет.
 */
export default function PromoProgram({ promotion }) {
  const event = promotion.event || null
  if (!event) return null

  const image = event.cardImage || event.image

  return (
    <section id="event" className={image ? styles.section : styles.section + ' ' + styles.sectionNoImage}>
      {image && (
        <div className={styles.imageWrap}>
          <AppImage src={image} alt={event.title} className={styles.image} />
        </div>
      )}

      <div className={styles.body}>
        <div className={styles.label}>Афиша мероприятия</div>
        <h2 className={styles.title}>{event.title}</h2>
        {event.shortDescription && (
          <RichTextContent html={event.shortDescription} className={styles.desc} />
        )}
        {event.category && <div className={styles.subline}>{event.category}</div>}
        <Link to={'/events/' + event.slug} className={styles.link}>Перейти к афише</Link>
      </div>
    </section>
  )
}
