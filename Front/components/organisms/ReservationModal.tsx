'use client'

import { useState } from 'react'
import { X, Check, MapPin, Tag, User, Mail, Phone, CalendarCheck } from 'lucide-react'
import { BienListItem, creerReservation } from '@/lib/api'
import { isTokenValid } from '@/lib/auth'
import { useTranslation } from '@/lib/i18n'

interface ReservationModalProps {
  bien: BienListItem | any
  onClose: () => void
  onSuccess: () => void
  user?: any
}

export default function ReservationModal({ bien, onClose, onSuccess, user }: ReservationModalProps) {
  const { t } = useTranslation()
  const typeReservation = bien.mode_transaction === 'VENTE' ? 'ACHAT' : 'LOCATION'
  
  const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null
  const isLoggedIn = !!(user || (token && isTokenValid(token)))

  const [nom, setNom] = useState('')
  const [prenom, setPrenom] = useState('')
  const [email, setEmail] = useState('')
  const [telephone, setTelephone] = useState('')
  const [commentaire, setCommentaire] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    setError(null)

    // Validation des champs demandeur si non connecté
    if (!isLoggedIn) {
      if (!prenom.trim() || !nom.trim() || !email.trim() || !telephone.trim()) {
        setError('Veuillez renseigner tous les champs obligatoires (prénom, nom, email et téléphone).')
        return
      }
      if (!email.includes('@') || !email.includes('.')) {
        setError('Veuillez renseigner une adresse email valide.')
        return
      }
    }

    setSubmitting(true)
    try {
      await creerReservation({
        bien: bien.id,
        commentaire,
        type_reservation: typeReservation,
        ...(isLoggedIn
          ? {}
          : {
              nom: nom.trim(),
              prenom: prenom.trim(),
              email: email.trim(),
              telephone: telephone.trim(),
            }),
      })
      onSuccess()
    } catch (e: any) {
      setError(e.message || 'Erreur lors de la création de la réservation.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="panel bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 w-full max-w-[540px] max-h-[92vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-150">
        <div className="flex justify-between items-center mb-5">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <CalendarCheck className="size-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                {t('locataire_pages.biens.reserve_kicker', 'RÉSERVATION')}
              </p>
              <h2 className="text-slate-900 dark:text-white text-lg font-bold">
                {t('locataire_pages.biens.reserve_title', 'Réserver ce bien')}
              </h2>
            </div>
          </div>
          <button 
            onClick={onClose} 
            aria-label={t('common.close', 'Fermer')} 
            className="cursor-pointer text-slate-400 hover:text-slate-600 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800 p-1.5 rounded-lg transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Résumé du bien */}
        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 rounded-xl p-4 mb-5">
          <h3 className="text-slate-900 dark:text-slate-100 font-semibold text-sm mb-2">{bien.titre}</h3>
          <div className="flex flex-wrap gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5"><MapPin size={14} className="text-slate-400 shrink-0" /> {bien.adresse}</span>
            <span className="flex items-center gap-1.5"><Tag size={14} className="text-slate-400 shrink-0" /> {bien.type}</span>
          </div>
          <div className="mt-2 text-base font-bold text-blue-600 dark:text-blue-400">
            {bien.mode_transaction === 'LOCATION'
              ? `${Number(bien.loyer_mensuel || 0).toLocaleString()} Ar / ${t('card.per_month', 'mois')}`
              : `${Number(bien.prix || 0).toLocaleString()} Ar`
            }
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Section coordonnées si visiteur non connecté */}
          {!isLoggedIn ? (
            <div className="mb-5 p-4 bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200/60 dark:border-slate-800 pb-2">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wide flex items-center gap-1.5">
                  <User size={14} className="text-blue-600 dark:text-blue-400" />
                  Vos coordonnées
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">* Champs requis</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
                    Prénom *
                  </label>
                  <input
                    type="text"
                    required
                    value={prenom}
                    onChange={(e) => setPrenom(e.target.value)}
                    placeholder="Ex : Jean"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 text-xs sm:text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
                    Nom *
                  </label>
                  <input
                    type="text"
                    required
                    value={nom}
                    onChange={(e) => setNom(e.target.value)}
                    placeholder="Ex : Dupont"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 text-xs sm:text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
                    Adresse email *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="jean.dupont@example.com"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 text-xs sm:text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300 block mb-1">
                    Téléphone *
                  </label>
                  <input
                    type="tel"
                    required
                    value={telephone}
                    onChange={(e) => setTelephone(e.target.value)}
                    placeholder="Ex : +261 34 00 000 00"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 text-xs sm:text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="mb-4 p-3 bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/40 rounded-xl text-xs text-blue-800 dark:text-blue-300 flex items-center gap-2">
              <User size={15} className="shrink-0 text-blue-600 dark:text-blue-400" />
              <span>
                Réservation associée à votre compte : <strong>{user?.nom || user?.email || 'Locataire'}</strong>
              </span>
            </div>
          )}

          {/* Type de réservation */}
          <div className="mb-4">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
              {t('locataire_pages.biens.reserve_type_label', 'Type de réservation')}
            </label>
            <div className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 text-sm">
              {typeReservation === 'LOCATION'
                ? t('locataire_pages.biens.type_location', 'Location')
                : t('locataire_pages.biens.type_achat', 'Achat')}
            </div>
          </div>

          {/* Commentaire */}
          <div className="mb-5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
              {t('locataire_pages.biens.comment_label', 'Commentaire (optionnel)')}
            </label>
            <textarea
              value={commentaire}
              onChange={(e) => setCommentaire(e.target.value)}
              placeholder={t('locataire_pages.biens.comment_placeholder', 'Précisez vos disponibilités pour une visite, vos questions...')}
              rows={3}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 resize-y"
            />
          </div>

          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-500/20 rounded-lg mb-4 text-xs font-medium">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 font-medium text-xs sm:text-sm transition-colors cursor-pointer"
            >
              {t('common.cancel', 'Annuler')}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs sm:text-sm shadow-md shadow-blue-600/20 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Check size={16} />
              {submitting ? t('locataire_pages.biens.sending', 'Envoi en cours...') : t('locataire_pages.biens.confirm_btn', 'Confirmer la réservation')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
