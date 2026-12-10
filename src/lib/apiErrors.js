import { REQUEST_TIMEOUT_MS } from './api';

// Таймаут axios приходит как err.code = 'ECONNABORTED' и err.message =
// 'timeout of 25000ms exceeded', обрыв сети — как 'Network Error'. Пользователю
// это ничего не говорит, поэтому таймаут переводим в понятную фразу.
// Остальные ошибки отдаём как раньше: сообщение бэкенда, затем err.message.
export function getApiErrorMessage(err, fallback) {
  const isTimeout = err?.code === 'ECONNABORTED' || /timeout/i.test(err?.message || '');
  if (isTimeout) {
    const seconds = Math.round((err?.config?.timeout ?? REQUEST_TIMEOUT_MS) / 1000);
    const waited = seconds >= 60 ? `${Math.round(seconds / 60)} мин.` : `${seconds} секунд`;
    return `Сервер не ответил за ${waited}. Попробуйте ещё раз.`;
  }
  return err?.response?.data?.message || err?.message || fallback;
}
