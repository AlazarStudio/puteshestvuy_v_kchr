import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import CenterBlock from '@/components/CenterBlock/CenterBlock'
import Seo from '@/components/Seo/Seo'
import AppImage from '@/components/ui/AppImage'
import YandexMapPlace from '@/components/YandexMapPlace'
import PromoMainPartner from '@/components/PromoMainPartner/PromoMainPartner'
import PromoOffersBlock from '@/components/PromoOffersBlock/PromoOffersBlock'
import PromoProgram from '@/components/PromoProgram/PromoProgram'
import PromoGallery from '@/components/PromoGallery/PromoGallery'
import { breadcrumbList } from '@/lib/seo/schema'
import { absoluteUrl, truncate } from '@/lib/seo/config'
import { publicPromotionsAPI, getImageUrl } from '@/lib/api'
import { formatEventDate } from '@/utils/eventDate'
import styles from './PromoDetail.module.css'

const BreadcrumbArrow = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
    <path d="M6 12L10 8L6 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export default function PromoDetail({ slug }) {
  const [promotion, setPromotion] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [slug])

  useEffect(() => {
    let cancelled = false
    async function fetchData() {
      try {
        setLoading(true)
        setError(null)
        const { data } = await publicPromotionsAPI.getByIdOrSlug(slug)
        if (!cancelled) setPromotion(data)
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.status === 404 ? 'Акция не найдена' : 'Ошибка загрузки')
          setPromotion(null)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    fetchData()
    return () => {
      cancelled = true
    }
  }, [slug])

  if (loading) {
    return (
      <main className={styles.main}>
        <Seo noindex title="Акция — Путешествуй КЧР" />
        <CenterBlock>
          <div className={styles.loading}>
            {/* h1 нужен и в служебных состояниях: без него страница идёт без заголовка */}
            <h1 className={styles.stateTitle}>Загрузка…</h1>
          </div>
        </CenterBlock>
      </main>
    )
  }

  if (error || !promotion) {
    return (
      <main className={styles.main}>
        <Seo noindex title="Акция — Путешествуй КЧР" />
        <CenterBlock>
          <div className={styles.error}>
            <h1 className={styles.stateTitle}>{error || 'Акция не найдена'}</h1>
          </div>
          <Link to="/promo" className={styles.backLink}>← Все акции</Link>
        </CenterBlock>
      </main>
    )
  }

  const offers = promotion.offers || []
  const mainPartner = offers.find((o) => o.isMainPartner) || null
  const gridOffers = offers.filter((o) => !o.isMainPartner)
  const date = formatEventDate(promotion.startAt, promotion.endAt)
  const priceAndAge = [promotion.price, promotion.ageLimit].filter(Boolean).join(' · ')
  const hasCoords =
    promotion.latitude != null && promotion.longitude != null &&
    Number(promotion.latitude) && Number(promotion.longitude)
  const seoDesc = truncate(
    promotion.shortDescription || [date, promotion.location].filter(Boolean).join(', ') || promotion.title,
    160
  )

  return (
    <main className={styles.main}>
      <Seo
        title={promotion.title + ' — акции и предложения КЧР'}
        description={seoDesc}
        path={'/promo/' + promotion.slug}
        type="article"
        image={promotion.image ? getImageUrl(promotion.image) : undefined}
        jsonLd={[
          breadcrumbList([
            { name: 'Главная', url: absoluteUrl('/') },
            { name: 'Акции и предложения', url: absoluteUrl('/promo') },
            { name: promotion.title, url: absoluteUrl('/promo/' + promotion.slug) },
          ]),
        ]}
      />

      {/* Без обложки hero — одна колонка на всю ширину, без пустой тёмной половины */}
      <section className={promotion.image ? styles.hero : styles.hero + ' ' + styles.heroNoImage}>
        {promotion.image && (
          <div className={styles.heroImage}>
            <AppImage src={promotion.image} alt={promotion.title} variant="cover" eager />
          </div>
        )}
        <div className={styles.heroPanel}>
          <h1 className={styles.heroTitle}>{promotion.title}</h1>
          {date && <div className={styles.heroDate}>{date}</div>}
          {priceAndAge && <div className={styles.heroMeta}>{priceAndAge}</div>}
          <div className={styles.heroActions}>
            <a href="#offers" className={styles.heroBtn}>Смотреть акции</a>
            {promotion.event && (
              <a href="#event" className={styles.heroLink}>Афиша мероприятия</a>
            )}
          </div>
        </div>
      </section>

      <CenterBlock>
        {/* Боковые отступы контента на мобильном: у CenterBlock их нет */}
        <div className={styles.content}>
          <div className={styles.breadCrumbs}>
            <Link to="/">Главная</Link>
            <BreadcrumbArrow />
            <Link to="/promo">Акции и предложения</Link>
            <BreadcrumbArrow />
            <span>{promotion.title}</span>
          </div>

          {promotion.shortDescription && (
            <p className={styles.lead}>{promotion.shortDescription}</p>
          )}

          {mainPartner && <PromoMainPartner offer={mainPartner} />}

          <PromoOffersBlock offers={gridOffers} />

          <PromoProgram promotion={promotion} />

          {hasCoords && (
            <section className={styles.mapSection}>
              <h2 className={styles.sectionTitle}>Как добраться</h2>
              <YandexMapPlace
                latitude={promotion.latitude}
                longitude={promotion.longitude}
                title={promotion.title}
                location={promotion.location}
                image={promotion.image}
              />
            </section>
          )}

          <PromoGallery images={promotion.images || []} stub={promotion.galleryStub} />
        </div>
      </CenterBlock>
    </main>
  )
}
