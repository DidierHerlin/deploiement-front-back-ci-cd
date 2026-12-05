'use client'

import { useTranslation } from '@/lib/i18n'

type PaiementStatusBadgeProps = {
  statut?: string
  status?: string
  contratStatut?: string | null
  isMobileMoneyPending?: boolean
  estPartiel?: boolean
  estEnRetard?: boolean
}

export function PaiementStatusBadge({
  statut,
  status,
  contratStatut,
  isMobileMoneyPending = false,
}: PaiementStatusBadgeProps) {
  const { t } = useTranslation()
  const currentStatut = statut || status || ''
  const normalizedStatut = currentStatut.trim().toUpperCase()

  const isContratResilie = Boolean(
    contratStatut && ['RESILIE', 'RÉSILIÉ'].includes(contratStatut.trim().toUpperCase())
  )
  const effectiveStatut =
    (isContratResilie && (normalizedStatut === 'ANNULE' || !normalizedStatut)) || normalizedStatut === 'RESILIE'
      ? 'RESILIE'
      : normalizedStatut

  // Badge distinctif Mobile Money en attente de vérification
  if (
    isMobileMoneyPending &&
    effectiveStatut !== 'PAYE' &&
    effectiveStatut !== 'ANNULE' &&
    effectiveStatut !== 'RESILIE'
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700/60 shadow-xs">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
        {t('locataire_pages.paiements.status_verify_mobile', 'À vérifier (Mobile Money)')}
      </span>
    )
  }

  let colorClass =
    'text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
  let label = currentStatut

  switch (effectiveStatut) {
    case 'PAYE':
      colorClass =
        'text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/60'
      label = t('dashboard.common.status_paye', 'Payé')
      break
    case 'EN_ATTENTE':
      colorClass =
        'text-amber-700 dark:text-amber-400 bg-amber-100 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30'
      label = t('dashboard.common.status_en_attente', 'En attente')
      break
    case 'PARTIEL':
      colorClass =
        'text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800/60'
      label = t('dashboard.common.status_partiel', 'Partiel')
      break
    case 'EN_RETARD':
      colorClass =
        'text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800/60'
      label = t('dashboard.common.status_en_retard', 'En retard')
      break
    case 'ANNULE':
      colorClass =
        'text-slate-700 dark:text-slate-300 bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-700'
      label = t('dashboard.common.status_annule', 'Annulé')
      break
    case 'RESILIE':
      colorClass =
        'text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800/60'
      label = t('dashboard.common.status_resilie', 'Résilié')
      break
  }

  return (
    <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-semibold border ${colorClass}`}>
      {label}
    </span>
  )
}
