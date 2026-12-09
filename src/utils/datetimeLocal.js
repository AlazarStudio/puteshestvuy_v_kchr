/**
 * Мост между ISO из API и значением <input type="datetime-local">.
 * Одна копия правил на форму акции и редактор предложений партнёров.
 */

/** ISO из API → строка для <input type="datetime-local"> в местном времени */
export function toLocalInput(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Строка из <input type="datetime-local"> → ISO для API */
export function toIso(localValue) {
  if (!localValue) return null
  const d = new Date(localValue)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}
