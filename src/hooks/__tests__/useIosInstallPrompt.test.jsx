import { describe, expect, it, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { isIosDevice, isRunningStandalone, useIosInstallPrompt } from '../useIosInstallPrompt'

function setNavigator(values) {
  Object.defineProperty(window, 'navigator', {
    value: { ...window.navigator, ...values },
    configurable: true,
  })
}

describe('useIosInstallPrompt', () => {
  it('detects iPhone and iPad desktop mode devices', () => {
    setNavigator({ userAgent: 'Mozilla/5.0 iPhone', platform: 'iPhone', maxTouchPoints: 1 })
    expect(isIosDevice()).toBe(true)

    setNavigator({ userAgent: 'Mozilla/5.0 Macintosh', platform: 'MacIntel', maxTouchPoints: 5 })
    expect(isIosDevice()).toBe(true)
  })

  it('does not show the prompt when already running standalone', () => {
    setNavigator({ userAgent: 'Mozilla/5.0 iPhone', platform: 'iPhone', standalone: true })

    expect(isRunningStandalone()).toBe(true)
    const { result } = renderHook(() => useIosInstallPrompt())

    expect(result.current.shouldShow).toBe(false)
  })

  it('shows and persists dismissal for iOS browser sessions', () => {
    setNavigator({ userAgent: 'Mozilla/5.0 iPhone', platform: 'iPhone', maxTouchPoints: 1, standalone: false })
    window.matchMedia = vi.fn().mockReturnValue({ matches: false })

    const { result } = renderHook(() => useIosInstallPrompt())

    expect(result.current.shouldShow).toBe(true)

    act(() => {
      result.current.dismiss()
    })

    expect(result.current.shouldShow).toBe(false)
    expect(window.localStorage.getItem('cyna_ios_install_banner_dismissed')).toBe('true')
  })
})
