import { useMemo, useState } from 'react'
import PromoOfferCard from '@/components/PromoOfferCard/PromoOfferCard'
import { PARTNER_TYPES } from '@/lib/partnerTypes'
import styles from './PromoOffersBlock.module.css'

/** «Все · N» + типы, которые реально встречаются в этой акции */
export default function PromoOffersBlock({ offers = [] }) {
  const [active, setActive] = useState('')

  const types = useMemo(() => {
    const present = new Set(offers.map((o) => o.partnerType).filter(Boolean))
    return PARTNER_TYPES.filter((t) => present.has(t))
  }, [offers])

  const visible = active ? offers.filter((o) => o.partnerType === active) : offers

  if (offers.length === 0) return null

  return (
    <section id="offers" className={styles.section}>
      <h2 className={styles.title}>Предложения партнёров</h2>

      <div className={styles.chips}>
        <button
          type="button"
          className={styles.chip + (active ? '' : ' ' + styles.chipActive)}
          onClick={() => setActive('')}
        >
          Все · {offers.length}
        </button>
        {types.map((type) => (
          <button
            key={type}
            type="button"
            className={styles.chip + (active === type ? ' ' + styles.chipActive : '')}
            onClick={() => setActive(type)}
          >
            {type}
          </button>
        ))}
      </div>

      <div className={styles.grid}>
        {visible.map((offer) => (
          <PromoOfferCard key={offer.id} offer={offer} />
        ))}
      </div>
    </section>
  )
}
