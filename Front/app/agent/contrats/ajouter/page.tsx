"use client"

import { useState, useMemo, Suspense } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { creerContrat, CreerContratPayload } from "@/lib/api"
import ContratForm from "@/components/organisms/ContratForm"
import { ArrowLeft, ClipboardList } from "lucide-react"

function formatApiError(err: any): string {
  const rawMessage = err?.message || "Erreur lors de la création du contrat"
  const jsonStart = rawMessage.indexOf("{")
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(rawMessage.slice(jsonStart))
      if (typeof parsed.detail === "string") return parsed.detail
      if (typeof parsed.error === "string") return parsed.error
      if (typeof parsed.message === "string") return parsed.message
      const fieldMessages = Object.entries(parsed)
        .map(([field, val]) => {
          const text = Array.isArray(val) ? val.join(", ") : String(val)
          return field === "non_field_errors" ? text : `${field} : ${text}`
        })
        .filter(Boolean)
      if (fieldMessages.length > 0) return fieldMessages.join(" • ")
    } catch {
      // Conserve le message brut si non JSON
    }
  }
  return rawMessage
}

function AjouterContratContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const bienParam = searchParams.get("bien")
  const locataireParam = searchParams.get("locataire")
  const typeContratParam = searchParams.get("type_contrat")
  const reservationId = searchParams.get("reservation_id")
  const candidatNom = searchParams.get("candidat_nom")
  const candidatPrenom = searchParams.get("candidat_prenom")
  const candidatEmail = searchParams.get("candidat_email")
  const candidatTel = searchParams.get("candidat_telephone")

  const initialData = useMemo<Partial<CreerContratPayload> | undefined>(() => {
    const data: Partial<CreerContratPayload> = {}
    if (bienParam && !isNaN(Number(bienParam))) data.bien = Number(bienParam)
    if (locataireParam && !isNaN(Number(locataireParam))) data.locataire = Number(locataireParam)
    if (typeContratParam === "LOCATION" || typeContratParam === "ACHAT" || typeContratParam === "VENTE") {
      data.type_contrat = typeContratParam === "VENTE" ? "ACHAT" : typeContratParam
    }
    return Object.keys(data).length > 0 ? data : undefined
  }, [bienParam, locataireParam, typeContratParam])

  const handleSubmit = async (data: CreerContratPayload) => {
    setIsSubmitting(true)
    setError(null)
    try {
      await creerContrat(data)
      router.push("/agent/contrats")
      router.refresh()
    } catch (err: any) {
      setError(formatApiError(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto py-2 px-1 sm:px-0">
      <Link
        href="/agent/contrats"
        className="text-sm text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 flex items-center gap-2 mb-4 w-fit transition-colors"
      >
        <ArrowLeft size={16} /> Retour aux contrats
      </Link>

      {reservationId && (
        <div
          className={`mb-5 rounded-2xl border px-4 py-3.5 text-sm leading-relaxed ${
            candidatNom || candidatEmail
              ? "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/60 text-amber-900 dark:text-amber-200"
              : "bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-900/60 text-blue-900 dark:text-blue-200"
          }`}
        >
          <strong className="flex items-center gap-2 font-semibold mb-1">
            <ClipboardList size={16} className="shrink-0" />
            Contrat depuis la réservation #{reservationId}
          </strong>
          <div>
            {candidatNom || candidatEmail ? (
              <span>
                Candidat visiteur :{" "}
                <strong>{[candidatPrenom, candidatNom].filter(Boolean).join(" ") || candidatEmail}</strong>{" "}
                ({candidatEmail || "sans email"}
                {candidatTel ? ` • ${candidatTel}` : ""}).
                <br />
                Veuillez sélectionner son compte locataire pour finaliser le contrat.
              </span>
            ) : (
              "Les informations ont été préremplies automatiquement."
            )}
          </div>
        </div>
      )}

      <ContratForm
        title={reservationId ? "Nouveau contrat (depuis réservation)" : "Nouveau contrat"}
        subtitle="Renseignez les informations du bail ou de la vente pour générer le contrat."
        initialData={initialData}
        onSubmit={handleSubmit}
        onCancel={() => router.push("/agent/contrats")}
        isSubmitting={isSubmitting}
        error={error}
      />
    </div>
  )
}

export default function AjouterContratPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-4xl mx-auto p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          Chargement...
        </div>
      }
    >
      <AjouterContratContent />
    </Suspense>
  )
}
