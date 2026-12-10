import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
// Срезаем только хвостовой /api. Простой replace('/api', '') ломается, когда сам хост
// начинается с "api." (например https://api.откройкчр.рф/api): вырезался хост, а не путь,
// и картинки запрашивались с домена сайта вместо API.
const BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:4000/api').replace(/\/api\/?$/, '') || 'http://localhost:4000';

// Хелпер для получения полного URL изображения
export const getImageUrl = (path) => {
  if (!path) return '/placeholder.jpg';
  if (path.startsWith('http')) return path;
  // Бэкенд отдаёт статику только из /uploads. Всё остальное — файлы из public/
  // фронтенда (дефолтные фоны разделов), их нельзя склеивать с адресом бэкенда.
  if (!path.startsWith('/uploads')) return path;
  return `${BASE_URL}${path}`;
};

// Ширины уменьшенных копий, которые генерирует бэкенд
export const IMAGE_VARIANT_WIDTHS = [400, 800, 1600, 2400];

const RASTER_IMAGE_RE = /\.(jpe?g|png|webp)$/i;

// Хелпер для получения уменьшенной копии изображения: /uploads/_v/{width}/{file}
// Для внешних ссылок, svg/gif и файлов из public/ вариантов нет — отдаём оригинал
export const getImageVariant = (path, width) => {
  if (!path || !path.startsWith('/uploads') || path.startsWith('/uploads/_v/')) {
    return getImageUrl(path);
  }
  const file = path.slice('/uploads/'.length);
  if (!file || file.includes('/') || !RASTER_IMAGE_RE.test(file)) return getImageUrl(path);
  return `${BASE_URL}/uploads/_v/${width}/${file}`;
};

// Абсолютный адрес бэкенда → сырой путь /uploads/... (сырые пути отдаём как есть).
// Нужен там, где в компонент приходит уже склеенный getImageUrl адрес.
export const toUploadsPath = (src) => {
  if (!src || typeof src !== 'string') return src;
  return src.startsWith(`${BASE_URL}/uploads/`) ? src.slice(BASE_URL.length) : src;
};

// Таймаут обычных запросов (вход, списки, сохранение формы). Без него зависший
// запрос (оборванный TCP, перегруженный бэкенд) висит в pending вечно: кнопка
// «Войти» крутится бесконечно, и пользователь не понимает, что произошло.
export const REQUEST_TIMEOUT_MS = 25000;

// Загрузка файла (картинка, видео, документ) на медленном канале идёт дольше
// обычного запроса, поэтому у загрузок свой, длинный таймаут — 5 минут.
export const UPLOAD_TIMEOUT_MS = 300000;

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true, // Включаем отправку cookies
  timeout: REQUEST_TIMEOUT_MS,
});

const USER_TOKEN_KEY = 'token';

// Request interceptor: используем один токен для всех запросов
api.interceptors.request.use(
  (config) => {
    if (typeof window === 'undefined') return config;
    // Используем основной токен для всех запросов
    const token = localStorage.getItem(USER_TOKEN_KEY) || localStorage.getItem('adminToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: 401 — очищаем токены и редиректим
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      const url = error.config?.url || '';
      // Очищаем все токены
      localStorage.removeItem(USER_TOKEN_KEY);
      localStorage.removeItem('adminToken');
      localStorage.removeItem('adminUser');
      
      // Отправляем событие для AuthContext
      window.dispatchEvent(new CustomEvent('user-unauthorized'));
      
      // Редиректим на логин с returnUrl
      if (url.includes('/admin')) {
        const currentPath = window.location.pathname;
        window.location.href = `/login?returnUrl=${encodeURIComponent(currentPath)}`;
      }
    }
    return Promise.reject(error);
  }
);

// Auth API (public user)
export const authAPI = {
  login: (data) => api.post('/auth/login', data),
  register: (data) => api.post('/auth/register', data),
  forgotPassword: (data) => api.post('/auth/forgot-password', data),
  resetPassword: (data) => api.post('/auth/reset-password', data),
};

// User API (profile + favorites, requires user token)
export const userAPI = {
  getProfile: () => api.get('/users/profile'),
  updateProfile: (data) => api.put('/users/profile', data),
  uploadAvatar: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/users/profile/avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: UPLOAD_TIMEOUT_MS,
    });
  },
  getFavorites: () => api.get('/users/profile/favorites'),
  getConstructorPoints: () => api.get('/users/constructor-points'),
  updateConstructorPoints: (placeIds) =>
    api.put('/users/constructor-points', { placeIds }),
  addFavorite: (entityType, entityId) =>
    api.post(`/users/favorites/${entityType}/${entityId}`),
  removeFavorite: (entityType, entityId) =>
    api.delete(`/users/favorites/${entityType}/${entityId}`),
  addVisited: (entityType, entityId) =>
    api.post(`/users/visited/${entityType}/${entityId}`),
  removeVisited: (entityType, entityId) =>
    api.delete(`/users/visited/${entityType}/${entityId}`),
};

export { USER_TOKEN_KEY };

// User Routes API (пользовательские маршруты в профиле)
export const userRoutesAPI = {
  getAll: () => api.get('/users/routes'),
  getById: (id) => api.get(`/users/routes/${id}`),
  create: (data) => api.post('/users/routes', data),
  update: (id, data) => api.put(`/users/routes/${id}`, data),
  delete: (id) => api.delete(`/users/routes/${id}`),
};

// Routes API
export const routesAPI = {
  getAll: (params) => api.get('/admin/routes', { params }),
  getById: (id) => api.get(`/admin/routes/${id}`),
  create: (data) => api.post('/admin/routes', data),
  update: (id, data) => api.put(`/admin/routes/${id}`, data),
  delete: (id) => api.delete(`/admin/routes/${id}`),
};

// Places API (admin)
export const placesAPI = {
  getAll: (params) => api.get('/admin/places', { params }),
  getById: (id) => api.get(`/admin/places/${id}`),
  create: (data) => api.post('/admin/places', data),
  update: (id, data) => api.put(`/admin/places/${id}`, data),
  delete: (id) => api.delete(`/admin/places/${id}`),
}

// Places API (public, для страницы «Интересные места»)
export const publicPlacesAPI = {
  getAll: (params) => api.get('/places', { params }),
  getByIdOrSlug: (idOrSlug) => api.get(`/places/${idOrSlug}`),
  getFilters: () => api.get('/places/filters'),
  getRandom: (params) => api.get('/places/random', { params }),
  createReview: (placeId, data) => api.post(`/places/${placeId}/reviews`, data),
};

// Routes API (public, для страницы «Маршруты» и страницы маршрута)
export const publicRoutesAPI = {
  getAll: (params) => api.get('/routes', { params }),
  getByIdOrSlug: (idOrSlug) => api.get(`/routes/${idOrSlug}`),
  getFilters: () => api.get('/routes/filters'),
  createReview: (routeId, data) => api.post(`/routes/${routeId}/reviews`, data),
};

// Place filters API (админка — управление опциями фильтров)
export const placeFiltersAPI = {
  get: () => api.get('/admin/place-filters'),
  update: (data) => api.put('/admin/place-filters', data),
  addGroup: (label, icon = null, iconType = null, values = []) =>
    api.post('/admin/place-filters/add-group', { label, icon: icon || undefined, iconType: iconType || undefined, values }),
  removeGroup: (key) => api.post('/admin/place-filters/remove-group', { key }),
  updateGroupMeta: (key, { label, icon, iconType }) =>
    api.patch('/admin/place-filters/group-meta', { key, label, icon, iconType }),
  replaceValue: (group, oldValue, newValue) =>
    api.post('/admin/place-filters/replace-value', { group, oldValue, newValue }),
  removeValue: (group, value) => api.post('/admin/place-filters/remove-value', { group, value }),
};

// Guide dictionary API (админка — справочники квалификаций и языков гида)
export const guideDictionaryAPI = {
  get: () => api.get('/admin/guide-dictionary'),
  update: (data) => api.put('/admin/guide-dictionary', data),
};

// Route filters API (админка — управление опциями фильтров маршрутов)
export const routeFiltersAPI = {
  get: () => api.get('/admin/route-filters'),
  update: (data) => api.put('/admin/route-filters', data),
  addGroup: (label, icon = null, iconType = null, values = []) =>
    api.post('/admin/route-filters/add-group', { label, icon: icon || undefined, iconType: iconType || undefined, values }),
  removeGroup: (key) => api.post('/admin/route-filters/remove-group', { key }),
  updateGroupMeta: (key, { label, icon, iconType }) =>
    api.patch('/admin/route-filters/group-meta', { key, label, icon, iconType }),
  replaceValue: (group, oldValue, newValue) =>
    api.post('/admin/route-filters/replace-value', { group, oldValue, newValue }),
  removeValue: (group, value) => api.post('/admin/route-filters/remove-value', { group, value }),
  setDisplay: (data) => api.patch('/admin/route-filters/display', data),
};

// News API (admin)
export const newsAPI = {
  getAll: (params) => api.get('/admin/news', { params }),
  getById: (id) => api.get(`/admin/news/${id}`),
  create: (data) => api.post('/admin/news', data),
  update: (id, data) => api.put(`/admin/news/${id}`, data),
  delete: (id) => api.delete(`/admin/news/${id}`),
};

export const eventsAPI = {
  getAll: (params) => api.get('/admin/events', { params }),
  getById: (id) => api.get(`/admin/events/${id}`),
  create: (data) => api.post('/admin/events', data),
  update: (id, data) => api.put(`/admin/events/${id}`, data),
  delete: (id) => api.delete(`/admin/events/${id}`),
};

export const promotionsAPI = {
  getAll: (params) => api.get('/admin/promotions', { params }),
  getById: (id) => api.get(`/admin/promotions/${id}`),
  create: (data) => api.post('/admin/promotions', data),
  update: (id, data) => api.put(`/admin/promotions/${id}`, data),
  delete: (id) => api.delete(`/admin/promotions/${id}`),
};

// Partner types API (справочник типов партнёров: админка и чипы публичной страницы)
export const partnerTypesAPI = {
  getAll: () => api.get('/admin/partner-types'),
  create: (name) => api.post('/admin/partner-types', { name }),
  update: (id, name) => api.patch(`/admin/partner-types/${id}`, { name }),
  delete: (id) => api.delete(`/admin/partner-types/${id}`),
};

export const publicPartnerTypesAPI = {
  getAll: () => api.get('/partner-types'),
};

// News API (public — для страницы «Новости и статьи»)
export const publicNewsAPI = {
  getAll: (params) => api.get('/news', { params }),
  getByIdOrSlug: (idOrSlug) => api.get(`/news/${idOrSlug}`),
};

export const publicEventsAPI = {
  getAll: (params) => api.get('/events', { params }),
  getByIdOrSlug: (idOrSlug) => api.get(`/events/${idOrSlug}`),
};

export const publicPromotionsAPI = {
  getAll: (params) => api.get('/promotions', { params }),
  getByIdOrSlug: (idOrSlug) => api.get(`/promotions/${idOrSlug}`),
};

// Services API (admin)
export const servicesAPI = {
  getAll: (params) => api.get('/admin/services', { params }),
  getById: (id) => api.get(`/admin/services/${id}`),
  create: (data) => api.post('/admin/services', data),
  update: (id, data) => api.put(`/admin/services/${id}`, data),
  delete: (id) => api.delete(`/admin/services/${id}`),
};

// Services API (public — для страницы «Услуги» на сайте)
export const publicServicesAPI = {
  getAll: (params) => api.get('/services', { params }),
  getByIdOrSlug: (idOrSlug) => api.get(`/services/${idOrSlug}`),
  createReview: (serviceId, data) => api.post(`/services/${serviceId}/reviews`, data),
};

// Map API (public — точки обоих слоёв для интерактивной карты)
export const publicMapAPI = {
  getObjects: () => api.get('/map-objects'),
};

// Bookings API (public — заявки на бронирование)
export const bookingsAPI = {
  create: (data) => api.post('/bookings', data),
  getBusyDates: (params) => api.get('/bookings/busy-dates', { params }),
}

// Reviews API
export const reviewsAPI = {
  getAll: (params) => api.get('/admin/reviews', { params }),
  getById: (id) => api.get(`/admin/reviews/${id}`),
  update: (id, data) => api.put(`/admin/reviews/${id}`, data),
  delete: (id) => api.delete(`/admin/reviews/${id}`),
};

// Media API
export const mediaAPI = {
  upload: (formData, { onUploadProgress } = {}) => api.post('/admin/media/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress,
    timeout: UPLOAD_TIMEOUT_MS,
  }),
  uploadDocument: (formData) => api.post('/admin/media/upload-document', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: UPLOAD_TIMEOUT_MS,
  }),
  uploadVideo: (formData, { onUploadProgress } = {}) => api.post('/admin/media/upload-video', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress,
    timeout: UPLOAD_TIMEOUT_MS,
  }),
  delete: (id) => api.delete(`/admin/media/${id}`),
};

// Statistics API
export const statsAPI = {
  getDashboard: () => api.get('/admin/stats'),
  getAnalytics: () => api.get('/admin/stats/analytics'),
};

// Region API (страница «О регионе»)
export const regionAPI = {
  get: () => api.get('/admin/region'),
  update: (content) => api.put('/admin/region', { content }),
};

// Region API (public — для страницы «О регионе»)
export const publicRegionAPI = {
  get: () => api.get('/region'),
};

// Home API (главная страница)
export const homeAPI = {
  get: () => api.get('/admin/home'),
  update: (content) => api.put('/admin/home', { content }),
};

// Home API (public — для главной страницы)
export const publicHomeAPI = {
  get: () => api.get('/home'),
  // Открыт и в режиме техработ: плашка рисуется до входа
  getBackground: () => api.get('/home/background'),
};

// Footer API (admin)
export const footerAPI = {
  get: () => api.get('/admin/footer'),
  update: (content) => api.put('/admin/footer', { content }),
};

// Footer API (public — для футера сайта)
export const publicFooterAPI = {
  get: () => api.get('/footer', { params: { _t: Date.now() }, headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' } }),
};

// Feedback API (форма обратной связи в футере)
export const feedbackAPI = {
  send: (data) => api.post('/footer/feedback', data),
};

// Pages API (admin — для управления страницами сайта)
export const pagesAPI = {
  get: (pageName) => api.get(`/admin/pages/${pageName}`),
  update: (pageName, content) => api.put(`/admin/pages/${pageName}`, { content }),
};

// Users API (admin — для управления пользователями)
export const adminUsersAPI = {
  getAll: (params) => api.get('/admin/users', { params }),
  getById: (id) => api.get(`/admin/users/${id}`),
  updateRole: (id, role) => api.put(`/admin/users/${id}/role`, { role }),
  ban: (id) => api.put(`/admin/users/${id}/ban`),
  unban: (id) => api.put(`/admin/users/${id}/unban`),
};

// Bookings API (admin — заявки на бронирование)
export const adminBookingsAPI = {
  getAll: (params) => api.get('/admin/bookings', { params }),
  updateStatus: (id, status) => api.patch(`/admin/bookings/${id}`, { status }),
  setVisibility: (id, isVisible) => api.patch(`/admin/bookings/${id}/visibility`, { isVisible }),
}

// Pages API (public — для страниц сайта)
export const publicPagesAPI = {
  get: (pageName) => api.get(`/pages/${pageName}`),
};

// Suggestions API (user — предложить место или событие)
export const suggestionsAPI = {
  create: (data) => api.post('/suggestions/places', data),
  getMy: () => api.get('/suggestions/places/my'),
  createEvent: (data) => api.post('/suggestions/events', data),
  getMyEvents: () => api.get('/suggestions/events/my'),
};

// Suggestions API (admin — управление предложениями)
export const adminSuggestionsAPI = {
  getAll: (params) => api.get('/admin/suggestions', { params }),
  getPendingCount: () => api.get('/admin/suggestions/pending-count'),
  getById: (id) => api.get(`/admin/suggestions/${id}`),
  update: (id, data) => api.put(`/admin/suggestions/${id}`, data),
  approve: (id) => api.post(`/admin/suggestions/${id}/approve`),
  confirmApprove: (id) => api.post(`/admin/suggestions/${id}/confirm-approve`),
  delete: (id) => api.delete(`/admin/suggestions/${id}`),
};

// Suggestions API (admin — предложения событий)
export const adminEventSuggestionsAPI = {
  getAll: (params) => api.get('/admin/event-suggestions', { params }),
  getPendingCount: () => api.get('/admin/event-suggestions/pending-count'),
  getById: (id) => api.get(`/admin/event-suggestions/${id}`),
  update: (id, data) => api.put(`/admin/event-suggestions/${id}`, data),
  approve: (id) => api.post(`/admin/event-suggestions/${id}/approve`),
  confirmApprove: (id) => api.post(`/admin/event-suggestions/${id}/confirm-approve`),
  delete: (id) => api.delete(`/admin/event-suggestions/${id}`),
};

// User media API (загрузка изображений авторизованным пользователем)
export const userMediaAPI = {
  upload: (formData, { onUploadProgress } = {}) => api.post('/users/profile/media', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress,
    timeout: UPLOAD_TIMEOUT_MS,
  }),
};

// Gallery API (public — фотобанк региона)
export const publicGalleryAPI = {
  getAll: (params) => api.get('/gallery', { params }),
};

// Gallery API (user — свои фотографии)
export const galleryAPI = {
  create: (data) => api.post('/gallery/photos', data),
  getMy: () => api.get('/gallery/photos/my'),
  delete: (id) => api.delete(`/gallery/photos/${id}`),
};

// Gallery API (admin — модерация фотобанка)
export const adminGalleryAPI = {
  getAll: (params) => api.get('/admin/gallery', { params }),
  getPendingCount: () => api.get('/admin/gallery/pending-count'),
  update: (id, data) => api.put(`/admin/gallery/${id}`, data),
  bulkUpdate: (ids, status, adminComment) => api.post('/admin/gallery/bulk', { ids, status, adminComment }),
  delete: (id) => api.delete(`/admin/gallery/${id}`),
};

export default api;
