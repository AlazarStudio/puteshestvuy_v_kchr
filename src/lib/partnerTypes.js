/**
 * Типы партнёров акции. Одна константа на чипы публичной страницы, select в админке
 * и цвет плашки — по образцу src/lib/eventCategories.js.
 */
export const PARTNER_TYPES = ['Еда', 'Прокат', 'Отели', 'Впечатления']

/** Категория услуги из каталога → тип партнёра. АЗС и ТИЦ не мэпятся: там тип ставят вручную */
const CATEGORY_TO_TYPE = {
  'Гостиница': 'Отели',
  'Кафе и ресторан': 'Еда',
  'Гид': 'Впечатления',
  'Музей': 'Впечатления',
}

export const partnerTypeByCategory = (category) => CATEGORY_TO_TYPE[category] || ''

/** Инициалы для плашки, когда логотипа нет: «Первый след» → «ПС» */
export const partnerInitials = (name) => {
  const words = String(name || '').trim().split(/[\s-]+/).filter(Boolean)
  if (words.length === 0) return '?'
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return (words[0][0] + words[1][0]).toUpperCase()
}
