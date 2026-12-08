import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import CenterBlock from '@/components/CenterBlock/CenterBlock'
import PromoCard from '@/components/PromoCard/PromoCard'
import Seo from '@/components/Seo/Seo'
import { collectionPage, itemList, breadcrumbList } from '@/lib/seo/schema'
import { absoluteUrl } from '@/lib/seo/config'
import { publicPromotionsAPI } from '@/lib/api'
import styles from './Promotions_page.module.css'

const LIMIT = 12

export default function Promotions_page() {
  const [searchParams, setSearchParams] = useSearchParams()
  const page = parseInt(searchParams.get('page'), 10) || 1
  const when = searchParams.get('when') === 'past' ? 'past' : 'upcoming'
  const isPast = when === 'past'

  const [items, setItems] = useState([])
  const [pages, setPages] = useState(1)
  const [loading, setLoading] = useState(true)
  // Ошибка сети — отдельное состояние: пустой список при сбое выдавал бы
  // «акций пока нет», то есть врал о содержимом каталога
  const [error, setError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  // reloadKey в зависимостях — повторная загрузка без дублирования логики в кнопке
  const retry = () => setReloadKey((k) => k + 1)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(false)
    publicPromotionsAPI
      .getAll({ page, limit: LIMIT, ...(isPast ? { when: 'past' } : {}) })
      .then(({ data }) => {
        if (cancelled) return
        setItems(data?.items || [])
        setPages(data?.pagination?.pages || 1)
      })
      .catch(() => {
        if (!cancelled) {
          setError(true)
          setItems([])
          setPages(1)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [page, isPast, reloadKey])

  // Единственное место сборки адреса: иначе при переходе теряется один из параметров
  const buildParams = ({ when: w = when, page: p = 1 }) => {
    const next = {}
    if (w === 'past') next.when = 'past'
    if (p > 1) next.page = String(p)
    return next
  }

  const selectWhen = (value) => setSearchParams(buildParams({ when: value, page: 1 }))

  const goToPage = (p) => {
    setSearchParams(buildParams({ page: p }))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <main className={styles.main}>
      <Seo
        title="Акции и предложения Карачаево-Черкесии"
        description="Акции партнёров и специальные предложения на время мероприятий Карачаево-Черкесии: скидки на прокат, проживание, питание и впечатления."
        path="/promo"
        jsonLd={[
          collectionPage({
            name: 'Акции и предложения',
            description: isPast
              ? 'Прошедшие акции партнёров Карачаево-Черкесии.'
              : 'Действующие акции партнёров Карачаево-Черкесии.',
            url: absoluteUrl('/promo'),
          }),
          // Пустой ItemList — невалидная разметка для пререндера: без элементов блока нет вовсе
          items.length > 0 &&
            itemList(items.slice(0, 20).map((p) => ({ name: p.title, url: absoluteUrl('/promo/' + p.slug) }))),
          breadcrumbList([
            { name: 'Главная', url: absoluteUrl('/') },
            { name: 'Акции и предложения', url: absoluteUrl('/promo') },
          ]),
        ].filter(Boolean)}
      />

      <CenterBlock>
        <section className={styles.section}>
          <h1 className={styles.title}>Акции и предложения</h1>

          <div className={styles.tabs}>
            <button
              type="button"
              className={`${styles.tab} ${isPast ? '' : styles.tabActive}`}
              onClick={() => selectWhen('upcoming')}
            >
              Действующие
            </button>
            <button
              type="button"
              className={`${styles.tab} ${isPast ? styles.tabActive : ''}`}
              onClick={() => selectWhen('past')}
            >
              Прошедшие
            </button>
          </div>

          {loading ? (
            <div className={styles.empty}>Загрузка...</div>
          ) : error ? (
            <div className={styles.empty}>
              <p>Не удалось загрузить акции</p>
              <button type="button" className={styles.retry} onClick={retry}>
                Повторить
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className={styles.empty}>
              <p>{isPast ? 'Прошедших акций пока нет' : 'Действующих акций пока нет'}</p>
            </div>
          ) : (
            <div className={styles.grid}>
              {items.map((promotion) => (
                <PromoCard key={promotion.id} promotion={promotion} />
              ))}
            </div>
          )}

          {!loading && pages > 1 && (
            <div className={styles.pagination}>
              {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`${styles.page} ${p === page ? styles.pageActive : ''}`}
                  onClick={() => goToPage(p)}
                  aria-current={p === page ? 'page' : undefined}
                >
                  {p}
                </button>
              ))}
            </div>
          )}
        </section>
      </CenterBlock>
    </main>
  )
}
