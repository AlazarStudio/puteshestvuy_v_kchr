import { isPhoneComplete, isValidEmail } from '@/utils/contactFields'

/** Оффер из API не несёт mode: режим восстанавливается по serviceId */
export const normalizeOfferMode = (offer) => ({
  ...offer,
  mode: offer.mode ?? (offer.serviceId ? 'catalog' : 'manual'),
})

/**
 * Ошибки одного предложения по полям. Обязательные — только название
 * (в режиме каталога — выбранная услуга), тип и источник.
 * Телефон и почта не обязательны, но проверяются на формат.
 */
export function offerErrors(offer) {
  const o = normalizeOfferMode(offer)
  const errors = {}

  if (o.mode === 'catalog') {
    if (!String(o.serviceId || '').trim()) errors.partnerName = 'Выберите услугу из каталога'
  } else if (!String(o.partnerName || '').trim()) {
    errors.partnerName = 'Укажите название партнёра'
  }

  if (!String(o.partnerType || '').trim()) errors.partnerType = 'Выберите тип партнёра'
  if (!String(o.mode || '').trim()) errors.mode = 'Выберите источник'
  if (o.partnerPhone && !isPhoneComplete(o.partnerPhone)) errors.partnerPhone = 'Телефон введён не полностью'
  if (o.partnerEmail && !isValidEmail(o.partnerEmail)) errors.partnerEmail = 'Проверьте адрес почты'

  return errors
}

/** Первая ошибка списка — для общей плашки над формой */
export function getOffersError(offers) {
  const list = (offers || []).map(normalizeOfferMode)
  for (let index = 0; index < list.length; index += 1) {
    const errors = offerErrors(list[index])
    const first = Object.values(errors)[0]
    if (first) return `Предложение №${index + 1}: ${first}`
  }
  return ''
}
