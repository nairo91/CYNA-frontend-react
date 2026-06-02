import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../http', () => ({
  API_BASE_URL: 'http://api.test',
  apiDelete: vi.fn(),
  apiGet: vi.fn(),
  apiPatch: vi.fn(),
  apiPost: vi.fn(),
  setAuthTokenProvider: vi.fn(),
}))

import { apiDelete, apiGet, apiPatch, apiPost } from '../http'
import { createAddress, deleteAddress, getMyAddresses, updateAddress } from '../addressApi'
import {
  AUTH_TOKEN_STORAGE_KEY,
  clearAuthToken,
  fetchCurrentUser,
  getAuthToken,
  loginResend2fa,
  loginVerify2fa,
  loginWithPassword,
  logout,
  registerUser,
  requestPasswordReset,
  resendVerificationEmail,
  resetPassword,
  saveAuthToken,
  updateMyProfile,
  verifyEmail,
} from '../authApi'
import {
  addItemToCart,
  createCart,
  getCart,
  getStoredCartId,
  removeCartItem,
  storeCartId,
  updateCartItem,
} from '../cartApi'
import {
  getCategories,
  getFeaturedProducts,
  getHomeBundle,
  getService,
  getServices,
  searchCatalog,
} from '../catalogApi'
import { sendChatbotMessage } from '../chatbotApi'
import { createCheckoutPaymentIntent } from '../checkoutApi'
import { sendContactMessage } from '../contactApi'
import { searchAddresses } from '../geoApi'
import { sendTestMail } from '../mailApi'
import { createOrder, getMyOrders, getOrder } from '../orderApi'
import { createPaymentMethod, deletePaymentMethod, getMyPaymentMethods } from '../paymentMethodApi'

describe('frontend API modules', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.localStorage.clear()
    window.sessionStorage.clear()
    global.fetch = vi.fn()
  })

  it('normalizes JSON-LD lists for address, orders and payment methods', async () => {
    apiGet
      .mockResolvedValueOnce({ 'hydra:member': [{ id: 1 }] })
      .mockResolvedValueOnce({ member: [{ id: 2 }] })
      .mockResolvedValueOnce([{ id: 3 }])

    await expect(getMyAddresses()).resolves.toEqual([{ id: 1 }])
    await expect(getMyOrders()).resolves.toEqual([{ id: 2 }])
    await expect(getMyPaymentMethods()).resolves.toEqual([{ id: 3 }])
  })

  it('uses expected endpoints for auth lifecycle', async () => {
    await loginWithPassword({ email: 'a@b.test', password: 'secret' })
    await registerUser({ email: 'a@b.test' })
    await fetchCurrentUser()
    await updateMyProfile({ firstname: 'A' })
    await verifyEmail({ email: 'a@b.test', token: 'tok' })
    await resendVerificationEmail({ email: 'a@b.test' })
    await requestPasswordReset('a@b.test')
    await resetPassword({ token: 'tok', password: 'Password1!' })
    await loginVerify2fa({ code: '123456' })
    await loginResend2fa({ email: 'a@b.test' })

    expect(apiPost).toHaveBeenCalledWith('/api/login_check', { email: 'a@b.test', password: 'secret' }, { authenticated: false })
    expect(apiPost).toHaveBeenCalledWith('/api/users', { email: 'a@b.test' }, { authenticated: false })
    expect(apiGet).toHaveBeenCalledWith('/api/me')
    expect(apiPatch).toHaveBeenCalledWith('/api/me', { firstname: 'A' })
    expect(apiPost).toHaveBeenCalledWith('/api/verify-email', { email: 'a@b.test', token: 'tok' }, { authenticated: false })
    expect(apiPost).toHaveBeenCalledWith('/api/verify-email/resend', { email: 'a@b.test' }, { authenticated: false })
    expect(apiPost).toHaveBeenCalledWith('/api/password/forgot', { email: 'a@b.test' }, { authenticated: false })
    expect(apiPost).toHaveBeenCalledWith('/api/password/reset', { token: 'tok', password: 'Password1!' }, { authenticated: false })
    expect(apiPost).toHaveBeenCalledWith('/api/login/2fa-verify', { code: '123456' }, { authenticated: false })
    expect(apiPost).toHaveBeenCalledWith('/api/login/2fa-resend', { email: 'a@b.test' }, { authenticated: false })
  })

  it('stores auth and cart tokens in the right browser storage', () => {
    saveAuthToken('persistent-token')
    expect(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBe('persistent-token')
    expect(getAuthToken()).toBe('persistent-token')

    saveAuthToken('session-token', false)
    expect(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBeNull()
    expect(window.sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBe('session-token')

    logout()
    expect(getAuthToken()).toBeNull()

    storeCartId(42)
    expect(getStoredCartId()).toBe(42)
    storeCartId(null)
    expect(getStoredCartId()).toBeNull()
  })

  it('uses JSON-LD IRIs for cart item mutations', async () => {
    await createCart()
    await getCart(7)
    await addItemToCart({ cartId: 7, productId: 9, quantity: 2, durationMonths: 12 })
    await updateCartItem(5, { quantity: 3 })
    await removeCartItem(5)

    expect(apiPost).toHaveBeenCalledWith('/api/carts', {}, { authenticated: true, contentType: 'application/ld+json' })
    expect(apiGet).toHaveBeenCalledWith('/api/carts/7')
    expect(apiPost).toHaveBeenCalledWith('/api/cart_items', {
      cart: '/api/carts/7',
      saasService: '/api/saas_services/9',
      quantity: 2,
      durationMonths: 12,
    }, { contentType: 'application/ld+json' })
    expect(apiPatch).toHaveBeenCalledWith('/api/cart_items/5', { quantity: 3 })
    expect(apiDelete).toHaveBeenCalledWith('/api/cart_items/5')
  })

  it('builds catalog queries and feature products from the home bundle', async () => {
    apiGet.mockResolvedValueOnce({ topProducts: [{ id: 1 }, { id: 2 }, { id: 3 }] })

    await expect(getHomeBundle()).resolves.toEqual({ topProducts: [{ id: 1 }, { id: 2 }, { id: 3 }] })

    apiGet.mockResolvedValueOnce({ topProducts: [{ id: 1 }, { id: 2 }, { id: 3 }] })
    await expect(getFeaturedProducts(2)).resolves.toEqual([{ id: 1 }, { id: 2 }])

    apiGet
      .mockResolvedValueOnce({ 'hydra:member': [{ id: 4 }] })
      .mockResolvedValueOnce({ 'hydra:member': [{ id: 5 }] })

    await expect(getCategories()).resolves.toEqual([{ id: 4 }])
    await expect(getServices({ page: 2, itemsPerPage: 12, name: 'soc', categoryId: 3 })).resolves.toEqual([{ id: 5 }])
    await getService(10)
    await searchCatalog({ q: 'xdr', availableOnly: true, limit: 10 })

    expect(apiGet).toHaveBeenCalledWith('/api/categories?order[displayOrder]=asc', { authenticated: false })
    expect(apiGet).toHaveBeenCalledWith('/api/saas_services?page=2&itemsPerPage=12&name=soc&category=3', { authenticated: false })
    expect(apiGet).toHaveBeenCalledWith('/api/saas_services/10', { authenticated: false })
    expect(apiGet).toHaveBeenCalledWith('/api/catalog/search?q=xdr&availableOnly=true&limit=10', { authenticated: false })
  })

  it('maps simple command modules to their backend endpoints', async () => {
    await createAddress({ city: 'Paris' })
    await updateAddress(1, { city: 'Lyon' })
    await deleteAddress(1)
    await sendChatbotMessage({ message: 'Bonjour' })
    await createCheckoutPaymentIntent({ cartId: 1 })
    await sendContactMessage({ name: 'Client', email: 'c@example.test', subject: 'Support', message: 'Aide' })
    await sendTestMail('ops@example.test')
    await getOrder(3)
    await createOrder({ total: '100.00' })
    await createPaymentMethod({ brand: 'visa' })
    await deletePaymentMethod('/api/payment_methods/12')

    expect(apiPost).toHaveBeenCalledWith('/api/addresses', { city: 'Paris' })
    expect(apiPatch).toHaveBeenCalledWith('/api/addresses/1', { city: 'Lyon' })
    expect(apiDelete).toHaveBeenCalledWith('/api/addresses/1')
    expect(apiPost).toHaveBeenCalledWith('/api/chatbot/message', { message: 'Bonjour' }, { authenticated: false })
    expect(apiPost).toHaveBeenCalledWith('/api/checkout/payment-intent', { cartId: 1 })
    expect(apiPost).toHaveBeenCalledWith('/api/contact_messages', {
      fullName: 'Client',
      email: 'c@example.test',
      subject: 'Support',
      message: 'Aide',
    }, { authenticated: false })
    expect(apiPost).toHaveBeenCalledWith('/api/mail/test', { recipient: 'ops@example.test' })
    expect(apiGet).toHaveBeenCalledWith('/api/orders/3')
    expect(apiPost).toHaveBeenCalledWith('/api/orders', { total: '100.00' })
    expect(apiPost).toHaveBeenCalledWith('/api/payment_methods', { brand: 'visa' })
    expect(apiDelete).toHaveBeenCalledWith('/api/payment_methods/12')
  })

  it('searches addresses directly through the public geo endpoint', async () => {
    fetch.mockResolvedValueOnce(new Response(JSON.stringify([{ label: 'Paris' }]), { status: 200 }))

    await expect(searchAddresses('  par  ', 5)).resolves.toEqual([{ label: 'Paris' }])

    expect(fetch).toHaveBeenCalledWith('http://api.test/api/geo/address?q=par&limit=5', {
      headers: { Accept: 'application/json' },
    })
    await expect(searchAddresses('pa')).resolves.toEqual([])
  })
})
