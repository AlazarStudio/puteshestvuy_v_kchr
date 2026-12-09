import { useEffect, useMemo, useState } from 'react'
import PromoOfferCard from '@/components/PromoOfferCard/PromoOfferCard'
import { FALLBACK_PARTNER_TYPES } from '@/lib/partnerTypes'
import { publicPartnerTypesAPI } from '@/lib/api'
import styles from './PromoOffersBlock.module.css'

/** «Все · N» + типы, которые реально встречаются в этой акции */
export default function PromoOffersBlock({ offers = [] }) {
  const [active, setActive] = useState('')
  // Порядок чипов — как в справочнике типов; при сбое остаётся встроенный список
  const [typeOrder, setTypeOrder] = useState(FALLBACK_PARTNER_TYPES)

  useEffect(() => {
    let cancelled = false
    publicPartnerTypesAPI
      .getAll()
      .then(({ data }) => {
        if (cancelled) return
        const names = (data?.items || []).map((item) => item.name).filter(Boolean)
        if (names.length) setTypeOrder(names)
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [])

  const types = useMemo(() => {
    const present = new Set(offers.map((o) => o.partnerType).filter(Boolean))
    // Типы, которых нет в справочнике, не теряются: они встают в конец
    const ordered = [...new Set([...typeOrder, ...present])]
    return ordered.filter((type) => present.has(type))
  }, [offers, typeOrder])

  // Страховка: выбранный тип мог исчезнуть из новой акции — тогда показываем всё
  const current = types.includes(active) ? active : ''

  const visible = current ? offers.filter((o) => o.partnerType === current) : offers

  if (offers.length === 0) return null

  return (
    <section id="offers" className={styles.section}>
      <h2 className={styles.title}>Предложения партнёров</h2>

      <div className={styles.chips} role="group" aria-label="Фильтр по типу партнёра">
        <button
          type="button"
          className={styles.chip + (current ? '' : ' ' + styles.chipActive)}
          aria-pressed={!current}
          onClick={() => setActive('')}
        >
          Все · {offers.length}
        </button>
        {types.map((type) => (
          <button
            key={type}
            type="button"
            className={styles.chip + (current === type ? ' ' + styles.chipActive : '')}
            aria-pressed={current === type}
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
