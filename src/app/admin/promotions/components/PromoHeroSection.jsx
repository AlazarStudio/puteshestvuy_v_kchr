import { Plus, Upload, X } from 'lucide-react';
import { getImageUrl } from '@/lib/api';
import { formatEventDate } from '@/utils/eventDate';
import styles from './PromoHeroSection.module.css';

// Обложка, вид баннера и кнопки относятся к одному объекту — шапке страницы акции.
// Поэтому живут в одной секции, а справа показываем, как это будет на сайте.
export default function PromoHeroSection({
  heroStyle,
  heroButtons = [],
  cover,
  title,
  startAt,
  endAt,
  price,
  ageLimit,
  hasEvent,
  uploading,
  coverInputRef,
  onCoverChange,
  onCoverPick,
  onCoverRemove,
  onStyleChange,
  onButtonChange,
  onButtonAdd,
  onButtonRemove,
}) {
  const isWide = heroStyle === 'wide';
  const date = formatEventDate(startAt, endAt);
  const meta = [price, ageLimit].filter(Boolean).join(' · ');

  // Та же логика, что на странице акции: свои кнопки важнее стандартных
  const configured = heroButtons.filter((button) => button?.text && button?.href);
  const previewButtons = configured.length
    ? configured
    : [
        { text: 'Смотреть акции', href: '#offers', variant: 'primary' },
        ...(hasEvent ? [{ text: 'Афиша мероприятия', href: '#event', variant: 'link' }] : []),
      ];

  const heroBody = (
    <>
      <div className={`${styles.previewTitle} ${title ? '' : styles.previewTitleEmpty}`}>
        {title || 'Название акции'}
      </div>
      {date && <div className={styles.previewDate}>{date}</div>}
      {meta && <div className={styles.previewMeta}>{meta}</div>}
      {previewButtons.length > 0 && (
        <div className={styles.actions}>
          {previewButtons.map((button, index) =>
            (button.variant || 'primary') === 'primary' ? (
              <span key={button.text + index} className={styles.actionPrimary}>{button.text}</span>
            ) : (
              <span key={button.text + index} className={styles.actionLink}>{button.text}</span>
            )
          )}
        </div>
      )}
    </>
  );

  return (
    <section className={styles.section}>
      <div className={styles.head}>
        <h2 className={styles.title}>Баннер страницы</h2>
        <p className={styles.subtitle}>
          Обложка, её вид и кнопки — это шапка страницы акции. Справа видно, как она сложится на сайте.
        </p>
      </div>

      <div className={styles.grid}>
        <div className={styles.controls}>
          <div className={styles.field}>
            <span className={styles.label}>Обложка</span>
            <div className={styles.coverRow}>
              <div className={styles.coverThumb}>
                {cover ? <img src={getImageUrl(cover)} alt="" /> : 'Без обложки'}
              </div>
              <div className={styles.coverActions}>
                <button type="button" className={styles.btn} onClick={onCoverPick}>
                  <Upload size={14} /> {cover ? 'Заменить' : 'Загрузить'}
                </button>
                {cover && (
                  <button type="button" className={styles.btnGhost} onClick={onCoverRemove}>
                    <X size={14} /> Удалить
                  </button>
                )}
                <p className={styles.note}>Пропорции 16:9, лучше от 1600×900.</p>
                {uploading === 'cover' && <p className={styles.note}>Загрузка обложки…</p>}
              </div>
            </div>
            <input
              ref={coverInputRef}
              id="promotionImageUpload"
              type="file"
              accept="image/*"
              onChange={onCoverChange}
              style={{ display: 'none' }}
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="promotion-hero-style">Вид баннера</label>
            <select
              id="promotion-hero-style"
              className={styles.select}
              value={isWide ? 'wide' : 'split'}
              onChange={(e) => onStyleChange(e.target.value)}
            >
              <option value="split">Картинка и панель</option>
              <option value="wide">На всю ширину</option>
            </select>
            <p className={styles.note}>
              {isWide
                ? 'Обложка фоном во весь экран, заголовок и кнопки поверх затемнения.'
                : 'Обложка слева, панель с заголовком и кнопками справа. Без обложки панель занимает всю ширину.'}
            </p>
          </div>

          <div className={styles.field}>
            <span className={styles.label}>Кнопки баннера</span>
            <p className={styles.note}>
              До трёх кнопок в обоих видах баннера. Ссылка — якорь (#offers), путь сайта (/promo)
              или полный адрес. Без своих кнопок на сайте покажутся «Смотреть акции»
              {hasEvent ? ' и «Афиша мероприятия»' : ''}.
            </p>
            <div className={styles.buttons}>
              {heroButtons.length === 0 && (
                <p className={styles.empty}>Своих кнопок нет — работают стандартные</p>
              )}
              {heroButtons.map((button, index) => (
                <div key={index} className={styles.buttonRow}>
                  <input
                    className={styles.input}
                    placeholder="Текст кнопки"
                    value={button.text}
                    onChange={(e) => onButtonChange(index, { text: e.target.value })}
                  />
                  <input
                    className={styles.input}
                    placeholder="#offers или https://"
                    value={button.href}
                    onChange={(e) => onButtonChange(index, { href: e.target.value })}
                  />
                  <select
                    className={styles.select}
                    value={button.variant === 'link' ? 'link' : 'primary'}
                    onChange={(e) => onButtonChange(index, { variant: e.target.value })}
                    aria-label={`Вид кнопки ${index + 1}`}
                  >
                    <option value="primary">Кнопка</option>
                    <option value="link">Ссылка</option>
                  </select>
                  <button
                    type="button"
                    className={styles.iconBtn}
                    onClick={() => onButtonRemove(index)}
                    title="Удалить кнопку"
                    aria-label={`Удалить кнопку ${index + 1}`}
                  >
                    <X size={16} />
                  </button>
                </div>
              ))}
            </div>
            {heroButtons.length < 3 && (
              <button type="button" className={styles.addBtn} onClick={onButtonAdd}>
                <Plus size={16} /> Добавить кнопку
              </button>
            )}
          </div>
        </div>

        <div className={styles.previewCol}>
          <span className={styles.previewLabel}>Превью на сайте</span>
          <div className={styles.frame}>
            {isWide ? (
              <div className={styles.wide}>
                {cover && <img className={styles.wideImage} src={getImageUrl(cover)} alt="" />}
                <div className={styles.wideOverlay} />
                <div className={styles.wideInner}>{heroBody}</div>
              </div>
            ) : (
              <div className={styles.split}>
                {cover ? (
                  <img className={styles.splitImage} src={getImageUrl(cover)} alt="" />
                ) : (
                  <div className={styles.splitEmpty}>Без обложки</div>
                )}
                <div className={styles.panel}>{heroBody}</div>
              </div>
            )}
          </div>
          <p className={styles.note}>Широкий экран, 16:9. На телефоне панель встаёт под картинку.</p>
        </div>
      </div>
    </section>
  );
}
