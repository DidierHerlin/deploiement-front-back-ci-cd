import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import AgentContratsPage from './page'
import * as api from '@/lib/api'

const pushMock = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: pushMock,
  }),
}))

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof api>()
  return {
    ...actual,
    getContrats: vi.fn(),
  }
})

const makeContrat = (id: number, overrides: Partial<api.Contrat> = {}): api.Contrat => ({
  id,
  bien: 100 + id,
  bien_titre: `Bien Agent ${id}`,
  locataire: 200 + id,
  locataire_nom: `Nom${id}`,
  locataire_prenoms: `Prenom${id}`,
  type_contrat: 'LOCATION',
  date_debut: '2026-03-01',
  date_fin: '2027-03-01',
  loyer: '500000.00',
  depot_garantie: '1000000.00',
  prix: null,
  statut: 'ACTIF',
  date_creation: '2026-02-20',
  ...overrides,
})

describe('AgentContratsPage (/agent/contrats)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('pagine la liste des contrats à 8 éléments par page et permet de changer de page', async () => {
    const contrats = Array.from({ length: 10 }, (_, i) => makeContrat(i + 1))
    vi.mocked(api.getContrats).mockResolvedValue(contrats)

    render(<AgentContratsPage />)

    await waitFor(() => {
      expect(screen.getByText(/Bien Agent 1\b/)).toBeDefined()
    })

    // Page 1 : contrats 1 à 8 affichés, 9 et 10 masqués
    expect(screen.getByText(/Bien Agent 8\b/)).toBeDefined()
    expect(screen.queryByText(/Bien Agent 9\b/)).toBeNull()
    expect(screen.getByText('Affichage de 1 à 8 sur 10 contrats')).toBeDefined()

    // Navigation vers la page 2 via "Suivant"
    fireEvent.click(screen.getByRole('button', { name: 'Suivant' }))
    expect(screen.queryByText(/Bien Agent 1\b/)).toBeNull()
    expect(screen.getByText(/Bien Agent 9\b/)).toBeDefined()
    expect(screen.getByText(/Bien Agent 10\b/)).toBeDefined()
    expect(screen.getByText('Affichage de 9 à 10 sur 10 contrats')).toBeDefined()

    // Retour page 1 via bouton "1"
    fireEvent.click(screen.getByRole('button', { name: '1' }))
    expect(screen.getByText(/Bien Agent 1\b/)).toBeDefined()
    expect(screen.getByText('Affichage de 1 à 8 sur 10 contrats')).toBeDefined()
  })

  it('réinitialise la pagination à la page 1 lors d une recherche', async () => {
    const contrats = Array.from({ length: 10 }, (_, i) => makeContrat(i + 1))
    vi.mocked(api.getContrats).mockResolvedValue(contrats)

    render(<AgentContratsPage />)

    await waitFor(() => {
      expect(screen.getByText(/Bien Agent 1\b/)).toBeDefined()
    })

    fireEvent.click(screen.getByRole('button', { name: 'Suivant' }))
    expect(screen.getByText(/Bien Agent 9\b/)).toBeDefined()

    const searchInput = screen.getByLabelText('Rechercher un contrat')
    fireEvent.change(searchInput, { target: { value: 'Bien Agent 2' } })

    expect(screen.getByText(/Bien Agent 2\b/)).toBeDefined()
    expect(screen.queryByText(/Bien Agent 9\b/)).toBeNull()
    expect(screen.queryByText(/Affichage de/)).toBeNull()
  })
})
