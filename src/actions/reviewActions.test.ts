import { createTranslator } from 'next-intl'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import errors from '@/messages/pt-BR/errors.json'

const getAdminUser = vi.fn()
const approveRevision = vi.fn()
const rejectRevision = vi.fn()
const revalidatePath = vi.fn()

class RevisionNotFoundError extends Error {}
class RevisionAlreadyReviewedError extends Error {}

vi.mock('next-intl/server', () => ({
  getTranslations: async () =>
    createTranslator({ locale: 'pt-BR', messages: { errors }, namespace: 'errors' }),
}))
vi.mock('next/cache', () => ({ revalidatePath }))
vi.mock('@/server/queries/adminQueries', () => ({ getAdminUser }))
vi.mock('@/server/services/reviewService', () => ({
  approveRevision,
  rejectRevision,
  RevisionNotFoundError,
  RevisionAlreadyReviewedError,
}))

const { approveRevisionAction, rejectRevisionAction } = await import('./reviewActions')

const REASON = 'Falta a prévia de áudio do pack.'

describe('reviewActions', () => {
  beforeEach(() => {
    for (const fn of [getAdminUser, approveRevision, rejectRevision, revalidatePath]) {
      fn.mockReset()
    }
  })

  test('quem não é admin recebe falha NOT_ADMIN e nada é decidido', async () => {
    getAdminUser.mockResolvedValue(null)

    const approved = await approveRevisionAction('r1')
    const rejected = await rejectRevisionAction({ revisionId: 'r1', reason: REASON })

    expect(approved).toMatchObject({ success: false, code: 'NOT_ADMIN' })
    expect(rejected).toMatchObject({ success: false, code: 'NOT_ADMIN' })
    expect(approveRevision).not.toHaveBeenCalled()
    expect(rejectRevision).not.toHaveBeenCalled()
  })

  test('motivo curto falha antes de tudo', async () => {
    const result = await rejectRevisionAction({ revisionId: 'r1', reason: 'curto' })
    expect(result).toEqual({
      success: false,
      error: 'Escreva o motivo com pelo menos 10 caracteres.',
    })
    expect(getAdminUser).not.toHaveBeenCalled()
    expect(rejectRevision).not.toHaveBeenCalled()
  })

  test('versão já analisada vira ALREADY_REVIEWED', async () => {
    getAdminUser.mockResolvedValue({ id: 'admin-1' })
    approveRevision.mockRejectedValue(new RevisionAlreadyReviewedError())
    expect(await approveRevisionAction('r1')).toMatchObject({
      success: false,
      code: 'ALREADY_REVIEWED',
    })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  test('aprovar: chama o service com o admin do banco e revalida as telas', async () => {
    getAdminUser.mockResolvedValue({ id: 'admin-1' })
    approveRevision.mockResolvedValue({ productId: 'p1' })

    expect(await approveRevisionAction(' r1 ')).toEqual({ success: true, data: null })
    expect(approveRevision).toHaveBeenCalledWith('admin-1', 'r1')
    expect(revalidatePath).toHaveBeenCalledWith('/admin/products')
    expect(revalidatePath).toHaveBeenCalledWith('/seller/products')
  })

  test('rejeitar: passa o motivo aparado', async () => {
    getAdminUser.mockResolvedValue({ id: 'admin-1' })
    rejectRevision.mockResolvedValue({ productId: 'p1' })

    await rejectRevisionAction({ revisionId: 'r1', reason: `  ${REASON}  ` })
    expect(rejectRevision).toHaveBeenCalledWith('admin-1', 'r1', REASON)
  })
})
