import 'server-only'
import type { OrderStatus } from '@/generated/prisma/enums'
import { prisma } from '@/lib/prisma'
import {
  type ResolvedCheckout,
  resolveCheckoutItems,
} from '@/server/services/checkoutService'

/** Resumo do que o usuário vai comprar, ou o motivo de não poder. */
export async function getCheckoutPreview(
  userId: string,
  slugs: string[],
): Promise<ResolvedCheckout> {
  return resolveCheckoutItems(userId, slugs)
}

export type CheckoutResult = {
  status: OrderStatus
  totalCents: number
  titles: string[]
  slugs: string[]
}

/** Pedido do comprador pela sessão de pagamento (página de sucesso). */
export async function getCheckoutResult(
  userId: string,
  sessionId: string,
): Promise<CheckoutResult | null> {
  const order = await prisma.order.findFirst({
    where: { stripeCheckoutSessionId: sessionId, buyerId: userId },
    select: {
      status: true,
      totalCents: true,
      items: { select: { product: { select: { title: true, slug: true } } } },
    },
  })
  if (!order) return null
  return {
    status: order.status,
    totalCents: order.totalCents,
    titles: order.items.map((item) => item.product.title),
    slugs: order.items.map((item) => item.product.slug),
  }
}
