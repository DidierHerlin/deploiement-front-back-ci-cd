'use client'

import { useEffect, useState, Suspense } from 'react'
import { useRouter } from 'next/navigation'
import { getProfil } from '@/lib/api'
import { isTokenValid, getAccessToken } from '@/lib/auth'
import { FileText, Loader2, ArrowRight } from 'lucide-react'
import Link from 'next/link'

function ContratsIndexContent() {
  const router = useRouter()
  const [destinationUrl, setDestinationUrl] = useState<string | null>(null)

  useEffect(() => {
    const token = getAccessToken()
    if (!token || !isTokenValid(token)) {
      const loginUrl = `/login?redirect=${encodeURIComponent('/contrats')}`
      setDestinationUrl(loginUrl)
      router.replace(loginUrl)
      return
    }

    getProfil()
      .then((user) => {
        const role = user?.role
        let targetUrl = '/locataire/contrat'

        if (role === 'PROPRIETAIRE') {
          targetUrl = '/proprietaire/contrats'
        } else if (role === 'ADMIN') {
          targetUrl = '/admin/contrat'
        } else if (role === 'AGENT') {
          targetUrl = '/agent/contrats'
        } else if (role === 'LOCATAIRE') {
          targetUrl = '/locataire/contrat'
        }

        setDestinationUrl(targetUrl)
        router.replace(targetUrl)
      })
      .catch(() => {
        const fallback = `/login?redirect=${encodeURIComponent('/contrats')}`
        setDestinationUrl(fallback)
        router.replace(fallback)
      })
  }, [router])

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 shadow-xl text-center flex flex-col items-center">
        <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400 flex items-center justify-center mb-5">
          <FileText size={32} />
        </div>

        <h1 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
          Mes Contrats
        </h1>

        <p className="text-sm text-slate-500 dark:text-slate-400 mb-6 flex items-center justify-center gap-2">
          <Loader2 className="animate-spin" size={16} />
          Redirection vers votre espace contrats...
        </p>

        {destinationUrl && (
          <Link
            href={destinationUrl}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-md transition-colors"
          >
            Accéder à mes contrats <ArrowRight size={14} />
          </Link>
        )}
      </div>
    </div>
  )
}

export default function ContratsIndexPage() {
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
      <ContratsIndexContent />
    </Suspense>
  )
}
