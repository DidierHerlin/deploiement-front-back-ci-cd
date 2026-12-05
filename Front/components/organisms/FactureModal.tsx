'use client'

import { X, Building2, MapPin, Receipt } from 'lucide-react'
import { Paiement } from '@/lib/api'
import { AgentActions } from '@/components/organisms/AgentActions'
import { useTranslation } from '@/lib/i18n'

interface FactureModalProps {
  paiement: Paiement
  isAgent: boolean
  onClose: () => void
  onStatusChange?: (updated: Paiement) => void
}

export function FactureModal({ paiement, isAgent, onClose, onStatusChange }: FactureModalProps) {
  const { t, lang } = useTranslation()
  const isLocation = paiement.part_proprietaire != null && paiement.commission_agent != null
  const baseAmount = parseFloat(paiement.montant_paye as string) || parseFloat(paiement.montant as string) || parseFloat(paiement.montant_attendu as string) || 0
  const displayAmount = isLocation 
    ? (isAgent ? Number(paiement.commission_agent) : Number(paiement.part_proprietaire))
    : baseAmount

  const formatDate = (d: string | null) => d ? new Date(d).toLocaleDateString(lang === 'en' ? 'en-US' : 'fr-FR') : 'N/A'

  const getStatusDisplay = (statut: string) => {
    if (lang !== 'en') return statut
    switch (statut?.trim().toUpperCase()) {
      case 'PAYE': return t('dashboard.common.status_paye', 'Payé')
      case 'EN_ATTENTE': return t('dashboard.common.status_en_attente', 'En attente')
      case 'PARTIEL': return t('dashboard.common.status_partiel', 'Partiel')
      case 'EN_RETARD': return t('dashboard.common.status_en_retard', 'En retard')
      case 'ANNULE': return t('dashboard.common.status_annule', 'Annulé')
      case 'RESILIE': return t('dashboard.common.status_resilie', 'Résilié')
      default: return statut
    }
  }

  const printFacture = () => {
    window.print()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-black/60 backdrop-blur-sm print:bg-white print:p-0">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="facture-modal-title"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-[960px] shadow-2xl overflow-hidden print:shadow-none print:w-full print:max-w-none print:max-h-none print:h-full print:rounded-none print:border-0 flex flex-col max-h-[93vh] text-slate-800 dark:text-slate-100"
      >
        
        {/* Header - Not printed */}
        <div className="shrink-0 flex items-center justify-between px-5 py-4 sm:px-8 sm:py-4 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/70 print:hidden">
          <h2 id="facture-modal-title" className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2.5 m-0">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900/50 text-indigo-600 dark:text-indigo-400">
              <Receipt size={19} />
            </span>
            {t('locataire_pages.paiements.invoice_modal_title', 'Facture de Gestion')}
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              aria-label={t('common.close', 'Fermer')}
              className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Invoice Content */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-5 sm:p-8 md:p-10 print:overflow-visible print:p-0 [scrollbar-width:thin] [scrollbar-color:rgba(148,163,184,0.45)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300/80 dark:[&::-webkit-scrollbar-thumb]:bg-slate-700/80">
          
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-5 pb-6 mb-7 border-b border-slate-200/80 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-3 text-indigo-600 dark:text-indigo-400 mb-2">
                <div className="w-11 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-900/50 flex items-center justify-center shrink-0">
                  <Building2 size={26} />
                </div>
                <div>
                  <h1 className="text-xl sm:text-2xl font-black uppercase tracking-wider m-0 text-indigo-600 dark:text-indigo-400 leading-tight">Immo Gestion</h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 m-0 mt-0.5">{t('locataire_pages.paiements.invoice_brand_tagline', 'Votre partenaire de confiance')}</p>
                </div>
              </div>
            </div>
            <div className="text-left sm:text-right">
              <h2 className="text-2xl sm:text-3xl font-black text-slate-300 dark:text-slate-700 mb-1.5 uppercase tracking-widest m-0">{t('locataire_pages.paiements.invoice_heading', 'Facture')}</h2>
              <p className="font-bold text-slate-900 dark:text-white text-sm sm:text-base m-0">{t('common.ref_short', 'Réf')} : {paiement.reference || `FCT-${paiement.id.toString().padStart(5, '0')}`}</p>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 m-0 mt-1">{t('locataire_pages.paiements.invoice_date_label', 'Date')} : {formatDate(paiement.date_paiement || paiement.date_echeance)}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6 mb-8">
            <div className="bg-slate-50/70 dark:bg-slate-950/60 p-4 sm:p-5 rounded-xl border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between">
              <div>
                <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2.5 m-0">{t('locataire_pages.paiements.invoice_property_details', 'Détails du Bien')}</h3>
                <p className="font-bold text-base sm:text-lg text-slate-900 dark:text-white m-0 leading-snug break-words">{paiement.bien_titre || t('locataire_pages.paiements.invoice_unknown_property', 'Bien Inconnu')}</p>
              </div>
              <div className="flex items-start gap-2 text-slate-600 dark:text-slate-300 mt-3 pt-3 border-t border-slate-200/60 dark:border-slate-800/80 text-xs sm:text-sm">
                <MapPin size={16} className="shrink-0 mt-0.5 text-indigo-500 dark:text-indigo-400" />
                <span>{t('locataire_pages.paiements.invoice_owner_label', 'Propriétaire')} : {paiement.locataire_nom ? t('locataire_pages.paiements.invoice_existing_tenant', 'Locataire existant') : t('dashboard.common.not_specified', 'Non précisé')}</span>
              </div>
            </div>
            <div className="bg-indigo-50/40 dark:bg-slate-950 p-4 sm:p-5 rounded-xl border border-indigo-100 dark:border-slate-800">
              <h3 className="text-xs font-bold text-indigo-600/90 dark:text-indigo-400 uppercase tracking-wider mb-3 m-0">{t('locataire_pages.paiements.invoice_payment_info', 'Informations de Paiement')}</h3>
              <div className="space-y-2.5 text-xs sm:text-sm">
                <p className="flex items-center justify-between gap-4 m-0">
                  <span className="text-slate-500 dark:text-slate-400">{t('locataire_pages.paiements.period_label', 'Période')} :</span>
                  <strong className="text-slate-900 dark:text-slate-100 font-semibold text-right">{paiement.message_mois || t('locataire_pages.paiements.invoice_single_payment', 'Paiement unique')}</strong>
                </p>
                <p className="flex items-center justify-between gap-4 m-0">
                  <span className="text-slate-500 dark:text-slate-400">{t('locataire_pages.contrat.status', 'Statut')} :</span>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800/50 uppercase text-xs">{getStatusDisplay(paiement.statut)}</span>
                </p>
                <p className="flex items-center justify-between gap-4 m-0">
                  <span className="text-slate-500 dark:text-slate-400">{t('locataire_pages.paiements.due_date_label', 'Échéance')} :</span>
                  <strong className="text-slate-900 dark:text-slate-100 font-semibold text-right">{formatDate(paiement.date_echeance)}</strong>
                </p>
              </div>
            </div>
          </div>

          <div className="mb-8 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <table className="w-full text-left border-collapse [&_tbody_tr:first-child_td]:!border-t-0 [&_tbody_tr_td]:!border-slate-200/80 dark:[&_tbody_tr_td]:!border-slate-800">
              <thead>
                <tr className="bg-slate-50/90 dark:bg-slate-950/70 border-b-2 border-slate-200 dark:border-slate-800">
                  <th className="!py-3.5 !px-4 sm:!px-5 font-bold !text-xs uppercase tracking-wider text-slate-600 dark:text-slate-300 !text-left">{t('locataire_pages.paiements.invoice_col_description', 'Description')}</th>
                  <th className="!py-3.5 !px-4 sm:!px-5 font-bold !text-xs uppercase tracking-wider text-slate-600 dark:text-slate-300 !text-right">{t('locataire_pages.paiements.invoice_col_amount', 'Montant')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800 bg-white dark:bg-slate-900">
                {isLocation ? (
                  <>
                    <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="!py-4 !px-4 sm:!px-5 !whitespace-normal align-top">
                        <p className="font-semibold text-slate-900 dark:text-white text-sm sm:text-base m-0 leading-snug">{paiement.num_echeance === 1 ? t('locataire_pages.paiements.invoice_rent_and_deposit', 'Loyer + Dépôt de garantie') : t('locataire_pages.paiements.invoice_gross_rent', 'Loyer mensuel brut')}</p>
                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 m-0 mt-1">{t('locataire_pages.paiements.invoice_paid_by_tenant', 'Payé par le locataire')}</p>
                      </td>
                      <td className="!py-4 !px-4 sm:!px-5 !text-right !whitespace-nowrap align-middle tabular-nums font-semibold text-slate-900 dark:text-white text-sm sm:text-base">{baseAmount.toLocaleString('fr-FR')} Ar</td>
                    </tr>
                    <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="!py-4 !px-4 sm:!px-5 !whitespace-normal align-top">
                        <p className="font-semibold text-slate-900 dark:text-white text-sm sm:text-base m-0 leading-snug">{t('locataire_pages.paiements.invoice_agency_commission', 'Commission Agence (10%)')}</p>
                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 m-0 mt-1">{t('locataire_pages.paiements.invoice_deducted_rent', 'Déduite du loyer brut')}</p>
                      </td>
                      <td className="!py-4 !px-4 sm:!px-5 !text-right !whitespace-nowrap align-middle tabular-nums font-semibold text-rose-600 dark:text-rose-400 text-sm sm:text-base">- {Number(paiement.commission_agent).toLocaleString('fr-FR')} Ar</td>
                    </tr>
                    <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="!py-4 !px-4 sm:!px-5 !whitespace-normal align-top">
                        <p className="font-semibold text-slate-900 dark:text-white text-sm sm:text-base m-0 leading-snug">{t('locataire_pages.paiements.invoice_owner_share', 'Part Propriétaire (90%)')}</p>
                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 m-0 mt-1">{t('locataire_pages.paiements.invoice_owner_net_desc', 'Revenu net du propriétaire')}</p>
                      </td>
                      <td className="!py-4 !px-4 sm:!px-5 !text-right !whitespace-nowrap align-middle tabular-nums font-semibold text-emerald-600 dark:text-emerald-400 text-sm sm:text-base">{Number(paiement.part_proprietaire).toLocaleString('fr-FR')} Ar</td>
                    </tr>
                  </>
                ) : (
                  <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                    <td className="!py-4 !px-4 sm:!px-5 !whitespace-normal font-semibold text-slate-900 dark:text-white text-sm sm:text-base">{t('locataire_pages.paiements.invoice_purchase_payment', 'Paiement pour Achat de bien')}</td>
                    <td className="!py-4 !px-4 sm:!px-5 !text-right !whitespace-nowrap tabular-nums font-semibold text-slate-900 dark:text-white text-sm sm:text-base">{baseAmount.toLocaleString('fr-FR')} Ar</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end mb-6">
            <div className="w-full sm:max-w-md bg-indigo-50/80 dark:bg-indigo-950/45 rounded-2xl p-5 sm:p-6 border-2 border-indigo-200/80 dark:border-indigo-800/70 shadow-sm">
              <div className="flex justify-between items-center text-indigo-950 dark:text-indigo-100 mb-2">
                <span className="font-bold text-sm sm:text-base uppercase tracking-wide">{isAgent ? t('locataire_pages.paiements.invoice_net_commission', 'Votre Commission Nette') : t('locataire_pages.paiements.invoice_net_income', 'Votre Revenu Net')}</span>
              </div>
              <div className="text-3xl sm:text-4xl font-black text-indigo-700 dark:text-indigo-300 text-right tracking-tight tabular-nums">
                {displayAmount.toLocaleString('fr-FR')} Ar
              </div>
              {paiement.est_partiel && (
                <div className="mt-3 pt-3 border-t border-indigo-200/70 dark:border-indigo-800/60 flex items-center justify-between gap-2 text-xs sm:text-sm text-orange-700 dark:text-orange-300 bg-orange-50/90 dark:bg-orange-950/40 px-3 py-2 rounded-lg font-bold">
                  <span>{t('locataire_pages.paiements.invoice_remaining_due', 'Reste à payer :')}</span>
                  <span className="tabular-nums">{parseFloat(paiement.montant_restant || '0').toLocaleString('fr-FR')} Ar</span>
                </div>
              )}
            </div>
          </div>

          {isAgent && paiement.statut === 'EN_ATTENTE' && (
            <div className="print:hidden mt-6 border-t border-slate-100 dark:border-slate-800 pt-5">
              <AgentActions paiement={paiement} onStatusChange={(updated) => { if (onStatusChange) onStatusChange(updated); onClose(); }} />
            </div>
          )}
          <div className="text-center text-xs text-slate-400 dark:text-slate-500 mt-auto pt-6 border-t border-slate-100 dark:border-slate-800">
            <p className="m-0">{t('locataire_pages.paiements.invoice_footer_electronic', 'Document généré électroniquement. Valable sans signature.')}</p>
            <p className="m-0 mt-1">{t('locataire_pages.paiements.invoice_footer_contact', 'Pour toute question, contactez contact@immogestion.mg')}</p>
          </div>

        </div>
      </div>
    </div>
  )
}
