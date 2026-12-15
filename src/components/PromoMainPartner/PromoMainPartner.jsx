import { Link } from 'react-router-dom'
import AppImage from '@/components/ui/AppImage'
import { partnerInitials } from '@/lib/partnerTypes'
import { isDarkColor, normalizeHex } from '@/lib/promoColors'
import { formatOfferSchedule } from '@/utils/eventDate'
import styles from './PromoMainPartner.module.css'

export default function PromoMainPartner({ offer }) {
  if (!offer || !offer.partner) return null
  const { partner } = offer
  const telHref = partner.phone ? 'tel:' + partner.phone.replace(/[^+0-9]/g, '') : null
  const schedule = formatOfferSchedule(offer, partner.location)
  // Плашка редактируемая; у генерального по умолчанию свой текст
  const badge = String(offer.badge || '').trim() || 'Генеральный партнёр'
  // Как и у обычных предложений: партнёр из каталога открывается по названию
  const partnerLink =
    partner.fromCatalog && partner.serviceSlug ? '/services/' + partner.serviceSlug : null

  const cardColor = normalizeHex(offer.cardColor)
  const cardClass = [
    styles.card,
    cardColor && isDarkColor(cardColor) ? styles.cardDark : '',
  ].filter(Boolean).join(' ')

  return (
    <section className={cardClass} style={cardColor ? { background: cardColor } : undefined}>
      <div className={styles.logoWrap}>
        {partner.icon ? (
          <AppImage src={partner.icon} alt={partner.name || ''} className={styles.logo} />
        ) : (
          <span className={styles.initials}>{partnerInitials(partner.name)}</span>
        )}
      </div>

      <div className={styles.body}>
        <div className={styles.label}>{badge}</div>
        {partnerLink ? (
          <h2 className={styles.name}><Link to={partnerLink}>{partner.name}</Link></h2>
        ) : (
          <h2 className={styles.name}>{partner.name}</h2>
        )}

        {offer.value && <div className={styles.value}>{offer.value}</div>}
        {offer.offerText && <div className={styles.offerText}>{offer.offerText}</div>}

        <div className={styles.meta}>
          {partner.location && <span>{partner.location}</span>}
          {schedule && <span>{schedule}</span>}
        </div>

        {offer.howToGet && (
          <div className={styles.howTo}>
            <div className={styles.howToTitle}>Как получить</div>
            <p className={styles.howToText}>{offer.howToGet}</p>
          </div>
        )}

        <div className={styles.contacts}>
          {telHref && <a href={telHref}>{partner.phone}</a>}
          {partner.email && <a href={'mailto:' + partner.email}>{partner.email}</a>}
          {partner.site && <a href={partner.site} target="_blank" rel="noopener noreferrer">Сайт партнёра</a>}
        </div>
      </div>
    </section>
  )
}
