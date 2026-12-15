import { useEffect, useState } from 'react'
import { getImageUrl, getImageVariant } from '@/lib/api'

/**
 * Фон нижнего баннера из настроек страницы (content.cta.image).
 * undefined — контент ещё не пришёл; '' — своего фото нет, остаётся зелёный фон;
 * строка — URL картинки, которая уже загружена браузером (без мелькания).
 * Для растров из /uploads берём уменьшенную копию 1600, как у CTA «О регионе».
 * @param {string|undefined} path — путь из API
 */
export function useCtaBackground(path) {
  const [url, setUrl] = useState(undefined)

  useEffect(() => {
    if (path === undefined) return undefined
    if (!path) {
      setUrl('')
      return undefined
    }

    let cancelled = false
    const original = getImageUrl(path)
    const variant = getImageVariant(path, 1600)

    const loadOriginal = () => {
      const img = new Image()
      img.onload = () => { if (!cancelled) setUrl(original) }
      img.onerror = () => { if (!cancelled) setUrl('') }
      img.src = original
    }

    const probe = new Image()
    probe.onload = () => { if (!cancelled) setUrl(variant) }
    probe.onerror = loadOriginal
    probe.src = variant

    return () => { cancelled = true }
  }, [path])

  return url
}
