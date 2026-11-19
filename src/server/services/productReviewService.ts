import 'server-only'
import { prisma } from '@/lib/prisma'

export type SaveReviewResult =
  | { ok: true }
  | { ok: false; reason: 'NOT_FOUND' | 'NOT_BUYER' }

/**
 * Salva a avaliação de quem comprou o produto (uma por usuário e produto:
 * enviar de novo troca a anterior). Exige acesso ativo (Entitlement) e produto
 * no ar. A nota e o texto já vêm validados pelo schema.
 */
export async function saveProductReview(
  userId: string,
  input: { productSlug: string; rating: number; text: string },
): Promise<SaveReviewResult> {
  const product = await prisma.product.findFirst({
    where: {
      slug: input.productSlug,
      status: 'PUBLISHED',
      liveRevisionId: { not: null },
      seller: { status: 'ACTIVE' },
    },
    select: { id: true },
  })
  if (!product) return { ok: false, reason: 'NOT_FOUND' }

  const owned = await prisma.entitlement.findFirst({
    where: { userId, productId: product.id, revokedAt: null },
    select: { id: true },
  })
  if (!owned) return { ok: false, reason: 'NOT_BUYER' }

  await prisma.productReview.upsert({
    where: { productId_userId: { productId: product.id, userId } },
    create: { productId: product.id, userId, rating: input.rating, text: input.text },
    update: { rating: input.rating, text: input.text },
  })
  return { ok: true }
}
