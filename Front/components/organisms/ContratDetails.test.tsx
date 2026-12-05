import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ContratDetails } from './ContratDetails'
import { LanguageProvider } from '@/lib/i18n'
import { Contrat } from '@/lib/api'

const makeContrat = (overrides: Partial<Contrat> = {}): Contrat => ({
  id: 12,
  bien: 101,
  bien_titre: 'Villa Moderne Ivandry',
  bien_type: 'MAISON',
  locataire: 55,
  locataire_nom: 'Rakoto',
  locataire_prenoms: 'Jean',
  type_contrat: 'LOCATION',
  type_paiement_achat: null,
  date_debut: '2026-03-01',
  date_fin: '2027-03-01',
  date_paiement: null,
  loyer: '1200000.00',
  depot_garantie: '2400000.00',
  prix: null,
  statut: 'ACTIF',
  document_pdf: null,
  date_creation: '2026-02-15',
  ...overrides,
})

const renderModal = (contrat: Contrat, onClose = vi.fn()) =>
  render(
    <LanguageProvider>
      <ContratDetails contrat={contrat} onClose={onClose} />
    </LanguageProvider>
  )

describe('ContratDetails', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('immoconnect_lang', 'fr')
  })

  it('affiche les 4 sections avec des dimensions élargies, espacements aérés et classes responsive', () => {
    const onClose = vi.fn()
    renderModal(makeContrat(), onClose)

    const dialog = screen.getByRole('dialog')
    expect(dialog.className).toContain('max-w-[680px]')
    expect(dialog.className).toContain('max-h-[92vh]')
    expect(dialog.className).toContain('min-h-[min(560px,90vh)]')
    expect(dialog.className).toContain('w-full')
    expect(dialog.className).toContain('overflow-hidden')
    // Évite les surcharges CSS globales (.modal / .profile-modal / .profile-fields)
    expect(dialog.className).not.toContain('profile-modal')
    expect(dialog.querySelector('.profile-fields')).toBeNull()

    // Vérifie les 4 rubriques
    expect(screen.getByText('Informations contractuelles')).toBeDefined()
    expect(screen.getByText('Bien concerné')).toBeDefined()
    expect(screen.getByText('Informations financières')).toBeDefined()
    expect(screen.getByText('Parties concernées')).toBeDefined()

    // Bouton de fermeture (X) positionné en haut à droite
    const closeButtons = screen.getAllByRole('button', { name: /Fermer/i })
    const iconCloseBtn = closeButtons.find(btn => btn.className.includes('absolute'))
    expect(iconCloseBtn).toBeDefined()
    expect(iconCloseBtn!.className).toContain('top-5')
    expect(iconCloseBtn!.className).toContain('right-5')

    // Boutons d'action du pied de modal proportionnés
    const downloadBtn = screen.getByRole('button', { name: /Télécharger le contrat de bail/i })
    const footerCloseBtn = closeButtons.find(btn => !btn.className.includes('absolute'))
    expect(downloadBtn.className).toContain('text-sm')
    expect(downloadBtn.className).toContain('py-2.5')
    expect(footerCloseBtn).toBeDefined()
    expect(footerCloseBtn!.className).toContain('text-sm')
    expect(footerCloseBtn!.className).toContain('py-2.5')

    fireEvent.click(footerCloseBtn!)
    expect(onClose).toHaveBeenCalledTimes(1)

    fireEvent.click(iconCloseBtn!)
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('affiche correctement un contrat de type ACHAT sans débordement', () => {
    renderModal(
      makeContrat({
        id: 24,
        type_contrat: 'ACHAT',
        loyer: null,
        depot_garantie: null,
        prix: '250000000.00',
        date_fin: null,
        statut: 'VENDU',
      })
    )

    expect(screen.getByText(/Détails du contrat #24/i)).toBeDefined()
    expect(screen.getByText('Prix de vente')).toBeDefined()
    expect(screen.getByText(/250\s*000\s*000 Ar/)).toBeDefined()
    expect(screen.getByText('Vendu')).toBeDefined()
  })

  it('traduit tous les libellés du modal en anglais lorsque la langue est EN', () => {
    localStorage.setItem('immoconnect_lang', 'en')

    renderModal(
      makeContrat({
        id: 24,
        bien_type: 'APPARTEMENT',
        type_contrat: 'ACHAT',
        loyer: null,
        depot_garantie: null,
        prix: '250000000.00',
        date_fin: null,
        statut: 'VENDU',
      })
    )

    expect(screen.getByText(/Contract details #24/i)).toBeDefined()
    expect(screen.getByText('Purchase date')).toBeDefined()
    expect(screen.getByText('Apartment')).toBeDefined()
    expect(screen.getByText('Per property file')).toBeDefined()
    expect(screen.getByText('Sale price')).toBeDefined()
    expect(screen.getByText('Sold')).toBeDefined()
    expect(screen.getByRole('button', { name: /Download property sale contract \(PDF\) #24/i })).toBeDefined()
    expect(screen.getAllByRole('button', { name: /Close/i }).length).toBe(2)
  })
})
