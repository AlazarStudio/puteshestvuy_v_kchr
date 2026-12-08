import EventBlock from '@/components/EventBlock/EventBlock'
import styles from './PromoProgram.module.css'

/**
 * Афиша мероприятия по макету: слева существующая карточка события, справа программа.
 * Событие не обязательно: акция может идти без него, тогда остаётся только программа
 */
export default function PromoProgram({ promotion }) {
  const items = promotion.programItems || []
  const event = promotion.event || null
  const hasProgram = items.length > 0 || promotion.programTitle

  if (!hasProgram && !event) return null

  const subline = [promotion.location, promotion.price, promotion.ageLimit].filter(Boolean).join(' · ')

  return (
    <section id="program" className={styles.section + (event ? '' : ' ' + styles.sectionSolo)}>
      {event ? (
        <div className={styles.eventCol}>
          <EventBlock event={event} />
        </div>
      ) : null}

      <div className={styles.programCol}>
        <div className={styles.label}>Афиша мероприятия</div>
        {promotion.programTitle && <h2 className={styles.title}>{promotion.programTitle}</h2>}
        {subline && <div className={styles.subline}>{subline}</div>}
        {items.length > 0 && (
          <ul className={styles.list}>
            {items.map((item, i) => (
              <li key={i} className={styles.item}>{item}</li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
