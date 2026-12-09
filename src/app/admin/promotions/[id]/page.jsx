import { useState, useEffect, useCallback, useContext, useMemo, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Upload, X, Eye, EyeOff, Pencil, MapPin, Map, Plus } from 'lucide-react';
import RichTextEditor from '@/components/RichTextEditor';
import YandexMapPicker from '@/components/YandexMapPicker';
import { promotionsAPI, publicEventsAPI, mediaAPI, getImageUrl } from '@/lib/api';
import { getOffersError, normalizeOfferMode } from '@/lib/promoOffers';
import { toLocalInput, toIso } from '@/utils/datetimeLocal';
import ConfirmModal from '../../components/ConfirmModal';
import ImageCropModal from '../../components/ImageCropModal';
import PromoOffersEditor from '../../components/PromoOffersEditor/PromoOffersEditor';
import { AdminHeaderRightContext, AdminBreadcrumbContext } from '../../layout';
import styles from '../../admin.module.css';

const TOAST_DURATION_MS = 3000;
const AGE_LIMIT_OPTIONS = ['0+', '6+', '12+', '16+', '18+'];
const DEFAULT_GALLERY_STUB = 'После открытия сезона здесь появятся фотографии с мероприятия.';
const DEFAULT_PRICE = 'Вход свободный';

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

// Кнопки «Заменить»/«Удалить» у превью: не absolute, иначе перекрывают друг друга
const IMAGE_ACTIONS_STYLE = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 8,
  marginTop: 10,
};

const IMAGE_ACTION_BTN_STYLE = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
};

/** Оффер формы → тело запроса: без служебных mode/id, serviceId только для режима каталога */
function offerToApi(offer) {
  // Старая свободная строка schedule живёт, пока у оффера нет новых полей расписания
  const hasNewSchedule = Boolean(offer.scheduleStart || offer.scheduleEnd || offer.scheduleLocation)
  // Режим восстанавливается по serviceId: сырой оффер из API поля mode не несёт,
  // и без этого сохранение формы обнуляло ссылку на услугу у всех партнёров из каталога
  const { mode, serviceId } = normalizeOfferMode(offer)
  return {
    serviceId: mode === 'catalog' ? (serviceId || null) : null,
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
    badge: offer.badge || null,
    cardColor: offer.cardColor || null,
    badgeColor: offer.badgeColor || null,
    scheduleStart: toIso(offer.scheduleStart),
    scheduleEnd: toIso(offer.scheduleEnd),
    scheduleLocation: offer.scheduleLocation || null,
    schedule: hasNewSchedule ? null : (offer.schedule || null),
    howToGet: offer.howToGet || null,
    isMainPartner: !!offer.isMainPartner,
  };
}

const initialFormData = () => ({
  title: '',
  startAt: '',
  endAt: '',
  ageLimit: '',
  price: DEFAULT_PRICE,
  shortDescription: '',
  location: '',
  latitude: null,
  longitude: null,
  eventId: '',
  heroStyle: 'split',
  heroButtons: [],
  images: [],
  galleryStub: DEFAULT_GALLERY_STUB,
  photoBankUrl: '',
  photoBankLabel: '',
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
    heroStyle: data.heroStyle === 'wide' ? 'wide' : 'split',
    heroButtons: Array.isArray(data.heroButtons)
      ? data.heroButtons.map((button) => ({
          text: button?.text ?? '',
          href: button?.href ?? '',
          variant: button?.variant === 'link' ? 'link' : 'primary',
        }))
      : [],
    images: data.images ?? [],
    galleryStub: data.galleryStub ?? '',
    photoBankUrl: data.photoBankUrl ?? '',
    photoBankLabel: data.photoBankLabel ?? '',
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
      badge: offer.badge ?? '',
      cardColor: offer.cardColor ?? '',
      badgeColor: offer.badgeColor ?? '',
      scheduleStart: offer.scheduleStart ?? '',
      scheduleEnd: offer.scheduleEnd ?? '',
      scheduleLocation: offer.scheduleLocation ?? '',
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
  // Счётчик активных загрузок: пока он > 0, сохранение недоступно, иначе файлы потеряются
  const [uploadingCount, setUploadingCount] = useState(0);
  const [error, setError] = useState('');
  // Подсветка незаполненных полей партнёров: включается после неудачной попытки сохранить
  const [showOfferErrors, setShowOfferErrors] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [crop, setCrop] = useState(null);
  const [mapVisible, setMapVisible] = useState(true);
  const [determineLocationTrigger, setDetermineLocationTrigger] = useState(0);
  // Снапшот сохранённой формы — в состоянии, а не в ref: ref не меняет зависимости
  // useMemo, и после сохранения кнопка оставалась «Сохранить изменения»
  const [savedFormData, setSavedFormData] = useState(null);
  const imageUploadRef = useRef(null);
  const cardImageUploadRef = useRef(null);
  const galleryUploadRef = useRef(null);

  const isDirty = useMemo(() => {
    if (isNew) return false;
    if (!savedFormData) return false;
    return !formSnapshotsEqual(formData, savedFormData);
  }, [isNew, formData, savedFormData]);

  const isUploading = uploadingCount > 0;

  const beginUpload = useCallback((target) => {
    setUploading(target);
    setUploadingCount((count) => count + 1);
  }, []);

  const endUpload = useCallback(() => {
    setUploading('');
    setUploadingCount((count) => Math.max(0, count - 1));
  }, []);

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
        heroStyle: data.heroStyle === 'wide' ? 'wide' : 'split',
        heroButtons: Array.isArray(data.heroButtons)
          ? data.heroButtons.map((button) => ({
              text: button?.text ?? '',
              href: button?.href ?? '',
              variant: button?.variant === 'link' ? 'link' : 'primary',
            }))
          : [],
        images: Array.isArray(data.images) ? data.images : [],
        photoBankUrl: data.photoBankUrl ?? '',
        photoBankLabel: data.photoBankLabel ?? '',
        // Пустое поле в БД → дефолтная заглушка, иначе публичная страница рендерит пустой блок
        galleryStub: data.galleryStub || DEFAULT_GALLERY_STUB,
        image: data.image ?? '',
        cardImage: data.cardImage ?? '',
        isActive: Boolean(data.isActive),
        // Офферы сразу с восстановленным режимом: форма не должна терять serviceId
        offers: Array.isArray(data.offers) ? data.offers.map(normalizeOfferMode) : [],
      };
      setFormData(next);
      setSavedFormData(next);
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
    if (isUploading) {
      setError('Дождитесь окончания загрузки изображений и сохраните ещё раз');
      return;
    }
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
    const offersError = getOffersError(formData.offers);
    if (offersError) {
      setError(offersError);
      setShowOfferErrors(true);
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
      heroStyle: formData.heroStyle === 'wide' ? 'wide' : 'split',
      heroButtons: (formData.heroButtons || [])
        .map((button) => ({
          text: String(button.text || '').trim(),
          href: String(button.href || '').trim(),
          variant: button.variant === 'link' ? 'link' : 'primary',
        }))
        .filter((button) => button.text && button.href),
      images: (formData.images || []).filter(Boolean),
      galleryStub: formData.galleryStub || null,
      photoBankUrl: formData.photoBankUrl || null,
      photoBankLabel: formData.photoBankLabel || null,
      image: formData.image || null,
      cardImage: formData.cardImage || null,
      isActive: Boolean(formData.isActive),
      offers: (formData.offers || []).map(offerToApi),
    };

    try {
      if (isNew) {
        const res = await promotionsAPI.create(payload);
        setSavedFormData(formData);
        setShowToast(true);
        setTimeout(() => setShowToast(false), TOAST_DURATION_MS);
        if (res.data?.id) {
          navigate('/admin/promotions/' + res.data.id, { replace: true });
        } else {
          navigate('/admin/promotions');
        }
      } else {
        await promotionsAPI.update(params.id, payload);
        setSavedFormData(formData);
        setShowToast(true);
        setTimeout(() => setShowToast(false), TOAST_DURATION_MS);
      }
    } catch (err) {
      console.error('Ошибка сохранения акции:', err);
      setError(err.response?.data?.message || 'Ошибка сохранения');
    } finally {
      setIsSaving(false);
    }
  }, [formData, isNew, navigate, params.id, isUploading]);

  // Возврат на ту страницу списка, с которой открыли редактирование
  // (список кладёт её в admin_promotions_return_page перед переходом в форму)
  const navigateToList = useCallback(() => {
    const savedReturnPage = localStorage.getItem('admin_promotions_return_page');
    if (savedReturnPage) {
      const savedPage = parseInt(savedReturnPage, 10);
      localStorage.removeItem('admin_promotions_return_page');
      if (savedPage > 1) {
        navigate(`/admin/promotions?page=${savedPage}`);
        return;
      }
    }
    navigate('/admin/promotions');
  }, [navigate]);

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
    const submitLabel = isUploading
      ? 'Загрузка...'
      : isSaving
        ? 'Сохранение...'
        : isNew
          ? 'Создать акцию'
          : isDirty
            ? 'Сохранить изменения'
            : 'Сохранено';
    const submitClassName = [
      styles.headerSubmitBtn,
      !isNew && !isDirty && !isSaving && !isUploading && styles.headerSubmitBtnSaved,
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
        <button
          type="submit"
          form="promotion-form"
          className={submitClassName}
          disabled={isSaving || isUploading}
          title={isUploading ? 'Дождитесь окончания загрузки изображений' : undefined}
        >
          {submitLabel}
        </button>
      </div>
    );
    return () => setHeaderRight(null);
  }, [setHeaderRight, formData.isActive, isSaving, isUploading, isNew, isDirty, handleCancelClick, set]);

  // F5 и закрытие вкладки теряют несохранённые правки — предупреждаем, как в форме события
  useEffect(() => {
    if (!isDirty) return undefined;
    const onBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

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
    beginUpload(target);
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
      endUpload();
      setCrop(null);
    }
  };

  // Фотогалерея грузится сразу при выборе, без кропа
  const handleGallerySelect = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    beginUpload('gallery');
    setError('');
    const urls = [];
    const failed = [];
    try {
      for (const file of files) {
        // Сбой одного файла не должен терять уже загруженные: ошибки копим отдельно
        try {
          const fd = new FormData();
          fd.append('file', file);
          const { data } = await mediaAPI.upload(fd);
          if (data?.url) {
            urls.push(data.url);
          } else {
            failed.push(file.name);
          }
        } catch (err) {
          console.error('Ошибка загрузки фотографии:', file.name, err);
          failed.push(file.name);
        }
      }
      if (urls.length) {
        setFormData((prev) => ({ ...prev, images: [...prev.images, ...urls] }));
      }
      if (failed.length) {
        setError(`Не удалось загрузить фотографии: ${failed.join(', ')}`);
      }
    } finally {
      endUpload();
    }
  };

  const updateHeroButton = (index, patch) => {
    setFormData((prev) => ({
      ...prev,
      heroButtons: prev.heroButtons.map((button, i) => (i === index ? { ...button, ...patch } : button)),
    }));
  };

  const addHeroButton = () => {
    setFormData((prev) => (prev.heroButtons.length >= 3
      ? prev
      : { ...prev, heroButtons: [...prev.heroButtons, { text: '', href: '', variant: 'primary' }] }));
  };

  const removeHeroButton = (index) => {
    setFormData((prev) => ({ ...prev, heroButtons: prev.heroButtons.filter((_, i) => i !== index) }));
  };

  const removeGalleryImage = (index) => {
    setFormData((prev) => ({ ...prev, images: prev.images.filter((_, i) => i !== index) }));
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
          <label className={styles.formLabel}>Баннер страницы</label>
          <p className={styles.imageHint} style={{ marginBottom: 12 }}>
            «Картинка и панель» — обложка слева, текст справа. «На всю ширину» — как на главной:
            фон во весь экран, заголовок и кнопки поверх.
          </p>
          <select
            name="heroStyle"
            value={formData.heroStyle}
            onChange={handleChange}
            className={styles.formSelect}
          >
            <option value="split">Картинка и панель</option>
            <option value="wide">На всю ширину</option>
          </select>
        </div>

        {formData.heroStyle === 'wide' && (
          <div className={styles.formGroup}>
            <label className={styles.formLabel}>Кнопки баннера</label>
            <p className={styles.imageHint} style={{ marginBottom: 12 }}>
              До трёх кнопок. Ссылка — якорь (#offers), путь сайта (/promo) или полный адрес.
              Если кнопок нет, покажем «Смотреть акции» и «Афиша мероприятия».
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {formData.heroButtons.map((button, index) => (
                <div key={index} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <input
                    className={styles.formInput}
                    style={{ flex: '1 1 200px' }}
                    placeholder="Текст кнопки"
                    value={button.text}
                    onChange={(e) => updateHeroButton(index, { text: e.target.value })}
                  />
                  <input
                    className={styles.formInput}
                    style={{ flex: '1 1 220px' }}
                    placeholder="#offers или https://"
                    value={button.href}
                    onChange={(e) => updateHeroButton(index, { href: e.target.value })}
                  />
                  <select
                    className={styles.formSelect}
                    style={{ flex: '0 0 150px' }}
                    value={button.variant}
                    onChange={(e) => updateHeroButton(index, { variant: e.target.value })}
                  >
                    <option value="primary">Основная</option>
                    <option value="link">Текстовая</option>
                  </select>
                  <button
                    type="button"
                    className={styles.deleteBtn}
                    onClick={() => removeHeroButton(index)}
                    title="Удалить кнопку"
                    aria-label={`Удалить кнопку ${index + 1}`}
                  >
                    <X size={16} />
                  </button>
                </div>
              ))}
              {formData.heroButtons.length === 0 && (
                <p className={styles.imageHint}>Кнопок пока нет</p>
              )}
            </div>
            {formData.heroButtons.length < 3 && (
              <button
                type="button"
                onClick={addHeroButton}
                className={styles.editBtn}
                style={{ marginTop: 12, display: 'inline-flex', alignItems: 'center', gap: 8 }}
              >
                <Plus size={16} /> Добавить кнопку
              </button>
            )}
          </div>
        )}

        <div className={styles.formGroup}>
          <label className={styles.formLabel}>Фотобанк мероприятия</label>
          <p className={styles.imageHint} style={{ marginBottom: 12 }}>
            Ссылка на внешний фотобанк. В блоке «Фотогалерея» появится кнопка, сама галерея остаётся.
          </p>
          <input
            type="url"
            name="photoBankUrl"
            value={formData.photoBankUrl}
            onChange={handleChange}
            className={styles.formInput}
            placeholder="https://cloud.example.ru/event"
          />
          <input
            type="text"
            name="photoBankLabel"
            value={formData.photoBankLabel}
            onChange={handleChange}
            className={styles.formInput}
            style={{ marginTop: 12 }}
            placeholder="Ссылка на фотобанк"
          />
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
            <div style={{ maxWidth: 500 }}>
              <div className={styles.previewItem} style={{ aspectRatio: '16/9', cursor: 'default' }}>
                <img src={getImageUrl(formData.image)} alt="" />
              </div>
              <div style={IMAGE_ACTIONS_STYLE}>
                <button type="button" onClick={() => imageUploadRef.current?.click()} className={styles.editBtn} style={IMAGE_ACTION_BTN_STYLE} title="Заменить" aria-label="Заменить обложку">
                  <Pencil size={14} /> Заменить
                </button>
                <button type="button" onClick={() => set({ image: '' })} className={styles.deleteBtn} style={IMAGE_ACTION_BTN_STYLE} title="Удалить" aria-label="Удалить обложку">
                  <X size={14} /> Удалить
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
            <div style={{ maxWidth: 260 }}>
              <div className={styles.previewItem} style={{ aspectRatio: '1/1', cursor: 'default' }}>
                <img src={getImageUrl(formData.cardImage)} alt="" />
              </div>
              <div style={IMAGE_ACTIONS_STYLE}>
                <button type="button" onClick={() => cardImageUploadRef.current?.click()} className={styles.editBtn} style={IMAGE_ACTION_BTN_STYLE} title="Заменить" aria-label="Заменить фото для карточки">
                  <Pencil size={14} /> Заменить
                </button>
                <button type="button" onClick={() => set({ cardImage: '' })} className={styles.deleteBtn} style={IMAGE_ACTION_BTN_STYLE} title="Удалить" aria-label="Удалить фото для карточки">
                  <X size={14} /> Удалить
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
          <PromoOffersEditor
            offers={formData.offers}
            onChange={(offers) => { setShowOfferErrors(false); set({ offers }); }}
            forceShowErrors={showOfferErrors}
            defaultScheduleStart={formData.startAt}
            defaultScheduleEnd={formData.endAt}
            defaultScheduleLocation={formData.location}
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
