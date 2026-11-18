import Stripe from 'stripe'
import { beforeEach, describe, expect, test, vi } from 'vitest'

// Assinatura de verdade (HMAC local da SDK), sem nenhuma chamada de rede.
const SECRET = 'whsec_teste'
const stripe = new Stripe('sk_test_naousado')

const handlePaymentEvent = vi.fn()
const state = { stripeEnabled: true, secret: SECRET as string | undefined }

vi.mock('@/lib/env', () => ({
  env: {
    get STRIPE_WEBHOOK_SECRET() {
      return state.secret
    },
  },
  get stripeEnabled() {
    return state.stripeEnabled
  },
}))
vi.mock('@/lib/stripe', () => ({ getStripe: () => stripe }))
vi.mock('@/server/services/paymentWebhookService', () => ({ handlePaymentEvent }))

const { POST } = await import('./route')

const payload = JSON.stringify({
  id: 'evt_1',
  object: 'event',
  type: 'checkout.session.completed',
  data: { object: { id: 'cs_1' } },
})

function signed(body = payload, secret = SECRET) {
  return stripe.webhooks.generateTestHeaderString({ payload: body, secret })
}

function req(body: string, signature?: string) {
  return new Request('http://localhost/api/webhooks/payments', {
    method: 'POST',
    body,
    headers: signature ? { 'stripe-signature': signature } : {},
  })
}

beforeEach(() => {
  vi.resetAllMocks()
  state.stripeEnabled = true
  state.secret = SECRET
  handlePaymentEvent.mockResolvedValue('processed')
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('POST /api/webhooks/payments', () => {
  test('503 sem a chave da Stripe', async () => {
    state.stripeEnabled = false
    const res = await POST(req(payload, signed()))
    expect(res.status).toBe(503)
    expect(handlePaymentEvent).not.toHaveBeenCalled()
  })

  test('503 sem o segredo do webhook', async () => {
    state.secret = undefined
    const res = await POST(req(payload, signed()))
    expect(res.status).toBe(503)
  })

  test('400 sem o header stripe-signature', async () => {
    const res = await POST(req(payload))
    expect(res.status).toBe(400)
    expect(handlePaymentEvent).not.toHaveBeenCalled()
  })

  test('400 com assinatura inválida (segredo errado)', async () => {
    const res = await POST(req(payload, signed(payload, 'whsec_outro')))
    expect(res.status).toBe(400)
    expect(handlePaymentEvent).not.toHaveBeenCalled()
  })

  test('400 quando o corpo foi alterado depois de assinado', async () => {
    const res = await POST(req(`${payload} `, signed()))
    expect(res.status).toBe(400)
    expect(handlePaymentEvent).not.toHaveBeenCalled()
  })

  test('200 com evento válido: repassa o evento ao handler e devolve o resultado', async () => {
    const res = await POST(req(payload, signed()))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ received: true, result: 'processed' })
    expect(handlePaymentEvent).toHaveBeenCalledTimes(1)
    expect(handlePaymentEvent.mock.calls[0][0]).toMatchObject({
      id: 'evt_1',
      type: 'checkout.session.completed',
    })
  })

  test('200 também para evento duplicado (Stripe não deve reenviar)', async () => {
    handlePaymentEvent.mockResolvedValue('duplicate')
    const res = await POST(req(payload, signed()))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ received: true, result: 'duplicate' })
  })

  test('500 quando o handler lança (Stripe vai reenviar)', async () => {
    handlePaymentEvent.mockRejectedValue(new Error('db caiu'))
    const res = await POST(req(payload, signed()))
    expect(res.status).toBe(500)
  })
})
