import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, beforeEach } from 'vitest'
import { ThemeToggle } from './ThemeToggle'
import { LanguageProvider } from '@/lib/i18n'

describe('ThemeToggle i18n', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('affiche les libellés de thème traduits en anglais lorsque la langue est EN', async () => {
    localStorage.setItem('immoconnect_lang', 'en')

    render(
      <LanguageProvider>
        <ThemeToggle />
      </LanguageProvider>
    )

    const toggleButton = await screen.findByRole('button', {
      name: 'Display mode (Theme)',
    })
    expect(toggleButton).toBeDefined()
    expect(screen.getByText('System')).toBeDefined()

    fireEvent.click(toggleButton)
    expect(screen.getByText('Light (Normal)')).toBeDefined()
    expect(screen.getByText('Dark')).toBeDefined()
    expect(screen.getByText('System (Auto)')).toBeDefined()
  })

  it('conserve les libellés français lorsque la langue est FR', async () => {
    localStorage.setItem('immoconnect_lang', 'fr')

    render(
      <LanguageProvider>
        <ThemeToggle />
      </LanguageProvider>
    )

    const toggleButton = await screen.findByRole('button', {
      name: "Mode d'affichage (Thème)",
    })
    expect(toggleButton).toBeDefined()
    expect(screen.getByText('Système')).toBeDefined()
  })
})
