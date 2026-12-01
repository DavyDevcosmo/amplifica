import 'server-only'
import { prisma } from '@/lib/prisma'

// Produto grátis: logado, o comprador pega o acesso sem passar pela Stripe. Para
// manter download, "Minhas compras" e avaliação funcionando sem mudar o schema,
// cria um pedido PAID de R$ 0 com item de comissão 0 e o Entitlement. Não é
// venda (as leituras de vendas ignoram preço 0) e não avisa o produtor.

export type FreeClaimRefusal = 'NOT_FOUND' | 'OWN_PRODUCT' | 'NOT_FREE'

export type FreeClaimResult =
  | { ok: true; alreadyOwned: boolean }
  | { ok: false; reason: FreeClaimRefusal }

function isUniqueViolation(error: unknown) {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'P2002'
  )
}

export async function claimFreeProduct(
  userId: string,
  slug: string,
  now = new Date(),
): Promise<FreeClaimResult> {
  const product = await prisma.product.findFirst({
    where: { slug, status: 'PUBLISHED', liveRevisionId: { not: null } },
    select: {
      id: true,
      priceCents: true,
      liveRevisionId: true,
      seller: { select: { id: true, userId: true } },
    },
  })
  if (!product?.liveRevisionId) return { ok: false, reason: 'NOT_FOUND' }
  if (product.seller.userId === userId) return { ok: false, reason: 'OWN_PRODUCT' }
  if (product.priceCents !== 0) return { ok: false, reason: 'NOT_FREE' }

  const owned = await prisma.entitlement.findFirst({
    where: { userId, productId: product.id, revokedAt: null },
    select: { id: true },
  })
  if (owned) return { ok: true, alreadyOwned: true }

  try {
    await prisma.$transaction(async (tx) => {
      const order = await tx.order.create({
        data: {
          buyerId: userId,
          status: 'PAID',
          totalCents: 0,
          paidAt: now,
          items: {
            create: [
              {
                productId: product.id,
                revisionId: product.liveRevisionId as string,
                sellerId: product.seller.id,
                priceCents: 0,
                commissionBps: 0,
                platformFeeCents: 0,
                sellerAmountCents: 0,
                availableAt: now,
                status: 'PAID',
              },
            ],
          },
        },
        select: { items: { select: { id: true } } },
      })
      const item = order.items[0]
      if (!item) throw new Error('Pedido grátis sem item')
      await tx.entitlement.create({
        data: { userId, productId: product.id, orderItemId: item.id },
      })
    })
  } catch (error) {
    // Duas abas ao mesmo tempo: o índice único parcial deixa só um acesso ativo
    // (a transação inteira, pedido incluído, é desfeita).
    if (isUniqueViolation(error)) return { ok: true, alreadyOwned: true }
    throw error
  }
  return { ok: true, alreadyOwned: false }
}
