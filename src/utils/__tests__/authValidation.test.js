import { describe, expect, it } from 'vitest'
import {
  getLoginValidationError,
  getRegisterValidationError,
  isStrongPassword,
  isValidEmail,
  mapLoginApiError,
  mapRegisterApiError,
  splitFullName,
} from '../authValidation'

describe('auth validation utilities', () => {
  it('validates email and password strength', () => {
    expect(isValidEmail('user@example.test')).toBe(true)
    expect(isValidEmail('bad-email')).toBe(false)
    expect(isStrongPassword('Password123!')).toBe(true)
    expect(isStrongPassword('weak')).toBe(false)
  })

  it('returns explicit login and register validation messages', () => {
    expect(getLoginValidationError({ email: '', password: '' })).toBe('Veuillez remplir tous les champs obligatoires.')
    expect(getLoginValidationError({ email: 'bad', password: 'secret' })).toBe('Adresse e-mail invalide.')
    expect(getLoginValidationError({ email: 'a@b.test', password: 'secret' })).toBe('')

    expect(getRegisterValidationError({
      fullName: 'Client CYNA',
      email: 'a@b.test',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    })).toBe('')
    expect(getRegisterValidationError({
      fullName: 'Client CYNA',
      email: 'a@b.test',
      password: 'Password123!',
      confirmPassword: 'Other123!',
    })).toBe('Les mots de passe ne correspondent pas.')
  })

  it('splits full names conservatively', () => {
    expect(splitFullName('')).toEqual({ firstname: '', lastname: '' })
    expect(splitFullName('Julia')).toEqual({ firstname: 'Julia', lastname: '' })
    expect(splitFullName('Julia Marie Test')).toEqual({ firstname: 'Julia', lastname: 'Marie Test' })
  })

  it('maps API errors to user-facing auth messages', () => {
    expect(mapRegisterApiError({ payload: { violations: [{ message: 'Email requis' }] } })).toBe('Email requis')
    expect(mapRegisterApiError({ status: 409, message: 'already exists' })).toBe('Un compte existe deja avec cette adresse e-mail.')
    expect(mapRegisterApiError({ status: 422 })).toBe('Les informations fournies ne sont pas valides. Verifiez vos champs.')

    expect(mapLoginApiError({ status: 401, message: 'invalid credentials' })).toBe('Mot de passe incorrect. Veuillez reessayer.')
    expect(mapLoginApiError({ status: 400, message: 'code invalide' })).toBe('Code de securite invalide ou expire. Veuillez reessayer.')
    expect(mapLoginApiError({ message: 'Brevo unavailable' })).toContain('Brevo')
  })
})
