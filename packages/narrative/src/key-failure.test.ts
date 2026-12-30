import Anthropic from '@anthropic-ai/sdk'
import OpenAI from 'openai'
import { describe, expect, it } from 'vitest'
import { keyFailureOf } from './redact.js'

const headers = new Headers()
/** Los errores tal como los arma cada SDK con la respuesta del proveedor. */
const anthropic = (status: number, type: string, message: string) => Anthropic.APIError.generate(status, { type: 'error', error: { type, message } }, undefined, headers)
const openai = (status: number, error: object) => OpenAI.APIError.generate(status, { error }, undefined, headers)

describe('keyFailureOf', () => {
  it('reconoce la clave rechazada o sin saldo por el codigo y el tipo', () => {
    expect(keyFailureOf(anthropic(401, 'authentication_error', 'invalid x-api-key'))).toBe('auth')
    expect(keyFailureOf(anthropic(403, 'permission_error', 'no access'))).toBe('auth')
    expect(keyFailureOf(anthropic(402, 'billing_error', 'billing'))).toBe('credit')
    expect(keyFailureOf(anthropic(400, 'invalid_request_error', 'Your credit balance is too low to access the Anthropic API.'))).toBe('credit')
    expect(keyFailureOf(openai(401, { message: 'Incorrect API key', code: 'invalid_api_key' }))).toBe('auth')
    expect(keyFailureOf(openai(429, { message: 'You exceeded your current quota', type: 'insufficient_quota', code: 'insufficient_quota' }))).toBe('credit')
    expect(keyFailureOf(openai(402, { message: 'Insufficient Balance' }))).toBe('credit')
  })

  it('ante la duda no culpa a la clave, aunque el texto traiga esos numeros', () => {
    expect(keyFailureOf(anthropic(500, 'api_error', 'upstream returned 403 billing'))).toBeUndefined()
    expect(keyFailureOf(anthropic(529, 'overloaded_error', 'Overloaded'))).toBeUndefined()
    expect(keyFailureOf(anthropic(429, 'rate_limit_error', '401 tokens'))).toBeUndefined()
    expect(keyFailureOf(anthropic(400, 'invalid_request_error', 'max_tokens: 402 > 401'))).toBeUndefined()
    expect(keyFailureOf(anthropic(403, 'forbidden', 'Request not allowed'))).toBeUndefined()
    expect(keyFailureOf(openai(403, { message: 'Country, region, or territory not supported', code: 'unsupported_country_region_territory' }))).toBeUndefined()
    expect(keyFailureOf(new Error('401 authentication_error'))).toBeUndefined()
    expect(keyFailureOf(undefined)).toBeUndefined()
  })
})
