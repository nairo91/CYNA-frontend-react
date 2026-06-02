import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

let authState = { isAuthenticated: false, isInitializing: false }

vi.mock('../AuthContext', () => ({
  useAuth: () => authState,
}))

vi.mock('../../api/cartApi', () => ({
  addItemToCart: vi.fn(),
  createCart: vi.fn(),
  getCart: vi.fn(),
  getStoredCartId: vi.fn(() => null),
  removeCartItem: vi.fn(),
  storeCartId: vi.fn(),
  updateCartItem: vi.fn(),
}))

import { CartProvider, useCart } from '../CartContext'

function CartProbe() {
  const cart = useCart()

  return (
    <div>
      <p data-testid="loading">{String(cart.isLoading)}</p>
      <p data-testid="count">{cart.itemCount}</p>
      <p data-testid="subtotal">{cart.subtotal}</p>
      <p data-testid="items">{cart.items.map((item) => `${item.productId}:${item.quantity}:${item.durationMonths}`).join('|')}</p>
      <button onClick={() => cart.addItem({ id: 10, name: 'SOC', price: '99.50', image: '/soc.jpg' }, { quantity: 2, durationMonths: 3 })}>
        add
      </button>
      <button onClick={() => cart.updateQuantity(10, 4)}>quantity</button>
      <button onClick={() => cart.updateDuration(10, 6)}>duration</button>
      <button onClick={() => cart.removeItem(10)}>remove</button>
      <button onClick={() => cart.clearCart()}>clear</button>
    </div>
  )
}

describe('CartProvider', () => {
  beforeEach(() => {
    authState = { isAuthenticated: false, isInitializing: false }
    window.localStorage.clear()
  })

  it('hydrates and mutates a guest cart from localStorage', async () => {
    window.localStorage.setItem('cyna_local_cart', JSON.stringify({
      items: [{ productId: 10, name: 'SOC', price: '99.50', quantity: 1, durationMonths: 1 }],
    }))

    render(
      <CartProvider>
        <CartProbe />
      </CartProvider>,
    )

    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('false'))
    expect(screen.getByTestId('count')).toHaveTextContent('1')
    expect(screen.getByTestId('subtotal')).toHaveTextContent('99.5')

    fireEvent.click(screen.getByRole('button', { name: 'add' }))
    expect(screen.getByTestId('items')).toHaveTextContent('10:3:1')
    expect(JSON.parse(window.localStorage.getItem('cyna_local_cart')).items[0].quantity).toBe(3)

    fireEvent.click(screen.getByRole('button', { name: 'quantity' }))
    expect(screen.getByTestId('items')).toHaveTextContent('10:4:1')

    fireEvent.click(screen.getByRole('button', { name: 'duration' }))
    expect(screen.getByTestId('items')).toHaveTextContent('10:4:6')
    expect(screen.getByTestId('subtotal')).toHaveTextContent('2388')

    fireEvent.click(screen.getByRole('button', { name: 'remove' }))
    expect(screen.getByTestId('items')).toHaveTextContent('')

    fireEvent.click(screen.getByRole('button', { name: 'add' }))
    fireEvent.click(screen.getByRole('button', { name: 'clear' }))
    expect(screen.getByTestId('items')).toHaveTextContent('')
    expect(window.localStorage.getItem('cyna_local_cart')).toBeNull()
  })

  it('throws when useCart is rendered outside CartProvider', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() => render(<CartProbe />)).toThrow('useCart doit')

    consoleError.mockRestore()
  })
})
