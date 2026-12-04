import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import AjouterContratPage from './page'
import * as api from '@/lib/api'

const pushMock = vi.fn()
const refreshMock = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: pushMock,
    refresh: refreshMock,
    back: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof api>()
  return {
    ...actual,
    getBiensDisponibles: vi.fn(),
    getLocataires: vi.fn(),
    creerContrat: vi.fn(),
  }
})

describe('Agent AjouterContratPage (/agent/contrats/ajouter)', () => {
  const mockBiens: api.BienListItem[] = [
    {
      id: 1,
      titre: 'Maison à louer à Betsinjaky',
      type: 'MAISON',
      mode_transaction: 'LOCATION',
      adresse: 'Betsinjaky',
      loyer_mensuel: '270000',
      prix: null,
      statut: 'DISPONIBLE',
    },
    {
      id: 2,
      titre: 'Villa Ivandry',
      type: 'MAISON',
      mode_transaction: 'VENTE',
      adresse: 'Ivandry',
      loyer_mensuel: null,
      prix: '120000000',
      statut: 'DISPONIBLE',
    },
  ]

  const mockLocataires: api.Locataire[] = [
    {
      id: 10,
      user: {
        id: 100,
        nom: 'Rakoto',
        prenoms: 'Jean',
        email: 'jean.rakoto@example.com',
      },
    },
  ]

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(api.getBiensDisponibles).mockResolvedValue(mockBiens)
    vi.mocked(api.getLocataires).mockResolvedValue(mockLocataires)
  })

  it('pré-remplit automatiquement type, loyer, dépôt et date du jour, puis redirige vers /agent/contrats après création', async () => {
    vi.mocked(api.creerContrat).mockResolvedValue({ id: 99 } as any)

    render(<AjouterContratPage />)

    await waitFor(() => {
      expect(screen.getByLabelText(/Bien immobilier/i)).toBeDefined()
    })

    // En-tête et lien de retour
    expect(screen.getByText('Nouveau contrat')).toBeDefined()
    expect(screen.getByText(/Renseignez les informations du bail ou de la vente/i)).toBeDefined()
    expect(screen.getByRole('link', { name: /Retour aux contrats/i }).getAttribute('href')).toBe('/agent/contrats')

    // Vérifie le format d'option et le pré-remplissage LOCATION
    expect(screen.getByText('Maison à louer à Betsinjaky - Betsinjaky (LOCATION)')).toBeDefined()
    expect(screen.getByText('Rakoto Jean (jean.rakoto@example.com)')).toBeDefined()
    expect((screen.getByLabelText(/Type de contrat/i) as HTMLInputElement).value).toBe('LOCATION')
    expect((screen.getByLabelText(/Loyer mensuel/i) as HTMLInputElement).value).toBe('270000')
    expect((screen.getByLabelText(/Dépôt de garantie/i) as HTMLInputElement).value).toBe('540000')
    expect((screen.getByLabelText(/Date de début/i) as HTMLInputElement).value).toMatch(/^\d{4}-\d{2}-\d{2}$/)

    // Bascule vers un bien en VENTE -> met à jour le type et le prix automatiquement
    fireEvent.change(screen.getByLabelText(/Bien immobilier/i), { target: { value: '2' } })
    expect((screen.getByLabelText(/Type de contrat/i) as HTMLInputElement).value).toBe('VENTE')
    expect((screen.getByLabelText(/Prix de vente/i) as HTMLInputElement).value).toBe('120000000')
    expect(screen.queryByLabelText(/Dépôt de garantie/i)).toBeNull()
    expect(screen.queryByLabelText(/Date de fin/i)).toBeNull()

    // Re-bascule vers LOCATION et soumet
    fireEvent.change(screen.getByLabelText(/Bien immobilier/i), { target: { value: '1' } })
    fireEvent.click(screen.getByRole('button', { name: /Enregistrer/i }))

    await waitFor(() => {
      expect(api.creerContrat).toHaveBeenCalledTimes(1)
    })

    expect(api.creerContrat).toHaveBeenCalledWith(
      expect.objectContaining({
        bien: 1,
        locataire: 10,
        type_contrat: 'LOCATION',
        loyer: '270000',
        depot_garantie: '540000',
      })
    )
    expect(pushMock).toHaveBeenCalledWith('/agent/contrats')
    expect(refreshMock).toHaveBeenCalled()
  })

  it('affiche un bandeau d alerte rouge clair en haut du formulaire lors d une erreur de validation API', async () => {
    vi.mocked(api.creerContrat).mockRejectedValue(
      new Error('Erreur API (400) sur /contrats/ : {"bien":["Le bien n\'est pas disponible."]}')
    )

    render(<AjouterContratPage />)

    await waitFor(() => {
      expect(screen.getByLabelText(/Bien immobilier/i)).toBeDefined()
    })

    fireEvent.click(screen.getByRole('button', { name: /Enregistrer/i }))

    const alertBanner = await screen.findByRole('alert')
    expect(alertBanner.className).toContain('bg-rose-50')
    expect(alertBanner.textContent).toContain("Le bien n'est pas disponible.")
    expect(pushMock).not.toHaveBeenCalled()
  })
})
