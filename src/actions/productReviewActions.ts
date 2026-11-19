'use server'

import { revalidatePath } from 'next/cache'
import { getTranslations } from 'next-intl/server'
import { type ActionResult, fail, ok } from '@/lib/actionResult'
import { getSession } from '@/lib/auth'
import { invalidInputFailure, sessionExpiredFailure } from '@/lib/authErrors'
import { productReviewSchema } from '@/schemas/productReviewSchema'
import { saveProductReview } from '@/server/services/productReviewService'

// Cria ou edita a avaliação do usuário logado (só quem comprou: NOT_BUYER).
export async function saveProductReviewAction(
  input: unknown,
): Promise<ActionResult<null>> {
  const session = await getSession()
  if (!session) return sessionExpiredFailure()

  const parsed = productReviewSchema.safeParse(input)
  if (!parsed.success) return invalidInputFailure(parsed.error.issues[0]?.message)

  const t = await getTranslations('errors')
  if (session.user.status !== 'ACTIVE') return fail(t('actionFailed'))

  try {
    const result = await saveProductReview(session.user.id, parsed.data)
    if (!result.ok)
      return fail(t(`productReview.${result.reason}`), { code: result.reason })
    revalidatePath(`/products/${parsed.data.productSlug}`)
    return ok(null)
  } catch (error) {
    console.error('[productReview]', error)
    return fail(t('actionFailed'))
  }
}
