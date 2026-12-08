import { useState, useEffect, useCallback, useContext, useMemo, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Upload, X, Eye, EyeOff, Pencil, MapPin, Map, Plus, Trash2 } from 'lucide-react';
import RichTextEditor from '@/components/RichTextEditor';
import YandexMapPicker from '@/components/YandexMapPicker';
import { promotionsAPI, publicEventsAPI, mediaAPI, getImageUrl } from '@/lib/api';
import ConfirmModal from '../../components/ConfirmModal';
import ImageCropModal from '../../components/ImageCropModal';
import PromoOffersEditor from '../../components/PromoOffersEditor/PromoOffersEditor';
import { AdminHeaderRightContext, AdminBreadcrumbContext } from '../../layout';
import styles from '../../admin.module.css';

const TOAST_DURATION_MS = 3000;
const AGE_LIMIT_OPTIONS = ['0+', '6+', '12+', '16+', '18+'];
const DEFAULT_GALLERY_STUB = 'После открытия сезона здесь появятся фотографии с мероприятия.';

// admin.module.css не содержит класса .error (формы событий/новостей ссылаются на него впустую),
// поэтому текст ошибки показываем плашкой с инлайновыми стилями
const ERROR_BOX_STYLE = {
  marginBottom: 20,
  padding: '12px 16px',
  border: '1px solid #fecaca',
  borderRadius: 10,
  background: '#fef2f2',
  color: '#b91c1c',
  fontSize: '0.9rem',
};

/** ISO из API → строка для <input type="datetime-local"> в местном времени */
function toLocalInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Строка из <input type="datetime-local"> → ISO для API */
function toIso(localValue) {
  if (!localValue) return null;
  const d = new Date(localValue);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Оффер формы → тело запроса: без служебных mode/id, serviceId только для режима каталога */
function offerToApi(offer) {
  return {
    serviceId: offer.mode === 'catalog' ? (offer.serviceId || null) : null,
    // Снапшот имени остаётся у оффера в любом режиме: услугу могут удалить
    partnerName: offer.partnerName || null,
    partnerIcon: offer.partnerIcon || null,
    partnerLocation: offer.partnerLocation || null,
    partnerPhone: offer.partnerPhone || null,
    partnerEmail: offer.partnerEmail || null,
    partnerSite: offer.partnerSite || null,
    partnerType: offer.partnerType || null,
    value: offer.value || null,
    offerText: offer.offerText || null,
    schedule: offer.schedule || null,
    howToGet: offer.howToGet || null,
    isMainPartner: !!offer.isMainPartner,
  };
}

const initialFormData = () => ({
  title: '',
  startAt: '',
  endAt: '',
  ageLimit: '',
  price: '',
  shortDescription: '',
  location: '',
  latitude: null,
  longitude: null,
  eventId: '',
  programTitle: '',
  programItems: [],
  images: [],
  galleryStub: DEFAULT_GALLERY_STUB,
  image: '',
  cardImage: '',
  isActive: false,
  offers: [],
});

/** Снимок формы для сравнения «есть ли несохранённые изменения» */
function getFormSnapshot(data) {
  return {
    title: data.title ?? '',
    startAt: data.startAt ?? '',
    endAt: data.endAt ?? '',
    ageLimit: data.ageLimit ?? '',
    price: data.price ?? '',
    shortDescription: data.shortDescription ?? '',
    location: data.location ?? '',
    latitude: data.latitude ?? null,
    longitude: data.longitude ?? null,
    eventId: data.eventId ?? '',
    programTitle: data.programTitle ?? '',
    programItems: data.programItems ?? [],
    images: data.images ?? [],
    galleryStub: data.galleryStub ?? '',
    image: data.image ?? '',
    cardImage: data.cardImage ?? '',
    isActive: !!data.isActive,
    offers: (data.offers || []).map((offer) => ({
      mode: offer.mode ?? (offer.serviceId ? 'catalog' : 'manual'),
      serviceId: offer.serviceId || '',
      partnerName: offer.partnerName ?? '',
      partnerIcon: offer.partnerIcon ?? '',
      partnerLocation: offer.partnerLocation ?? '',
      partnerPhone: offer.partnerPhone ?? '',
      partnerEmail: offer.partnerEmail ?? '',
      partnerSite: offer.partnerSite ?? '',
      partnerType: offer.partnerType ?? '',
      value: offer.value ?? '',
      offerText: offer.offerText ?? '',
      schedule: offer.schedule ?? '',
      howToGet: offer.howToGet ?? '',
      isMainPartner: !!offer.isMainPartner,
    })),
  };
}

function formSnapshotsEqual(a, b) {
  return JSON.stringify(getFormSnapshot(a)) === JSON.stringify(getFormSnapshot(b));
}

export default function AdminPromotionEditPage() {
  const navigate = useNavigate();
  const params = useParams();
  const setHeaderRight = useContext(AdminHeaderRightContext)?.setHeaderRight;
  const setBreadcrumbLabel = useContext(AdminBreadcrumbContext)?.setBreadcrumbLabel;
  const isNew = params.id === 'new';

  const [formData, setFormData] = useState(initialFormData);
  const [events, setEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(!isNew);
  const [isSaving, setIsSaving] = useState(false);
  const [uploading, setUploading] = useState('');
  const [error, setError] = useState('');
  const [showToast, setShowToast] = useState(false);
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [crop, setCrop] = useState(null);
  const [mapVisible, setMapVisible] = useState(true);
  const [determineLocationTrigger, setDetermineLocationTrigger] = useState(0);
  const savedFormDataRef = useRef(null);
  const imageUploadRef = useRef(null);
  const cardImageUploadRef = useRef(null);
  const galleryUploadRef = useRef(null);

  const isDirty = useMemo(() => {
    if (isNew) return false;
    if (!savedFormDataRef.current) return false;
    return !formSnapshotsEqual(formData, savedFormDataRef.current);
  }, [isNew, formData]);

  const set = useCallback((patch) => {
    setFormData((prev) => ({ ...prev, ...patch }));
  }, []);

  const fetchPromotion = useCallback(async () => {
    if (isNew) return;
    try {
      setError('');
      const response = await promotionsAPI.getById(params.id);
      const data = response.data;
      const next = {
        title: data.title ?? '',
        startAt: toLocalInput(data.startAt),
        endAt: toLocalInput(data.endAt),
        ageLimit: data.ageLimit ?? '',
        price: data.price ?? '',
        shortDescription: data.shortDescription ?? '',
        location: data.location ?? '',
        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,
        eventId: data.eventId ?? '',
        programTitle: data.programTitle ?? '',
        programItems: Array.isArray(data.programItems) ? data.programItems : [],
        images: Array.isArray(data.images) ? data.images : [],
        galleryStub: data.galleryStub ?? '',
        image: data.image ?? '',
        cardImage: data.cardImage ?? '',
        isActive: Boolean(data.isActive),
        offers: Array.isArray(data.offers) ? data.offers : [],
      };
      setFormData(next);
      savedFormDataRef.current = next;
      setBreadcrumbLabel?.(data.title || 'Акция');
    } catch (err) {
      console.error('Ошибка загрузки акции:', err);
      setError(err.response?.data?.message || 'Акция не найдена');
    } finally {
      setIsLoading(false);
    }
  }, [params.id, isNew, setBreadcrumbLabel]);

  useEffect(() => {
    if (isNew) {
      setBreadcrumbLabel?.('Новая акция');
      setIsLoading(false);
    } else {
      fetchPromotion();
    }
    return () => setBreadcrumbLabel?.(null);
  }, [isNew, fetchPromotion, setBreadcrumbLabel]);

  // Список событий для необязательной привязки акции
  useEffect(() => {
    let cancelled = false;
    publicEventsAPI
      .getAll({ page: 1, limit: 500 })
      .then((res) => {
        if (!cancelled) setEvents(res.data?.items || []);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const handleSubmit = useCallback(async (event) => {
    event.preventDefault();
    if (!formData.title.trim()) {
      setError('Название акции обязательно');
      return;
    }
    if (!formData.startAt) {
      setError('Дата начала обязательна');
      return;
    }
    if (formData.endAt && new Date(formData.endAt) < new Date(formData.startAt)) {
      setError('Окончание акции не может быть раньше начала');
      return;
    }

    setIsSaving(true);
    setError('');

    const payload = {
      title: formData.title.trim(),
      startAt: toIso(formData.startAt),
      endAt: toIso(formData.endAt),
      ageLimit: formData.ageLimit || null,
      price: formData.price || null,
      shortDescription: formData.shortDescription || null,
      location: formData.location || null,
      latitude: formData.latitude != null ? Number(formData.latitude) : null,
      longitude: formData.longitude != null ? Number(formData.longitude) : null,
      eventId: formData.eventId || null,
      programTitle: formData.programTitle || null,
      programItems: (formData.programItems || []).map((item) => String(item).trim()).filter(Boolean),
      images: (formData.images || []).filter(Boolean),
      galleryStub: formData.galleryStub || null,
      image: formData.image || null,
      cardImage: formData.cardImage || null,
      isActive: Boolean(formData.isActive),
      offers: (formData.offers || []).map(offerToApi),
    };

    try {
      if (isNew) {
        const res = await promotionsAPI.create(payload);
        savedFormDataRef.current = formData;
        setShowToast(true);
        setTimeout(() => setShowToast(false), TOAST_DURATION_MS);
        if (res.data?.id) {
          navigate('/admin/promotions/' + res.data.id, { replace: true });
        } else {
          navigate('/admin/promotions');
        }
      } else {
        await promotionsAPI.update(params.id, payload);
        savedFormDataRef.current = formData;
        setShowToast(true);
        setTimeout(() => setShowToast(false), TOAST_DURATION_MS);
      }
    } catch (err) {
      console.error('Ошибка сохранения акции:', err);
      setError(err.response?.data?.message || 'Ошибка сохранения');
    } finally {
      setIsSaving(false);
    }
  }, [formData, isNew, navigate, params.id]);

  const navigateToList = useCallback(() => navigate('/admin/promotions'), [navigate]);

  const goToList = useCallback(() => {
    setLeaveModalOpen(false);
    navigateToList();
  }, [navigateToList]);

  const handleCancelClick = useCallback(() => {
    // Несохранённые правки теряются молча — предупреждаем, как в форме события
    if (isDirty) {
      setLeaveModalOpen(true);
    } else {
      navigateToList();
    }
  }, [isDirty, navigateToList]);

  useEffect(() => {
    if (!setHeaderRight) return;
    const submitLabel = isSaving
      ? 'Сохранение...'
      : isNew
        ? 'Создать акцию'
        : isDirty
          ? 'Сохранить изменения'
          : 'Сохранено';
    const submitClassName = [
      styles.headerSubmitBtn,
      !isNew && !isDirty && !isSaving && styles.headerSubmitBtnSaved,
    ].filter(Boolean).join(' ');
    setHeaderRight(
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <label className={styles.visibilityToggle}>
          <input
            type="checkbox"
            checked={!!formData.isActive}
            onChange={() => set({ isActive: !formData.isActive })}
          />
          <span className={styles.visibilitySwitch} />
          <span className={styles.visibilityLabel}>
            {formData.isActive ? (
              <Eye size={16} style={{ marginRight: 6, flexShrink: 0 }} />
            ) : (
              <EyeOff size={16} style={{ marginRight: 6, flexShrink: 0, opacity: 0.7 }} />
            )}
            Видимость
          </span>
        </label>
        <button type="button" onClick={handleCancelClick} className={styles.headerCancelBtn}>
          Назад
        </button>
        <button type="submit" form="promotion-form" className={submitClassName} disabled={isSaving}>
          {submitLabel}
        </button>
      </div>
    );
    return () => setHeaderRight(null);
  }, [setHeaderRight, formData.isActive, isSaving, isNew, isDirty, handleCancelClick, set]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    set({ [name]: value });
  };

  const handleLocationFromMap = (addr) => {
    if (!addr || addr === formData.location) return;
    set({ location: addr });
  };

  const openCropForFile = (e, target) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCrop({ target, imageSrc: reader.result });
    reader.readAsDataURL(file);
  };

  const uploadCropped = async (blob) => {
    if (!crop) return;
    const target = crop.target;
    setUploading(target);
    setError('');
    try {
      const fd = new FormData();
      // Поле называется file: так его ждёт multer на /admin/media/upload
      fd.append('file', new File([blob], target === 'card' ? 'card.png' : 'cover.png', { type: blob.type || 'image/png' }));
      const { data } = await mediaAPI.upload(fd);
      if (data?.url) set({ [target === 'card' ? 'cardImage' : 'image']: data.url });
    } catch (err) {
      console.error('Ошибка загрузки изображения:', err);
      setError(err.response?.data?.message || 'Не удалось загрузить изображение');
    } finally {
      setUploading('');
      setCrop(null);
    }
  };

  // Фотогалерея грузится сразу при выборе, без кропа
  const handleGallerySelect = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    setUploading('gallery');
    setError('');
    try {
      const urls = [];
      for (const file of files) {
        const fd = new FormData();
        fd.append('file', file);
        const { data } = await mediaAPI.upload(fd);
        if (data?.url) urls.push(data.url);
      }
      if (urls.length) {
        setFormData((prev) => ({ ...prev, images: [...prev.images, ...urls] }));
      }
    } catch (err) {
      console.error('Ошибка загрузки фотографий:', err);
      setError(err.response?.data?.message || 'Не удалось загрузить фотографии');
    } finally {
      setUploading('');
    }
  };

  const removeGalleryImage = (index) => {
    setFormData((prev) => ({ ...prev, images: prev.images.filter((_, i) => i !== index) }));
  };

  const updateProgramItem = (index, value) => {
    setFormData((prev) => ({
      ...prev,
      programItems: prev.programItems.map((item, i) => (i === index ? value : item)),
    }));
  };

  const removeProgramItem = (index) => {
    setFormData((prev) => ({ ...prev, programItems: prev.programItems.filter((_, i) => i !== index) }));
  };

  const addProgramItem = () => {
    setFormData((prev) => ({ ...prev, programItems: [...prev.programItems, ''] }));
  };

  if (isLoading) {
    return (
      <div className={styles.emptyState}>
        <div className={styles.spinner}></div>
        <p>Загрузка...</p>
      </div>
    );
  }

  const linkedEventMissing = !!formData.eventId && !events.some((e) => e.id === formData.eventId);

  return (
    <div>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>
          {isNew ? 'Новая акция' : 'Редактирование акции'}
        </h1>
      </div>

      <form id="promotion-form" onSubmit={handleSubmit} className={styles.formContainer}>
        {error && <div style={ERROR_BOX_STYLE} role="alert">{error}</div>}

        <div className={styles.formGroup}>
          <label className={styles.formLabel}>Название *</label>
          <input
            type="text"
            name="title"
            value={formData.title}
            onChange={handleChange}
            className={styles.formInput}
            required
            placeholder="Например: Open Mountain — открытие горнолыжного сезона"
          />
        </div>

        <div className={styles.formRow}>
          <div className={styles.formGroup}>
            <label className={styles.formLabel}>Начало акции *</label>
            <input
              type="datetime-local"
              name="startAt"
              value={formData.startAt || ''}
              onChange={handleChange}
              className={styles.formInput}
              required
            />
          </div>

          <div className={styles.formGroup}>
            <label className={styles.formLabel}>Окончание акции</label>
            <input
              type="datetime-local"
              name="endAt"
              value={formData.endAt || ''}
              onChange={handleChange}
              className={styles.formInput}
            />
            <p className={styles.imageHint}>Оставьте пустым, если акция однодневная</p>
          </div>
        </div>

        <div className={styles.formRow}>
          <div className={styles.formGroup}>
            <label className={styles.formLabel}>Возрастное ограничение</label>
            <input
              type="text"
              name="ageLimit"
              list="promotion-age-limit"
              value={formData.ageLimit || ''}
              onChange={handleChange}
              className={styles.formInput}
              placeholder="6+"
            />
            <datalist id="promotion-age-limit">
              {AGE_LIMIT_OPTIONS.map((option) => (
                <option key={option} value={option} />
              ))}
            </datalist>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.formLabel}>Цена</label>
            <input
              type="text"
              name="price"
              value={formData.price || ''}
              onChange={handleChange}
              className={styles.formInput}
              placeholder="Вход свободный"
            />
          </div>
        </div>

        <div className={styles.formGroup}>
          <label className={styles.formLabel}>Краткое описание</label>
          <p className={styles.imageHint} style={{ marginBottom: 12 }}>
            Показывается на странице акции под датой и местом. Первые 160 символов уходят в SEO-описание.
          </p>
          <RichTextEditor
            value={formData.shortDescription}
            onChange={(v) => set({ shortDescription: v })}
            placeholder="Коротко о том, что ждёт гостей"
            minHeight={150}
          />
        </div>

        <div className={styles.formGroup}>
          <label className={styles.formLabel}>Локация</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <input
              type="text"
              name="location"
              value={formData.location}
              onChange={handleChange}
              className={styles.formInput}
              placeholder="Курорт, посёлок, адрес площадки (введите вручную или нажмите «Определить локацию»)"
              style={{ flex: 1, minWidth: 200 }}
            />
            <button
              type="button"
              onClick={() => setDetermineLocationTrigger((v) => v + 1)}
              disabled={formData.latitude == null || formData.longitude == null}
              className={styles.editBtn}
              style={{ padding: 15 }}
              title="Определить локацию по координатам"
              aria-label="Определить локацию"
            >
              <MapPin size={18} />
            </button>
            <button
              type="button"
              onClick={() => setMapVisible((v) => !v)}
              className={mapVisible ? styles.viewBtn : styles.editBtn}
              style={{ padding: 15 }}
              title={mapVisible ? 'Скрыть карту' : 'Показать карту'}
              aria-label={mapVisible ? 'Скрыть карту' : 'Показать карту'}
            >
              {mapVisible ? <EyeOff size={18} /> : <Map size={18} />}
            </button>
          </div>
        </div>

        {mapVisible && (
          <div className={styles.formGroup}>
            <label className={styles.formLabel}>Точка на карте</label>
            <p className={styles.imageHint} style={{ marginBottom: 12 }}>
              Карта ищет по тексту локации. Точку можно поставить вручную, а затем определить адрес кнопкой рядом с полем.
            </p>
            <YandexMapPicker
              latitude={formData.latitude}
              longitude={formData.longitude}
              geocodeQuery={formData.location?.trim() || ''}
              onCoordinatesChange={(lat, lng) => set({ latitude: lat, longitude: lng })}
              onLocationChange={handleLocationFromMap}
              determineLocationTrigger={determineLocationTrigger}
              determineLocationBy="coordinates"
              visible={true}
              height={500}
            />
          </div>
        )}
        {!mapVisible && (
          <YandexMapPicker
            latitude={formData.latitude}
            longitude={formData.longitude}
            geocodeQuery={formData.location?.trim() || ''}
            onCoordinatesChange={(lat, lng) => set({ latitude: lat, longitude: lng })}
            onLocationChange={handleLocationFromMap}
            determineLocationTrigger={determineLocationTrigger}
            determineLocationBy="coordinates"
            visible={false}
            height={500}
          />
        )}

        <div className={styles.formGroup}>
          <label className={styles.formLabel}>Событие афиши</label>
          <select
            name="eventId"
            value={formData.eventId || ''}
            onChange={handleChange}
            className={styles.formSelect}
          >
            <option value="">— не привязано —</option>
            {linkedEventMissing && (
              <option value={formData.eventId}>Событие недоступно в афише</option>
            )}
            {events.map((e) => (
              <option key={e.id} value={e.id}>{e.title}</option>
            ))}
          </select>
          <p className={styles.imageHint}>Если акция идёт в рамках события афиши, выберите его здесь</p>
        </div>

        <div className={styles.formGroup}>
          <label className={styles.formLabel}>Обложка</label>
          <p className={styles.imageHint} style={{ marginBottom: 12 }}>
            Отображается в шапке страницы акции. На карточке используется, если не загружено фото для карточки.
          </p>
          <input
            ref={imageUploadRef}
            type="file"
            accept="image/*"
            onChange={(e) => openCropForFile(e, 'cover')}
            style={{ display: 'none' }}
            id="promotionImageUpload"
          />
          {formData.image ? (
            <div className={styles.previewItem} style={{ maxWidth: 500, aspectRatio: '16/9', position: 'relative', overflow: 'hidden', borderRadius: 8 }}>
              <img src={getImageUrl(formData.image)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              <div style={{ position: 'absolute', top: 8, right: 8, display: 'flex', gap: 6 }}>
                <button type="button" onClick={() => imageUploadRef.current?.click()} className={styles.removeImage} title="Заменить" aria-label="Заменить обложку">
                  <Pencil size={14} />
                </button>
                <button type="button" onClick={() => set({ image: '' })} className={styles.removeImage} title="Удалить" aria-label="Удалить обложку">
                  <X size={14} />
                </button>
              </div>
            </div>
          ) : (
            <div className={styles.imageUpload}>
              <label htmlFor="promotionImageUpload" style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
                <Upload size={20} /> Загрузить обложку
              </label>
            </div>
          )}
          {uploading === 'cover' && <p className={styles.imageHint}>Загрузка обложки...</p>}
        </div>

        <div className={styles.formGroup}>
          <label className={styles.formLabel}>Фото для карточки</label>
          <p className={styles.imageHint} style={{ marginBottom: 12 }}>
            Квадрат 1:1. Показывается на карточке в списке акций и на главной. Если не загружено, используется обложка.
          </p>
          <input
            ref={cardImageUploadRef}
            type="file"
            accept="image/*"
            onChange={(e) => openCropForFile(e, 'card')}
            style={{ display: 'none' }}
            id="promotionCardImageUpload"
          />
          {formData.cardImage ? (
            <div className={styles.previewItem} style={{ maxWidth: 260, aspectRatio: '1/1', position: 'relative', overflow: 'hidden', borderRadius: 8 }}>
              <img src={getImageUrl(formData.cardImage)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              <div style={{ position: 'absolute', top: 8, right: 8, display: 'flex', gap: 6 }}>
                <button type="button" onClick={() => cardImageUploadRef.current?.click()} className={styles.removeImage} title="Заменить" aria-label="Заменить фото для карточки">
                  <Pencil size={14} />
                </button>
                <button type="button" onClick={() => set({ cardImage: '' })} className={styles.removeImage} title="Удалить" aria-label="Удалить фото для карточки">
                  <X size={14} />
                </button>
              </div>
            </div>
          ) : (
            <div className={styles.imageUpload}>
              <label htmlFor="promotionCardImageUpload" style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
                <Upload size={20} /> Загрузить фото для карточки
              </label>
            </div>
          )}
          {uploading === 'card' && <p className={styles.imageHint}>Загрузка фото карточки...</p>}
        </div>

        <div className={styles.formGroup}>
          <label className={styles.formLabel}>Фотогалерея</label>
          <p className={styles.imageHint} style={{ marginBottom: 12 }}>
            Снимки с мероприятия. Загружаются сразу, без обрезки; порядок — как у выбранных файлов.
          </p>
          <input
            ref={galleryUploadRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleGallerySelect}
            style={{ display: 'none' }}
            id="promotionGalleryUpload"
          />
          {formData.images.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 12, marginBottom: 12 }}>
              {formData.images.map((url, index) => (
                <div key={url + index} className={styles.previewItem} style={{ aspectRatio: '4/3' }}>
                  <img src={getImageUrl(url)} alt="" />
                  <button
                    type="button"
                    onClick={() => removeGalleryImage(index)}
                    className={styles.removeImage}
                    title="Удалить фотографию"
                    aria-label={`Удалить фотографию ${index + 1}`}
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className={styles.imageUpload}>
            <label htmlFor="promotionGalleryUpload" style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
              <Upload size={20} /> Добавить фотографии
            </label>
          </div>
          {uploading === 'gallery' && <p className={styles.imageHint}>Загрузка фотографий...</p>}
        </div>

        <div className={styles.formGroup}>
          <label className={styles.formLabel}>Заглушка галереи</label>
          <p className={styles.imageHint} style={{ marginBottom: 12 }}>
            Текст показывается вместо фотографий, пока галерея пустая.
          </p>
          <input
            type="text"
            name="galleryStub"
            value={formData.galleryStub || ''}
            onChange={handleChange}
            className={styles.formInput}
            placeholder={DEFAULT_GALLERY_STUB}
          />
        </div>

        <div className={styles.formGroup}>
          <label className={styles.formLabel}>Программа</label>
          <input
            type="text"
            name="programTitle"
            value={formData.programTitle || ''}
            onChange={handleChange}
            className={styles.formInput}
            placeholder="Название программы, например «Программа дня»"
          />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
            {formData.programItems.map((item, index) => (
              <div key={index} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="text"
                  value={item}
                  onChange={(e) => updateProgramItem(index, e.target.value)}
                  className={styles.formInput}
                  placeholder={`Пункт ${index + 1}`}
                />
                <button
                  type="button"
                  onClick={() => removeProgramItem(index)}
                  className={styles.deleteBtn}
                  title="Удалить пункт"
                  aria-label={`Удалить пункт ${index + 1}`}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            {formData.programItems.length === 0 && (
              <p className={styles.imageHint}>Пунктов пока нет — добавьте первый</p>
            )}
          </div>
          <button
            type="button"
            onClick={addProgramItem}
            className={styles.editBtn}
            style={{ marginTop: 12, display: 'inline-flex', alignItems: 'center', gap: 8 }}
          >
            <Plus size={16} /> Добавить пункт
          </button>
        </div>

        <div className={styles.formGroup}>
          <PromoOffersEditor
            offers={formData.offers}
            onChange={(offers) => set({ offers })}
          />
        </div>
      </form>

      <ConfirmModal
        open={leaveModalOpen}
        title="Несохранённые изменения"
        message="Есть несохранённые изменения. Вы уверены, что хотите уйти? Они будут потеряны."
        cancelLabel="Остаться"
        confirmLabel="Уйти без сохранения"
        variant="danger"
        dialogStyle={{ maxWidth: 500 }}
        onCancel={() => setLeaveModalOpen(false)}
        onConfirm={goToList}
      />

      <ImageCropModal
        open={!!crop}
        imageSrc={crop?.imageSrc}
        title={crop?.target === 'card' ? 'Обрезка фото для карточки' : 'Обрезка обложки'}
        aspect={crop?.target === 'card' ? 1 : 16 / 9}
        onComplete={uploadCropped}
        onCancel={() => setCrop(null)}
      />

      {showToast && (
        <div className={styles.toast} role="status">
          Изменения успешно сохранены
        </div>
      )}
    </div>
  );
}
