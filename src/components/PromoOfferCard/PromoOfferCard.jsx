import { Link } from 'react-router-dom'
import AppImage from '@/components/ui/AppImage'
import { partnerInitials, partnerTypeColor } from '@/lib/partnerTypes'
import { formatOfferSchedule } from '@/utils/eventDate'
import styles from './PromoOfferCard.module.css'

/** Одна карточка предложения: партнёр, скидка, условия, «как получить» и контакты */
export default function PromoOfferCard({ offer }) {
  if (!offer || !offer.partner) return null
  const { partner } = offer
  const telHref = partner.phone ? 'tel:' + partner.phone.replace(/[^+0-9]/g, '') : null
  const schedule = formatOfferSchedule(offer, partner.location)

  return (
    <article className={styles.card}>
      <header className={styles.head}>
        {/* Подложка нужна только инициалам: логотип лежит поверх своей картинки */}
        <div
          className={styles.iconWrap}
          style={partner.icon ? undefined : { background: partnerTypeColor(offer.partnerType) }}
        >
          {partner.icon ? (
            <AppImage src={partner.icon} alt={partner.name || ''} className={styles.icon} />
          ) : (
            <span className={styles.initials}>{partnerInitials(partner.name)}</span>
          )}
        </div>
        <div className={styles.headText}>
          {offer.partnerType && <div className={styles.type}>{offer.partnerType}</div>}
          <div className={styles.name}>{partner.name}</div>
        </div>
      </header>

      {offer.value && <div className={styles.value}>{offer.value}</div>}
      {offer.offerText && <div className={styles.offerText}>{offer.offerText}</div>}

      <div className={styles.meta}>
        {partner.location && (
          <div className={styles.metaRow}>
            <img src="/place_black.png" alt="" />
            {partner.location}
          </div>
        )}
        {schedule && <div className={styles.metaRow}>{schedule}</div>}
      </div>

      {offer.howToGet && (
        <div className={styles.howTo}>
          <div className={styles.howToTitle}>Как получить</div>
          <p className={styles.howToText}>{offer.howToGet}</p>
        </div>
      )}

      <footer className={styles.contacts}>
        {telHref && <a href={telHref}>{partner.phone}</a>}
        {partner.email && <a href={'mailto:' + partner.email}>{partner.email}</a>}
        {partner.site && (
          <a href={partner.site} target="_blank" rel="noopener noreferrer">Сайт партнёра</a>
        )}
        {partner.fromCatalog && partner.serviceSlug && (
          <Link to={'/services/' + partner.serviceSlug} className={styles.cardLink}>Карточка партнёра</Link>
        )}
      </footer>
    </article>
  )
}
