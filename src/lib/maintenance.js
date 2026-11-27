// Режим техработ: публичная часть сайта закрыта плашкой, открыт только вход,
// чтобы администратор мог авторизоваться и продолжить работу.
// Включается переменной VITE_MAINTENANCE_MODE=true в .env (и .env.production —
// для сборки) и отключается обратно её снятием либо значением false.
import { USER_TOKEN_KEY } from '@/lib/api'

export const MAINTENANCE_MODE = import.meta.env.VITE_MAINTENANCE_MODE === 'true'

// Те же ключи, которыми пользуется AuthContext: обычный пользователь и админ
const ADMIN_TOKEN_KEY = 'adminToken'

// Есть ли в браузере сохранённая сессия. Нужно только чтобы не мигать плашкой
// тому, кто уже вошёл: пока профиль проверяется, страницу не показываем вовсе.
export function hasAuthSession() {
  if (typeof window === 'undefined') return false
  return Boolean(localStorage.getItem(USER_TOKEN_KEY) || localStorage.getItem(ADMIN_TOKEN_KEY))
}
