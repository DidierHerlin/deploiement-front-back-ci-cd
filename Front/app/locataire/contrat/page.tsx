'use client'

import '@/app/admin/admin.css'
import { useState, useEffect, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { getProfil, getContrat, Contrat } from '@/lib/api'
import { useTranslation } from '@/lib/i18n'

import { LocataireSidebar } from "@/components/organisms/LocataireSidebar"
import { LocataireTopbar } from "@/components/organisms/LocataireTopbar"
import { ProfileModal } from "@/components/organisms/ProfileModal"

import { ContratHeader } from "@/components/organisms/ContratHeader"
import { ContratList } from "@/components/organisms/ContratList"
import { ContratDetails } from "@/components/organisms/ContratDetails"
import { useContrats } from './hooks/useContrats'

function LocataireContratContent() {
  const { t } = useTranslation();
  const searchParams = useSearchParams();
  const contratIdParam = searchParams.get('id');

  const [mobileNav, setMobileNav] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [selectedContrat, setSelectedContrat] = useState<Contrat | null>(null);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    getProfil().then(setUser).catch(console.error);
  }, []);

  const { contrats, loading, error } = useContrats();

  useEffect(() => {
    if (!contratIdParam) return;
    const numId = Number(contratIdParam);
    if (isNaN(numId)) return;

    const found = contrats.find((c) => c.id === numId);
    if (found) {
      setSelectedContrat(found);
    } else if (!loading) {
      getContrat(numId).then(setSelectedContrat).catch(console.error);
    }
  }, [contratIdParam, contrats, loading]);

  return (
    <div className="app-shell">
      <LocataireSidebar 
        mobileNav={mobileNav} 
        setMobileNav={setMobileNav} 
        activeHref="/locataire/contrat" 
        user={user} 
      />

      <main className="main-content">
        <LocataireTopbar 
          setMobileNav={setMobileNav}
          setShowProfile={setShowProfile}
          activeLabel={t('dashboard.nav.my_contracts', 'Mes contrats')}
          user={user}
        />
        
        <div className="page-body">
          <ContratHeader />

          {loading ? (
            <div style={{ padding: '3rem', textAlign: 'center' }}>
              <p>{t('forms.loading', 'Chargement de vos contrats...')}</p>
            </div>
          ) : error ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: 'red' }}>
              <p>{error}</p>
            </div>
          ) : (
            <>
              <div style={{ marginBottom: '2rem' }}>
                <ContratList contrats={contrats} onViewDetails={setSelectedContrat} />
              </div>
            </>
          )}
        </div>
      </main>

      {selectedContrat && (
        <ContratDetails contrat={selectedContrat} onClose={() => setSelectedContrat(null)} />
      )}

      {showProfile && (
        <ProfileModal user={user} onClose={() => setShowProfile(false)} />
      )}
    </div>
  );
}

function ContratPageFallback() {
  const { t } = useTranslation();
  return (
    <div className="p-8 text-center text-slate-500">
      {t("forms.loading", "Chargement...")}
    </div>
  );
}

export default function ContratPage() {
  return (
    <Suspense fallback={<ContratPageFallback />}>
      <LocataireContratContent />
    </Suspense>
  );
}
