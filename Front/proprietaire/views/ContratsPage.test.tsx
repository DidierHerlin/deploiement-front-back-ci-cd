import { render, screen, waitFor, fireEvent, within } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ContratsPage } from './ContratsPage'
import { LanguageProvider } from '@/lib/i18n'
import * as api from '@/lib/api'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof api>()
  return {
    ...actual,
    getContrats: vi.fn(),
    getContrat: vi.fn(),
  }
})

const makeContrat = (id: number, overrides: Partial<api.Contrat> = {}): api.Contrat => ({
  id,
  bien: 100 + id,
  bien_titre: `Villa Horizon ${id}`,
  bien_type: 'MAISON',
  locataire: 200 + id,
  locataire_nom: `Rakoto${id}`,
  locataire_prenoms: `Jean${id}`,
  type_contrat: 'LOCATION',
  type_paiement_achat: null,
  date_debut: '2026-02-01',
  date_fin: '2027-02-01',
  date_paiement: null,
  loyer: '600000.00',
  depot_garantie: '1200000.00',
  prix: null,
  statut: 'ACTIF',
  document_pdf: null,
  date_creation: '2026-01-20',
  ...overrides,
})

const renderPage = () =>
  render(
    <LanguageProvider>
      <ContratsPage />
    </LanguageProvider>
  )

describe('Proprietaire ContratsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    localStorage.setItem('immoconnect_lang', 'fr')
  })

  it('affiche la pagination sur le tableau des contrats et supprime l icône de téléchargement dans Actions', async () => {
    const mockContrats = Array.from({ length: 7 }, (_, i) => makeContrat(i + 1))
    vi.mocked(api.getContrats).mockResolvedValue(mockContrats)

    renderPage()

    await waitFor(() => {
      expect(screen.getByText('Villa Horizon 1')).toBeDefined()
    })

    // Page 1 sur 2 affichée (5 éléments par page)
    expect(screen.getByText('Villa Horizon 5')).toBeDefined()
    expect(screen.queryByText('Villa Horizon 6')).toBeNull()
    expect(screen.getByText('Page 1 sur 2')).toBeDefined()

    // Aucune icône de téléchargement dans le tableau (colonne Action)
    const table = screen.getByRole('table')
    expect(within(table).queryByRole('button', { name: /télécharger/i })).toBeNull()
    expect(within(table).getAllByRole('button', { name: /voir/i })).toHaveLength(5)

    // Navigation vers la page 2
    fireEvent.click(screen.getByRole('button', { name: /page suivante/i }))
    expect(screen.getByText('Villa Horizon 6')).toBeDefined()
    expect(screen.getByText('Villa Horizon 7')).toBeDefined()
    expect(screen.getByText('Page 2 sur 2')).toBeDefined()

    // Ouvrir les détails depuis la page 2 conserve la page 2
    fireEvent.click(within(table).getAllByRole('button', { name: /voir/i })[0])
    expect(screen.getByText(/Détails du contrat #6/i)).toBeDefined()
    expect(screen.getByText('Page 2 sur 2')).toBeDefined()
    expect(within(table).queryByRole('button', { name: /télécharger/i })).toBeNull()
  })

  it('permet de rechercher et filtrer les contrats par type et statut', async () => {
    const mockContrats: api.Contrat[] = [
      makeContrat(1, { bien_titre: 'Studio Ivandry', locataire_prenoms: 'Alice', locataire_nom: 'Martin', type_contrat: 'LOCATION', statut: 'ACTIF' }),
      makeContrat(2, { bien_titre: 'Terrain Ambatobe', locataire_prenoms: 'Bob', locataire_nom: 'Dupont', type_contrat: 'ACHAT', loyer: null, prix: '90000000', statut: 'VENDU' }),
      makeContrat(3, { bien_titre: 'Appartement Analakely', locataire_prenoms: 'Claire', locataire_nom: 'Rabe', type_contrat: 'LOCATION', statut: 'RESILIE' }),
    ]
    vi.mocked(api.getContrats).mockResolvedValue(mockContrats)

    renderPage()

    await waitFor(() => {
      expect(screen.getByText('Studio Ivandry')).toBeDefined()
    })

    // Recherche par nom du locataire
    const searchInput = screen.getByPlaceholderText(/Rechercher par bien, locataire/i)
    fireEvent.change(searchInput, { target: { value: 'Dupont' } })

    expect(screen.queryByText('Studio Ivandry')).toBeNull()
    expect(screen.getByText('Terrain Ambatobe')).toBeDefined()
    expect(screen.queryByText('Appartement Analakely')).toBeNull()

    // Réinitialiser la recherche et les filtres
    fireEvent.click(screen.getByRole('button', { name: /Réinitialiser/i }))
    expect(screen.getByText('Studio Ivandry')).toBeDefined()
    expect(screen.getByText('Terrain Ambatobe')).toBeDefined()
    expect(screen.getByText('Appartement Analakely')).toBeDefined()

    // Filtrer par type LOCATION
    const typeSelect = screen.getByLabelText(/Tous les types/i)
    fireEvent.change(typeSelect, { target: { value: 'LOCATION' } })
    expect(screen.getByText('Studio Ivandry')).toBeDefined()
    expect(screen.queryByText('Terrain Ambatobe')).toBeNull()
    expect(screen.getByText('Appartement Analakely')).toBeDefined()

    // Filtrer aussi par statut RESILIE
    const statutSelect = screen.getByLabelText(/Tous les statuts/i)
    fireEvent.change(statutSelect, { target: { value: 'RESILIE' } })
    expect(screen.queryByText('Studio Ivandry')).toBeNull()
    expect(screen.getByText('Appartement Analakely')).toBeDefined()

    // Combinaison sans résultat
    fireEvent.change(searchInput, { target: { value: 'Inexistant' } })
    expect(screen.getByText('Aucun contrat ne correspond à vos critères.')).toBeDefined()
  })
})
