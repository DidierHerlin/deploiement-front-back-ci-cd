import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import PaiementsPage from './page'
import { LanguageProvider } from '@/lib/i18n'
import { FactureModal } from '@/components/organisms/FactureModal'
import { DemandePaiementModal } from '@/components/organisms/DemandePaiementModal'
import type { Paiement, DemandePaiement } from '@/lib/api'

vi.mock('next/navigation', () => ({
  usePathname: () => '/locataire/paiements',
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/lib/auth', () => ({
  getAccessToken: vi.fn().mockReturnValue('mock-token'),
  deconnecter: vi.fn(),
}))

const mockPaiements: Paiement[] = Array.from({ length: 6 }, (_, i) => ({
  id: i + 1,
  contrat: 10,
  num_echeance: i + 1,
  date_echeance: '2026-06-05',
  date_paiement_prevue: '2026-06-05',
  date_paiement: i === 0 ? '2026-06-04' : null,
  date_versement_partiel: null,
  montant_attendu: '500000.00',
  montant: '500000.00',
  montant_paye: i === 0 ? '500000.00' : '0.00',
  montant_restant: i === 0 ? '0.00' : '500000.00',
  mode_paiement: i === 0 ? 'MVOLA' : null,
  reference: i === 0 ? 'MVL-001' : null,
  statut: i === 0 ? 'PAYE' : i === 1 ? 'EN_RETARD' : 'EN_ATTENTE',
  est_partiel: false,
  date_creation: '2026-06-01',
  locataire_nom: 'Jean Rakoto',
  bien_titre: `Appartement ${i + 1}`,
  loyer_contrat: '500000.00',
  est_en_retard: i === 1,
  message_mois: 'Juin 2026',
  part_proprietaire: 450000,
  commission_agent: 50000,
  est_eligible_demande: i === 2,
  a_echeance_anterieure_impayee: i === 3,
  demande_en_cours:
    i === 4
      ? {
          id: 77,
          moyen_paiement: 'MVOLA',
          reference: 'REF-WAIT',
          statut: 'EN_ATTENTE',
          date_demande: '2026-06-02T10:00:00Z',
          montant: '500000.00',
        }
      : null,
}))

const mockDemandes: DemandePaiement[] = [
  {
    id: 99,
    locataire: 5,
    locataire_nom: 'Jean Rakoto',
    locataire_email: 'jean@example.com',
    facture: 3,
    bien_titre: 'Appartement 3',
    date_echeance_facture: '2026-06-05',
    statut_facture: 'EN_ATTENTE',
    mois_echeance_facture: '',
    montant: '500000.00',
    date_demande: '2026-06-02T10:00:00Z',
    moyen_paiement: 'MVOLA',
    statut: 'EN_ATTENTE',
    statut_display: 'En attente de validation',
    telephone: '0341122334',
    reference: 'MV-TEST',
    date_traitement: null,
    motif_refus: '',
  },
]

vi.mock('@/lib/api', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api')>('@/lib/api')
  return {
    ...actual,
    getProfil: vi.fn().mockResolvedValue({
      id: 5,
      nom: 'Rakoto',
      prenoms: 'Jean',
      email: 'jean@example.com',
      role: 'LOCATAIRE',
    }),
    getNotifications: vi.fn().mockResolvedValue([
      {
        id: 1,
        type: 'PAIEMENT_VALIDE',
        titre: 'Payment confirmed',
        message: 'Rent validated',
        lu: false,
        date_creation: '2026-06-04T09:00:00Z',
      },
    ]),
    getPaiements: vi.fn().mockImplementation(async () => mockPaiements),
    getPaiementsStats: vi.fn().mockResolvedValue({
      total: 6,
      count_paye: 1,
      count_attente: 4,
      count_retard: 1,
      total_encaisse: 500000,
      montant_restant: 2500000,
    }),
    getDemandesPaiement: vi.fn().mockImplementation(async () => mockDemandes),
    getFacturesEligibles: vi.fn().mockImplementation(async () => ({ results: [mockPaiements[2]] })),
    getContrats: vi.fn().mockResolvedValue([]),
  }
})

describe('/locataire/paiements i18n (EN)', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('immoconnect_lang', 'en')
  })

  it('traduit l ensemble de la page paiements, stats, liste, notifications et onglet demandes en anglais', async () => {
    render(
      <LanguageProvider>
        <PaiementsPage />
      </LanguageProvider>
    )

    // Header + Profil + ThemeToggle chargés (stabilise user?.id avant d'inspecter les données)
    expect(await screen.findByText('My Payments & Receipts')).toBeDefined()
    expect(await screen.findAllByText('Jean Rakoto')).toBeDefined()
    expect(await screen.findByRole('button', { name: 'Display mode (Theme)' })).toBeDefined()

    // Bannière Mobile Money
    expect(await screen.findByText('Pending invoice ready for Mobile Money payment')).toBeDefined()
    expect(screen.getByRole('button', { name: /Pay with Mobile Money/i })).toBeDefined()

    // Onglets
    expect(screen.getByText('Invoices & Due Dates')).toBeDefined()
    expect(screen.getByText('My Mobile Money Requests')).toBeDefined()
    expect(screen.getByText(/\(1 pending\)/)).toBeDefined()

    // PaiementStats EN
    expect(screen.getByText('Total payments')).toBeDefined()
    expect(screen.getByText('1 paid')).toBeDefined()
    expect(screen.getByText('4 pending')).toBeDefined()
    expect(screen.getByText('1 overdue')).toBeDefined()
    expect(screen.getByText('Total amount collected')).toBeDefined()
    expect(screen.getByText('Remaining amount due')).toBeDefined()
    expect(screen.getByText('(Includes overdue and partial payments)')).toBeDefined()

    // PaiementList EN + Pagination
    expect(screen.getByText('Payment History')).toBeDefined()
    expect(screen.getByText('Track your rent statuses and download your receipts')).toBeDefined()
    expect(screen.getByText('DUE DATE')).toBeDefined()
    expect(screen.getByText('PAID')).toBeDefined()
    expect(screen.getByText('Receipts')).toBeDefined()
    expect(screen.getAllByText(/Due on/i).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /Download receipt/i })).toBeDefined()
    expect(screen.getAllByText('Receipt unavailable').length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: 'View' }).length).toBe(5)
    expect(screen.getByRole('button', { name: /Pay rent online/i })).toBeDefined()
    expect(screen.getByText('Request pending')).toBeDefined()
    expect(screen.getByText('Previous due invoice required')).toBeDefined()
    expect(screen.getByText('Page 1 of 2')).toBeDefined()

    // NotificationList EN
    expect(screen.getByText('My notifications')).toBeDefined()
    expect(screen.getByText('Important updates regarding your account')).toBeDefined()

    // Onglet Demandes Mobile Money
    fireEvent.click(await screen.findByRole('button', { name: /My Mobile Money Requests/i }))
    expect(await screen.findByText('REQUEST DATE')).toBeDefined()
    expect(screen.getByText('PROPERTY & INVOICE')).toBeDefined()
    expect(screen.getByText('PROVIDER')).toBeDefined()
    expect(screen.getByText('PHONE / REFERENCE')).toBeDefined()
    expect(screen.getByText('Upcoming due date')).toBeDefined()
    expect(screen.getByText('Pending validation')).toBeDefined()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDefined()
  })

  it('traduit les modales DemandePaiementModal et FactureModal en anglais', () => {
    const { unmount } = render(
      <LanguageProvider>
        <DemandePaiementModal
          isOpen={true}
          facture={mockPaiements[2]}
          facturesEligibles={[mockPaiements[2]]}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
        />
      </LanguageProvider>
    )

    expect(screen.getByText('Mobile Money Payment Request')).toBeDefined()
    expect(screen.getByText(/Billing rule:/i)).toBeDefined()
    expect(screen.getByText('Priority due date enabled')).toBeDefined()
    expect(screen.getByText('Exact invoice amount')).toBeDefined()
    expect(screen.getByText('Matches contractual rent')).toBeDefined()
    expect(screen.getByText('(recommended)')).toBeDefined()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDefined()
    expect(screen.getByRole('button', { name: /Send payment request/i })).toBeDefined()
    unmount()

    render(
      <LanguageProvider>
        <FactureModal
          paiement={mockPaiements[0]}
          isAgent={false}
          onClose={vi.fn()}
        />
      </LanguageProvider>
    )

    expect(screen.getByText('Management Invoice')).toBeDefined()
    expect(screen.getByText('Your trusted partner')).toBeDefined()
    expect(screen.getByText('Invoice')).toBeDefined()
    expect(screen.getByText('Property Details')).toBeDefined()
    expect(screen.getByText('Payment Information')).toBeDefined()
    expect(screen.getByText('Paid')).toBeDefined()
    expect(screen.getByText('Rent + Security deposit')).toBeDefined()
    expect(screen.getByText('Agency Commission (10%)')).toBeDefined()
    expect(screen.getByText('Landlord Share (90%)')).toBeDefined()
    expect(screen.getByText('Your Net Income')).toBeDefined()
    expect(screen.getByText('Electronically generated document. Valid without signature.')).toBeDefined()
  })
})
