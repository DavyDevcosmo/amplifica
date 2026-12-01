'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { type ActionResult, fail, ok } from '@/lib/actionResult'
import { getSession } from '@/lib/auth'
import { invalidInputFailure, sessionExpiredFailure } from '@/lib/authErrors'
import type { UploadTarget } from '@/lib/uploadTarget'
import {
  type BecomeSellerInput,
  becomeSellerSchema,
  type ConfirmSellerCoverInput,
  confirmSellerCoverSchema,
  type SellerCoverUploadInput,
  type SellerProfileInput,
  sellerCoverUploadSchema,
  sellerProfileSchema,
} from '@/schemas/sellerSchema'
import { getCurrentSeller } from '@/server/queries/sellerQueries'
import {
  confirmSellerCover,
  createSellerCoverUpload,
} from '@/server/services/sellerCoverService'
import { becomeSeller, updateSellerProfile } from '@/server/services/sellerService'

export async function becomeSellerAction(
  input: BecomeSellerInput,
): Promise<ActionResult<null>> {
  const parsed = becomeSellerSchema.safeParse(input)
  if (!parsed.success) {
    return invalidInputFailure(parsed.error.issues[0]?.message)
  }

  const session = await getSession()
  if (!session) return sessionExpiredFailure()

  try {
    await becomeSeller(session.user.id, parsed.data)
  } catch (error) {
    console.error('[seller]', error)
    const t = await getTranslations('errors')
    return fail(t('actionFailed'))
  }

  // fora do try/catch: redirect() lança um erro de controle do Next
  redirect('/seller')
}

export async function updateSellerProfileAction(
  input: SellerProfileInput,
): Promise<ActionResult<null>> {
  const parsed = sellerProfileSchema.safeParse(input)
  if (!parsed.success) {
    return invalidInputFailure(parsed.error.issues[0]?.message)
  }

  const context = await getCurrentSeller()
  if (!context) return sessionExpiredFailure()
  const t = await getTranslations('errors')
  if (context.seller.status === 'SUSPENDED') return fail(t('actionFailed'))

  try {
    await updateSellerProfile(context.seller.id, parsed.data)
  } catch (error) {
    console.error('[seller]', error)
    return fail(t('actionFailed'))
  }

  // o nome aparece na barra lateral (layout) e a prévia/vitrine usam o perfil
  revalidatePath('/seller', 'layout')
  return ok(null)
}

export async function requestSellerCoverUploadAction(
  input: SellerCoverUploadInput,
): Promise<ActionResult<UploadTarget>> {
  const parsed = sellerCoverUploadSchema.safeParse(input)
  if (!parsed.success) {
    return invalidInputFailure(parsed.error.issues[0]?.message)
  }

  const context = await getCurrentSeller()
  if (!context) return sessionExpiredFailure()
  const t = await getTranslations('errors')
  if (context.seller.status === 'SUSPENDED') return fail(t('actionFailed'))

  try {
    const upload = await createSellerCoverUpload(
      context.seller.id,
      parsed.data.contentType,
      parsed.data.size,
    )
    return ok(upload)
  } catch (error) {
    console.error('[seller]', error)
    return fail(t('actionFailed'))
  }
}

export async function confirmSellerCoverAction(
  input: ConfirmSellerCoverInput,
): Promise<ActionResult<{ coverUrl: string }>> {
  const parsed = confirmSellerCoverSchema.safeParse(input)
  if (!parsed.success) {
    return invalidInputFailure(parsed.error.issues[0]?.message)
  }

  const context = await getCurrentSeller()
  if (!context) return sessionExpiredFailure()
  const t = await getTranslations('errors')
  if (context.seller.status === 'SUSPENDED') return fail(t('actionFailed'))

  let coverUrl: string
  try {
    coverUrl = await confirmSellerCover(context.seller.id, parsed.data.key)
  } catch (error) {
    console.error('[seller]', error)
    return fail(t('actionFailed'))
  }

  revalidatePath(`/stores/${context.seller.slug}`)
  return ok({ coverUrl })
}
