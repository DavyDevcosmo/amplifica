import { createTranslator } from 'next-intl'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import errors from '@/messages/pt-BR/errors.json'

const getSession = vi.fn()
const saveProductReview = vi.fn()
const revalidatePath = vi.fn()

vi.mock('next-intl/server', () => ({
  getTranslations: async () =>
    createTranslator({ locale: 'pt-BR', messages: { errors }, namespace: 'errors' }),
}))
vi.mock('next/cache', () => ({ revalidatePath }))
vi.mock('@/lib/auth', () => ({ getSession }))
vi.mock('@/server/services/productReviewService', () => ({ saveProductReview }))

const { saveProductReviewAction } = await import('./productReviewActions')

const session = (status = 'ACTIVE') => ({
  user: { id: 'u1', email: 'u1@example.com', status },
})
const input = { productSlug: 'plexi', rating: 5, text: 'Timbre excelente no Helix.' }

beforeEach(() => {
  vi.resetAllMocks()
  getSession.mockResolvedValue(session())
  saveProductReview.mockResolvedValue({ ok: true })
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('saveProductReviewAction', () => {
  test('sem sessão: falha e não grava', async () => {
    getSession.mockResolvedValue(null)
    const r = await saveProductReviewAction(input)
    expect(r.success).toBe(false)
    expect(saveProductReview).not.toHaveBeenCalled()
  })

  test.each([
    ['nota 0', { ...input, rating: 0 }],
    ['nota 6', { ...input, rating: 6 }],
    ['nota fracionada', { ...input, rating: 3.5 }],
    ['texto curto (<10)', { ...input, text: 'curto' }],
    ['texto só com espaços', { ...input, text: '           ' }],
    ['texto longo (>1000)', { ...input, text: 'a'.repeat(1001) }],
    ['sem slug', { ...input, productSlug: '' }],
    ['nulo', null],
  ])('entrada inválida (%s): falha e não grava', async (_n, bad) => {
    const r = await saveProductReviewAction(bad)
    expect(r.success).toBe(false)
    expect(saveProductReview).not.toHaveBeenCalled()
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  test('texto curto devolve a mensagem traduzida do schema', async () => {
    const r = await saveProductReviewAction({ ...input, text: 'curto' })
    expect(r.success).toBe(false)
    if (!r.success) expect(r.error).toBe(errors.reviewTextTooShort)
  })

  test('usuário que não está ACTIVE: recusa genérica', async () => {
    getSession.mockResolvedValue(session('SUSPENDED'))
    expect(await saveProductReviewAction(input)).toEqual({
      success: false,
      error: errors.actionFailed,
    })
    expect(saveProductReview).not.toHaveBeenCalled()
  })

  test('recusa NOT_FOUND vira erro traduzido com code e sem revalidar', async () => {
    saveProductReview.mockResolvedValue({ ok: false, reason: 'NOT_FOUND' })
    expect(await saveProductReviewAction(input)).toEqual({
      success: false,
      error: errors.productReview.NOT_FOUND,
      code: 'NOT_FOUND',
    })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  test('recusa NOT_BUYER vira erro traduzido com code e sem revalidar', async () => {
    saveProductReview.mockResolvedValue({ ok: false, reason: 'NOT_BUYER' })
    expect(await saveProductReviewAction(input)).toEqual({
      success: false,
      error: errors.productReview.NOT_BUYER,
      code: 'NOT_BUYER',
    })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  test('exceção do serviço vira falha genérica', async () => {
    saveProductReview.mockRejectedValue(new Error('banco fora'))
    expect(await saveProductReviewAction(input)).toEqual({
      success: false,
      error: errors.actionFailed,
    })
  })

  test('sucesso: grava com o id da sessão, texto aparado, e revalida a página do produto', async () => {
    const r = await saveProductReviewAction({
      ...input,
      text: '  Timbre excelente no Helix.  ',
    })
    expect(r).toEqual({ success: true, data: null })
    expect(saveProductReview).toHaveBeenCalledWith('u1', input)
    expect(revalidatePath).toHaveBeenCalledWith('/products/plexi')
  })

  test('id de usuário enviado pelo cliente é ignorado', async () => {
    await saveProductReviewAction({ ...input, userId: 'outro' })
    expect(saveProductReview).toHaveBeenCalledWith('u1', input)
  })
})
