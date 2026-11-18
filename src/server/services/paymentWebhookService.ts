import 'server-only'
import type Stripe from 'stripe'
import { prisma } from '@/lib/prisma'
import { failOrder, fulfillOrder } from './checkoutService'

// Eventos de pagamento da Stripe. Quem libera o acesso é este fluxo — a página
// de sucesso só mostra o estado. A assinatura já foi conferida na rota.

export type PaymentEventResult = 'processed' | 'duplicate' | 'ignored'

const HANDLED = new Set<string>([
  'checkout.session.completed',
  'checkout.session.async_payment_succeeded',
  'checkout.session.async_payment_failed',
  'checkout.session.expired',
])

function orderIdOf(session: Stripe.Checkout.Session) {
  return session.client_reference_id ?? session.metadata?.orderId ?? null
}

function paymentIntentIdOf(session: Stripe.Checkout.Session) {
  const intent = session.payment_intent
  return typeof intent === 'string' ? intent : (intent?.id ?? null)
}

async function handle(event: Stripe.Event) {
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded': {
      const session = event.data.object
      const orderId = orderIdOf(session)
      // `completed` chega também quando o método é assíncrono (Pix/boleto) e o
      // dinheiro ainda não entrou: só libera com o pagamento confirmado.
      if (!orderId || session.payment_status === 'unpaid') return
      await fulfillOrder({
        orderId,
        sessionId: session.id,
        paymentIntentId: paymentIntentIdOf(session),
      })
      return
    }
    case 'checkout.session.async_payment_failed': {
      const orderId = orderIdOf(event.data.object)
      if (orderId) await failOrder(orderId, 'FAILED')
      return
    }
    case 'checkout.session.expired': {
      const orderId = orderIdOf(event.data.object)
      if (orderId) await failOrder(orderId, 'CANCELED')
      return
    }
  }
}

/**
 * Processa um evento uma única vez. O id do evento é gravado ANTES (a Stripe
 * reenvia e entrega fora de ordem); se o processamento falhar, o registro é
 * removido para a próxima tentativa da Stripe refazer o trabalho.
 */
export async function handlePaymentEvent(
  event: Stripe.Event,
): Promise<PaymentEventResult> {
  if (!HANDLED.has(event.type)) return 'ignored'

  const { count } = await prisma.stripeEvent.createMany({
    data: [{ id: event.id, type: event.type }],
    skipDuplicates: true,
  })
  if (count === 0) return 'duplicate'

  try {
    await handle(event)
  } catch (error) {
    await prisma.stripeEvent.delete({ where: { id: event.id } }).catch(() => undefined)
    throw error
  }
  return 'processed'
}
