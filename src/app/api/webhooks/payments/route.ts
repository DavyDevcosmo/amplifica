import 'server-only'
import { NextResponse } from 'next/server'
import type Stripe from 'stripe'
import { env, stripeEnabled } from '@/lib/env'
import { getStripe } from '@/lib/stripe'
import { handlePaymentEvent } from '@/server/services/paymentWebhookService'

// Webhook de pagamento da Stripe. Precisa do corpo CRU (`request.text()`):
// a assinatura é calculada sobre os bytes exatos, qualquer JSON.parse antes
// invalidaria a conferência. Sem sessão de usuário: quem autentica é a assinatura.
export async function POST(request: Request) {
  const secret = env.STRIPE_WEBHOOK_SECRET
  if (!stripeEnabled || !secret) {
    return NextResponse.json({ error: 'Pagamentos indisponíveis' }, { status: 503 })
  }

  const signature = request.headers.get('stripe-signature')
  if (!signature) {
    return NextResponse.json({ error: 'Assinatura ausente' }, { status: 400 })
  }

  const body = await request.text()
  let event: Stripe.Event
  try {
    event = getStripe().webhooks.constructEvent(body, signature, secret)
  } catch {
    return NextResponse.json({ error: 'Assinatura inválida' }, { status: 400 })
  }

  try {
    const result = await handlePaymentEvent(event)
    return NextResponse.json({ received: true, result })
  } catch (error) {
    // 500 faz a Stripe reenviar mais tarde.
    console.error('[stripe webhook]', event.type, event.id, error)
    return NextResponse.json({ error: 'Falha ao processar' }, { status: 500 })
  }
}
