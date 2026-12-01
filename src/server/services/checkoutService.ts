import 'server-only'
import { randomBytes } from 'node:crypto'
import type Stripe from 'stripe'
import { founderStatus } from '@/components/seller/dashboard/founderStatus'
import {
  estimateProcessingCents,
  SELLER_RULES,
} from '@/components/seller/sellerEarnings'
import type { OrderStatus } from '@/generated/prisma/enums'
import { env } from '@/lib/env'
import { prisma } from '@/lib/prisma'
import { getStripe } from '@/lib/stripe'

// Compra: o comprador paga a PLATAFORMA (Checkout hospedado da Stripe) e o
// vendedor recebe um repasse depois da retenção ("separate charges and
// transfers"). Este serviço cria o pedido pendente + a sessão de pagamento e,
// quando o webhook confirma, libera o acesso. O repasse é a Fase 3 do plano.

const DAY_MS = 24 * 60 * 60 * 1000
// A Stripe aceita sessão de 30 min a 24 h. Pedido pendente que ninguém paga
// expira (webhook checkout.session.expired) e vira CANCELED.
const SESSION_TTL_SECONDS = 30 * 60

export type CheckoutRefusal =
  | 'NOT_FOUND'
  | 'OWN_PRODUCT'
  | 'ALREADY_OWNED'
  | 'FREE'
  | 'SELLER_UNAVAILABLE'

export type CheckoutLine = {
  productId: string
  slug: string
  title: string
  priceCents: number
  revisionId: string
  sellerId: string
  sellerUserId: string
  sellerName: string
  commissionBps: number
  platformFeeCents: number
  sellerAmountCents: number
}

export type ResolvedCheckout =
  | { ok: true; lines: CheckoutLine[] }
  | { ok: false; reason: CheckoutRefusal; slug: string }

type SplitSeller = { isFounder: boolean; founderWaivedSalesCount: number }

/**
 * Comissão e valor do vendedor de uma venda. Fundador não paga comissão nas
 * primeiras vendas dentro da janela do programa; depois volta à comissão cheia (SELLER_RULES.commissionBps).
 */
export function splitSale(priceCents: number, seller: SplitSeller, now: Date) {
  const startsAt = env.FOUNDER_PROGRAM_STARTS_AT
    ? new Date(env.FOUNDER_PROGRAM_STARTS_AT)
    : undefined
  const founder = founderStatus(seller, now, startsAt)
  const exempt =
    seller.isFounder && founder.remainingSales > 0 && founder.daysLeft !== 0

  const commissionBps = exempt ? 0 : SELLER_RULES.commissionBps
  const platformFeeCents = Math.round((priceCents * commissionBps) / 10_000)
  // TODO(taxa-stripe): a taxa da Stripe aqui é a ESTIMATIVA das telas
  // (estimateProcessingCents). O dono corrige a regra no fim do
  // desenvolvimento; este é o ponto único do cálculo.
  const sellerAmountCents = Math.max(
    0,
    priceCents - platformFeeCents - estimateProcessingCents(priceCents),
  )
  return { commissionBps, platformFeeCents, sellerAmountCents }
}

/**
 * Valida o que o usuário quer comprar e devolve as linhas com o preço do
 * banco. Recusas esperadas voltam como `ok: false` (não são exceção).
 */
export async function resolveCheckoutItems(
  userId: string,
  slugs: string[],
  now = new Date(),
): Promise<ResolvedCheckout> {
  const unique = [...new Set(slugs)]
  const products = await prisma.product.findMany({
    where: { slug: { in: unique }, status: 'PUBLISHED', liveRevisionId: { not: null } },
    select: {
      id: true,
      slug: true,
      title: true,
      priceCents: true,
      liveRevisionId: true,
      seller: {
        select: {
          id: true,
          userId: true,
          displayName: true,
          status: true,
          stripeAccountStatus: true,
          isFounder: true,
          founderWaivedSalesCount: true,
        },
      },
    },
  })

  const lines: CheckoutLine[] = []
  for (const slug of unique) {
    const product = products.find((candidate) => candidate.slug === slug)
    if (!product?.liveRevisionId) return { ok: false, reason: 'NOT_FOUND', slug }
    const { seller } = product
    if (seller.userId === userId) return { ok: false, reason: 'OWN_PRODUCT', slug }
    if (product.priceCents === 0) return { ok: false, reason: 'FREE', slug }
    // Nunca cobrar sem ter para quem repassar.
    if (seller.status !== 'ACTIVE' || seller.stripeAccountStatus !== 'VERIFIED') {
      return { ok: false, reason: 'SELLER_UNAVAILABLE', slug }
    }
    lines.push({
      productId: product.id,
      slug: product.slug,
      title: product.title,
      priceCents: product.priceCents,
      revisionId: product.liveRevisionId,
      sellerId: seller.id,
      sellerUserId: seller.userId,
      sellerName: seller.displayName,
      ...splitSale(product.priceCents, seller, now),
    })
  }

  const owned = await prisma.entitlement.findFirst({
    where: {
      userId,
      productId: { in: lines.map((line) => line.productId) },
      revokedAt: null,
    },
    select: { productId: true },
  })
  if (owned) {
    const line = lines.find((candidate) => candidate.productId === owned.productId)
    return { ok: false, reason: 'ALREADY_OWNED', slug: line?.slug ?? '' }
  }

  return { ok: true, lines }
}

function randomLetters(length: number) {
  return Array.from(randomBytes(length), (byte) =>
    String.fromCharCode(97 + (byte % 26)),
  ).join('')
}

/**
 * Cria o pedido PENDING e a sessão do Checkout da Stripe. Devolve a URL de
 * pagamento. Quem libera o acesso é o webhook (`fulfillOrder`), nunca esta
 * função nem a página de sucesso.
 */
export async function createCheckout(
  user: { id: string; email: string },
  slugs: string[],
): Promise<
  { ok: true; url: string } | { ok: false; reason: CheckoutRefusal; slug: string }
> {
  const now = new Date()
  const resolved = await resolveCheckoutItems(user.id, slugs, now)
  if (!resolved.ok) return resolved
  const { lines } = resolved

  const availableAt = new Date(now.getTime() + SELLER_RULES.payoutHoldDays * DAY_MS)
  const order = await prisma.order.create({
    data: {
      buyerId: user.id,
      status: 'PENDING',
      totalCents: lines.reduce((sum, line) => sum + line.priceCents, 0),
      items: {
        create: lines.map((line) => ({
          productId: line.productId,
          revisionId: line.revisionId,
          sellerId: line.sellerId,
          priceCents: line.priceCents,
          commissionBps: line.commissionBps,
          platformFeeCents: line.platformFeeCents,
          sellerAmountCents: line.sellerAmountCents,
          availableAt,
        })),
      },
    },
    select: { id: true },
  })

  const origin = new URL(env.BETTER_AUTH_URL).origin
  let session: Stripe.Checkout.Session
  try {
    session = await getStripe().checkout.sessions.create(
      {
        mode: 'payment',
        client_reference_id: order.id,
        customer_email: user.email,
        // Sem `payment_method_types`: métodos dinâmicos, configurados no Dashboard.
        line_items: lines.map((line) => ({
          quantity: 1,
          price_data: {
            currency: 'brl',
            unit_amount: line.priceCents,
            product_data: { name: line.title },
          },
        })),
        // `transfer_group` liga a cobrança aos repasses futuros (Fase 3).
        payment_intent_data: {
          transfer_group: order.id,
          metadata: { orderId: order.id },
        },
        metadata: { orderId: order.id },
        expires_at: Math.floor(now.getTime() / 1000) + SESSION_TTL_SECONDS,
        // O literal {CHECKOUT_SESSION_ID} é trocado pela Stripe: não passe por URL().
        success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
        // Voltar na Stripe leva para onde a compra começou: o produto (compra
        // direta) ou o carrinho (vários itens).
        cancel_url:
          lines.length === 1
            ? `${origin}/products/${encodeURIComponent(lines[0]?.slug ?? '')}`
            : `${origin}/cart`,
        integration_identifier: `amplifica-checkout-${randomLetters(8)}`,
      },
      { idempotencyKey: `checkout-${order.id}` },
    )
  } catch (error) {
    await prisma.order
      .updateMany({
        where: { id: order.id, status: 'PENDING' },
        data: { status: 'FAILED' },
      })
      .catch(() => undefined)
    throw error
  }
  if (!session.url) throw new Error('Checkout Session sem URL de pagamento')

  // Se esta gravação falhar, o webhook ainda acha o pedido por `orderId`.
  await prisma.order.update({
    where: { id: order.id },
    data: { stripeCheckoutSessionId: session.id },
  })
  return { ok: true, url: session.url }
}

export type FulfillResult = 'fulfilled' | 'already' | 'not_found'

/**
 * Pagamento confirmado: pedido PAID, acesso (Entitlement) por item, contagem
 * do Fundador e aviso ao vendedor. Idempotente — o `updateMany` condicionado
 * a PENDING garante que só a primeira chamada faz o trabalho.
 */
export async function fulfillOrder(input: {
  orderId: string
  sessionId: string
  paymentIntentId: string | null
}): Promise<FulfillResult> {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: input.orderId },
      select: {
        id: true,
        buyerId: true,
        stripeCheckoutSessionId: true,
        items: {
          select: {
            id: true,
            productId: true,
            commissionBps: true,
            priceCents: true,
            sellerId: true,
            seller: { select: { userId: true } },
          },
        },
      },
    })
    if (!order) return 'not_found'
    // Sessão de outro pedido com o mesmo orderId na metadata: ignora.
    if (
      order.stripeCheckoutSessionId &&
      order.stripeCheckoutSessionId !== input.sessionId
    ) {
      return 'not_found'
    }
    if (!order.buyerId) throw new Error(`Pedido ${order.id} sem comprador`)

    const now = new Date()
    const { count } = await tx.order.updateMany({
      where: { id: order.id, status: 'PENDING' },
      data: {
        status: 'PAID',
        paidAt: now,
        stripeCheckoutSessionId: input.sessionId,
        stripePaymentIntentId: input.paymentIntentId,
      },
    })
    if (count === 0) return 'already'

    // A retenção conta a partir do pagamento, não do clique em comprar.
    await tx.orderItem.updateMany({
      where: { orderId: order.id },
      data: {
        availableAt: new Date(now.getTime() + SELLER_RULES.payoutHoldDays * DAY_MS),
      },
    })

    for (const item of order.items) {
      // Duas abas pagando o mesmo produto: o índice único parcial só aceita um
      // acesso ativo. O segundo pagamento fica sem acesso e precisa de reembolso.
      const owned = await tx.entitlement.findFirst({
        where: { userId: order.buyerId, productId: item.productId, revokedAt: null },
        select: { id: true },
      })
      if (owned) {
        console.warn(
          `[checkout] pedido ${order.id}: comprador já tinha o produto ${item.productId}`,
        )
        continue
      }
      await tx.entitlement.create({
        data: {
          userId: order.buyerId,
          productId: item.productId,
          orderItemId: item.id,
        },
      })
      if (item.commissionBps === 0 && item.priceCents > 0) {
        await tx.sellerProfile.update({
          where: { id: item.sellerId },
          data: { founderWaivedSalesCount: { increment: 1 } },
        })
      }
    }

    await tx.notification.createMany({
      data: order.items.map((item) => ({
        userId: item.seller.userId,
        type: 'NEW_SALE' as const,
        productId: item.productId,
        orderId: order.id,
      })),
    })
    return 'fulfilled'
  })
}

/** Pagamento falhou ou a sessão expirou: PENDING vira FAILED/CANCELED, sem acesso. */
export async function failOrder(
  orderId: string,
  status: Extract<OrderStatus, 'FAILED' | 'CANCELED'>,
): Promise<boolean> {
  const { count } = await prisma.order.updateMany({
    where: { id: orderId, status: 'PENDING' },
    data: { status },
  })
  return count > 0
}
