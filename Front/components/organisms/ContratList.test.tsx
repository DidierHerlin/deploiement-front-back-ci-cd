import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { ContratList } from './ContratList'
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
