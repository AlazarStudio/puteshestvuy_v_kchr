import { useState, useEffect, createContext } from 'react';
import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import {
  LayoutDashboard,
  Map,
  MapPin,
  Newspaper,
  CalendarDays,
  Tag,
  Building2,
  Star,
  ClipboardList,
  LogOut,
  ChevronLeft,
  ChevronRight,
  FileText,
  Users,
  Lightbulb,
  Images,
} from 'lucide-react';
import { placesAPI, routesAPI, newsAPI, eventsAPI, promotionsAPI, servicesAPI, reviewsAPI, adminUsersAPI, adminBookingsAPI, adminSuggestionsAPI, adminEventSuggestionsAPI, adminGalleryAPI } from '@/lib/api';
import Seo from '@/components/Seo/Seo';
import styles from './admin.module.css';

export const AdminHeaderRightContext = createContext(null);
export const AdminBreadcrumbContext = createContext(null);
export const AdminCountsContext = createContext(null);

const menuItems = [
  { href: '/admin', label: 'Главная', icon: LayoutDashboard, key: null },
  { href: '/admin/pages', label: 'Страницы сайта', icon: FileText, key: null },
  { href: '/admin/places', label: 'Места', icon: MapPin, key: 'places' },
  { href: '/admin/routes', label: 'Маршруты', icon: Map, key: 'routes' },
  { href: '/admin/news', label: 'Новости и статьи', icon: Newspaper, key: 'news' },
  { href: '/admin/events', label: 'Афиша', icon: CalendarDays, key: 'events' },
  { href: '/admin/promotions', label: 'Акции', icon: Tag, key: 'promotions' },
  { href: '/admin/services', label: 'Услуги', icon: Building2, key: 'services' },
  { href: '/admin/bookings', label: 'Бронирования', icon: ClipboardList, key: 'bookings' },
  { href: '/admin/reviews', label: 'Отзывы', icon: Star, key: 'reviews' },
  { href: '/admin/users', label: 'Пользователи', icon: Users, key: 'users' },
  { href: '/admin/suggestions', label: 'Предложения', icon: Lightbulb, key: 'suggestions' },
  { href: '/admin/gallery', label: 'Фотогалерея', icon: Images, key: 'gallery' },
];

export default function AdminLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, loading: authLoading, logout } = useAuth();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [headerRight, setHeaderRight] = useState(null);
  const [breadcrumbLabel, setBreadcrumbLabel] = useState(null);
  const [counts, setCounts] = useState({
    places: null,
    routes: null,
    news: null,
    events: null,
    promotions: null,
    services: null,
    bookings: null,
    reviews: null,
    users: null,
    suggestions: null,
    gallery: null,
  });

  useEffect(() => {
    // Ждем загрузки AuthContext
    if (authLoading) {
      return;
    }

    // Если пользователь не авторизован, редиректим на логин с returnUrl
    if (!user) {
      if (pathname !== '/admin/login') {
        navigate(`/login?returnUrl=${encodeURIComponent(pathname)}`);
      }
      setIsLoading(false);
      return;
    }

    // Проверяем роль пользователя
    if (user.role !== 'SUPERADMIN' && user.role !== 'ADMIN') {
      // Если не админ, редиректим на главную
      navigate('/');
      setIsLoading(false);
      return;
    }

    // Пользователь авторизован и имеет права админа
    setIsAuthenticated(true);
    setIsLoading(false);
  }, [user, authLoading, pathname, navigate]);

  // Метка для глобальных стилей: в админке прячем плашку чата Jivo (см. index.css)
  useEffect(() => {
    document.body.classList.add('admin-route');
    return () => document.body.classList.remove('admin-route');
  }, []);

  // Загрузка счетчиков объектов
  useEffect(() => {
    if (!isAuthenticated) return;

    const fetchCounts = async () => {
      try {
        const [placesRes, routesRes, newsRes, eventsRes, promotionsRes, servicesRes, bookingsRes, reviewsRes, usersRes, suggestionsRes, eventSuggestionsRes, galleryRes] = await Promise.all([
          placesAPI.getAll({ page: 1, limit: 1 }).catch(() => ({ data: { pagination: { total: 0 } } })),
          routesAPI.getAll({ page: 1, limit: 1 }).catch(() => ({ data: { pagination: { total: 0 } } })),
          newsAPI.getAll({ page: 1, limit: 1 }).catch(() => ({ data: { pagination: { total: 0 } } })),
          eventsAPI.getAll({ page: 1, limit: 1 }).catch(() => ({ data: { pagination: { total: 0 } } })),
          promotionsAPI.getAll({ page: 1, limit: 1 }).catch(() => ({ data: { pagination: { total: 0 } } })),
          servicesAPI.getAll({ page: 1, limit: 1 }).catch(() => ({ data: { pagination: { total: 0 } } })),
          adminBookingsAPI.getAll({ page: 1, limit: 1 }).catch(() => ({ data: { pagination: { total: 0 } } })),
          reviewsAPI.getAll({ page: 1, limit: 1 }).catch(() => ({ data: { pagination: { total: 0 } } })),
          adminUsersAPI.getAll({ page: 1, limit: 1, includeSuperadmin: 'true' }).catch(() => ({ data: { pagination: { total: 0 } } })),
          adminSuggestionsAPI.getPendingCount().catch(() => ({ data: { count: 0 } })),
          adminEventSuggestionsAPI.getPendingCount().catch(() => ({ data: { count: 0 } })),
          adminGalleryAPI.getPendingCount().catch(() => ({ data: { count: 0 } })),
        ]);

        setCounts({
          places: placesRes.data?.pagination?.total ?? 0,
          routes: routesRes.data?.pagination?.total ?? 0,
          news: newsRes.data?.pagination?.total ?? 0,
          events: eventsRes.data?.pagination?.total ?? 0,
          promotions: promotionsRes.data?.pagination?.total ?? 0,
          services: servicesRes.data?.pagination?.total ?? 0,
          bookings: bookingsRes.data?.pagination?.total ?? 0,
          reviews: reviewsRes.data?.pagination?.total ?? 0,
          users: usersRes.data?.pagination?.total ?? 0,
          suggestions: (suggestionsRes.data?.count ?? 0) + (eventSuggestionsRes.data?.count ?? 0),
          gallery: galleryRes.data?.count ?? 0,
        });
      } catch (error) {
        console.error('Ошибка загрузки счетчиков:', error);
      }
    };

    fetchCounts();
  }, [isAuthenticated]);

  const handleLogout = () => {
    // Используем logout из AuthContext, который очистит все токены
    logout();
    navigate('/');
  };

  if (isLoading) {
    return (
      <div className={styles.loading}>
        <div className={styles.spinner}></div>
        <p>Загрузка...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <>
      <Seo noindex title="Админ-панель — Путешествуй КЧР" />
      <div className={styles.adminContainer}>
      <aside className={`${styles.sidebar} ${sidebarOpen ? styles.open : styles.closed}`}>
        <div className={styles.sidebarHeader}>
          <Link to="/" target="_blank" rel="noopener noreferrer" className={styles.logo}>КЧР Админ</Link>
          <button 
            className={styles.toggleBtn}
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            {sidebarOpen ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
          </button>
        </div>
        
        <nav className={styles.nav}>
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.href === '/admin'
              ? pathname === '/admin'
              : pathname === item.href || pathname.startsWith(item.href + '/');
            const count = item.key ? counts[item.key] : null;
            return (
              <Link
                key={item.href}
                to={item.href}
                className={`${styles.navItem} ${isActive ? styles.active : ''}`}
              >
                <span className={styles.navIcon}><Icon size={20} /></span>
                {sidebarOpen && (
                  <>
                    <span className={styles.navLabel}>{item.label}</span>
                    {count !== null && (
                      <span className={styles.navCount}>{count}</span>
                    )}
                  </>
                )}
              </Link>
            );
          })}
        </nav>

        <div className={styles.sidebarFooter}>
          <button onClick={handleLogout} className={styles.logoutBtn}>
            <span className={styles.navIcon}><LogOut size={20} /></span>
            {sidebarOpen && <span>Выйти</span>}
          </button>
        </div>
      </aside>

      <main className={styles.mainContent}>
        <header className={styles.header}>
          <div className={styles.breadcrumb}>
            {pathname.split('/').filter(Boolean).map((part, index, arr) => {
              const isLast = index === arr.length - 1;
              const label = isLast && breadcrumbLabel != null && breadcrumbLabel !== ''
                ? breadcrumbLabel
                : part === 'admin' ? 'Админ панель' :
                  part === 'routes' ? 'Маршруты' :
                  part === 'places' ? 'Места' :
                  part === 'news' ? 'Новости и статьи' :
                  part === 'services' ? 'Услуги' :
                  part === 'bookings' ? 'Бронирования' :
                  part === 'reviews' ? 'Отзывы' :
                  part === 'users' ? 'Пользователи' :
                  part === 'pages' ? 'Страницы сайта' :
                  part === 'region' ? 'О регионе' :
                  part === 'footer' ? 'Подвал сайта' :
                  part === 'suggestions' ? 'Предложения' :
                  part === 'gallery' ? 'Фотогалерея' :
                  part === 'promotions' ? 'Акции' : part;
              const href = '/' + arr.slice(0, index + 1).join('/');
              return (
                <span key={index}>
                  {index > 0 && ' / '}
                  <Link
                    to={href}
                    className={isLast ? styles.currentPage : ''}
                    style={{ color: 'inherit', textDecoration: 'none' }}
                  >
                    {label}
                  </Link>
                </span>
              );
            })}
          </div>
          {headerRight && <div className={styles.headerRight}>{headerRight}</div>}
        </header>
        
        <div className={styles.content}>
          <AdminHeaderRightContext.Provider value={{ setHeaderRight }}>
            <AdminBreadcrumbContext.Provider value={{ setBreadcrumbLabel }}>
              <AdminCountsContext.Provider value={{ counts, setCounts }}>
                <Outlet />
              </AdminCountsContext.Provider>
            </AdminBreadcrumbContext.Provider>
          </AdminHeaderRightContext.Provider>
        </div>
      </main>
      </div>
    </>
  );
}
