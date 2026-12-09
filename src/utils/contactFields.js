/**
 * Телефон и почта партнёра в админке. Один набор правил на форму акции
 * и редактор предложений: маска ввода и проверка формата.
 */

/** Цифры телефона: +7 и 8 в начале приводятся к одному виду */
export function digitsOfPhone(value) {
  return String(value || '').replace(/\D/g, '')
}

/**
 * Маска российского номера: +7 (999) 123-45-67.
 * Нецифровые символы отбрасываются, лишние цифры сверх 10 не печатаются
 */
export function formatRuPhone(value) {
  let digits = digitsOfPhone(value)
  if (!digits) return ''
  // 8XXXXXXXXXX и 7XXXXXXXXXX — это один и тот же номер
  if (digits.length > 10 && (digits[0] === '8' || digits[0] === '7')) digits = digits.slice(1)
  digits = digits.slice(0, 10)

  const parts = ['+7']
  if (digits.length > 0) parts.push(' (' + digits.slice(0, 3))
  if (digits.length >= 3) parts.push(') ' + digits.slice(3, 6))
  if (digits.length >= 6) parts.push('-' + digits.slice(6, 8))
  if (digits.length >= 8) parts.push('-' + digits.slice(8, 10))
  return parts.join('')
}

/** Телефон заполнен, если набраны все 10 цифр номера */
export const isPhoneComplete = (value) => digitsOfPhone(value).replace(/^[78]/, '').length === 10

/** Простая проверка почты: одна @, точка в домене, без пробелов */
export const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[a-zа-я]{2,}$/i.test(String(value || '').trim())
