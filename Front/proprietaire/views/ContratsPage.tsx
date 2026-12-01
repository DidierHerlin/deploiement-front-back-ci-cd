'use client'

import { useState, useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import { FileText, Download } from 'lucide-react'
import { getContrats, getContrat, Contrat } from '@/lib/api'
import { ContratList } from "@/components/organisms/ContratList"
import { ContratDetails } from "@/components/organisms/ContratDetails"
import { useTranslation } from '@/lib/i18n'

export function ContratsPage() {
  const { t } = useTranslation()
  const searchParams = useSearchParams()
  const contratIdParam = searchParams.get('id')

  const [contrats, setContrats] = useState<Contrat[]>([])
  const [selectedContrat, setSelectedContrat] = useState<Contrat | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchContrats = async () => {
    try {
      setLoading(true)
      const data = await getContrats()
      setContrats(data)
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

  return (
    <>
      <div className="welcome-row">
        <div>
          <p className="eyebrow">{t("proprietaire_pages.contrats.eyebrow", "MES CONTRATS")}</p>
          <h1>{t("proprietaire_pages.contrats.title_main", "Suivez")} <span>{t("proprietaire_pages.contrats.title_highlight", "vos locations et ventes.")}</span></h1>
          <p className="subtitle">{t("proprietaire_pages.contrats.subtitle", "Consultez les contrats liés à l'ensemble de vos biens immobiliers.")}</p>
        </div>
      </div>

      <section className="panel mt-6">
        <div className="panel-header" style={{ marginBottom: '20px' }}>
          <div>
            <h2>{t("proprietaire_pages.contrats.list_title", "Liste de vos contrats")}</h2>
            <p>{t("proprietaire_pages.contrats.list_sub", "Retrouvez tous les contrats actifs ou terminés associés à vos biens.")}</p>
          </div>
        </div>
        
        {loading ? (
          <div className="p-8 text-center text-[#8993a3]">{t("proprietaire_pages.contrats.loading", "Chargement de vos contrats...")}</div>
        ) : (
          <ContratList contrats={contrats} onViewDetails={setSelectedContrat} />
        )}
      </section>

      {selectedContrat && (
        <ContratDetails contrat={selectedContrat} onClose={() => setSelectedContrat(null)} />
      )}
    </>
  )
}
