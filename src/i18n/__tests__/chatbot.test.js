import { describe, expect, it } from 'vitest'
import { chatbotCopy, resolveChatbotLocale } from '../chatbot'

describe('chatbot i18n helpers', () => {
  it('contains French and English runtime copy', () => {
    expect(chatbotCopy.fr.title).toBe('CyBot')
    expect(chatbotCopy.en.send).toBe('Send')
  })

  it('resolves only English explicitly and defaults to French', () => {
    document.documentElement.lang = 'en-US'
    expect(resolveChatbotLocale()).toBe('en')

    document.documentElement.lang = 'fr-FR'
    expect(resolveChatbotLocale()).toBe('fr')
  })
})
