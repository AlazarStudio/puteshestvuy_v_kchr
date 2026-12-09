import { Link } from 'react-router-dom'
import EventBlock from '@/components/EventBlock/EventBlock'
import RichTextContent from '@/components/RichTextContent/RichTextContent'
import styles from './PromoProgram.module.css'

/**
 * Афиша мероприятия по макету: слева карточка события, справа название и описание
 * афиши с переходом на страницу события. Событие не обязательно: без него блока нет.
 */
export default function PromoProgram({ promotion }) {
  const event = promotion.event || null
  if (!event) return null

  return (
    <section id="event" className={styles.section}>
      <div className={styles.eventCol}>
        <EventBlock event={event} />
      </div>

      <div className={styles.programCol}>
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
