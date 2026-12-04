import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { FactureModal } from './FactureModal'
import { Paiement } from '@/lib/api'

const makePaiement = (overrides: Partial<Paiement> = {}): Paiement => ({
  id: 42,
  contrat: 7,
  num_echeance: 2,
  date_echeance: '2026-05-05',
  date_paiement_prevue: '2026-05-05',
  date_paiement: '2026-05-04',
  date_versement_partiel: null,
  montant_attendu: '1000000.00',
  montant: '1000000.00',
  montant_paye: '1000000.00',
  montant_restant: '0.00',
  mode_paiement: 'MVOLA',
  reference: 'MVL-2026-0042',
  statut: 'PAYE',
  est_partiel: false,
  date_creation: '2026-05-01',
  locataire_nom: 'Jean Rakoto',
  bien_titre: 'Appartement Standing Ivandry',
  loyer_contrat: '1000000.00',
  est_en_retard: false,
  message_mois: 'Mai 2026',
  part_proprietaire: 900000,
  commission_agent: 100000,
  ...overrides,
})

describe('FactureModal', () => {
  it('utilise les dimensions élargies (960px / 93vh), une zone de défilement dédiée et la compatibilité impression', () => {
    const onClose = vi.fn()
    render(<FactureModal paiement={makePaiement()} isAgent={false} onClose={onClose} />)

    const dialog = screen.getByRole('dialog')
    expect(dialog.className).toContain('max-w-[960px]')
    expect(dialog.className).toContain('max-h-[93vh]')
    expect(dialog.className).toContain('w-full')
    expect(dialog.className).toContain('print:w-full')
    expect(dialog.className).toContain('print:max-w-none')

    // En-tête fixe non imprimé
    const headerTitle = screen.getByText('Facture de Gestion')
    const modalHeader = headerTitle.closest('.shrink-0') as HTMLElement
    expect(modalHeader).not.toBeNull()
    expect(modalHeader.className).toContain('print:hidden')

    // Corps défilable verticalement sans barre horizontale
    const scrollableBody = dialog.querySelector('.overflow-y-auto') as HTMLElement
    expect(scrollableBody).not.toBeNull()
    expect(scrollableBody.className).toContain('overflow-x-hidden')
    expect(scrollableBody.className).toContain('print:overflow-visible')

    // Vérifie la présentation des sections et calculs financiers préservés
    expect(screen.getByText('Immo Gestion')).toBeDefined()
    expect(screen.getByText('Réf : MVL-2026-0042')).toBeDefined()
    expect(screen.getByText('Appartement Standing Ivandry')).toBeDefined()
    expect(screen.getByText('Mai 2026')).toBeDefined()
    expect(screen.getByText('PAYE')).toBeDefined()
    expect(screen.getByText('Loyer mensuel brut')).toBeDefined()
    expect(screen.getByText('Commission Agence (10%)')).toBeDefined()
    expect(screen.getByText('Part Propriétaire (90%)')).toBeDefined()
    expect(screen.getByText('Votre Revenu Net')).toBeDefined()
    expect(screen.getAllByText(/900\s*000 Ar/).length).toBeGreaterThanOrEqual(2)

    // Fermeture via le bouton X
    fireEvent.click(screen.getByRole('button', { name: /Fermer/i }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('affiche la commission nette pour un agent et le reste à payer pour un paiement partiel', () => {
    render(
      <FactureModal
        paiement={makePaiement({
          est_partiel: true,
          montant_restant: '250000.00',
          commission_agent: 75000,
          part_proprietaire: 675000,
        })}
        isAgent={true}
        onClose={vi.fn()}
      />
    )

    expect(screen.getByText('Votre Commission Nette')).toBeDefined()
    expect(screen.getByText('Reste à payer :')).toBeDefined()
    expect(screen.getByText(/250\s*000 Ar/)).toBeDefined()
  })
})
