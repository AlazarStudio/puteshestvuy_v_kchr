import { Link } from 'react-router-dom'
import AppImage from '@/components/ui/AppImage'
import { partnerInitials, partnerTypeColor } from '@/lib/partnerTypes'
import { isDarkColor, normalizeHex } from '@/lib/promoColors'
import { formatOfferSchedule } from '@/utils/eventDate'
import styles from './PromoOfferCard.module.css'

/** Одна карточка предложения: квадрат партнёра слева, текст справа */
export default function PromoOfferCard({ offer }) {
  if (!offer || !offer.partner) return null
  const { partner } = offer
  const telHref = partner.phone ? 'tel:' + partner.phone.replace(/[^+0-9]/g, '') : null
  const schedule = formatOfferSchedule(offer, partner.location)

  const cardColor = normalizeHex(offer.cardColor)
  // Плашка — свой текст партнёра; тип показывается отдельной подписью и не конкурирует с ней
  const badgeText = String(offer.badge || '').trim()
  const placeholderBg = partnerTypeColor(offer.partnerType)

  const cardClass = [
    styles.card,
    cardColor && isDarkColor(cardColor) ? styles.cardDark : '',
  ].filter(Boolean).join(' ')

  // Партнёра из каталога открываем по названию: отдельная ссылка «Карточка партнёра» не нужна
  const partnerLink =
    partner.fromCatalog && partner.serviceSlug ? '/services/' + partner.serviceSlug : null

  return (
    <article className={cardClass} style={cardColor ? { background: cardColor } : undefined}>
      {/* Квадрат партнёра: треть ширины карточки, всегда 1:1 */}
      <div className={styles.media}>
        {partner.icon ? (
          <AppImage src={partner.icon} alt={partner.name || ''} className={styles.image} />
        ) : (
          <span className={styles.initials} style={{ background: placeholderBg }}>
            {partnerInitials(partner.name)}
          </span>
        )}
      </div>

      <div className={styles.body}>
        {/* Плашка в стиле «Генеральный партнёр»: подпись, а не цветная пилюля */}
        {badgeText && <div className={styles.badge}>{badgeText}</div>}
        {offer.partnerType && <div className={styles.type}>{offer.partnerType}</div>}

        {partnerLink ? (
          <Link to={partnerLink} className={styles.name}>{partner.name}</Link>
        ) : (
          <div className={styles.name}>{partner.name}</div>
        )}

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
        </footer>
      </div>
    </article>
  )
}
