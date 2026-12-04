"use client"

import { useState, useEffect, use } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { getContrat, updateContrat, CreerContratPayload } from "@/lib/api"
import ContratForm from "@/components/organisms/ContratForm"
import { ArrowLeft } from "lucide-react"

export default function ModifierContratPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter()
  const resolvedParams = use(params)
  const id = parseInt(resolvedParams.id, 10)
  
  const [initialData, setInitialData] = useState<Partial<CreerContratPayload> | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getContrat(id)
      .then(data => {
        setInitialData({
          bien: data.bien,
          locataire: data.locataire,
          type_contrat: data.type_contrat,
          date_debut: data.date_debut,
          date_fin: data.date_fin,
          loyer: data.loyer,
          depot_garantie: data.depot_garantie,
          prix: data.prix,
        })
      })
      .catch(err => setError(err.message || "Erreur de chargement du contrat"))
      .finally(() => setIsLoading(false))
  }, [id])

  const handleSubmit = async (data: CreerContratPayload) => {
    setIsSubmitting(true)
    setError(null)
    try {
      await updateContrat(id, data)
      router.push("/agent/contrats")
      router.refresh()
    } catch (err: any) {
      setError(err.message || "Erreur lors de la modification")
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto p-10 text-center text-sm text-slate-500 dark:text-slate-400">
        Chargement du contrat...
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto py-2 px-1 sm:px-0">
      <Link
        href="/agent/contrats"
        className="text-sm text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 flex items-center gap-2 mb-4 w-fit transition-colors"
      >
        <ArrowLeft size={16} /> Retour aux contrats
      </Link>

      {!initialData && error && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/50 px-4 py-3 text-sm text-rose-700 dark:text-rose-300"
        >
          {error}
        </div>
      )}

      {initialData && (
        <ContratForm
          title="Modifier le contrat"
          subtitle="Mettez à jour les informations du bail ou de la vente."
          initialData={initialData}
          onSubmit={handleSubmit}
          onCancel={() => router.push("/agent/contrats")}
          isSubmitting={isSubmitting}
          error={error}
        />
      )}
    </div>
  )
}
