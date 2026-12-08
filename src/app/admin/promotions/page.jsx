import { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search, Pencil, Trash2, Tag, ChevronLeft, ChevronRight, ExternalLink, ArrowUpDown, ArrowUp, ArrowDown, RotateCcw } from 'lucide-react';
import { promotionsAPI, getImageUrl } from '@/lib/api';
import { formatEventDateShort } from '@/utils/eventDate';
import { ConfirmModal, AlertModal } from '../components';
import styles from '../admin.module.css';

const DEFAULT_SORT_BY = 'startAt';
const DEFAULT_SORT_ORDER = 'desc';
const MIN_LOADING_MS = 500;

export default function PromotionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [promotions, setPromotions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [confirmModal, setConfirmModal] = useState(null);
  const [alertModal, setAlertModal] = useState({ open: false, title: '', message: '' });
  const [togglingId, setTogglingId] = useState(null);
  // Счётчик повторных загрузок: перезапрашиваем после удаления, не меняя page
  const [reloadKey, setReloadKey] = useState(0);
  const mountedRef = useRef(true);

  // Сортировка живёт в URL: ссылку на отсортированный список можно передать
  const sortBy = searchParams.get('sortBy') || null;
  const sortOrder = searchParams.get('sortOrder') === 'asc' ? 'asc' : 'desc';

  // Загружаем сохраненный limit из localStorage или используем значение по умолчанию
  const [limit, setLimit] = useState(() => {
    const saved = localStorage.getItem('admin_promotions_limit');
    const parsed = parseInt(saved, 10);
    return [5, 10, 50, 100].includes(parsed) ? parsed : 10;
  });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Поиск с debounce 400 мс: поле ввода не дёргает запрос на каждый символ
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    let cancelled = false;
    let timer = null;
    const start = Date.now();
    setIsLoading(true);

    promotionsAPI
      .getAll({
        page,
        limit,
        search: debouncedSearch,
        // По умолчанию — по дате начала, ближайшие сверху
        sortBy: sortBy || DEFAULT_SORT_BY,
        sortOrder: sortBy ? sortOrder : DEFAULT_SORT_ORDER,
      })
      .then((response) => {
        if (cancelled) return;
        setPromotions(response.data?.items || []);
        setPagination(response.data?.pagination || { page: 1, pages: 1, total: 0 });
      })
      .catch((error) => {
        if (cancelled) return;
        console.error('Ошибка загрузки акций:', error);
        setPromotions([]);
        setPagination({ page: 1, pages: 1, total: 0 });
        setAlertModal({ open: true, title: 'Ошибка', message: 'Не удалось загрузить акции' });
      })
      .finally(() => {
        // Запрос устарел — таймер не нужен, иначе он переживёт размонтирование
        if (cancelled) return;
        const remaining = Math.max(0, MIN_LOADING_MS - (Date.now() - start));
        timer = setTimeout(() => setIsLoading(false), remaining);
      });

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [page, limit, debouncedSearch, sortBy, sortOrder, reloadKey]);

  const handleSort = (field) => {
    const newParams = new URLSearchParams(searchParams);
    // Повторный клик по тому же столбцу переключает порядок
    const newSortOrder = sortBy === field ? (sortOrder === 'asc' ? 'desc' : 'asc') : 'asc';
    newParams.set('sortBy', field);
    newParams.set('sortOrder', newSortOrder);
    setSearchParams(newParams, { replace: true });
    setPage(1);
  };

  const handleResetSort = () => {
    const newParams = new URLSearchParams(searchParams);
    newParams.delete('sortBy');
    newParams.delete('sortOrder');
    setSearchParams(newParams, { replace: true });
    setPage(1);
  };

  const handleLimitChange = (newLimit) => {
    setLimit(newLimit);
    localStorage.setItem('admin_promotions_limit', newLimit.toString());
    setPage(1);
  };

  const handlePageChange = (newPage) => {
    setPage(newPage);
  };

  const handleTogglePublish = async (item) => {
    const nextActive = !item.isActive;
    setTogglingId(item.id);
    // Оптимистично: бейдж переключается сразу, при ошибке возвращаем прежнее значение
    setPromotions((prev) =>
      prev.map((p) => (p.id === item.id ? { ...p, isActive: nextActive } : p))
    );
    try {
      await promotionsAPI.update(item.id, { isActive: nextActive });
    } catch (error) {
      console.error('Ошибка изменения видимости:', error);
      if (mountedRef.current) {
        setPromotions((prev) =>
          prev.map((p) => (p.id === item.id ? { ...p, isActive: item.isActive } : p))
        );
        setAlertModal({
          open: true,
          title: 'Ошибка',
          message: 'Не удалось изменить видимость',
        });
      }
    } finally {
      if (mountedRef.current) setTogglingId(null);
    }
  };

  const handleDeleteClick = (id) => {
    setConfirmModal({
      title: 'Удалить акцию?',
      message: 'Вы уверены, что хотите удалить эту акцию? Действие нельзя отменить.',
      confirmLabel: 'Удалить',
      cancelLabel: 'Отмена',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await promotionsAPI.delete(id);
          if (!mountedRef.current) return;
          setConfirmModal(null);
          // Единственная запись на странице — возвращаемся на предыдущую,
          // иначе остались бы на пустой странице
          if (promotions.length === 1 && page > 1) {
            setPage(page - 1);
          } else {
            setReloadKey((key) => key + 1);
          }
        } catch (error) {
          console.error('Ошибка удаления:', error);
          if (!mountedRef.current) return;
          setConfirmModal(null);
          setAlertModal({ open: true, title: 'Ошибка', message: 'Ошибка удаления акции' });
        }
      },
      onCancel: () => setConfirmModal(null),
    });
  };

  const renderSortIcon = (field) =>
    sortBy === field ? (
      sortOrder === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />
    ) : (
      <ArrowUpDown size={14} className={styles.sortIconInactive} />
    );

  const renderPagination = () => (
    <>
      <div className={styles.paginationLimit}>
        <label htmlFor="promotions-limit-select">Показывать:</label>
        <select id="promotions-limit-select" value={limit} onChange={(e) => handleLimitChange(parseInt(e.target.value, 10))} className={styles.limitSelect}>
          <option value={5}>5</option>
          <option value={10}>10</option>
          <option value={50}>50</option>
          <option value={100}>100</option>
        </select>
      </div>
      {pagination.pages > 1 && (
        <div className={styles.pagination}>
          <button onClick={() => handlePageChange(pagination.page - 1)} disabled={pagination.page === 1} className={styles.pageBtn} aria-label="Предыдущая страница"><ChevronLeft size={18} /></button>
          {(() => {
            const pages = [];
            const totalPages = pagination.pages;
            const current = pagination.page;
            if (current > 3) { pages.push(<button key={1} onClick={() => handlePageChange(1)} className={styles.pageBtn}>1</button>); if (current > 4) pages.push(<span key="ellipsis1" className={styles.ellipsis}>...</span>); }
            const start = Math.max(1, current - 2), end = Math.min(totalPages, current + 2);
            for (let i = start; i <= end; i++) pages.push(<button key={i} onClick={() => handlePageChange(i)} className={`${styles.pageBtn} ${current === i ? styles.active : ''}`}>{i}</button>);
            if (current < totalPages - 2) { if (current < totalPages - 3) pages.push(<span key="ellipsis2" className={styles.ellipsis}>...</span>); pages.push(<button key={totalPages} onClick={() => handlePageChange(totalPages)} className={styles.pageBtn}>{totalPages}</button>); }
            return pages;
          })()}
          <button onClick={() => handlePageChange(pagination.page + 1)} disabled={pagination.page === pagination.pages} className={styles.pageBtn} aria-label="Следующая страница"><ChevronRight size={18} /></button>
        </div>
      )}
    </>
  );

  return (
    <div className={styles.pageWrapper}>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Акции</h1>
        <div className={styles.pageHeaderActions}>
          <div className={styles.searchWrap}>
            <input type="text" placeholder="Поиск по названию и локации..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className={styles.searchInput} aria-label="Поиск акций по названию и локации" />
            <Search size={18} className={styles.searchIcon} aria-hidden />
          </div>
          <Link to="/admin/promotions/new" className={styles.addBtn}><Plus size={18} /> Добавить акцию</Link>
        </div>
      </div>

      <div className={styles.tableWrapper}>
        <div className={styles.tableContainer}>
        {isLoading ? (
          <div className={styles.emptyState}>
            <div className={styles.spinner}></div>
            <p>Загрузка...</p>
          </div>
        ) : promotions.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.icon}><Tag size={48} /></div>
            <h3>Акций пока нет</h3>
            <p>Добавьте первую акцию</p>
          </div>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Изображение</th>
                <th
                  className={`${styles.titleCell} ${styles.sortableHeader}`}
                  onClick={() => handleSort('title')}
                >
                  <span className={styles.sortHeaderInner}>
                    <span>Название</span>
                    {renderSortIcon('title')}
                  </span>
                </th>
                <th className={styles.sortableHeader} onClick={() => handleSort('startAt')}>
                  <span className={styles.sortHeaderInner}>
                    <span>Даты</span>
                    {renderSortIcon('startAt')}
                  </span>
                </th>
                <th className={styles.locationCell}>
                  <span className={styles.sortHeaderInner}>Локация</span>
                </th>
                <th className={styles.sortableHeader} onClick={() => handleSort('isActive')}>
                  <span className={styles.sortHeaderInner}>
                    <span>Статус</span>
                    {renderSortIcon('isActive')}
                  </span>
                </th>
                <th>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span>Действия</span>
                    {sortBy && (
                      <button
                        onClick={handleResetSort}
                        className={styles.resetSortIconBtn}
                        title="Сбросить сортировку"
                        aria-label="Сбросить сортировку"
                      >
                        <RotateCcw size={14} className={styles.sortIconInactive} />
                      </button>
                    )}
                  </div>
                </th>
              </tr>
            </thead>
            <tbody>
              {promotions.map((item) => (
                <tr key={item.id}>
                  <td>
                    <div className={styles.cellInner}>
                      <img
                        src={getImageUrl(item.image)}
                        alt={item.title}
                        className={styles.tableImage}
                      />
                    </div>
                  </td>
                  <td className={styles.titleCell}>
                    <div className={styles.cellInner}>{item.title}</div>
                  </td>
                  <td>
                    <div className={styles.cellInner}>{formatEventDateShort(item.startAt, item.endAt) || '—'}</div>
                  </td>
                  <td className={styles.locationCell}>
                    <div className={styles.cellInner}>{item.location || '—'}</div>
                  </td>
                  <td>
                    <div className={styles.cellInner}>
                      <button
                        type="button"
                        onClick={() => handleTogglePublish(item)}
                        disabled={togglingId === item.id}
                        className={`${styles.badge} ${styles[item.isActive ? 'active' : 'inactive']}`}
                        title={item.isActive ? 'Скрыть акцию' : 'Опубликовать акцию'}
                        aria-label={item.isActive ? 'Скрыть акцию' : 'Опубликовать акцию'}
                        aria-pressed={item.isActive}
                      >
                        {item.isActive ? 'Включено' : 'Скрыто'}
                      </button>
                    </div>
                  </td>
                  <td className={styles.actionsCell}>
                    <div className={styles.cellInner}>
                      <div className={styles.actions}>
                        <Link
                          to={`/admin/promotions/${item.id}`}
                          className={styles.editBtn}
                          title="Редактировать"
                        >
                          <Pencil size={16} />
                        </Link>
                        {item.isActive ? (
                          <a
                            href={`/promo/${item.slug || item.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={styles.viewBtn}
                            title="Просмотреть на сайте"
                          >
                            <ExternalLink size={16} />
                          </a>
                        ) : (
                          <span
                            className={`${styles.viewBtn} ${styles.viewBtnDisabled}`}
                            title="Включите видимость, чтобы просмотреть на сайте"
                          >
                            <ExternalLink size={16} />
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteClick(item.id)}
                          className={styles.deleteBtn}
                          title="Удалить"
                          aria-label="Удалить"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        </div>
      </div>

      {(pagination.pages > 1 || pagination.total > 0) && (
        <div className={styles.paginationFooter}>
          {renderPagination()}
        </div>
      )}

      <ConfirmModal
        open={!!confirmModal}
        title={confirmModal?.title}
        message={confirmModal?.message}
        confirmLabel={confirmModal?.confirmLabel}
        cancelLabel={confirmModal?.cancelLabel}
        variant={confirmModal?.variant}
        onConfirm={confirmModal?.onConfirm}
        onCancel={confirmModal?.onCancel}
      />
      <AlertModal
        open={alertModal.open}
        title={alertModal.title}
        message={alertModal.message}
        onClose={() => setAlertModal({ open: false, title: '', message: '' })}
      />
    </div>
  );
}
