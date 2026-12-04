'use client'

import { useState, useEffect, useMemo } from 'react'
import { useSearchParams } from 'next/navigation'
import { Search, X } from 'lucide-react'
import { getContrats, getContrat, Contrat } from '@/lib/api'
import { ContratList } from "@/components/organisms/ContratList"
import { ContratDetails } from "@/components/organisms/ContratDetails"
import { useTranslation } from '@/lib/i18n'

const STANDARD_STATUTS = ['ACTIF', 'RESERVE', 'RESILIE', 'TERMINE', 'VENDU'] as const

export function ContratsPage() {
  const { t } = useTranslation()
  const searchParams = useSearchParams()
  const contratIdParam = searchParams.get('id')

  const [contrats, setContrats] = useState<Contrat[]>([])
  const [selectedContrat, setSelectedContrat] = useState<Contrat | null>(null)
  const [loading, setLoading] = useState(true)

  const [searchQuery, setSearchQuery] = useState<string>('')
  const [filterType, setFilterType] = useState<string>('')
  const [filterStatut, setFilterStatut] = useState<string>('')

  const fetchContrats = async () => {
    try {
      setLoading(true)
      const data = await getContrats()
      setContrats(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error("Erreur chargement contrats", err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchContrats()
  }, [])

  useEffect(() => {
    if (!contratIdParam) return
    const numId = Number(contratIdParam)
    if (isNaN(numId)) return

    const found = contrats.find((c) => c.id === numId)
    if (found) {
      setSelectedContrat(found)
    } else if (!loading) {
      getContrat(numId).then(setSelectedContrat).catch(console.error)
    }
  }, [contratIdParam, contrats, loading])

  const availableStatuts = useMemo(() => {
    const extra = contrats.map(c => c?.statut).filter((s): s is string => Boolean(s) && !STANDARD_STATUTS.includes(s as any))
    return [...STANDARD_STATUTS, ...Array.from(new Set(extra)).sort()]
  }, [contrats])

  const filteredContrats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return contrats.filter((contrat) => {
      if (filterType && contrat?.type_contrat !== filterType) return false
      if (filterStatut && contrat?.statut !== filterStatut) return false
      if (q) {
        const searchStr = [
          contrat?.bien_titre,
          contrat?.bien_type,
          contrat?.locataire_prenoms,
          contrat?.locataire_nom,
          contrat?.type_contrat,
          contrat?.statut,
          contrat?.id !== undefined ? `#${contrat.id}` : '',
          contrat?.id !== undefined ? String(contrat.id) : '',
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!searchStr.includes(q)) return false
      }
      return true
    })
  }, [contrats, searchQuery, filterType, filterStatut])

  const formatStatut = (s: string) => {
    switch (s) {
      case 'ACTIF': return t("dashboard.common.status_actif", "Actif")
      case 'RESERVE': return t("dashboard.common.status_reserve", "Réservé")
      case 'RESILIE': return t("dashboard.common.status_resilie", "Résilié")
      case 'TERMINE': return t("proprietaire_pages.contrats.status_termine", "Terminé")
      case 'VENDU': return t("dashboard.common.status_vendu", "Vendu")
      default: return s
    }
  }

  const hasActiveFilters = Boolean(searchQuery || filterType || filterStatut)

  const resetFilters = () => {
    setSearchQuery('')
    setFilterType('')
    setFilterStatut('')
  }

  return (
    <>
      <div className="welcome-row">
        <div>
          <p className="eyebrow">{t("proprietaire_pages.contrats.eyebrow", "MES CONTRATS")}</p>
          <h1>{t("proprietaire_pages.contrats.title_main", "Suivez")} <span>{t("proprietaire_pages.contrats.title_highlight", "vos locations et ventes.")}</span></h1>
          <p className="subtitle">{t("proprietaire_pages.contrats.subtitle", "Consultez les contrats liés à l'ensemble de vos biens immobiliers.")}</p>
        </div>
      </div>

      <section className="panel mt-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6 sm:p-8 transition-colors">
        <div className="panel-header flex-col md:flex-row gap-4 mb-6">
          <div>
            <h2 className="text-slate-900 dark:text-white font-semibold text-lg">{t("proprietaire_pages.contrats.list_title", "Liste de vos contrats")}</h2>
            <p className="text-slate-500 dark:text-slate-400 text-sm">{t("proprietaire_pages.contrats.list_sub", "Retrouvez tous les contrats actifs ou terminés associés à vos biens.")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 pointer-events-none" />
              <input
                type="text"
                aria-label={t("proprietaire_pages.contrats.search_placeholder", "Rechercher par bien, locataire...")}
                placeholder={t("proprietaire_pages.contrats.search_placeholder", "Rechercher par bien, locataire...")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all w-44 sm:w-56"
              />
            </div>
            <select
              aria-label={t("proprietaire_pages.contrats.filter_types", "Tous les types")}
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer transition-all"
            >
              <option value="">{t("proprietaire_pages.contrats.filter_types", "Tous les types")}</option>
              <option value="LOCATION">{t("proprietaire_pages.contrats.type_location", "Location")}</option>
              <option value="ACHAT">{t("proprietaire_pages.contrats.type_achat", "Achat")}</option>
            </select>
            <select
              aria-label={t("proprietaire_pages.contrats.filter_status", "Tous les statuts")}
              value={filterStatut}
              onChange={(e) => setFilterStatut(e.target.value)}
              className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer transition-all"
            >
              <option value="">{t("proprietaire_pages.contrats.filter_status", "Tous les statuts")}</option>
              {availableStatuts.map(s => (
                <option key={s} value={s}>{formatStatut(s)}</option>
              ))}
            </select>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                aria-label={t("proprietaire_pages.contrats.reset_filters", "Réinitialiser")}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <X size={13} />
                {t("proprietaire_pages.contrats.reset_filters", "Réinitialiser")}
              </button>
            )}
          </div>
        </div>
        
        {loading ? (
          <div className="p-8 text-center text-slate-400 dark:text-slate-500">{t("proprietaire_pages.contrats.loading", "Chargement de vos contrats...")}</div>
        ) : (
          <ContratList
            contrats={filteredContrats}
            onViewDetails={setSelectedContrat}
            showDownload={false}
            showHeader={false}
            emptyMessage={
              contrats.length > 0 && filteredContrats.length === 0
                ? t("proprietaire_pages.contrats.empty_filtered", "Aucun contrat ne correspond à vos critères.")
                : t("proprietaire_pages.contrats.empty", "Aucun contrat actif pour le moment.")
            }
          />
        )}
      </section>

      {selectedContrat && (
        <ContratDetails contrat={selectedContrat} onClose={() => setSelectedContrat(null)} />
      )}
    </>
  )
}
