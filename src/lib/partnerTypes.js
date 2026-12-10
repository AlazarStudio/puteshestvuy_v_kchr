/**
 * Типы партнёров акции. Справочник хранится в БД (/api/partner-types, админка:
 * Акции → вкладка «Типы партнёров»), список ниже — запасной: чипы на сайте не должны исчезнуть,
 * если запрос справочника не прошёл.
 */
export const FALLBACK_PARTNER_TYPES = ['Еда', 'Прокат', 'Отели', 'Впечатления']

/** Категория услуги из каталога → тип партнёра. АЗС и ТИЦ не мэпятся: там тип ставят вручную */
const CATEGORY_TO_TYPE = {
  'Гостиница': 'Отели',
  'Кафе и ресторан': 'Еда',
  'Гид': 'Впечатления',
  'Музей': 'Впечатления',
}

export const partnerTypeByCategory = (category) => CATEGORY_TO_TYPE[category] || ''

/** Пастельные фоны плашки с инициалами: свой оттенок на каждый тип партнёра */
const PARTNER_TYPE_COLORS = {
  'Еда': '#fde8e0',
  'Прокат': '#e3e9f7',
  'Отели': '#e4efe4',
  'Впечатления': '#f1e6f3',
}

/** Добавленные в справочнике типы получают цвет из этого набора по хешу названия */
const EXTRA_TYPE_COLORS = [
  '#fdf2d9', '#e0f0f2', '#efe6dc', '#e7e4f6', '#fbe6ef', '#e3f0e6', '#eae8f2',
]

export const partnerTypeColor = (type) => {
  if (!type) return '#eef2f6'
  if (PARTNER_TYPE_COLORS[type]) return PARTNER_TYPE_COLORS[type]
  let hash = 0
  for (const char of String(type)) hash = (hash * 31 + char.codePointAt(0)) % 9973
  return EXTRA_TYPE_COLORS[hash % EXTRA_TYPE_COLORS.length]
}

/** Инициалы для плашки, когда логотипа нет: «Первый след» → «ПС» */
export const partnerInitials = (name) => {
  const words = String(name || '').trim().split(/[\s-]+/).filter(Boolean)
  if (words.length === 0) return '?'
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return (words[0][0] + words[1][0]).toUpperCase()
}
