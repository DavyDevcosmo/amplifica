'use server'

import { revalidatePath } from 'next/cache'
import { getTranslations } from 'next-intl/server'
import { type ActionResult, fail, ok } from '@/lib/actionResult'
import { invalidInputFailure } from '@/lib/authErrors'
import {
  type RejectRevisionInput,
  rejectRevisionSchema,
  revisionIdSchema,
} from '@/schemas/reviewSchema'
import { getAdminUser } from '@/server/queries/adminQueries'
import {
  approveRevision,
  RevisionAlreadyReviewedError,
  RevisionNotFoundError,
  rejectRevision,
} from '@/server/services/reviewService'

async function notAdminFailure(): Promise<ActionResult<never>> {
  const t = await getTranslations('errors')
  return fail(t('admin.notAdmin'), { code: 'NOT_ADMIN' })
}

async function reviewFailure(error: unknown): Promise<ActionResult<never>> {
  const t = await getTranslations('errors')
  if (error instanceof RevisionNotFoundError) {
    return fail(t('admin.revisionNotFound'), { code: 'REVISION_NOT_FOUND' })
  }
  if (error instanceof RevisionAlreadyReviewedError) {
    return fail(t('admin.alreadyReviewed'), { code: 'ALREADY_REVIEWED' })
  }
  console.error('[review]', error)
  return fail(t('actionFailed'))
}

// A fila, a página da versão e a lista do vendedor mostram o resultado.
function revalidateReview(revisionId: string) {
  revalidatePath('/admin/products')
  revalidatePath(`/admin/products/${revisionId}`)
  revalidatePath('/seller/products')
}

export async function approveRevisionAction(
  revisionId: string,
): Promise<ActionResult<null>> {
  const id = revisionIdSchema.safeParse(revisionId)
  if (!id.success) return reviewFailure(new RevisionNotFoundError())

  // papel lido do banco: o cookie de sessão pode estar até 5 min atrasado
  const admin = await getAdminUser()
  if (!admin) return notAdminFailure()

  try {
    await approveRevision(admin.id, id.data)
    revalidateReview(id.data)
    return ok(null)
  } catch (error) {
    return reviewFailure(error)
  }
}

export async function rejectRevisionAction(
  input: RejectRevisionInput,
): Promise<ActionResult<null>> {
  const parsed = rejectRevisionSchema.safeParse(input)
  if (!parsed.success) return invalidInputFailure(parsed.error.issues[0]?.message)

  const admin = await getAdminUser()
  if (!admin) return notAdminFailure()

  try {
    await rejectRevision(admin.id, parsed.data.revisionId, parsed.data.reason)
    revalidateReview(parsed.data.revisionId)
    return ok(null)
  } catch (error) {
    return reviewFailure(error)
  }
}
