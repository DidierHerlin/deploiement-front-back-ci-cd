'use client'

import { useEffect, useState, useRef, Suspense } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { getProfil, fetchBlob } from '@/lib/api'
import { getApiUrl } from '@/lib/config'
import { isTokenValid, getAccessToken } from '@/lib/auth'
import { FileText, Loader2, Download, ArrowRight, CheckCircle2, AlertCircle, LogIn } from 'lucide-react'
import Link from 'next/link'

function ContratRedirectContent() {
  const params = useParams()
  const router = useRouter()
  const searchParams = useSearchParams()

  const id = params?.id as string
  const downloadParam = searchParams.get('download')
  const tokenParam = searchParams.get('token')

  const [downloading, setDownloading] = useState(false)
  const [downloadSuccess, setDownloadSuccess] = useState(false)
  const [downloadError, setDownloadError] = useState<string | null>(null)
  const [userRole, setUserRole] = useState<string | null>(null)
  const [destinationUrl, setDestinationUrl] = useState<string | null>(null)
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false)

  const downloadTriggered = useRef(false)

  // 1. Déclenchement du téléchargement du PDF
  const triggerDownload = async () => {
    if (!id) return
    setDownloading(true)
    setDownloadError(null)

    try {
      let blob: Blob
      if (tokenParam) {
        const downloadUrl = `${getApiUrl().replace(/\/$/, '')}/contrats/${id}/telecharger/?token=${encodeURIComponent(tokenParam)}`
        const res = await fetch(downloadUrl)
        if (!res.ok) {
          throw new Error('Impossible de télécharger le contrat (lien invalide ou expiré).')
        }
        blob = await res.blob()
      } else {
        blob = await fetchBlob(`/contrats/${id}/telecharger/`)
      }

      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `Contrat_${id}.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => window.URL.revokeObjectURL(url), 2000)

      setDownloadSuccess(true)
    } catch (err: any) {
      console.error('Erreur téléchargement contrat:', err)
      setDownloadError(err.message || 'Erreur lors du téléchargement du document.')
    } finally {
      setDownloading(false)
    }
  }

  // 2. Gestion de l'authentification et de la destination
  useEffect(() => {
    if (!id) return

    const token = getAccessToken()
    const valid = isTokenValid(token)
    setIsAuthenticated(valid)

    if (valid) {
      getProfil()
        .then((user) => {
          const role = user?.role
          setUserRole(role)
          let target = `/locataire/contrat?id=${id}`

          if (role === 'PROPRIETAIRE') {
            target = `/proprietaire/contrats?id=${id}`
          } else if (role === 'ADMIN') {
            target = `/admin/contrat?id=${id}`
          } else if (role === 'AGENT') {
            target = `/agent/contrats?id=${id}`
          }

          setDestinationUrl(target)

          // Si aucun téléchargement n'était demandé explicitement, on redirige automatiquement
          if (!downloadParam && !tokenParam) {
            router.replace(target)
          }
        })
        .catch(() => {
          setDestinationUrl(`/login?redirect=${encodeURIComponent(`/contrats/${id}`)}`)
        })
    } else {
      setDestinationUrl(`/login?redirect=${encodeURIComponent(`/contrats/${id}`)}`)
    }
  }, [id, downloadParam, tokenParam, router])

  // 3. Déclenchement automatique au chargement si demandé depuis l'email
  useEffect(() => {
    if (!id || downloadTriggered.current) return

    if (downloadParam === '1' || downloadParam === 'true' || tokenParam) {
      downloadTriggered.current = true
      triggerDownload()
    }
  }, [id, downloadParam, tokenParam])

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 shadow-xl text-center flex flex-col items-center">
        
        {/* Icône principale */}
        <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-5 ${
          downloadSuccess 
            ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400' 
            : 'bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400'
        }`}>
          {downloadSuccess ? <CheckCircle2 size={32} /> : <FileText size={32} />}
        </div>

        <h1 className="text-xl font-bold text-slate-900 dark:text-white mb-1.5">
          Contrat #{id}
        </h1>

        {/* État du téléchargement */}
        {downloading ? (
          <p className="text-xs text-slate-600 dark:text-slate-300 mb-6 flex items-center justify-center gap-2">
            <Loader2 className="animate-spin text-blue-600 dark:text-blue-400" size={16} />
            Téléchargement du contrat PDF en cours...
          </p>
        ) : downloadSuccess ? (
          <p className="text-xs text-emerald-700 dark:text-emerald-400 mb-6 font-medium">
            ✓ Votre contrat PDF a été téléchargé avec succès !
          </p>
        ) : downloadError ? (
          <div className="text-xs text-rose-600 dark:text-rose-400 mb-6 flex items-center justify-center gap-1.5">
            <AlertCircle size={15} />
            {downloadError}
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
            Votre document officiel de contrat est prêt.
          </p>
        )}

        {/* Boutons d'action */}
        <div className="w-full flex flex-col gap-2.5">
          <button
            type="button"
            onClick={triggerDownload}
            disabled={downloading}
            className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-semibold shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {downloading ? (
              <>
                <Loader2 className="animate-spin" size={15} />
                Téléchargement...
              </>
            ) : (
              <>
                <Download size={15} />
                {downloadSuccess ? 'Télécharger à nouveau le PDF' : 'Télécharger le contrat (PDF)'}
              </>
            )}
          </button>

          {isAuthenticated && destinationUrl && (
            <Link
              href={destinationUrl}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold transition-colors flex items-center justify-center gap-2"
            >
              Consulter en ligne dans mon espace <ArrowRight size={14} />
            </Link>
          )}

          {!isAuthenticated && (
            <Link
              href={`/login?redirect=${encodeURIComponent(`/contrats/${id}`)}`}
              className="w-full py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium transition-colors flex items-center justify-center gap-2 mt-1"
            >
              <LogIn size={14} />
              Se connecter à mon espace personnel
            </Link>
          )}
        </div>

        <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-6">
          Gestion Immobilière • Espace sécurisé
        </p>
      </div>
    </div>
  )
}

export default function ContratRedirectPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
          <div className="text-slate-500 flex items-center gap-2 text-sm">
            <Loader2 className="animate-spin" size={18} />
            Chargement...
          </div>
        </div>
      }
    >
      <ContratRedirectContent />
    </Suspense>
  )
}
