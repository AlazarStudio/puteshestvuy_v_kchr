/**
 * Свои цвета карточек предложений. Админка присылает #rrggbb, пустое значение
 * означает «взять оттенок по типу партнёра».
 */

const HEX_RE = /^#[0-9a-f]{6}$/i

/** Цвет из API: только полноценный hex, иначе пустая строка */
export const normalizeHex = (value) => {
  const color = String(value ?? '').trim()
  return HEX_RE.test(color) ? color.toLowerCase() : ''
}

/** Относительная яркость фона: 0 — чёрный, 1 — белый */
const luminance = (hex) => {
  const value = normalizeHex(hex)
  if (!value) return 1
  const channels = [1, 3, 5].map((offset) => {
    const srgb = parseInt(value.slice(offset, offset + 2), 16) / 255
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

/** Тёмный ли фон: по нему выбирается цвет текста */
export const isDarkColor = (hex) => luminance(hex) < 0.45

/** Контрастный цвет текста для подложки */
export const contrastText = (hex, dark = '#0f172a', light = '#ffffff') =>
  isDarkColor(hex) ? light : dark
