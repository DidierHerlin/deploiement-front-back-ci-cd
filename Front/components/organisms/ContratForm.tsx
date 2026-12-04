"use client"

import React, { useState, useEffect } from "react"
import { Check, X, FileText, AlertCircle } from "lucide-react"
import { getBiensDisponibles, getLocataires, getBienInfo, BienListItem, Locataire, CreerContratPayload, Contrat, Bien } from "@/lib/api"
import { useTranslation } from '@/lib/i18n'

export type ContratFormProps = {
  // Mode Agent (Page complète)
  initialData?: Partial<CreerContratPayload>
  onSubmit?: ((data: CreerContratPayload) => void) | ((payload: any) => Promise<void>)
  onCancel?: () => void
  isSubmitting?: boolean
  title?: string
  subtitle?: string
  error?: string | null

  // Mode Admin (Modal)
  editingContrat?: Contrat | null
  disponiblesBiens?: Bien[]
  locataires?: Locataire[]
  onClose?: () => void
}

/**
 * Retourne la date locale d'aujourd'hui au format YYYY-MM-DD
 * en préservant le jour local sans décalage dû au fuseau horaire UTC.
 */
export function getLocalTodayDateString(d: Date = new Date()): string {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Normalise une date saisie pour l'API :
 * - Chaîne vide / null / undefined -> null
 * - Format strict YYYY-MM-DD -> conservé tel quel (aucun décalage)
 * - Format ISO datetime (ex: 2026-11-20T...) -> extraction du préfixe YYYY-MM-DD
 * - Valeur invalide quelconque -> conservée telle quelle pour validation backend
 */
export function normalizeDateInput(val: string | null | undefined): string | null {
  if (val === null || val === undefined) return null
  const trimmed = typeof val === 'string' ? val.trim() : String(val).trim()
  if (!trimmed) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed
  }
  const isoMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})T/)
  if (isoMatch) {
    return isoMatch[1]
  }
  return trimmed
}

const emptyForm: CreerContratPayload = {
  bien: 0,
  locataire: 0,
  type_contrat: "LOCATION",
  date_debut: getLocalTodayDateString(),
  date_fin: "",
  loyer: "",
  depot_garantie: "",
  prix: "",
}

export function ContratForm(props: ContratFormProps) {
  const { t } = useTranslation()

  // ─────────────────────────────────────────────────────────────
  // 1. CAS ADMIN (MODAL) : si disponiblesBiens ou onClose fournis
  // ─────────────────────────────────────────────────────────────
  if (props.disponiblesBiens !== undefined || props.onClose) {
    const { editingContrat, disponiblesBiens = [], locataires = [], onClose = () => {}, onSubmit = async () => {} } = props
    const [formData, setFormData] = useState<any>({
      type_contrat: 'LOCATION',
      bien: '',
      locataire: '',
      date_debut: getLocalTodayDateString(),
      date_fin: '',
      loyer: '',
      depot_garantie: '',
      prix: '',
      type_paiement_achat: 'TOTALITE'
    })
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    useEffect(() => {
      if (editingContrat) {
        setFormData({
          type_contrat: editingContrat.type_contrat,
          bien: editingContrat.bien,
          locataire: editingContrat.locataire,
          date_debut: editingContrat.date_debut || '',
          date_fin: editingContrat.date_fin || '',
          loyer: editingContrat.loyer || '',
          depot_garantie: editingContrat.depot_garantie || '',
          prix: editingContrat.prix || '',
          type_paiement_achat: editingContrat.type_paiement_achat || 'TOTALITE'
        })
      }
    }, [editingContrat])

    const handleBienChange = async (bienId: string) => {
      setFormData((prev: any) => ({ ...prev, bien: bienId }))
      if (!bienId) return
      
      try {
        const res = await getBienInfo(Number(bienId))
        const mode = res.mode_transaction
        setFormData((prev: any) => ({
          ...prev,
          type_contrat: mode === 'VENTE' ? 'ACHAT' : 'LOCATION',
          loyer: mode === 'LOCATION' ? res.loyer_mensuel : '',
          prix: mode === 'VENTE' ? res.prix : '',
          depot_garantie: mode === 'LOCATION' && res.loyer_mensuel ? (parseFloat(res.loyer_mensuel as any) * 2).toString() : ''
        }))
      } catch (e) {
        console.error("Erreur auto-fill bien:", e)
      }
    }

    const handleFormSubmit = async (e: React.FormEvent) => {
      e.preventDefault()
      setLoading(true)
      setError('')
      try {
        const payload: any = {
          bien: Number(formData.bien),
          locataire: Number(formData.locataire),
          type_contrat: formData.type_contrat,
        }
        if (formData.type_contrat === 'LOCATION') {
          payload.date_debut = normalizeDateInput(formData.date_debut)
          payload.date_fin = normalizeDateInput(formData.date_fin)
          payload.loyer = formData.loyer
          payload.depot_garantie = formData.depot_garantie
        } else {
          payload.date_debut = normalizeDateInput(formData.date_debut)
          payload.date_fin = null
          payload.prix = formData.prix
          payload.type_paiement_achat = formData.type_paiement_achat
        }
        await (onSubmit as any)(payload)
        onClose()
      } catch (err: any) {
        setError(err.message || t("forms.error", 'Erreur lors de l\'enregistrement'))
      } finally {
        setLoading(false)
      }
    }

    return (
      <div 
        className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4" 
        role="presentation"
        onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      >
        <div 
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-xl p-6 shadow-2xl relative max-h-[90vh] flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-labelledby="contrat-modal-title"
        >
          <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <FileText size={20} />
              </div>
              <div>
                <h2 id="contrat-modal-title" className="text-base font-bold text-slate-900 dark:text-white m-0">
                  {editingContrat ? t("admin.contrats.edit_contract", "Modifier le contrat") : t("admin.contrats.new_contract", "Nouveau contrat")}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 m-0">
                  {t("admin.contrats.form_subtitle", "Définissez les clauses et signataires du contrat.")}
                </p>
              </div>
            </div>
            <button 
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg transition-colors cursor-pointer"
              onClick={onClose}
              aria-label={t("forms.close", "Fermer")}
            >
              <X size={20} />
            </button>
          </div>

          {error && (
            <div className="p-3 my-2 text-xs text-rose-600 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 rounded-lg">
              {error}
            </div>
          )}

          <form onSubmit={handleFormSubmit} className="flex flex-col flex-1 overflow-hidden mt-4">
            <div className="flex-1 overflow-y-auto pr-1 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t("admin.contrats.col_type", "Type de contrat *")}
                  </label>
                  <select 
                    value={formData.type_contrat} 
                    onChange={e => setFormData({ ...formData, type_contrat: e.target.value })}
                    className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-lg p-2.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  >
                    <option value="LOCATION">{t("types.location", "Bail de Location")}</option>
                    <option value="ACHAT">{t("types.sale", "Contrat d'Achat (Vente)")}</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t("admin.contrats.col_property", "Bien concerné *")}
                  </label>
                  <select 
                    required 
                    value={formData.bien} 
                    onChange={e => handleBienChange(e.target.value)}
                    className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-lg p-2.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  >
                    <option value="">{t("forms.select_property", "-- Sélectionner un bien --")}</option>
                    {disponiblesBiens.map(b => (
                      <option key={b.id} value={b.id}>
                        {b.titre} - {b.adresse} ({b.mode_transaction})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t("admin.contrats.col_tenant", "Client / Locataire / Acquéreur *")}
                </label>
                <select 
                  required 
                  value={formData.locataire} 
                  onChange={e => setFormData({ ...formData, locataire: e.target.value })}
                  className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-lg p-2.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                >
                  <option value="">{t("forms.select_client", "-- Sélectionner un client --")}</option>
                  {locataires.map(l => (
                    <option key={l.id} value={l.id}>
                      {l.user?.nom} {l.user?.prenoms} ({l.user?.email})
                    </option>
                  ))}
                </select>
              </div>

              {formData.type_contrat === 'LOCATION' ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {t("forms.monthly_rent", "Loyer mensuel *")}
                      </label>
                      <input 
                        type="number" 
                        step="0.01" 
                        required 
                        value={formData.loyer} 
                        onChange={e => setFormData({ ...formData, loyer: e.target.value })} 
                        className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-lg p-2.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {t("admin.contrats.deposit", "Dépôt de garantie")}
                      </label>
                      <input 
                        type="number" 
                        step="0.01" 
                        value={formData.depot_garantie} 
                        onChange={e => setFormData({ ...formData, depot_garantie: e.target.value })} 
                        className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-lg p-2.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {t("admin.contrats.start_date", "Date de début *")}
                      </label>
                      <input 
                        type="date" 
                        required 
                        value={formData.date_debut} 
                        onChange={e => setFormData({ ...formData, date_debut: e.target.value })} 
                        className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-lg p-2.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {t("admin.contrats.end_date", "Date de fin")}
                      </label>
                      <input 
                        type="date" 
                        value={formData.date_fin} 
                        onChange={e => setFormData({ ...formData, date_fin: e.target.value })} 
                        className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-lg p-2.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {t("forms.sale_price", "Prix de vente *")}
                      </label>
                      <input 
                        type="number" 
                        step="0.01" 
                        required 
                        value={formData.prix} 
                        onChange={e => setFormData({ ...formData, prix: e.target.value })} 
                        className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-lg p-2.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {t("admin.contrats.payment_mode_label", "Modalité de paiement *")}
                      </label>
                      <select 
                        required 
                        value={formData.type_paiement_achat} 
                        onChange={e => setFormData({ ...formData, type_paiement_achat: e.target.value })}
                        className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-lg p-2.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                      >
                        <option value="TOTALITE">{t("admin.contrats.payment_full", "Comptant (100%)")}</option>
                        <option value="PARTIEL">{t("admin.contrats.payment_installment", "Échelonné (50% puis mensualités)")}</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Date d'achat *
                      </label>
                      <input 
                        type="date" 
                        required 
                        value={formData.date_debut} 
                        onChange={e => setFormData({ ...formData, date_debut: e.target.value })} 
                        className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-lg p-2.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 pt-4 mt-4 flex items-center justify-end gap-3 shrink-0">
              <button 
                type="button" 
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors" 
                onClick={onClose} 
                disabled={loading}
              >
                {t("forms.cancel", "Annuler")}
              </button>
              <button 
                type="submit" 
                className="px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors" 
                disabled={loading}
              >
                {loading ? t("forms.saving", 'Enregistrement...') : t("forms.save", 'Enregistrer')}
              </button>
            </div>
          </form>
        </div>
      </div>
    )
  }

  // ─────────────────────────────────────────────────────────────
  // 2. CAS AGENT (PAGE COMPLÈTE)
  // ─────────────────────────────────────────────────────────────
  const {
    initialData,
    onSubmit = () => {},
    onCancel = () => {},
    isSubmitting = false,
    title = "Nouveau contrat",
    subtitle = "Renseignez les informations du bail ou de la vente pour générer le contrat.",
    error: externalError = null,
  } = props
  const [form, setForm] = useState<CreerContratPayload>({ ...emptyForm, ...initialData })
  const [biens, setBiens] = useState<BienListItem[]>([])
  const [locataires, setLocataires] = useState<Locataire[]>([])
  const [loadingContext, setLoadingContext] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    let mounted = true
    setLoadingContext(true)
    setLoadError(null)
    Promise.all([getBiensDisponibles(), getLocataires()])
      .then(([b, l]) => {
        if (!mounted) return
        const biensList = Array.isArray(b) ? b : []
        const locatairesList = Array.isArray(l) ? l : []
        setBiens(biensList)
        setLocataires(locatairesList)
        setForm(prev => {
          const next = { ...prev }
          if (!initialData?.bien && biensList.length > 0) {
            next.bien = biensList[0].id
          }
          if (!initialData?.locataire && locatairesList.length > 0) {
            next.locataire = locatairesList[0].id
          }

          const selectedBien = biensList.find(bien => bien.id === Number(next.bien))
          if (selectedBien) {
            const effectiveType: "LOCATION" | "ACHAT" = initialData?.type_contrat
              ? initialData.type_contrat
              : selectedBien.mode_transaction === 'VENTE'
              ? 'ACHAT'
              : 'LOCATION'
            next.type_contrat = effectiveType

            if (effectiveType === 'ACHAT') {
              if (!initialData?.prix) next.prix = selectedBien.prix || ''
              if (!next.type_paiement_achat) next.type_paiement_achat = 'TOTALITE'
              next.loyer = ''
              next.depot_garantie = ''
            } else {
              if (!initialData?.loyer) {
                const loyerStr = selectedBien.loyer_mensuel || ''
                next.loyer = loyerStr
                const loyerVal = parseFloat(loyerStr)
                if (!isNaN(loyerVal) && !initialData?.depot_garantie) {
                  next.depot_garantie = (loyerVal * 2).toString()
                }
              }
              next.prix = ''
            }
          }
          return next
        })
      })
      .catch((err: any) => {
        if (!mounted) return
        console.error(err)
        setLoadError(err?.message || "Impossible de charger les biens et les locataires.")
      })
      .finally(() => {
        if (mounted) setLoadingContext(false)
      })
    return () => {
      mounted = false
    }
  }, [initialData])

  const handleBienChangeAgent = (bienId: number) => {
    const selected = biens.find(b => b.id === bienId)
    setForm(prev => {
      const next = { ...prev, bien: bienId }
      if (selected) {
        if (selected.mode_transaction === 'VENTE') {
          next.type_contrat = 'ACHAT'
          next.type_paiement_achat = prev.type_paiement_achat || 'TOTALITE'
          next.prix = selected.prix || ''
          next.loyer = ''
          next.depot_garantie = ''
          next.date_fin = ''
        } else {
          next.type_contrat = 'LOCATION'
          const loyerStr = selected.loyer_mensuel || ''
          next.loyer = loyerStr
          const loyerVal = parseFloat(loyerStr)
          if (!isNaN(loyerVal)) {
            next.depot_garantie = (loyerVal * 2).toString()
          } else {
            next.depot_garantie = ''
          }
          next.prix = ''
        }
      }
      return next
    })
  }

  const handleSubmitAgent = (e: React.FormEvent) => {
    e.preventDefault()
    const payload: CreerContratPayload = {
      bien: Number(form.bien),
      locataire: Number(form.locataire),
      type_contrat: form.type_contrat,
    }
    if (form.type_contrat === 'LOCATION') {
      payload.date_debut = normalizeDateInput(form.date_debut)
      payload.date_fin = normalizeDateInput(form.date_fin)
      payload.loyer = form.loyer
      payload.depot_garantie = form.depot_garantie
    } else {
      payload.date_debut = normalizeDateInput(form.date_debut)
      payload.date_fin = null
      payload.prix = form.prix
      payload.type_paiement_achat = form.type_paiement_achat || 'TOTALITE'
    }
    ;(onSubmit as any)(payload)
  }

  const inputClass =
    "w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all"
  const labelClass = "block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"

  const displayedError = externalError || loadError
  const isVente = form.type_contrat === 'ACHAT'

  if (loadingContext) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-sm text-slate-500 dark:text-slate-400 shadow-sm">
        {t("forms.loading", "Chargement des données...")}
      </div>
    )
  }

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
      <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white m-0">
          {title}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-0">
          {subtitle}
        </p>
      </div>

      <form onSubmit={handleSubmitAgent}>
        <div className="p-6 space-y-5">
          {displayedError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/50 px-4 py-3 text-sm text-rose-700 dark:text-rose-300"
            >
              <AlertCircle size={17} className="shrink-0 mt-0.5 text-rose-500 dark:text-rose-400" />
              <span className="leading-relaxed">{displayedError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="md:col-span-2">
              <label htmlFor="contrat-bien" className={labelClass}>
                Bien immobilier *
              </label>
              <select
                id="contrat-bien"
                value={form.bien || ''}
                onChange={(e) => handleBienChangeAgent(Number(e.target.value))}
                required
                className={inputClass}
              >
                <option value="">-- Sélectionner un bien --</option>
                {biens.map(b => (
                  <option key={b.id} value={b.id}>
                    {b.titre} - {b.adresse} ({b.mode_transaction})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="contrat-locataire" className={labelClass}>
                Locataire / Acheteur *
              </label>
              <select
                id="contrat-locataire"
                value={form.locataire || ''}
                onChange={(e) => setForm({ ...form, locataire: Number(e.target.value) })}
                required
                className={inputClass}
              >
                <option value="">-- Sélectionner un locataire / acheteur --</option>
                {locataires.map(l => {
                  const fullName = [l.user?.nom, l.user?.prenoms].filter(Boolean).join(' ')
                  return (
                    <option key={l.id} value={l.id}>
                      {fullName} ({l.user?.email})
                    </option>
                  )
                })}
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="contrat-type" className={labelClass}>
                Type de contrat
              </label>
              <input
                id="contrat-type"
                type="text"
                value={isVente ? 'VENTE' : 'LOCATION'}
                readOnly
                disabled
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 outline-none cursor-not-allowed"
              />
            </div>

            <div>
              <label htmlFor="contrat-date-debut" className={labelClass}>
                {isVente ? "Date d'achat *" : "Date de début *"}
              </label>
              <input
                id="contrat-date-debut"
                type="date"
                value={form.date_debut || ''}
                onChange={(e) => setForm({ ...form, date_debut: e.target.value })}
                required
                className={inputClass}
              />
            </div>

            {!isVente ? (
              <div>
                <label htmlFor="contrat-date-fin" className={labelClass}>
                  Date de fin
                </label>
                <input
                  id="contrat-date-fin"
                  type="date"
                  placeholder="jj/mm/aaaa"
                  value={form.date_fin || ''}
                  onChange={(e) => setForm({ ...form, date_fin: e.target.value })}
                  className={inputClass}
                />
              </div>
            ) : (
              <div>
                <label htmlFor="contrat-paiement-achat" className={labelClass}>
                  Modalité de paiement *
                </label>
                <select
                  id="contrat-paiement-achat"
                  value={form.type_paiement_achat || 'TOTALITE'}
                  onChange={(e) => setForm({ ...form, type_paiement_achat: e.target.value as "TOTALITE" | "PARTIEL" })}
                  required
                  className={inputClass}
                >
                  <option value="TOTALITE">Comptant (Totalité)</option>
                  <option value="PARTIEL">Partiel / Échelonné</option>
                </select>
              </div>
            )}

            {!isVente ? (
              <>
                <div>
                  <label htmlFor="contrat-loyer" className={labelClass}>
                    Loyer mensuel (Ar) *
                  </label>
                  <div className="relative">
                    <input
                      id="contrat-loyer"
                      type="number"
                      step="0.01"
                      min="0"
                      value={form.loyer || ''}
                      onChange={(e) => setForm({ ...form, loyer: e.target.value })}
                      required
                      className={`${inputClass} pr-12`}
                    />
                    <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 dark:text-slate-500">
                      Ar
                    </span>
                  </div>
                </div>

                <div>
                  <label htmlFor="contrat-depot" className={labelClass}>
                    Dépôt de garantie (Ar)
                  </label>
                  <div className="relative">
                    <input
                      id="contrat-depot"
                      type="number"
                      step="0.01"
                      min="0"
                      value={form.depot_garantie || ''}
                      onChange={(e) => setForm({ ...form, depot_garantie: e.target.value })}
                      className={`${inputClass} pr-12`}
                    />
                    <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 dark:text-slate-500">
                      Ar
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <div className="md:col-span-2">
                <label htmlFor="contrat-prix" className={labelClass}>
                  Prix de vente (Ar) *
                </label>
                <div className="relative">
                  <input
                    id="contrat-prix"
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.prix || ''}
                    onChange={(e) => setForm({ ...form, prix: e.target.value })}
                    required
                    className={`${inputClass} pr-12`}
                  />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 dark:text-slate-500">
                    Ar
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 px-6 py-4 flex items-center justify-end gap-3 rounded-b-2xl">
          <button
            type="button"
            onClick={onCancel}
            className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 px-4 py-2 rounded-xl text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <X size={16} />
            {t("forms.cancel", "Annuler")}
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-5 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            <Check size={16} />
            {isSubmitting ? t("forms.saving", "Enregistrement...") : t("forms.save", "Enregistrer")}
          </button>
        </div>
      </form>
    </div>
  )
}

export default ContratForm
