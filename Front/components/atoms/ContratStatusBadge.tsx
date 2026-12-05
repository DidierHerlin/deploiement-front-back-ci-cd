'use client'

import React from 'react';
import { useTranslation } from '@/lib/i18n';

export function ContratStatusBadge({ statut, status }: { statut?: string; status?: string }) {
  const { t } = useTranslation();
  const rawStatut = statut || status || '';
  const currentStatut = rawStatut.trim().toUpperCase();
  let colorClass = 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
  let dotClass = 'bg-slate-400';
  let label = rawStatut;

  switch (currentStatut) {
    case 'ACTIF':
      colorClass = 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/30';
      dotClass = 'bg-emerald-500';
      label = t('dashboard.common.status_actif', 'Actif');
      break;
    case 'RESERVE':
      colorClass = 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/30';
      dotClass = 'bg-amber-500';
      label = t('dashboard.common.status_reserve', 'Réservé');
      break;
    case 'EN_ATTENTE':
      colorClass = 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/30';
      dotClass = 'bg-amber-500';
      label = t('dashboard.common.status_en_attente', 'En attente');
      break;
    case 'RESILIE':
      colorClass = 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-500/15 dark:text-rose-400 dark:border-rose-500/30';
      dotClass = 'bg-rose-500';
      label = t('dashboard.common.status_resilie', 'Résilié');
      break;
    case 'EXPIRE':
      colorClass = 'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-500/15 dark:text-orange-400 dark:border-orange-500/30';
      dotClass = 'bg-orange-500';
      label = t('dashboard.common.status_expire', 'Expiré');
      break;
    case 'TERMINE':
      colorClass = 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
      dotClass = 'bg-slate-400';
      label = t('dashboard.common.status_termine', 'Terminé');
      break;
    case 'VENDU':
      colorClass = 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-400 dark:border-indigo-500/30';
      dotClass = 'bg-indigo-500';
      label = t('dashboard.common.status_vendu', 'Vendu');
      break;
  }

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${colorClass}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
      {label}
    </span>
  );
}

export function EcheanceStatusBadge({ statut }: { statut: string }) {
  const { t } = useTranslation();
  let badgeClass = 'status';
  let label = statut;

  switch (statut) {
    case 'PAYE':
      badgeClass += ' paid';
      label = t('dashboard.common.status_paye', 'Payé');
      break;
    case 'EN_ATTENTE':
      badgeClass += ' pending'; // Orange
      label = t('dashboard.common.status_en_attente', 'En attente');
      break;
    case 'EN_RETARD':
      badgeClass += ' failed'; // Rouge
      label = t('dashboard.common.status_en_retard', 'En retard');
      break;
    case 'PARTIEL':
      badgeClass += ' pending';
      label = t('dashboard.common.status_partiel', 'Partiel');
      break;
    default:
      badgeClass += ' default';
  }

  return (
    <span className={badgeClass}>
      <i />{label}
    </span>
  );
}
