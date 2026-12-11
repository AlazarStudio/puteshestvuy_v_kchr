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
import RichTextContent from '@/components/RichTextContent/RichTextContent'
import { breadcrumbList } from '@/lib/seo/schema'
import { absoluteUrl, stripHtml, truncate } from '@/lib/seo/config'
import { publicPromotionsAPI, getImageUrl } from '@/lib/api'
import { formatEventDate } from '@/utils/eventDate'
import styles from './PromoDetail.module.css'

const isExternalLink = (href) => /^https?:\/\//i.test(href)

/** Кнопка баннера: внешняя ссылка, якорь или внутренний маршрут. Оформление всегда одно — плашка */
function HeroAction({ text, href }) {
  const className = styles.heroBtn
  if (isExternalLink(href)) {
    return (
      <a href={href} className={className} target="_blank" rel="noopener noreferrer">{text}</a>
    )
  }
  if (String(href).startsWith('#')) {
    return <a href={href} className={className}>{text}</a>
  }
  return <Link to={href} className={className}>{text}</Link>
}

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
  // Кнопки баннера задаются только в админке: своих кнопок нет — блока нет
  const heroButtons = Array.isArray(promotion.heroButtons)
    ? promotion.heroButtons.filter((button) => button?.text && button?.href)
    : []

  // Quill сохраняет пустую правку как «<p><br></p>» — без проверки на пустой HTML
  // оставался бы пустой абзац с отступом до блока партнёра
  const hasDescription = stripHtml(promotion.shortDescription || '').length > 0

  const isWide = promotion.heroStyle === 'wide'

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

      {/* Широкий баннер — только обложка на всю ширину; текст и кнопки переехали под неё.
          Обложка показывается целиком: высоту задаёт её пропорция, поля забирает размытая
          копия той же картинки — ничего не обрезается. Без обложки секцию не рендерим */}
      {isWide && promotion.image && (
        <section className={styles.heroWideImageOnly}>
          <div
            className={styles.heroWideBackdrop}
            style={{ backgroundImage: `url(${getImageUrl(promotion.image)})` }}
            aria-hidden="true"
          />
          <AppImage
            src={promotion.image}
            alt={promotion.title}
            variant="cover"
            eager
            className={styles.heroWideImage}
          />
        </section>
      )}

      {!isWide && (
        /* Классический баннер: картинка слева, панель справа; без обложки — одна колонка */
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
            {heroButtons.length > 0 && (
              <div className={styles.heroActions}>
                {heroButtons.map((button, index) => (
                  <HeroAction
                    key={button.text + index}
                    text={button.text}
                    href={button.href}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      <CenterBlock>
        {/* Боковые отступы контента на мобильном: у CenterBlock их нет */}
        <div className={isWide && !promotion.image ? styles.content + ' ' + styles.contentNoCover : styles.content}>
          <div className={styles.breadCrumbs}>
            <Link to="/">Главная</Link>
            <BreadcrumbArrow />
            <Link to="/promo">Акции и предложения</Link>
            <BreadcrumbArrow />
            <span>{promotion.title}</span>
          </div>

          {/* Широкий баннер: заголовок, даты, мета и кнопки идут под обложкой, перед описанием */}
          {isWide && (
            <div className={styles.heroInfo}>
              <h1 className={styles.heroInfoTitle}>{promotion.title}</h1>
              {date && <div className={styles.heroInfoDate}>{date}</div>}
              {priceAndAge && <div className={styles.heroInfoMeta}>{priceAndAge}</div>}
              {heroButtons.length > 0 && (
                <div className={styles.heroActions}>
                  {heroButtons.map((button, index) => (
                    <HeroAction
                      key={button.text + index}
                      text={button.text}
                      href={button.href}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Краткое описание редактируется в RichTextEditor — в БД лежит HTML, выводим через санитайзер */}
          {hasDescription && (
            <RichTextContent html={promotion.shortDescription} className={styles.lead} />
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

          <PromoGallery
            images={promotion.images || []}
            stub={promotion.galleryStub}
            photoBankUrl={promotion.photoBankUrl}
            photoBankLabel={promotion.photoBankLabel}
          />
        </div>
      </CenterBlock>
    </main>
  )
}
