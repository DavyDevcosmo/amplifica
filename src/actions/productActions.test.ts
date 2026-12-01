import { createTranslator } from 'next-intl'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import errors from '@/messages/pt-BR/errors.json'

const getCurrentSeller = vi.fn()
const createProductDraft = vi.fn()
const saveProductDraft = vi.fn()
const submitProductForReview = vi.fn()
const requestProductUpload = vi.fn()
const revalidatePath = vi.fn()

class ProductNotFoundError extends Error {}
class ProductLockedError extends Error {}
class ProductIncompleteError extends Error {
  missing: string[] = []
}
class UploadRejectedError extends Error {}
class UploadsUnavailableError extends Error {}

vi.mock('next-intl/server', () => ({
  getTranslations: async () =>
    createTranslator({ locale: 'pt-BR', messages: { errors }, namespace: 'errors' }),
}))
vi.mock('next/cache', () => ({ revalidatePath }))
vi.mock('@/server/queries/sellerQueries', () => ({ getCurrentSeller }))
vi.mock('@/server/services/productService', () => ({
  createProductDraft,
  saveProductDraft,
  submitProductForReview,
  ProductNotFoundError,
  ProductLockedError,
  ProductIncompleteError,
}))
vi.mock('@/server/services/productFileService', () => ({
  confirmProductUpload: vi.fn(),
  removeProductFile: vi.fn(),
  requestProductUpload,
  UploadRejectedError,
  UploadsUnavailableError,
}))

const {
  createProductDraftAction,
  saveProductDraftAction,
  submitProductAction,
  requestProductUploadAction,
} = await import('./productActions')

type Status = 'NOT_STARTED' | 'PENDING' | 'VERIFIED' | 'RESTRICTED'

function sellerWith(stripeAccountStatus: Status, status = 'ACTIVE') {
  return { user: { id: 'u1' }, seller: { id: 's1', status, stripeAccountStatus } }
}

const STRIPE_REQUIRED = {
  success: false,
  code: 'STRIPE_REQUIRED',
  error: errors.seller.stripeRequired,
}

describe('productActions — conta Stripe verificada', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    createProductDraft.mockResolvedValue({ productId: 'p1' })
    saveProductDraft.mockResolvedValue(undefined)
    submitProductForReview.mockResolvedValue(undefined)
  })

  describe.each(['NOT_STARTED', 'PENDING', 'RESTRICTED'] as const)(
    'vendedor %s',
    (status) => {
      test('criar produto é recusado com STRIPE_REQUIRED', async () => {
        getCurrentSeller.mockResolvedValue(sellerWith(status))
        expect(await createProductDraftAction({})).toEqual(STRIPE_REQUIRED)
        expect(createProductDraft).not.toHaveBeenCalled()
        expect(revalidatePath).not.toHaveBeenCalled()
      })

      test('enviar para análise é recusado com STRIPE_REQUIRED', async () => {
        getCurrentSeller.mockResolvedValue(sellerWith(status))
        expect(await submitProductAction('p1')).toEqual(STRIPE_REQUIRED)
        expect(submitProductForReview).not.toHaveBeenCalled()
      })

      test('salvar rascunho existente continua permitido', async () => {
        getCurrentSeller.mockResolvedValue(sellerWith(status))
        expect(await saveProductDraftAction('p1', { title: 'Pack' })).toEqual({
          success: true,
          data: null,
        })
        expect(saveProductDraft).toHaveBeenCalledWith(
          's1',
          'p1',
          expect.objectContaining({ title: 'Pack' }),
        )
      })

      test('pedir upload de arquivo continua permitido', async () => {
        getCurrentSeller.mockResolvedValue(sellerWith(status))
        requestProductUpload.mockResolvedValue({
          method: 'PUT',
          url: 'https://r2.test/put',
          key: 'k',
        })
        const result = await requestProductUploadAction({
          productId: 'p1',
          kind: 'DELIVERABLE',
          fileName: 'preset.zip',
          contentType: 'application/zip',
          sizeBytes: 1024,
        })
        expect(result).toEqual({
          success: true,
          data: { method: 'PUT', url: 'https://r2.test/put', key: 'k' },
        })
        expect(requestProductUpload).toHaveBeenCalledWith(
          's1',
          expect.objectContaining({ productId: 'p1', kind: 'DELIVERABLE' }),
        )
      })
    },
  )

  test('VERIFIED cria o rascunho e revalida a lista', async () => {
    getCurrentSeller.mockResolvedValue(sellerWith('VERIFIED'))
    expect(await createProductDraftAction({ title: 'Pack' })).toEqual({
      success: true,
      data: { productId: 'p1' },
    })
    expect(createProductDraft).toHaveBeenCalledWith(
      's1',
      expect.objectContaining({ title: 'Pack' }),
    )
    expect(revalidatePath).toHaveBeenCalledWith('/seller/products')
  })

  test('VERIFIED envia para análise', async () => {
    getCurrentSeller.mockResolvedValue(sellerWith('VERIFIED'))
    expect(await submitProductAction('p1')).toEqual({ success: true, data: null })
    expect(submitProductForReview).toHaveBeenCalledWith('s1', 'p1')
  })

  test('suspenso tem precedência sobre o gate da Stripe (falha genérica)', async () => {
    getCurrentSeller.mockResolvedValue(sellerWith('NOT_STARTED', 'SUSPENDED'))
    const result = await createProductDraftAction({})
    expect(result).toEqual({ success: false, error: errors.actionFailed })
  })

  test('input inválido falha antes de consultar o vendedor', async () => {
    const result = await createProductDraftAction({ title: 'x'.repeat(500) })
    expect(result.success).toBe(false)
    expect(getCurrentSeller).not.toHaveBeenCalled()
  })
})
