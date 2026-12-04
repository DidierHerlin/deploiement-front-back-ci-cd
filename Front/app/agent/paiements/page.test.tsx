import { render, screen, waitFor, fireEvent, within } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import AgentPaiementsPage from './page'
import * as api from '@/lib/api'

vi.mock('next/navigation', () => ({
  usePathname: () => '/agent/paiements',
}))

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof api>()
  return {
    ...actual,
    getPaiements: vi.fn(),
  }
})

const makePaiement = (id: number, overrides: Partial<api.Paiement> = {}): api.Paiement => ({
  id,
  contrat: 10 + id,
  num_echeance: 1,
  date_echeance: '2026-05-05',
  date_paiement_prevue: '2026-05-05',
  date_paiement: null,
  date_versement_partiel: null,
  montant_attendu: '500000.00',
  montant: '500000.00',
  montant_paye: '0.00',
  montant_restant: '500000.00',
  mode_paiement: null,
  reference: null,
  statut: 'EN_ATTENTE',
  est_partiel: false,
  date_creation: '2026-05-01',
  locataire_nom: `Locataire ${id}`,
  bien_titre: `Bien Paiement ${id}`,
  loyer_contrat: '500000.00',
  est_en_retard: false,
  message_mois: 'Mai 2026',
  part_proprietaire: 450000,
  commission_agent: 50000,
  ...overrides,
})

describe('AgentPaiementsPage (/agent/paiements)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('filtre le tableau Historique & tous les paiements via la barre de recherche et réinitialise la pagination', async () => {
    const paiements: api.Paiement[] = [
      makePaiement(1, { bien_titre: 'Villa Ivandry', locataire_nom: 'Alice Martin', reference: 'MVL-001', mode_paiement: 'MVOLA' }),
      makePaiement(2, { bien_titre: 'Studio Analakely', locataire_nom: 'Bob Dupont', reference: 'ORG-002', mode_paiement: 'ORANGE_MONEY' }),
      makePaiement(3, { bien_titre: 'Bureau Tsaralalana', locataire_nom: 'Claire Rabe' }),
      makePaiement(4, { bien_titre: 'Loft Antanimena', locataire_nom: 'David Rasoa' }),
      makePaiement(5, { bien_titre: 'Maison Ambatobe', locataire_nom: 'Eva Randria' }),
      makePaiement(6, { bien_titre: 'Duplex Ampefiloha', locataire_nom: 'Feno Rajaona', statut: 'PAYE', reference: 'PAY-006' }),
    ]
    vi.mocked(api.getPaiements).mockResolvedValue(paiements)

    render(<AgentPaiementsPage />)

    const historySection = screen.getByText('Historique & tous les paiements').closest('section') as HTMLElement
    expect(historySection).not.toBeNull()

    await waitFor(() => {
      expect(within(historySection).getByText('Villa Ivandry')).toBeDefined()
    })

    // Sélectionner "Tous les statuts" pour afficher les 6 paiements (2 pages dans PaiementList)
    fireEvent.change(within(historySection).getByLabelText('Filtrer par statut'), { target: { value: '' } })
    expect(within(historySection).getByText('6 paiements')).toBeDefined()
    expect(within(historySection).getByText('Page 1 sur 2')).toBeDefined()

    // Aller à la page 2 du tableau Historique des paiements
    fireEvent.click(within(historySection).getByRole('button', { name: /page suivante/i }))
    expect(within(historySection).getByText('Duplex Ampefiloha')).toBeDefined()
    expect(within(historySection).queryByText('Villa Ivandry')).toBeNull()

    // Rechercher par référence depuis la page 2 -> revient automatiquement page 1 et affiche le résultat
    const searchInput = within(historySection).getByLabelText('Rechercher un paiement')
    fireEvent.change(searchInput, { target: { value: 'ORG-002' } })

    expect(within(historySection).getByText('1 paiement')).toBeDefined()
    expect(within(historySection).getByText('Studio Analakely')).toBeDefined()
    expect(within(historySection).queryByText('Villa Ivandry')).toBeNull()

    // Effacer la recherche via le bouton dédié
    fireEvent.click(within(historySection).getByRole('button', { name: 'Effacer la recherche' }))
    expect(within(historySection).getByText('6 paiements')).toBeDefined()

    // Rechercher par bien sur un statut PAYE
    fireEvent.change(searchInput, { target: { value: 'Ampefiloha' } })
    expect(within(historySection).getByText('1 paiement')).toBeDefined()
    expect(within(historySection).getByText('Duplex Ampefiloha')).toBeDefined()
  })
})
