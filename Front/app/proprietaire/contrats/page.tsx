import { Suspense } from 'react'
import { ContratsPage } from '@/proprietaire/views/ContratsPage'

export const metadata = {
  title: 'Mes Contrats | ImmoConnect',
}

export default function Page() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-slate-500">Chargement...</div>}>
      <ContratsPage />
    </Suspense>
  )
}
