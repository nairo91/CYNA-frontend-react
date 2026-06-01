/* eslint-disable react/prop-types */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useLocale } from '../i18n/useLocale'
import { useCart } from '../context/CartContext'
import { sendChatbotMessage } from '../api/chatbotApi'
import { isValidEmail } from '../utils/authValidation'

const createId = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`

function toHistory(messages, limit = 8) {
  const history = messages
    .filter((message) => message.role === 'user' || message.role === 'assistant')
    .map((message) => ({
      role: message.role,
      content: message.content,
    }))

  return limit ? history.slice(-limit) : history
}

function getLastUserMessage(messages, fallback) {
  return [...messages].reverse().find((message) => message.role === 'user')?.content ?? fallback
}

function RobotIcon() {
  return (
    <svg className="h-6 w-6 stroke-current fill-none" aria-hidden="true" viewBox="0 0 24 24" focusable="false" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2.5v3" />
      <path d="M7.2 7h9.6A3.2 3.2 0 0 1 20 10.2v6.1a3.2 3.2 0 0 1-3.2 3.2H7.2A3.2 3.2 0 0 1 4 16.3v-6.1A3.2 3.2 0 0 1 7.2 7Z" />
      <path d="M8.5 12h.01" />
      <path d="M15.5 12h.01" />
      <path d="M9 16h6" />
      <path d="M3 13h1" />
      <path d="M20 13h1" />
    </svg>
  )
}

export function Chatbot({ currentUser }) {
  const { t } = useTranslation('chatbot')
  const { dir, locale } = useLocale()
  const { items } = useCart()
  
  const messagesRef = useRef(null)
  const panelRef = useRef(null)
  const textareaRef = useRef(null)
  
  const [isOpen, setIsOpen] = useState(false)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [status, setStatus] = useState('idle')
  const [escalationAvailable, setEscalationAvailable] = useState(false)
  const [isSupportFormOpen, setIsSupportFormOpen] = useState(false)
  const [escalationError, setEscalationError] = useState('')
  const [rateLimitCountdown, setRateLimitCountdown] = useState(0)
  const [geminiError, setGeminiError] = useState(false)
  
  const [guestContact, setGuestContact] = useState({
    fullName: '',
    email: '',
    subject: '',
  })

  // Initialize guestContact subject when translation is ready
  useEffect(() => {
    setGuestContact((prev) => ({
      ...prev,
      subject: prev.subject || t('subjectDefault')
    }))
  }, [t])

  // Initialize welcome message when translations are loaded
  useEffect(() => {
    setMessages([
      { id: 'welcome', role: 'assistant', content: t('welcome') }
    ])
  }, [locale, t])

  // Handle auto-scroll on new messages
  useEffect(() => {
    if (!isOpen || !messagesRef.current) return
    messagesRef.current.scrollTo({
      top: messagesRef.current.scrollHeight,
      behavior: 'smooth',
    })
  }, [isOpen, messages, escalationAvailable, isSupportFormOpen, escalationError, rateLimitCountdown, geminiError])

  // Keyboard accessibility: Close on Escape, Trap focus
  useEffect(() => {
    if (!isOpen) return
    
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }
    
    document.addEventListener('keydown', handleKeyDown)
    textareaRef.current?.focus()
    
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  // Rate limit countdown effect
  useEffect(() => {
    if (rateLimitCountdown <= 0) return
    
    const interval = setInterval(() => {
      setRateLimitCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    
    return () => clearInterval(interval)
  }, [rateLimitCountdown])

  const handleGuestContactChange = (event) => {
    const { name, value } = event.target
    setGuestContact((current) => ({ ...current, [name]: value }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const content = input.trim()
    if (!content || status === 'loading' || rateLimitCountdown > 0) return

    const userMessage = { id: createId(), role: 'user', content }
    const nextMessages = [...messages, userMessage]

    setMessages(nextMessages)
    setInput('')
    setStatus('loading')
    setEscalationAvailable(false)
    setIsSupportFormOpen(false)
    setEscalationError('')
    setGeminiError(false)

    try {
      const response = await sendChatbotMessage({
        message: content,
        history: toHistory(messages),
        locale,
        cartItems: items.map((it) => ({
          name: it.name,
          quantity: it.quantity,
          durationMonths: it.durationMonths,
          price: it.price,
        })),
        currentUser: currentUser ? {
          email: currentUser.email,
          firstname: currentUser.firstname,
          lastname: currentUser.lastname,
        } : null,
      })

      setMessages([
        ...nextMessages,
        { id: createId(), role: 'assistant', content: response.answer },
      ])
      setEscalationAvailable(Boolean(response.shouldEscalate))
    } catch (error) {
      if (error?.status === 429) {
        // Intercept rate limiter
        const retryAfterHeader = error.headers?.get('Retry-After')
        const retrySeconds = retryAfterHeader ? parseInt(retryAfterHeader, 10) : 60
        setRateLimitCountdown(isNaN(retrySeconds) ? 60 : retrySeconds)
        
        setMessages([
          ...nextMessages,
          { id: createId(), role: 'assistant', content: t('rateLimitError') }
        ])
      } else if (error?.status === 503 || error?.status === 500) {
        // Graceful degradation on Gemini error
        setGeminiError(true)
        setMessages([
          ...nextMessages,
          { id: createId(), role: 'assistant', content: t('error') }
        ])
      } else {
        const fallback = error?.payload?.answer ?? t('error')
        setMessages([
          ...nextMessages,
          { id: createId(), role: 'assistant', content: fallback },
        ])
        setEscalationAvailable(true)
      }
    } finally {
      setStatus('idle')
    }
  }

  const handleInputKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      event.currentTarget.form?.requestSubmit()
    }
  }

  const openEscalation = () => {
    setEscalationError('')
    setGeminiError(false)

    if (!currentUser?.email) {
      setIsSupportFormOpen(true)
      return
    }

    transmitEscalation({
      fullName: `${currentUser.firstname ?? ''} ${currentUser.lastname ?? ''}`.trim(),
      email: currentUser.email,
      subject: t('subjectDefault'),
    })
  }

  const handleGuestEscalationSubmit = (event) => {
    event.preventDefault()
    setEscalationError('')

    if (!guestContact.fullName.trim() || !isValidEmail(guestContact.email)) {
      setEscalationError(t('emailRequired'))
      return
    }

    transmitEscalation({
      fullName: guestContact.fullName.trim(),
      email: guestContact.email.trim(),
      subject: guestContact.subject.trim() || t('subjectDefault'),
    })
  }

  const transmitEscalation = async ({ fullName, email, subject }) => {
    setStatus('escalating')
    try {
      const response = await sendChatbotMessage({
        message: getLastUserMessage(messages, t('defaultEscalationMessage')),
        history: toHistory(messages, null),
        locale,
        fullName,
        email,
        subject,
        escalate: true,
        cartItems: items.map((it) => ({
          name: it.name,
          quantity: it.quantity,
          durationMonths: it.durationMonths,
          price: it.price,
        })),
        currentUser: currentUser ? {
          email: currentUser.email,
          firstname: currentUser.firstname,
          lastname: currentUser.lastname,
        } : null,
      })

      setMessages((current) => [
        ...current,
        { id: createId(), role: 'assistant', content: response.answer ?? t('escalationSuccess') },
      ])
      setEscalationAvailable(false)
      setIsSupportFormOpen(false)
    } catch (error) {
      setEscalationError(error?.message ?? t('error'))
    } finally {
      setStatus('idle')
    }
  }

  return (
    <div className="fixed end-6 bottom-[92px] z-50 flex flex-col items-end gap-3 pointer-events-none">
      {/* Trigger Button */}
      {!isOpen && (
        <button
          type="button"
          className="h-14 w-14 rounded-full bg-[#06b6d4] hover:bg-[#06b6d4]/90 text-white flex items-center justify-center shadow-lg pointer-events-auto active:scale-[0.96] transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22d3ee]"
          aria-label={t('open')}
          aria-expanded="false"
          aria-controls="cyna-chatbot-panel"
          title={t('open')}
          onClick={() => setIsOpen(true)}
        >
          <RobotIcon />
          <span className="sr-only">{t('open')}</span>
        </button>
      )}

      {/* Chatbot Panel */}
      {isOpen && (
        <section
          id="cyna-chatbot-panel"
          ref={panelRef}
          className="relative w-[420px] h-[600px] max-w-[calc(100vw-2rem)] max-h-[80vh] flex flex-col rounded-[10px] bg-[#0b0b23] border border-border/80 shadow-2xl pointer-events-auto overflow-hidden max-sm:fixed max-sm:inset-0 max-sm:w-full max-sm:h-full max-sm:max-h-full max-sm:max-w-full max-sm:rounded-none"
          aria-label={t('title')}
          dir={dir}
        >
          {/* Header */}
          <header className="flex items-center justify-between p-4 border-b border-border/40 bg-slate-900/40">
            <div className="flex flex-col gap-0.5 text-start">
              <h2 className="text-sm font-extrabold text-white tracking-wide">{t('title')}</h2>
              <p className="text-xs text-[#22d3ee] font-medium">{t('status')}</p>
            </div>
            <button
              type="button"
              className="h-8 w-8 rounded-full bg-white/5 border border-white/10 hover:bg-white/10 text-muted-foreground hover:text-white flex items-center justify-center transition-all duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22d3ee]"
              onClick={() => setIsOpen(false)}
              aria-label={t('close')}
              title={t('close')}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </header>

          {/* Messages Log */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 text-start" role="log" aria-live="polite" ref={messagesRef}>
            {messages.map((message) => (
              <article key={message.id} className={`flex flex-col ${message.role === 'user' ? 'items-end' : 'items-start'}`}>
                <span className="text-[10px] font-bold text-muted-foreground/80 mb-1">
                  {message.role === 'user' ? t('userLabel') : t('assistantLabel')}
                </span>
                <p className={`max-w-[85%] rounded-[10px] p-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  message.role === 'user'
                    ? 'bg-[#06b6d4]/15 border border-[#06b6d4]/30 text-white rounded-tr-none'
                    : 'bg-white/5 border border-white/10 text-[#e9f7ff] rounded-tl-none'
                }`}>
                  {message.content}
                </p>
              </article>
            ))}

            {/* Rate Limiting Active Banner */}
            {rateLimitCountdown > 0 && (
              <div className="p-3 bg-red-950/20 border border-red-500/30 text-red-400 rounded-[10px] text-xs font-semibold text-center animate-pulse">
                {t('rateLimitError')} ({rateLimitCountdown}s)
              </div>
            )}

            {/* Gemini Error State - Graceful degradation */}
            {geminiError && (
              <div className="p-4 bg-yellow-950/20 border border-yellow-500/30 text-yellow-300 rounded-[10px] text-xs space-y-2 flex flex-col items-center">
                <p className="font-semibold text-center">{t('error')}</p>
                <Link
                  to="/contact"
                  className="bg-yellow-600 hover:bg-yellow-500 text-white font-extrabold px-4 py-2 rounded-[10px] active:scale-[0.96] transition-transform duration-150 inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
                  onClick={() => setIsOpen(false)}
                >
                  {t('contactForm')}
                </Link>
              </div>
            )}

            {/* Escalation Offer */}
            {escalationAvailable && !isSupportFormOpen && (
              <aside className="p-4 bg-[#06b6d4]/5 border border-[#06b6d4]/20 rounded-[10px] space-y-3 flex flex-col items-center">
                <p className="text-xs text-muted-foreground text-center leading-relaxed">{t('escalationOffer')}</p>
                {escalationError && <div className="text-xs font-semibold text-red-400">{escalationError}</div>}
                <button
                  type="button"
                  className="w-full bg-[#06b6d4] hover:bg-[#06b6d4]/90 text-white font-extrabold text-xs py-2 px-3 rounded-[10px] active:scale-[0.96] transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22d3ee]"
                  onClick={openEscalation}
                  disabled={status === 'escalating'}
                >
                  {status === 'escalating' ? t('sending') : t('escalate')}
                </button>
              </aside>
            )}

            {/* Guest support form popover */}
            {isSupportFormOpen && (
              <aside className="p-4 bg-[#121d2d] border border-white/10 rounded-[10px] space-y-3 shadow-lg" aria-label={t('escalate')}>
                <form className="space-y-3" onSubmit={handleGuestEscalationSubmit}>
                  <p className="text-xs text-muted-foreground">{t('escalationIntro')}</p>
                  
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] font-bold text-muted-foreground/80 uppercase tracking-wider">{t('nameLabel')}</span>
                    <input
                      name="fullName"
                      required
                      value={guestContact.fullName}
                      onChange={handleGuestContactChange}
                      className="w-full min-h-[36px] bg-black/30 border border-white/15 rounded-[10px] px-3 text-xs text-white placeholder:text-muted-foreground/60 focus:border-[#06b6d4] focus:outline-none focus:ring-1 focus:ring-[#06b6d4]"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] font-bold text-muted-foreground/80 uppercase tracking-wider">{t('emailLabel')}</span>
                    <input
                      type="email"
                      name="email"
                      required
                      value={guestContact.email}
                      onChange={handleGuestContactChange}
                      className="w-full min-h-[36px] bg-black/30 border border-white/15 rounded-[10px] px-3 text-xs text-white placeholder:text-muted-foreground/60 focus:border-[#06b6d4] focus:outline-none focus:ring-1 focus:ring-[#06b6d4]"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] font-bold text-muted-foreground/80 uppercase tracking-wider">{t('subjectLabel')}</span>
                    <input
                      name="subject"
                      value={guestContact.subject}
                      onChange={handleGuestContactChange}
                      className="w-full min-h-[36px] bg-black/30 border border-white/15 rounded-[10px] px-3 text-xs text-white placeholder:text-muted-foreground/60 focus:border-[#06b6d4] focus:outline-none focus:ring-1 focus:ring-[#06b6d4]"
                    />
                  </div>

                  {escalationError && <div className="text-xs font-semibold text-red-400">{escalationError}</div>}
                  
                  <button
                    type="submit"
                    className="w-full bg-[#06b6d4] hover:bg-[#06b6d4]/90 text-white font-extrabold text-xs py-2 px-3 rounded-[10px] active:scale-[0.96] transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22d3ee]"
                    disabled={status === 'escalating'}
                  >
                    {status === 'escalating' ? t('sending') : t('escalationSubmit')}
                  </button>
                </form>
              </aside>
            )}
          </div>

          {/* Saisie Utilisateur */}
          <form className="p-4 border-t border-border/40 bg-slate-950/20 flex gap-2 items-center" onSubmit={handleSubmit}>
            <label className="sr-only" htmlFor="chatbot-message">
              {t('placeholder')}
            </label>
            <textarea
              id="chatbot-message"
              ref={textareaRef}
              rows={1}
              value={input}
              placeholder={t('placeholder')}
              disabled={status === 'loading' || rateLimitCountdown > 0}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleInputKeyDown}
              className="flex-1 min-h-[44px] max-h-[44px] bg-black/30 border border-white/15 rounded-[10px] p-3 text-xs text-white placeholder:text-muted-foreground/50 focus:border-[#06b6d4] focus:outline-none focus:ring-1 focus:ring-[#06b6d4] resize-none leading-relaxed"
            />
            <button
              type="submit"
              className="bg-[#06b6d4] hover:bg-[#06b6d4]/90 text-white font-extrabold px-5 h-11 rounded-[10px] active:scale-[0.96] transition-transform duration-150 flex items-center justify-center text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22d3ee] disabled:opacity-40 disabled:pointer-events-none"
              disabled={status === 'loading' || !input.trim() || rateLimitCountdown > 0}
            >
              {status === 'loading' ? t('sending') : t('send')}
            </button>
          </form>
        </section>
      )}
    </div>
  )
}
