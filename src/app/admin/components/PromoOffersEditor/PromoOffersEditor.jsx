import { useEffect, useMemo, useState } from 'react';
import { ArrowUp, ArrowDown, Trash2, Plus, Upload } from 'lucide-react';
import { servicesAPI, mediaAPI, getImageUrl } from '@/lib/api';
import { PARTNER_TYPES, partnerTypeByCategory, partnerInitials } from '@/lib/partnerTypes';
import ImageCropModal from '../ImageCropModal';
import styles from './PromoOffersEditor.module.css';

const emptyOffer = () => ({
  id: null,
  mode: 'manual',
  serviceId: '',
  partnerName: '',
  partnerIcon: '',
  partnerLocation: '',
  partnerPhone: '',
  partnerEmail: '',
  partnerSite: '',
  partnerType: PARTNER_TYPES[0],
  value: '',
  offerText: '',
  schedule: '',
  howToGet: '',
  isMainPartner: false,
});

/** Оффер из API → состояние формы: режим определяется наличием serviceId */
const fromApi = (offer) => ({
  ...emptyOffer(),
  ...offer,
  mode: offer.serviceId ? 'catalog' : 'manual',
  serviceId: offer.serviceId || '',
});

export default function PromoOffersEditor({ offers, onChange }) {
  const [services, setServices] = useState([]);
  const [crop, setCrop] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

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

  const servicesById = useMemo(() => new Map(services.map((s) => [s.id, s])), [services]);

  const list = (offers || []).map((o) => (o.mode ? o : fromApi(o)));

  const update = (index, patch) => {
    onChange(list.map((o, i) => (i === index ? { ...o, ...patch } : o)));
  };

  const remove = (index) => onChange(list.filter((_, i) => i !== index));

  const add = () => onChange([...list, emptyOffer()]);

  const move = (index, delta) => {
    const next = [...list];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  // Генеральный партнёр один: включение снимает флаг у остальных
  const setMain = (index) => {
    onChange(list.map((o, i) => ({ ...o, isMainPartner: i === index })));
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

  return (
    <div className={styles.wrap}>
      <div className={styles.head}>
        <h2 className={styles.title}>Предложения партнёров</h2>
        <button type="button" className={styles.addBtn} onClick={add}>
          <Plus size={16} /> Добавить партнёра
        </button>
      </div>

      {list.length === 0 && <div className={styles.empty}>Предложений пока нет</div>}

      {list.map((offer, index) => (
        <article key={offer.id || 'new-' + index} className={styles.card}>
          <header className={styles.cardHead}>
            <div className={styles.cardTitle}>
              <span className={styles.index}>{index + 1}</span>
              {offer.partnerName || 'Партнёр'}
              {offer.isMainPartner ? ' — генеральный' : ''}
            </div>
            <div className={styles.cardActions}>
              <button type="button" className={styles.moveBtn} onClick={() => move(index, -1)} title="Выше" aria-label="Выше">
                <ArrowUp size={16} />
              </button>
              <button type="button" className={styles.moveBtn} onClick={() => move(index, 1)} title="Ниже" aria-label="Ниже">
                <ArrowDown size={16} />
              </button>
              <button type="button" className={styles.deleteBtn} onClick={() => remove(index)} title="Удалить" aria-label="Удалить">
                <Trash2 size={16} />
              </button>
            </div>
          </header>

          <div className={styles.row}>
            <label className={styles.switchRow}>
              <input
                type="radio"
                name="main-partner"
                checked={!!offer.isMainPartner}
                onChange={() => setMain(index)}
              />
              Генеральный партнёр
            </label>
            <label className={styles.field}>
              Тип
              <select
                className={styles.input}
                value={offer.partnerType}
                onChange={(e) => update(index, { partnerType: e.target.value })}
              >
                {PARTNER_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
            <label className={styles.field}>
              Источник
              <select
                className={styles.input}
                value={offer.mode}
                onChange={(e) => update(index, { mode: e.target.value, serviceId: '' })}
              >
                <option value="manual">Вручную</option>
                <option value="catalog">Из каталога услуг</option>
              </select>
            </label>
          </div>

          {offer.mode === 'catalog' ? (
            <div className={styles.row}>
              <label className={styles.field + ' ' + styles.wide}>
                Партнёр из услуг
                <select
                  className={styles.input}
                  value={offer.serviceId}
                  onChange={(e) => pickService(index, e.target.value)}
                >
                  <option value="">— выберите услугу —</option>
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>{s.title + (s.category ? ' · ' + s.category : '')}</option>
                  ))}
                </select>
              </label>
              {offer.serviceId && servicesById.get(offer.serviceId) && (
                <div className={styles.preview}>
                  <div className={styles.previewName}>{servicesById.get(offer.serviceId).title}</div>
                  <div className={styles.previewText}>{servicesById.get(offer.serviceId).address || '—'}</div>
                  <div className={styles.previewHint}>
                    Имя, логотип, локация и контакты берутся из карточки услуги
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className={styles.row}>
              <label className={styles.field}>
                Название партнёра
                <input
                  className={styles.input}
                  value={offer.partnerName || ''}
                  onChange={(e) => update(index, { partnerName: e.target.value })}
                />
              </label>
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
                  className={styles.input}
                  value={offer.partnerPhone || ''}
                  onChange={(e) => update(index, { partnerPhone: e.target.value })}
                />
              </label>
              <label className={styles.field}>
                Почта
                <input
                  className={styles.input}
                  value={offer.partnerEmail || ''}
                  onChange={(e) => update(index, { partnerEmail: e.target.value })}
                />
              </label>
              <label className={styles.field}>
                Сайт
                <input
                  className={styles.input}
                  value={offer.partnerSite || ''}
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
          )}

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
            <label className={styles.field}>
              Локация и время
              <input
                className={styles.input}
                placeholder="19–20 декабря · 09:00–16:00"
                value={offer.schedule || ''}
                onChange={(e) => update(index, { schedule: e.target.value })}
              />
            </label>
          </div>

          <label className={styles.field + ' ' + styles.full}>
            Как получить
            <textarea
              className={styles.textarea}
              rows={3}
              value={offer.howToGet || ''}
              onChange={(e) => update(index, { howToGet: e.target.value })}
            />
          </label>
        </article>
      ))}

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
