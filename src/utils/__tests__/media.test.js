import { describe, expect, it } from 'vitest'
import { resolveMediaUrl } from '../media'

describe('media utilities', () => {
  it('keeps absolute and data URLs untouched', () => {
    expect(resolveMediaUrl('https://cdn.example.test/image.png', 'CYNA')).toBe('https://cdn.example.test/image.png')
    expect(resolveMediaUrl('data:image/png;base64,abc', 'CYNA')).toBe('data:image/png;base64,abc')
  })

  it('prefixes backend relative media paths', () => {
    expect(resolveMediaUrl('/images/service.png', 'CYNA')).toBe('http://localhost:8000/images/service.png')
  })

  it('returns an escaped SVG placeholder when source is missing', () => {
    const result = resolveMediaUrl('', 'CYNA <XDR>')

    expect(result).toContain('data:image/svg+xml')
    expect(decodeURIComponent(result)).toContain('CYNA &lt;XDR&gt;')
  })
})
