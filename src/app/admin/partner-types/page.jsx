import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { partnerTypesAPI } from '@/lib/api';
import ConfirmModal from '../components/ConfirmModal';
import styles from '../admin.module.css';

// Строки списка: поле ввода названия и кнопки «Сохранить»/«Удалить» в одну линию
const ROW_STYLE = {
  display: 'flex',
  alignItems: 'center',
  gap: 12,
  padding: '10px 0',
  borderBottom: '1px solid #eef2f6',
};

const ROW_INPUT_STYLE = { marginBottom: 0, flex: 1 };

const HINT_STYLE = { margin: '0 0 16px', color: '#64748b', fontSize: '0.9rem' };

const ADD_ROW_STYLE = { display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 24 };

export default function AdminPartnerTypesPage() {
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
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Типы партнёров</h1>
          <p className={styles.pageSubtitle}>
            Справочник для акций: тип выбирается у каждого предложения партнёра
          </p>
        </div>
      </div>

      <div className={styles.formContainer}>
        {error && (
          <div
            role="alert"
            style={{
              marginBottom: 20,
              padding: '12px 16px',
              border: '1px solid #fecaca',
              borderRadius: 10,
              background: '#fef2f2',
              color: '#b91c1c',
              fontSize: '0.9rem',
            }}
          >
            {error}
          </div>
        )}

        <p style={HINT_STYLE}>
          Типы попадают в чипы на странице акции и в список выбора у предложения партнёра.
          Переименование сразу переносит новое название во все предложения.
        </p>

        <form
          style={ADD_ROW_STYLE}
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <div className={styles.formGroup} style={{ flex: 1, marginBottom: 0 }}>
            <label className={styles.formLabel}>Новый тип</label>
            <input
              className={styles.formInput}
              value={newName}
              maxLength={60}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Например: Трансфер"
            />
          </div>
          <button type="submit" className={styles.submitBtn} disabled={isSaving || !newName.trim()}>
            <Plus size={16} /> Добавить
          </button>
        </form>

        {isLoading ? (
          <div className={styles.emptyState}>
            <div className={styles.spinner}></div>
            <p>Загрузка...</p>
          </div>
        ) : items.length === 0 ? (
          <div className={styles.emptyState}>
            <p>Типов пока нет</p>
          </div>
        ) : (
          <div>
            {items.map((item) => {
              const draft = drafts[item.id] ?? item.name;
              const changed = draft.trim() !== item.name && draft.trim() !== '';
              return (
                <div key={item.id} style={ROW_STYLE}>
                  <input
                    className={styles.formInput}
                    style={ROW_INPUT_STYLE}
                    value={draft}
                    maxLength={60}
                    onChange={(e) => setDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                  />
                  <button
                    type="button"
                    className={styles.submitBtn}
                    onClick={() => rename(item)}
                    disabled={!changed || isSaving}
                  >
                    <Save size={16} /> {savedName === item.name ? 'Сохранено' : 'Сохранить'}
                  </button>
                  <button
                    type="button"
                    className={styles.cancelBtn}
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
