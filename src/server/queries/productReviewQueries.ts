import 'server-only'
import { prisma } from '@/lib/prisma'

export type MyReviewState =
  | { state: 'signedOut' }
  | { state: 'notBuyer' }
  | { state: 'canReview' }

/** O que o usuário pode fazer na seção de avaliações deste produto. */
export async function getMyReviewState(
  slug: string,
  userId: string | undefined,
): Promise<MyReviewState> {
  if (!userId) return { state: 'signedOut' }

  const owned = await prisma.entitlement.findFirst({
    where: { userId, revokedAt: null, product: { slug } },
    select: { id: true },
  })
  return { state: owned ? 'canReview' : 'notBuyer' }
}
