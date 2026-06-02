import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../ui/button'
import { IosInstallBanner } from '../IosInstallBanner'
import { ResourceState } from '../ResourceState'
import { SectionHeading } from '../SectionHeading'

describe('common UI components', () => {
  it('renders loading, error and children states', () => {
    const { rerender } = render(
      <ResourceState isLoading skeletonCount={2}>
        <p>Loaded</p>
      </ResourceState>,
    )

    expect(screen.getByRole('status', { name: 'Chargement en cours' })).toBeInTheDocument()
    expect(document.querySelectorAll('.motion-safe\\:animate-pulse')).toHaveLength(2)

    rerender(
      <ResourceState error errorMessage="Erreur API">
        <p>Loaded</p>
      </ResourceState>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Erreur API')

    rerender(
      <ResourceState>
        <p>Loaded</p>
      </ResourceState>,
    )
    expect(screen.getByText('Loaded')).toBeInTheDocument()
  })

  it('renders section metadata and compact alignment', () => {
    render(
      <SectionHeading
        eyebrow="Catalogue"
        title="Services CYNA"
        copy="Protection continue"
        meta={<a href="/services">Tout voir</a>}
        align="compact"
      />,
    )

    expect(screen.getByText('Catalogue')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Services CYNA' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Tout voir' })).toHaveAttribute('href', '/services')
  })

  it('applies button variants and forwards click handlers', () => {
    const onClick = vi.fn()

    render(<Button variant="secondary" size="sm" onClick={onClick}>Sauver</Button>)
    const button = screen.getByRole('button', { name: 'Sauver' })

    expect(button).toHaveAttribute('data-variant', 'secondary')
    expect(button).toHaveAttribute('data-size', 'sm')
    fireEvent.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('dismisses the iOS install banner', () => {
    const onDismiss = vi.fn()

    render(<IosInstallBanner onDismiss={onDismiss} />)
    fireEvent.click(screen.getByRole('button', { name: "Masquer la banniere d'installation" }))

    expect(onDismiss).toHaveBeenCalledTimes(1)
  })
})
