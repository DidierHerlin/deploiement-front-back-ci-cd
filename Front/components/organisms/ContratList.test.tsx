import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ContratList } from './ContratList'
import { LanguageProvider } from '@/lib/i18n'
import { Contrat } from '@/lib/api'

const makeContrat = (id: number, overrides: Partial<Contrat> = {}): Contrat => ({
  id,
  bien: 100 + id,
  bien_titre: `Bien ${id}`,
  bien_type: 'APPARTEMENT',
  locataire: 200 + id,
  locataire_nom: `Nom${id}`,
  locataire_prenoms: `Prenom${id}`,
  type_contrat: 'LOCATION',
  type_paiement_achat: null,
  date_debut: '2026-01-15',
  date_fin: '2027-01-15',
  date_paiement: null,
  loyer: `${400000 + id * 10000}.00`,
  depot_garantie: '800000.00',
  prix: null,
  statut: 'ACTIF',
  document_pdf: null,
  date_creation: '2026-01-10',
  ...overrides,
})

describe('ContratList', () => {
  it('pagine les contrats à raison de 5 par page et permet de naviguer entre les pages', () => {
    const contrats = Array.from({ length: 7 }, (_, i) => makeContrat(i + 1))

    render(<ContratList contrats={contrats} onViewDetails={vi.fn()} showDownload={false} showHeader={false} />)

    expect(screen.getByText('Bien 1')).toBeDefined()
    expect(screen.getByText('Bien 5')).toBeDefined()
    expect(screen.queryByText('Bien 6')).toBeNull()
    expect(screen.getByText('Page 1 sur 2')).toBeDefined()

    fireEvent.click(screen.getByRole('button', { name: /page suivante/i }))

    expect(screen.queryByText('Bien 1')).toBeNull()
    expect(screen.getByText('Bien 6')).toBeDefined()
    expect(screen.getByText('Bien 7')).toBeDefined()
    expect(screen.getByText('Page 2 sur 2')).toBeDefined()

    fireEvent.click(screen.getByRole('button', { name: /page précédente/i }))
    expect(screen.getByText('Bien 1')).toBeDefined()
    expect(screen.getByText('Page 1 sur 2')).toBeDefined()
  })

  it('revient à la page 1 lorsque la liste de contrats change (ex: après filtrage)', () => {
    const allContrats = Array.from({ length: 7 }, (_, i) => makeContrat(i + 1))
    const filteredContrats = [allContrats[0], allContrats[1]]

    const { rerender } = render(
      <ContratList contrats={allContrats} onViewDetails={vi.fn()} showDownload={false} showHeader={false} />
    )

    fireEvent.click(screen.getByRole('button', { name: /page suivante/i }))
    expect(screen.getByText('Bien 6')).toBeDefined()

    rerender(
      <ContratList contrats={filteredContrats} onViewDetails={vi.fn()} showDownload={false} showHeader={false} />
    )

    expect(screen.getByText('Bien 1')).toBeDefined()
    expect(screen.getByText('Bien 2')).toBeDefined()
    expect(screen.queryByText(/Page \d+ sur \d+/)).toBeNull()
  })

  it('masque le bouton de téléchargement dans la colonne Actions quand showDownload est false mais le garde par défaut', () => {
    const contrats = [makeContrat(1)]

    const { rerender } = render(
      <ContratList contrats={contrats} onViewDetails={vi.fn()} showDownload={false} showHeader={false} />
    )

    expect(screen.getByRole('button', { name: /voir/i })).toBeDefined()
    expect(screen.queryByRole('button', { name: /télécharger/i })).toBeNull()

    rerender(<ContratList contrats={contrats} onViewDetails={vi.fn()} />)
    expect(screen.getByRole('button', { name: /télécharger/i })).toBeDefined()
  })

  it('affiche correctement le statut du contrat et le prix pour un contrat d achat', () => {
    const contrats = [
      makeContrat(1, { statut: 'RESILIE' }),
      makeContrat(2, { type_contrat: 'ACHAT', loyer: null, prix: '150000000', statut: 'VENDU' }),
    ]

    render(<ContratList contrats={contrats} onViewDetails={vi.fn()} showDownload={false} showHeader={false} />)

    expect(screen.getByText('Résilié')).toBeDefined()
    expect(screen.getByText('Vendu')).toBeDefined()
    expect(screen.getByText(/150\s*000\s*000 Ar/)).toBeDefined()
  })
})

describe('ContratList i18n (EN)', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('immoconnect_lang', 'en')
  })

  it('traduit intégralement les en-têtes, types de bien, statuts, actions et pagination en anglais', () => {
    const contrats = [
      makeContrat(1, { bien_type: 'APPARTEMENT', statut: 'ACTIF' }),
      makeContrat(2, { bien_type: 'MAISON', statut: 'RESILIE' }),
      makeContrat(3, { bien_type: 'STUDIO', statut: 'EXPIRE' }),
      makeContrat(4, { bien_type: 'VILLA', statut: 'EN_ATTENTE' }),
      makeContrat(5, { bien_type: 'TERRAIN', statut: 'TERMINE' }),
      makeContrat(6, { bien_type: 'BUREAU', statut: 'ACTIF' }),
    ]

    render(
      <LanguageProvider>
        <ContratList contrats={contrats} onViewDetails={vi.fn()} />
      </LanguageProvider>
    )

    // Card header
    expect(screen.getByText('My rental agreements')).toBeDefined()
    expect(screen.getByText('List of all your contracts and leases')).toBeDefined()

    // Uppercase column headers
    expect(screen.getByText('ASSOCIATED PROPERTY')).toBeDefined()
    expect(screen.getByText('CONTRACT TYPE')).toBeDefined()
    expect(screen.getByText('START DATE')).toBeDefined()
    expect(screen.getByText('MONTHLY RENT')).toBeDefined()
    expect(screen.getByText('STATUS')).toBeDefined()
    expect(screen.getByText('ACTIONS')).toBeDefined()

    // Property types & statuses (page 1)
    expect(screen.getByText('APARTMENT')).toBeDefined()
    expect(screen.getByText('HOUSE')).toBeDefined()
    expect(screen.getByText('STUDIO')).toBeDefined()
    expect(screen.getByText('VILLA')).toBeDefined()
    expect(screen.getByText('LAND')).toBeDefined()

    expect(screen.getByText('Active')).toBeDefined()
    expect(screen.getByText('Terminated')).toBeDefined()
    expect(screen.getByText('Expired')).toBeDefined()
    expect(screen.getByText('Pending')).toBeDefined()
    expect(screen.getByText('Ended')).toBeDefined()

    // Actions & tooltips
    expect(screen.getAllByRole('button', { name: 'View' }).length).toBe(5)
    expect(
      screen.getByRole('button', { name: 'Download lease contract (PDF) #1' })
    ).toBeDefined()

    // Pagination EN + page 2 check (OFFICE)
    expect(screen.getByText('Page 1 of 2')).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
    expect(screen.getByText('Page 2 of 2')).toBeDefined()
    expect(screen.getByText('OFFICE')).toBeDefined()
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDefined()
  })
})
