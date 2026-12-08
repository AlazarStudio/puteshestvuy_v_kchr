import { Link } from 'react-router-dom'
import AppImage from '@/components/ui/AppImage'
import { formatEventDateShort } from '@/utils/eventDate'
import styles from './PromoCard.module.css'

export default function PromoCard({ promotion }) {
  if (!promotion) return null
  const date = formatEventDateShort(promotion.startAt, promotion.endAt)
  const img = promotion.cardImage || promotion.image

  return (
    <Link to={'/promo/' + promotion.slug} className={styles.card}>
      <div className={styles.imgWrap}>
        {img && <AppImage src={img} alt={promotion.title} />}
      </div>
      <div className={styles.body}>
        {date && <div className={styles.date}>{date}</div>}
        <div className={styles.title}>{promotion.title}</div>
        {promotion.location && (
          <div className={styles.location}>
            <img src="/place_black.png" alt="" />
            {promotion.location}
          </div>
        )}
      </div>
    </Link>
  )
}
