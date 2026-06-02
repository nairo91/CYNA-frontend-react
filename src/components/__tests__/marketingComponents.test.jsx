import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('react-i18next', () => ({
  useTranslation: (namespace) => ({
    i18n: { resolvedLanguage: 'fr' },
    t: (key, options) => translate(namespace, key, options),
  }),
}))

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { firstname: 'Julia' } }),
}))

vi.mock('../Navbar', () => ({
  Navbar: () => <nav aria-label="mock navbar">Navbar</nav>,
}))

vi.mock('../Chatbot', () => ({
  Chatbot: ({ currentUser }) => <div data-testid="chatbot">{currentUser?.firstname}</div>,
}))

import { AppShell } from '../AppShell'
import { CategoriesGrid } from '../CategoriesGrid'
import { Footer } from '../Footer'
import { Hero } from '../Hero'
import { TopProducts } from '../TopProducts'

const translations = {
  common: {
    nav: { skipLink: 'Aller au contenu principal' },
    footer: {
      title: 'CYNA',
      brandHome: 'CYNA accueil',
      copy: 'Solutions cyber',
      solutionsTitle: 'Solutions',
      companyTitle: 'Societe',
      legalTitle: 'Legal',
      followAriaLabel: 'Reseaux sociaux',
      links: {
        allProducts: 'Tous les produits',
        categories: 'Categories',
        about: 'A propos',
        contact: 'Contact',
        legalNotice: 'Mentions legales',
        cgu: 'CGU',
      },
      socialLinks: [{ label: 'LinkedIn', href: 'https://linkedin.example', external: true }],
      contactInfo: {
        email: 'contact@example.test',
        phone: '01 00 00 00 00',
        phoneTel: '+33100000000',
        address: 'Paris',
      },
      trust: {
        gdpr: 'RGPD',
        pci: 'PCI',
        hosting: 'France',
      },
      copyright: 'CYNA {{year}}',
    },
  },
  home: {
    intro: {
      eyebrow: 'Intro',
      title: 'Protection CYNA',
      copy: 'Cyber claire',
      pointsAriaLabel: 'Points cles',
      points: [
        { title: 'Choisir', copy: 'Comparer' },
        { title: 'Structurer', copy: 'Prioriser' },
        { title: 'Avancer', copy: 'Progresser' },
      ],
    },
    categories: {
      eyebrow: 'Catalogue',
      title: 'Categories',
      copy: 'Familles',
      meta: 'Voir toutes les categories',
      error: 'Erreur categories',
      fallbackDescription: 'Description categorie',
      chip: 'Voir',
    },
    products: {
      eyebrow: 'Selection',
      title: 'Top Produits',
      copy: 'Produits visibles',
      meta: 'Voir tous les produits',
      error: 'Erreur produits',
      fallbackPrice: 'Sur devis',
      fallbackCategory: 'Selection CYNA',
      status: 'Mis en avant',
    },
  },
}

function translate(namespace, key, options = {}) {
  const value = key.split('.').reduce((current, part) => current?.[part], translations[namespace])
  if (typeof value === 'string' && options.year) {
    return value.replace('{{year}}', String(options.year))
  }
  return value ?? key
}

function renderWithRouter(ui) {
  return render(<MemoryRouter>{ui}</MemoryRouter>)
}

describe('marketing components', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders app shell structure and forwards current user to chatbot', () => {
    renderWithRouter(<AppShell><p>Page content</p></AppShell>)

    expect(screen.getByText('Aller au contenu principal')).toHaveAttribute('href', '#main-content')
    expect(screen.getByRole('navigation', { name: 'mock navbar' })).toBeInTheDocument()
    expect(screen.getByText('Page content')).toBeInTheDocument()
    expect(screen.getByTestId('chatbot')).toHaveTextContent('Julia')
  })

  it('renders hero points and footer links', () => {
    renderWithRouter(<><Hero /><Footer /></>)

    expect(screen.getByRole('heading', { name: 'Protection CYNA' })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Points cles' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Tous les produits/ })).toHaveAttribute('href', '/products')
    expect(screen.getByRole('link', { name: /contact@example.test/ })).toHaveAttribute('href', 'mailto:contact@example.test')
  })

  it('renders category cards and loading state', () => {
    const categories = [{ id: 1, name: 'SOC', image: '/soc.png' }]
    const { rerender } = renderWithRouter(<CategoriesGrid categories={categories} />)

    expect(screen.getByRole('heading', { name: 'Categories' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /SOC/ })).toHaveAttribute('href', '/products?category=1')

    rerender(<MemoryRouter><CategoriesGrid categories={[]} isLoading /></MemoryRouter>)
    expect(screen.getByRole('status', { name: 'Chargement en cours' })).toBeInTheDocument()
  })

  it('renders product cards, fallback price and error state', () => {
    const products = [
      { id: 2, name: 'XDR', description: 'Detection', price: '120', category: { name: 'Endpoint' } },
      { id: 3, name: 'Audit', description: 'Conseil', price: null },
    ]
    const { rerender } = renderWithRouter(<TopProducts products={products} />)

    expect(screen.getByRole('heading', { name: 'Top Produits' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /XDR/ })).toHaveAttribute('href', '/products/2')
    expect(screen.getByText('120,00 €')).toBeInTheDocument()
    expect(screen.getByText('Sur devis')).toBeInTheDocument()

    rerender(<MemoryRouter><TopProducts products={[]} error /></MemoryRouter>)
    expect(screen.getByRole('alert')).toHaveTextContent('Erreur produits')
  })
})
