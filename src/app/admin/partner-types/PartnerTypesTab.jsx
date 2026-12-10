import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { partnerTypesAPI } from '@/lib/api';
import ConfirmModal from '../components/ConfirmModal';
import styles from './partner-types.module.css';

export default function PartnerTypesTab() {
  const [items, setItems] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [newName, setNewName] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedName, setSavedName] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const toastTimer = useRef(null);

  const showSaved = useCallback((name) => {
    setSavedName(name);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setSavedName(null), 2000);
  }, []);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const load = useCallback(async () => {
    try {
      setError('');
      const { data } = await partnerTypesAPI.getAll();
      setItems(data?.items || []);
    } catch (err) {
      console.error('Ошибка загрузки типов партнёров:', err);
      setError(err.response?.data?.message || 'Не удалось загрузить типы');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const add = async () => {
    const name = newName.trim();
    if (!name) return;
    setIsSaving(true);
    setError('');
    try {
      const { data } = await partnerTypesAPI.create(name);
      setItems((prev) => [...prev, data]);
      setNewName('');
      showSaved(data.name);
    } catch (err) {
      setError(err.response?.data?.message || 'Не удалось добавить тип');
    } finally {
      setIsSaving(false);
    }
  };

  const rename = async (item) => {
    const nextName = String(drafts[item.id] ?? '').trim();
    if (!nextName || nextName === item.name) return;
    setIsSaving(true);
    setError('');
    try {
      const { data } = await partnerTypesAPI.update(item.id, nextName);
      setItems((prev) => prev.map((row) => (row.id === data.id ? data : row)));
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      showSaved(data.name);
    } catch (err) {
      setError(err.response?.data?.message || 'Не удалось переименовать тип');
    } finally {
      setIsSaving(false);
    }
  };

  const remove = async () => {
    if (!confirmTarget) return;
    setIsSaving(true);
    setError('');
    try {
      await partnerTypesAPI.delete(confirmTarget.id);
      setItems((prev) => prev.filter((row) => row.id !== confirmTarget.id));
    } catch (err) {
      // Тип, который уже стоит у предложений, удалять нельзя: сообщение приходит с бэка
      setError(err.response?.data?.message || 'Не удалось удалить тип');
    } finally {
      setIsSaving(false);
      setConfirmTarget(null);
    }
  };

  return (
    <div>
      <div className={styles.card}>
        {error && (
          <div role="alert" className={styles.error}>
            {error}
          </div>
        )}

        <p className={styles.hint}>
          Справочник для акций: тип выбирается у каждого предложения партнёра и попадает в чипы
          на странице акции. Переименование сразу переносит новое название во все предложения.
        </p>

        <form
          className={styles.form}
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <div className={styles.field}>
            <label className={styles.label} htmlFor="partner-type-new">Новый тип</label>
            <input
              id="partner-type-new"
              className={styles.input}
              value={newName}
              maxLength={60}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Например: Трансфер"
            />
          </div>
          <button
            type="submit"
            className={`${styles.btn} ${styles.btnPrimary}`}
            disabled={isSaving || !newName.trim()}
          >
            <Plus size={16} /> Добавить
          </button>
        </form>

        {isLoading ? (
          <div className={styles.empty}>Загрузка…</div>
        ) : items.length === 0 ? (
          <div className={styles.empty}>Типов пока нет</div>
        ) : (
          <div className={styles.list}>
            {items.map((item) => {
              const draft = drafts[item.id] ?? item.name;
              const changed = draft.trim() !== item.name && draft.trim() !== '';
              return (
                <div key={item.id} className={styles.row}>
                  <input
                    className={styles.input}
                    value={draft}
                    maxLength={60}
                    aria-label={`Название типа «${item.name}»`}
                    onChange={(e) => setDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                  />
                  <button
                    type="button"
                    className={`${styles.btn} ${styles.btnPrimary}`}
                    onClick={() => rename(item)}
                    disabled={!changed || isSaving}
                  >
                    <Save size={16} /> {savedName === item.name ? 'Сохранено' : 'Сохранить'}
                  </button>
                  <button
                    type="button"
                    className={`${styles.btn} ${styles.btnGhost}`}
                    onClick={() => setConfirmTarget(item)}
                    disabled={isSaving}
                  >
                    <Trash2 size={16} /> Удалить
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmModal
        open={!!confirmTarget}
        title="Удалить тип?"
        message={confirmTarget ? `Тип «${confirmTarget.name}» исчезнет из списка выбора.` : ''}
        confirmLabel="Удалить"
        variant="danger"
        confirmDisabled={isSaving}
        onConfirm={remove}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}
