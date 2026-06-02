import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../api/geoApi', () => ({
  searchAddresses: vi.fn(),
}))

import { searchAddresses } from '../../api/geoApi'
import { useAddressAutocomplete } from '../useAddressAutocomplete'

describe('useAddressAutocomplete', () => {
  beforeEach(() => {
    searchAddresses.mockReset()
  })

  it('does not search before three characters', () => {
    const { result } = renderHook(() => useAddressAutocomplete(10))

    act(() => {
      result.current.setQuery('pa')
    })

    expect(searchAddresses).not.toHaveBeenCalled()
    expect(result.current.suggestions).toEqual([])
    expect(result.current.isOpen).toBe(false)
  })

  it('debounces address searches and opens suggestions', async () => {
    searchAddresses.mockResolvedValueOnce([{ label: 'Paris' }])
    const { result } = renderHook(() => useAddressAutocomplete(1))

    act(() => {
      result.current.setQuery('par')
    })

    await waitFor(() => {
      expect(result.current.suggestions).toEqual([{ label: 'Paris' }])
    })
    expect(result.current.isOpen).toBe(true)
    expect(result.current.isLoading).toBe(false)
  })

  it('clear resets query and suggestions', () => {
    const { result } = renderHook(() => useAddressAutocomplete(10))

    act(() => {
      result.current.setQuery('paris')
      result.current.clear()
    })

    expect(result.current.query).toBe('')
    expect(result.current.suggestions).toEqual([])
    expect(result.current.isOpen).toBe(false)
  })
})
