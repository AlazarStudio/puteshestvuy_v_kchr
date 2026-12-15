import { Fragment, useEffect, useMemo, useState } from 'react';
import { ArrowUp, ArrowDown, Trash2, Plus, Upload, Check } from 'lucide-react';
import { servicesAPI, mediaAPI, partnerTypesAPI, getImageUrl } from '@/lib/api';
import { FALLBACK_PARTNER_TYPES, partnerTypeByCategory, partnerInitials } from '@/lib/partnerTypes';
import { offerErrors } from '@/lib/promoOffers';
import { formatRuPhone } from '@/utils/contactFields';
import ImageCropModal from '../ImageCropModal';
import styles from './PromoOffersEditor.module.css';

// Значение опции «добавить тип»: не должно совпасть ни с одним названием из справочника
const NEW_TYPE_OPTION = '__new_type__';

const emptyOffer = (defaults = {}) => ({
  id: null,
  mode: 'manual',
  serviceId: '',
  partnerName: '',
  partnerIcon: '',
  partnerLocation: '',
  partnerPhone: '',
  partnerEmail: '',
  partnerSite: '',
  partnerType: defaults.partnerType || '',
  value: '',
  offerText: '',
  badge: '',
  cardColor: '',
  scheduleStart: defaults.scheduleStart || '',
  scheduleEnd: defaults.scheduleEnd || '',
  scheduleLocation: defaults.scheduleLocation || '',
  howToGet: '',
  isMainPartner: false,
});

/** Генеральный партнёр — всегда первым в списке админки, остальные в прежнем порядке */
const mainPartnerFirst = (items) => {
  const mainIndex = items.findIndex((o) => o.isMainPartner);
  if (mainIndex <= 0) return items;
  return [items[mainIndex], ...items.filter((_, i) => i !== mainIndex)];
};

/** Оффер из API → состояние формы: режим определяется наличием serviceId */
const fromApi = (offer) => ({
  ...emptyOffer(),
  ...offer,
  mode: offer.serviceId ? 'catalog' : 'manual',
  serviceId: offer.serviceId || '',
  scheduleStart: offer.scheduleStart ? toLocal(offer.scheduleStart) : '',
  scheduleEnd: offer.scheduleEnd ? toLocal(offer.scheduleEnd) : '',
});

/** ISO из API → строка datetime-local */
function toLocal(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function PromoOffersEditor({
  offers,
  onChange,
  // Значения акции по умолчанию: новое предложение сразу получает её сроки и место
  defaultScheduleStart = '',
  defaultScheduleEnd = '',
  defaultScheduleLocation = '',
  // Ошибки показываются сразу, если форма уже не сохранилась из-за незаполненных полей
  forceShowErrors = false,
}) {
  const [services, setServices] = useState([]);
  const [partnerTypes, setPartnerTypes] = useState([]);
  const [crop, setCrop] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [addTypeFor, setAddTypeFor] = useState(null);
  const [newTypeName, setNewTypeName] = useState('');
  const [isCreatingType, setIsCreatingType] = useState(false);
  const [touched, setTouched] = useState({});
  const [hoveredInsert, setHoveredInsert] = useState(null);

  useEffect(() => {
    let cancelled = false;
    servicesAPI.getAll({ page: 1, limit: 500 })
      .then(({ data }) => {
        if (!cancelled) setServices(data?.items || []);
      })
      .catch(() => {
        if (!cancelled) setServices([]);
      });
    return () => { cancelled = true; };
  }, []);

  // Типы партнёров — из справочника; при сбое остаётся встроенный список
  useEffect(() => {
    let cancelled = false;
    partnerTypesAPI.getAll()
      .then(({ data }) => {
        if (cancelled) return;
        const items = (data?.items || []).map((item) => item.name).filter(Boolean);
        setPartnerTypes(items.length ? items : FALLBACK_PARTNER_TYPES);
      })
      .catch(() => {
        if (!cancelled) setPartnerTypes(FALLBACK_PARTNER_TYPES);
      });
    return () => { cancelled = true; };
  }, []);

  const servicesById = useMemo(() => new Map(services.map((s) => [s.id, s])), [services]);

  // Генеральный партнёр закреплён сверху: он не участвует в ранжировании остальных
  const list = mainPartnerFirst((offers || []).map((o) => (o.mode ? o : fromApi(o))));
  /** Первый индекс, который можно двигать: сразу после генерального партнёра */
  const rankedFrom = list[0]?.isMainPartner ? 1 : 0;

  // Тип, которого нет в справочнике (удалён или добавлен ранее), не должен теряться
  const typeOptions = useMemo(() => {
    const used = list.map((o) => o.partnerType).filter(Boolean);
    return [...new Set([...partnerTypes, ...used])];
  }, [partnerTypes, list]);

  const update = (index, patch) => {
    onChange(list.map((o, i) => (i === index ? { ...o, ...patch } : o)));
  };

  const remove = (index) => onChange(list.filter((_, i) => i !== index));

  const newOffer = () => emptyOffer({
    partnerType: partnerTypes[0] || FALLBACK_PARTNER_TYPES[0],
    scheduleStart: defaultScheduleStart,
    scheduleEnd: defaultScheduleEnd,
    scheduleLocation: defaultScheduleLocation,
  });

  const add = () => {
    onChange([...list, newOffer()]);
  };

  // Вставка после любой карточки — как «+» между блоками статьи
  const addAfter = (afterIndex) => {
    const next = [...list];
    next.splice(afterIndex + 1, 0, newOffer());
    onChange(mainPartnerFirst(next));
  };

  const move = (index, delta) => {
    if (list[index]?.isMainPartner) return;
    const next = [...list];
    const target = index + delta;
    if (target < rankedFrom || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  // Генеральный партнёр один и стоит первым: включение снимает флаг у остальных
  const setMain = (index, checked) => {
    const next = list.map((o, i) => ({ ...o, isMainPartner: checked && i === index }));
    onChange(mainPartnerFirst(next));
  };

  const pickService = (index, serviceId) => {
    const service = servicesById.get(serviceId);
    update(index, {
      serviceId,
      // Тип подставляется по категории услуги, но остаётся редактируемым
      partnerType: (service && partnerTypeByCategory(service.category)) || list[index].partnerType,
      // Снапшот имени: если услугу удалят, оффер не останется безымянным
      partnerName: service ? service.title : list[index].partnerName,
    });
  };

  const startAddType = (index) => {
    setAddTypeFor(index);
    setNewTypeName('');
    setError('');
  };

  const createType = async (index) => {
    const name = newTypeName.trim();
    if (!name) return;
    setIsCreatingType(true);
    setError('');
    try {
      const { data } = await partnerTypesAPI.create(name);
      setPartnerTypes((prev) => [...prev, data.name]);
      update(index, { partnerType: data.name });
      setAddTypeFor(null);
      setNewTypeName('');
    } catch (err) {
      setError(err.response?.data?.message || 'Не удалось добавить тип');
    } finally {
      setIsCreatingType(false);
    }
  };

  const openCropForFile = (event, index) => {
    const file = event.target.files?.[0];
    // Сбрасываем value сразу: повторный выбор того же файла тоже вызовет onChange
    event.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCrop({ index, imageSrc: reader.result });
    reader.readAsDataURL(file);
  };

  const uploadCropped = async (blob) => {
    if (!crop) return;
    const { index } = crop;
    setBusy(true);
    setError('');
    try {
      const fd = new FormData();
      // Поле называется file: так его ждёт multer на /admin/media/upload
      fd.append('file', new File([blob], 'partner.png', { type: blob.type || 'image/png' }));
      const { data } = await mediaAPI.upload(fd);
      update(index, { partnerIcon: data.url });
    } catch (err) {
      console.error('Ошибка загрузки логотипа:', err);
      setError(err.response?.data?.message || 'Не удалось загрузить логотип');
    } finally {
      setBusy(false);
      setCrop(null);
    }
  };

  /** Ошибку поля показываем после первого касания: не мигаем красным при вводе */
  const fieldError = (index, field) => {
    if (!forceShowErrors && !touched[index]?.[field]) return '';
    return offerErrors(list[index])[field] || '';
  };

  const touch = (index, field) => {
    setTouched((prev) => ({ ...prev, [index]: { ...(prev[index] || {}), [field]: true } }));
  };

  return (
    <div className={styles.wrap}>
      <div className={styles.head}>
        <h2 className={styles.title}>Предложения партнёров</h2>
        <button type="button" className={styles.addBtn} onClick={add}>
          <Plus size={16} /> Добавить партнёра
        </button>
      </div>

      {list.length === 0 && <div className={styles.empty}>Предложений пока нет</div>}

      <div className={styles.list}>
        {list.map((offer, index) => {
          const service = offer.serviceId ? servicesById.get(offer.serviceId) : null;
          const errors = offerErrors(offer);

          return (
            <Fragment key={offer.id || 'new-' + index}>
              <article className={styles.card}>
            <header className={styles.cardHead}>
              <div className={styles.cardTitle}>
                <span className={styles.index}>{index + 1}</span>
                {offer.partnerName || 'Партнёр'}
                {offer.isMainPartner ? ' — генеральный' : ''}
              </div>
              <div className={styles.cardActions}>
                <label className={styles.mainToggle}>
                  <input
                    type="checkbox"
                    checked={!!offer.isMainPartner}
                    onChange={(e) => setMain(index, e.target.checked)}
                  />
                  Генеральный партнёр
                </label>
                {/* Генеральный партнёр закреплён сверху, поэтому стрелок у него нет */}
                {!offer.isMainPartner && (
                  <>
                    <button
                      type="button"
                      className={styles.moveBtn}
                      onClick={() => move(index, -1)}
                      disabled={index <= rankedFrom}
                      title="Выше"
                      aria-label="Выше"
                    >
                      <ArrowUp size={16} />
                    </button>
                    <button
                      type="button"
                      className={styles.moveBtn}
                      onClick={() => move(index, 1)}
                      disabled={index >= list.length - 1}
                      title="Ниже"
                      aria-label="Ниже"
                    >
                      <ArrowDown size={16} />
                    </button>
                  </>
                )}
                <button type="button" className={styles.deleteBtn} onClick={() => remove(index)} title="Удалить" aria-label="Удалить">
                  <Trash2 size={16} />
                </button>
              </div>
            </header>

            {/* Порядок как в форме: источник → название → тип */}
            <div className={styles.row}>
              <label className={styles.field}>
                <span>Источник <span className={styles.req}>*</span></span>
                <select
                  className={styles.input}
                  value={offer.mode}
                  onChange={(e) => { update(index, { mode: e.target.value, serviceId: '' }); touch(index, 'mode'); }}
                >
                  <option value="manual">Вручную</option>
                  <option value="catalog">Из каталога услуг</option>
                </select>
              </label>

              <label className={styles.field}>
                <span>Название партнёра <span className={styles.req}>*</span></span>
                {offer.mode === 'catalog' ? (
                  <select
                    className={styles.input + (fieldError(index, 'partnerName') ? ' ' + styles.inputInvalid : '')}
                    value={offer.serviceId}
                    onChange={(e) => pickService(index, e.target.value)}
                    onBlur={() => touch(index, 'partnerName')}
                  >
                    <option value="">— выберите услугу —</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>{s.title + (s.category ? ' · ' + s.category : '')}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    className={styles.input + (fieldError(index, 'partnerName') ? ' ' + styles.inputInvalid : '')}
                    value={offer.partnerName || ''}
                    onChange={(e) => update(index, { partnerName: e.target.value })}
                    onBlur={() => touch(index, 'partnerName')}
                  />
                )}
                {fieldError(index, 'partnerName') && (
                  <span className={styles.fieldError}>{fieldError(index, 'partnerName')}</span>
                )}
              </label>

              <label className={styles.field}>
                <span>Тип <span className={styles.req}>*</span></span>
                <select
                  className={styles.input}
                  value={addTypeFor === index ? NEW_TYPE_OPTION : offer.partnerType}
                  onChange={(e) => {
                    if (e.target.value === NEW_TYPE_OPTION) {
                      startAddType(index);
                      return;
                    }
                    update(index, { partnerType: e.target.value });
                  }}
                >
                  {typeOptions.map((t) => <option key={t} value={t}>{t}</option>)}
                  <option value={NEW_TYPE_OPTION}>+ Добавить тип…</option>
                </select>
              </label>
            </div>

            {addTypeFor === index && (
              <div className={styles.row}>
                <label className={styles.field + ' ' + styles.wide}>
                  Новый тип партнёра
                  <input
                    className={styles.input}
                    value={newTypeName}
                    maxLength={60}
                    autoFocus
                    placeholder="Например: Трансфер"
                    onChange={(e) => setNewTypeName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        createType(index);
                      }
                    }}
                  />
                </label>
                <div className={styles.field}>
                  <span className={styles.fieldLabelSpacer} aria-hidden="true">&nbsp;</span>
                  <div className={styles.inlineButtons}>
                    <button
                      type="button"
                      className={styles.smallBtn}
                      onClick={() => createType(index)}
                      disabled={isCreatingType || !newTypeName.trim()}
                    >
                      <Check size={14} /> Добавить
                    </button>
                    <button
                      type="button"
                      className={styles.smallBtnGhost}
                      onClick={() => { setAddTypeFor(null); setNewTypeName(''); }}
                    >
                      Отмена
                    </button>
                  </div>
                </div>
              </div>
            )}

            {offer.mode === 'catalog' && service && (
              <div className={styles.preview}>
                <div className={styles.previewName}>{service.title}</div>
                <div className={styles.previewText}>{service.address || '—'}</div>
                <div className={styles.previewHint}>
                  Имя, локация и контакты берутся из карточки услуги
                </div>
              </div>
            )}

            {offer.mode === 'catalog' && (() => {
              // Без своего изображения показываем то, что стоит в карточке услуги
              const serviceAvatar = service?.data?.avatar || ''
              const shownImage = offer.partnerIcon || serviceAvatar
              return (
                <div className={styles.row}>
                  <div className={styles.field + ' ' + styles.full}>
                    Изображение партнёра
                    <div className={styles.iconRow}>
                      {shownImage
                        ? <img src={getImageUrl(shownImage)} alt="" className={styles.iconPreview} />
                        : <span className={styles.initials}>{partnerInitials(offer.partnerName)}</span>}
                      <label className={styles.uploadBtn}>
                        <Upload size={16} /> Загрузить своё
                        <input type="file" accept="image/*" hidden onChange={(e) => openCropForFile(e, index)} />
                      </label>
                      {offer.partnerIcon && (
                        <button
                          type="button"
                          className={styles.smallBtnGhost}
                          onClick={() => update(index, { partnerIcon: '' })}
                        >
                          Вернуть из услуги
                        </button>
                      )}
                    </div>
                    <span className={styles.rowHint}>
                      {offer.partnerIcon
                        ? 'Своё изображение показывается в этой акции вместо аватара услуги'
                        : serviceAvatar
                          ? 'Сейчас показывается аватар услуги из каталога'
                          : 'У услуги нет изображения — можно загрузить своё'}
                    </span>
                  </div>
                </div>
              )
            })()}

            {offer.mode === 'manual' && (
              <>
                <div className={styles.row}>
                  <label className={styles.field}>
                    Локация
                    <input
                      className={styles.input}
                      value={offer.partnerLocation || ''}
                      onChange={(e) => update(index, { partnerLocation: e.target.value })}
                    />
                  </label>
                  <label className={styles.field}>
                    Телефон
                    <input
                      className={styles.input + (fieldError(index, 'partnerPhone') ? ' ' + styles.inputInvalid : '')}
                      value={offer.partnerPhone || ''}
                      placeholder="+7 (___) ___-__-__"
                      inputMode="tel"
                      onChange={(e) => update(index, { partnerPhone: formatRuPhone(e.target.value) })}
                      onBlur={() => touch(index, 'partnerPhone')}
                    />
                    {fieldError(index, 'partnerPhone') && (
                      <span className={styles.fieldError}>{fieldError(index, 'partnerPhone')}</span>
                    )}
                  </label>
                  <label className={styles.field}>
                    Почта
                    <input
                      className={styles.input + (fieldError(index, 'partnerEmail') ? ' ' + styles.inputInvalid : '')}
                      type="email"
                      value={offer.partnerEmail || ''}
                      placeholder="name@example.ru"
                      onChange={(e) => update(index, { partnerEmail: e.target.value })}
                      onBlur={() => touch(index, 'partnerEmail')}
                    />
                    {fieldError(index, 'partnerEmail') && (
                      <span className={styles.fieldError}>{fieldError(index, 'partnerEmail')}</span>
                    )}
                  </label>
                </div>

                <div className={styles.row}>
                  <label className={styles.field + ' ' + styles.wide}>
                    Сайт
                    <input
                      className={styles.input}
                      value={offer.partnerSite || ''}
                      placeholder="https://"
                      onChange={(e) => update(index, { partnerSite: e.target.value })}
                    />
                  </label>
                  <div className={styles.field}>
                    Логотип
                    <div className={styles.iconRow}>
                      {offer.partnerIcon
                        ? <img src={getImageUrl(offer.partnerIcon)} alt="" className={styles.iconPreview} />
                        : <span className={styles.initials}>{partnerInitials(offer.partnerName)}</span>}
                      <label className={styles.uploadBtn}>
                        <Upload size={16} /> Загрузить
                        <input type="file" accept="image/*" hidden onChange={(e) => openCropForFile(e, index)} />
                      </label>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Плашка не связана с типом; на сайте всегда в фирменном зелёном */}
            <div className={styles.row}>
              <label className={styles.field + ' ' + styles.wide}>
                Плашка
                <input
                  className={styles.input}
                  value={offer.badge || ''}
                  maxLength={40}
                  placeholder="Ключевой партнёр"
                  onChange={(e) => update(index, { badge: e.target.value })}
                />
              </label>
              <div className={styles.field}>
                Цвет фона карточки
                <div className={styles.colorRow}>
                  <input
                    type="color"
                    className={styles.colorInput}
                    value={offer.cardColor || '#ffffff'}
                    onChange={(e) => update(index, { cardColor: e.target.value })}
                    aria-label="Цвет фона карточки"
                  />
                  {offer.cardColor ? (
                    <button
                      type="button"
                      className={styles.smallBtnGhost}
                      onClick={() => update(index, { cardColor: '' })}
                    >
                      Сбросить
                    </button>
                  ) : (
                    <span className={styles.colorHint}>белый</span>
                  )}
                </div>
              </div>
            </div>

            <div className={styles.row}>
              <label className={styles.field}>
                Скидка или акция
                <input
                  className={styles.input}
                  placeholder="-20% или Подарок"
                  value={offer.value || ''}
                  onChange={(e) => update(index, { value: e.target.value })}
                />
              </label>
              <label className={styles.field + ' ' + styles.wide}>
                На что действует
                <input
                  className={styles.input}
                  placeholder="на комплект лыж или сноуборда"
                  value={offer.offerText || ''}
                  onChange={(e) => update(index, { offerText: e.target.value })}
                />
              </label>
            </div>

            {/* Локация и время: по умолчанию сроки и место акции, правка — полями */}
            <div className={styles.row}>
              <label className={styles.field}>
                Действует с
                <input
                  type="datetime-local"
                  className={styles.input}
                  value={offer.scheduleStart || ''}
                  onChange={(e) => update(index, { scheduleStart: e.target.value })}
                />
              </label>
              <label className={styles.field}>
                Действует до
                <input
                  type="datetime-local"
                  className={styles.input}
                  value={offer.scheduleEnd || ''}
                  onChange={(e) => update(index, { scheduleEnd: e.target.value })}
                />
              </label>
              <label className={styles.field}>
                Где действует
                <input
                  className={styles.input}
                  value={offer.scheduleLocation || ''}
                  placeholder="Домбай, набережная"
                  onChange={(e) => update(index, { scheduleLocation: e.target.value })}
                />
              </label>
            </div>
            {!offer.scheduleStart && !offer.scheduleEnd && (
              <div className={styles.rowHint}>
                {offer.schedule
                  ? `Сохранено старое значение «${offer.schedule}». Заполните поля, чтобы заменить его.`
                  : 'Пусто — на сайте возьмутся сроки акции. Заполните поля, если у предложения свои часы.'}
              </div>
            )}

            <label className={styles.field + ' ' + styles.full}>
              Как получить
              <textarea
                className={styles.textarea}
                rows={3}
                value={offer.howToGet || ''}
                onChange={(e) => update(index, { howToGet: e.target.value })}
              />
            </label>

            {forceShowErrors && (errors.partnerType || errors.mode) && (
              <div className={styles.cardHint} role="alert">
                {errors.partnerType || errors.mode}
              </div>
            )}
              </article>

              <div
                className={`${styles.insertArea} ${hoveredInsert === index ? styles.insertAreaVisible : ''}`}
                onMouseEnter={() => setHoveredInsert(index)}
                onMouseLeave={() => setHoveredInsert((cur) => (cur === index ? null : cur))}
              >
                <div className={styles.insertLine} />
                <button
                  type="button"
                  className={styles.insertPlusBtn}
                  onClick={() => addAfter(index)}
                  title="Добавить партнёра здесь"
                  aria-label="Добавить партнёра здесь"
                >
                  <Plus size={18} />
                </button>
              </div>
            </Fragment>
          );
        })}
      </div>

      <ImageCropModal
        open={!!crop}
        imageSrc={crop?.imageSrc}
        title="Логотип партнёра"
        aspect={1}
        onComplete={uploadCropped}
        onCancel={() => setCrop(null)}
      />
      {busy && <div className={styles.busy}>Загрузка логотипа...</div>}
      {error && <div className={styles.error} role="alert">{error}</div>}
    </div>
  );
}
