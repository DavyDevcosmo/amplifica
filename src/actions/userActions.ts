'use server'

import { headers } from 'next/headers'
import { type ActionResult, fail, ok } from '@/lib/actionResult'
import { auth, getSession, refreshSessionCache } from '@/lib/auth'
import {
  authFailure,
  invalidInputFailure,
  sessionExpiredFailure,
} from '@/lib/authErrors'
import type { UploadTarget } from '@/lib/uploadTarget'
import {
  type AvatarUploadInput,
  avatarUploadSchema,
  type ChangePasswordInput,
  type ConfirmAvatarInput,
  changePasswordSchema,
  confirmAvatarSchema,
  type SetPasswordInput,
  setPasswordSchema,
  type UpdateProfileInput,
  updateProfileSchema,
} from '@/schemas/userSchema'
import { confirmAvatar, createAvatarUpload } from '@/server/services/avatarService'
import { notifyPasswordChanged } from '@/server/services/securityEmailService'

export async function updateProfileAction(
  input: UpdateProfileInput,
): Promise<ActionResult<null>> {
  const parsed = updateProfileSchema.safeParse(input)
  if (!parsed.success) {
    return invalidInputFailure(parsed.error.issues[0]?.message)
  }

  const session = await getSession()
  if (!session) return sessionExpiredFailure()

  try {
    await auth.api.updateUser({
      body: { name: parsed.data.name },
      headers: await headers(),
    })
    return ok(null)
  } catch (error) {
    return authFailure(error)
  }
}

export async function changePasswordAction(
  input: ChangePasswordInput,
): Promise<ActionResult<null>> {
  const parsed = changePasswordSchema.safeParse(input)
  if (!parsed.success) {
    return invalidInputFailure(parsed.error.issues[0]?.message)
  }

  const session = await getSession()
  if (!session) return sessionExpiredFailure()

  try {
    await auth.api.changePassword({
      body: {
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
        // sempre encerra as outras sessões; a atual continua ativa
        revokeOtherSessions: true,
      },
      headers: await headers(),
    })
  } catch (error) {
    return authFailure(error)
  }

  notifyPasswordChanged(session.user.email)
  return ok(null)
}

// Só pra conta sem senha (entrou pelo Google). `setPassword` não existe no
// client do Better Auth — por isso passa por aqui, no servidor.
export async function setPasswordAction(
  input: SetPasswordInput,
): Promise<ActionResult<null>> {
  const parsed = setPasswordSchema.safeParse(input)
  if (!parsed.success) {
    return invalidInputFailure(parsed.error.issues[0]?.message)
  }

  const session = await getSession()
  if (!session) return sessionExpiredFailure()

  try {
    await auth.api.setPassword({
      body: { newPassword: parsed.data.newPassword },
      headers: await headers(),
    })
    return ok(null)
  } catch (error) {
    return authFailure(error)
  }
}

export async function requestAvatarUploadAction(
  input: AvatarUploadInput,
): Promise<ActionResult<UploadTarget>> {
  const parsed = avatarUploadSchema.safeParse(input)
  if (!parsed.success) {
    return invalidInputFailure(parsed.error.issues[0]?.message)
  }

  const session = await getSession()
  if (!session) return sessionExpiredFailure()

  try {
    const upload = await createAvatarUpload(
      session.user.id,
      parsed.data.contentType,
      parsed.data.size,
    )
    return ok(upload)
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'Falha ao gerar upload')
  }
}

export async function confirmAvatarAction(
  input: ConfirmAvatarInput,
): Promise<ActionResult<{ imageUrl: string }>> {
  const parsed = confirmAvatarSchema.safeParse(input)
  if (!parsed.success) {
    return invalidInputFailure(parsed.error.issues[0]?.message)
  }

  const session = await getSession()
  if (!session) return sessionExpiredFailure()

  try {
    const imageUrl = await confirmAvatar(session.user.id, parsed.data.key)
    await refreshSessionCache()
    return ok({ imageUrl })
  } catch (error) {
    return fail(error instanceof Error ? error.message : 'Falha ao confirmar avatar')
  }
}
