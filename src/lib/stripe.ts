import 'server-only'
import Stripe from 'stripe'
import { env } from '@/lib/env'

// Versão da API fixada (a mesma do SDK 23.1.0): uma atualização do pacote não
// muda o formato das respostas sem a gente perceber.
const API_VERSION = '2026-10-28.endive'

let client: Stripe | null = null

export class StripeUnavailableError extends Error {
  constructor() {
    super('Stripe não configurada (STRIPE_SECRET_KEY ausente)')
    this.name = 'StripeUnavailableError'
  }
}

/** Instância única do client. Sem STRIPE_SECRET_KEY, lança StripeUnavailableError. */
export function getStripe(): Stripe {
  if (!env.STRIPE_SECRET_KEY) throw new StripeUnavailableError()
  client ??= new Stripe(env.STRIPE_SECRET_KEY, {
    apiVersion: API_VERSION,
    appInfo: { name: 'Amplifica' },
  })
  return client
}
