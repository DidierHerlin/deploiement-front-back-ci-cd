import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Formate un montant en Ariary (ex: "150 000 Ar" ou "0 Ar").
 */
export function formatMontantAr(
  montant: number | string | null | undefined,
  options?: Intl.NumberFormatOptions
): string {
  if (montant === null || montant === undefined || montant === '') return '0 Ar'
  const val = typeof montant === 'string' ? parseFloat(montant) : montant
  if (isNaN(val)) return '0 Ar'
  return `${val.toLocaleString('fr-FR', { maximumFractionDigits: 0, ...options })} Ar`
}

/**
 * Formate une date en chaîne lisible au format français (ex: "15/10/2026").
 */
export function formatDateFR(
  date: string | Date | null | undefined,
  options?: Intl.DateTimeFormatOptions
): string {
  if (!date) return '-'
  if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const [year, month, day] = date.split('-').map(Number)
    const localDate = new Date(year, month - 1, day)
    return localDate.toLocaleDateString('fr-FR', options)
  }
  const d = typeof date === 'string' ? new Date(date) : date
  if (isNaN(d.getTime())) return '-'
  return d.toLocaleDateString('fr-FR', options)
}

const PROPERTY_TYPE_I18N_MAP: Record<string, { key: string; fallback: string }> = {
  APPARTEMENT: { key: 'types.apartment', fallback: 'Appartement' },
  MAISON: { key: 'types.house', fallback: 'Maison' },
  STUDIO: { key: 'types.studio', fallback: 'Studio' },
  VILLA: { key: 'types.villa', fallback: 'Villa' },
  TERRAIN: { key: 'types.land_short', fallback: 'Terrain' },
  BUREAU: { key: 'types.office', fallback: 'Bureau' },
  COMMERCE: { key: 'types.commercial', fallback: 'Local commercial' },
  LOCAL_COMMERCIAL: { key: 'types.commercial', fallback: 'Local commercial' },
}

/**
 * Traduit un type de bien renvoyé par l'API (ex: APPARTEMENT, MAISON) via i18n.
 */
export function translatePropertyType(
  type: string | null | undefined,
  t: (path: string, fallback?: string) => string,
  uppercase = false
): string {
  if (!type) {
    return t('dashboard.common.not_specified', 'Non spécifié')
  }
  const normalized = type.trim().toUpperCase()
  const mapping = PROPERTY_TYPE_I18N_MAP[normalized]
  const translated = mapping ? t(mapping.key, mapping.fallback) : type
  return uppercase ? translated.toUpperCase() : translated
}
