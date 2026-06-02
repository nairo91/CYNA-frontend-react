import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('react-i18next', () => ({
  useTranslation: (namespace) => ({
    i18n: { resolvedLanguage: 'fr' },
    t: (key, options) => translate(namespace, key, options),
  }),
}))

vi.mock('../../context/AuthContext', () => ({
  useAuth: vi.fn(),
}))

vi.mock('../../api/orderApi', () => ({
  getOrder: vi.fn(),
}))

vi.mock('../../lib/invoicePdf', () => ({
  downloadInvoicePdf: vi.fn(),
}))

import { useAuth } from '../../context/AuthContext'
import { getOrder } from '../../api/orderApi'
import { downloadInvoicePdf } from '../../lib/invoicePdf'
import { AboutPage } from '../AboutPage'
import { CGUPage } from '../CGUPage'
import { LegalPage } from '../LegalPage'
import { NotFoundPage } from '../NotFoundPage'
import { PrivateAreaPage } from '../PrivateAreaPage'
import { OrderConfirmationPage } from '../OrderConfirmationPage'

const translations = {
  legal: {
    notFound: {
      eyebrow: 'Page introuvable',
      title: "Cette page n'existe pas.",
      copy: "Revenez a l'accueil.",
      cta: "Retour a l'accueil",
    },
    about: {
      eyebrow: 'A propos',
      title: 'CYNA-IT',
      copy: 'Presentation CYNA',
      missionEyebrow: 'Mission',
      missionTitle: 'Notre mission',
      missionParagraphs: ['Mission claire'],
      stats: [{ value: '+180', label: 'Clients' }],
      valuesEyebrow: 'Valeurs',
      valuesTitle: 'Nos valeurs',
      values: [{ title: 'Clarte', copy: 'Simple et lisible' }],
      ctaEyebrow: 'Contact',
      ctaTitle: 'Discutons',
      ctaCopy: 'Contactez CYNA',
      ctaPrimary: 'Nous contacter',
      ctaSecondary: 'Voir nos solutions',
    },
    legal: {
      eyebrow: 'Mentions legales',
      title: 'Mentions legales',
      copy: 'Informations legales',
      lastUpdate: 'Derniere mise a jour',
      tocTitle: 'Sommaire',
      sections: [
        { title: 'Editeur du site', items: [{ label: 'Raison sociale', value: 'CYNA-IT SAS' }] },
        { title: 'Cookies', paragraphs: ['Cookies strictement necessaires'] },
      ],
    },
    cgu: {
      eyebrow: 'Conditions generales',
      title: 'CGU',
      copy: 'Conditions CYNA',
      lastUpdate: 'Derniere mise a jour',
      tocTitle: 'Sommaire',
      articles: [
        { number: 'Article 1', title: 'Objet', paragraphs: ['Cadre contractuel'] },
        { number: 'Article 2', title: 'Acces', paragraphs: ['Acces au site'] },
      ],
    },
  },
  account: {
    privateArea: {
      eyebrow: 'Espace client',
      title: 'Bienvenue dans votre espace CYNA',
      copy: 'Connexion prise en compte.',
      cta: "Retour a l'accueil",
      identityTitle: 'Vos informations',
      identityFirstname: 'Prenom',
      identityLastname: 'Nom',
      identityEmail: 'E-mail',
      identityRoles: 'Roles',
      identityVerified: 'E-mail verifie',
      identityVerifiedYes: 'Oui',
      identityVerifiedNo: 'Non',
      logoutLabel: 'Se deconnecter',
    },
  },
  checkout: {
    orderConfirmation: {
      loading: 'Chargement commande',
      errorTitle: 'Commande introuvable',
      errorCopy: 'Impossible de charger la commande',
      backToAccount: 'Retour espace client',
      eyebrow: 'Commande confirmee',
      title: 'Merci pour votre commande',
      copy: 'Commande {{ref}} confirmee',
      reference: 'Reference',
      total: 'Total',
      status: 'Statut',
      continue: 'Continuer',
      downloadInvoice: 'Telecharger la facture',
      downloadInvoiceError: 'Erreur facture',
    },
    invoice: { title: 'Facture' },
  },
}

function translate(namespace, key, options = {}) {
  const value = key.split('.').reduce((current, part) => current?.[part], translations[namespace])
  if (typeof value === 'string' && options.ref) {
    return value.replace('{{ref}}', options.ref)
  }
  return value ?? key
}

function renderPage(ui, route = '/') {
  return render(<MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>)
}

describe('static and account pages', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders legal, CGU, about and not found content', () => {
    renderPage(<AboutPage />)
    expect(screen.getByRole('heading', { name: 'CYNA-IT' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Nous contacter' })).toHaveAttribute('href', '/contact')

    renderPage(<LegalPage />)
    expect(screen.getByRole('heading', { name: 'Mentions legales' })).toBeInTheDocument()
    expect(screen.getByText('CYNA-IT SAS')).toBeInTheDocument()

    renderPage(<CGUPage />)
    expect(screen.getByRole('heading', { name: 'CGU' })).toBeInTheDocument()
    expect(screen.getAllByText('Article 1')).toHaveLength(2)

    renderPage(<NotFoundPage />)
    expect(screen.getByRole('heading', { name: "Cette page n'existe pas." })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: "Retour a l'accueil" })).toHaveAttribute('href', '/')
  })

  it('renders private area identity and logs out', () => {
    const logout = vi.fn()
    useAuth.mockReturnValue({
      user: {
        firstname: 'Julia',
        lastname: 'Test',
        email: 'julia@example.test',
        roles: ['ROLE_USER'],
        isVerified: true,
      },
      logout,
    })

    renderPage(<PrivateAreaPage />)

    expect(screen.getByRole('heading', { name: 'Bienvenue dans votre espace CYNA, Julia' })).toBeInTheDocument()
    expect(screen.getByText('julia@example.test')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Se deconnecter' }))
    expect(logout).toHaveBeenCalledTimes(1)
  })
})

describe('order confirmation page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders loading then an order and downloads invoice', async () => {
    getOrder.mockResolvedValueOnce({
      id: 12,
      reference: 'CMD-12',
      totalPrice: '198.00',
      status: 'paid',
    })

    renderPage(<OrderConfirmationPage />, '/orders/12')

    expect(screen.getByText('Chargement commande')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Merci pour votre commande' })).toBeInTheDocument()
    expect(screen.getByText('CMD-12')).toBeInTheDocument()
    expect(screen.getByText('198,00 €')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Telecharger la facture' }))
    expect(downloadInvoicePdf).toHaveBeenCalledTimes(1)
  })

  it('renders an error state when order loading fails', async () => {
    getOrder.mockRejectedValueOnce(new Error('missing'))

    renderPage(<OrderConfirmationPage />, '/orders/999')

    expect(await screen.findByRole('heading', { name: 'Commande introuvable' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Retour espace client' })).toHaveAttribute('href', '/espace-client')
  })
}
)
