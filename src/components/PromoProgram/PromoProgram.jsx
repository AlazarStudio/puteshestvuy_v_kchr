import EventBlock from '@/components/EventBlock/EventBlock'
import styles from './PromoProgram.module.css'

/**
 * Афиша мероприятия по макету: слева существующая карточка события, справа программа.
 * Событие не обязательно: акция может идти без него, тогда остаётся только программа
 */
export default function PromoProgram({ promotion }) {
  const items = promotion.programItems || []
  const event = promotion.event || null
  const hasProgram = items.length > 0 || Boolean(promotion.programTitle)

  if (!hasProgram && !event) return null

  const subline = [promotion.location, promotion.price, promotion.ageLimit].filter(Boolean).join(' · ')

  // Без события программа занимает всю ширину, без программы — не оставляем пустую колонку
  const sectionClass = [
    styles.section,
    event ? '' : styles.sectionSolo,
    event && !hasProgram ? styles.sectionEventOnly : '',
  ].filter(Boolean).join(' ')

  return (
    <section id="program" className={sectionClass}>
      {event ? (
        <div className={styles.eventCol}>
          <EventBlock event={event} />
        </div>
      ) : null}

      {hasProgram && (
        <div className={styles.programCol}>
          <div className={styles.label}>Афиша мероприятия</div>
          {/* Пункты без названия программы не должны оставаться без заголовка */}
          <h2 className={styles.title}>{promotion.programTitle || 'Программа'}</h2>
          {subline && <div className={styles.subline}>{subline}</div>}
          {items.length > 0 && (
            <ul className={styles.list}>
              {items.map((item, i) => (
                <li key={i} className={styles.item}>{item}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}
