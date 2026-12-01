import { createTranslator } from 'next-intl'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import errors from '@/messages/pt-BR/errors.json'

const getCurrentSeller = vi.fn()
const createSellerCoverUpload = vi.fn()
const confirmSellerCover = vi.fn()
const revalidatePath = vi.fn()

vi.mock('next-intl/server', () => ({
  getTranslations: async () =>
    createTranslator({ locale: 'pt-BR', messages: { errors }, namespace: 'errors' }),
}))
vi.mock('next/cache', () => ({ revalidatePath }))
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))
vi.mock('@/lib/auth', () => ({ getSession: vi.fn() }))
vi.mock('@/server/queries/sellerQueries', () => ({ getCurrentSeller }))
vi.mock('@/server/services/sellerCoverService', () => ({
  createSellerCoverUpload,
  confirmSellerCover,
}))
vi.mock('@/server/services/sellerService', () => ({
  becomeSeller: vi.fn(),
  updateSellerProfile: vi.fn(),
}))

const { confirmSellerCoverAction, requestSellerCoverUploadAction } = await import(
  './sellerActions'
)
const { SELLER_COVER_MAX_BYTES } = await import('@/schemas/sellerSchema')

function sellerContext(status = 'ACTIVE') {
  return {
    user: { id: 'u1' },
    seller: { id: 's1', slug: 'davi', status },
  }
}

const KEY = 'seller-covers/s1/novo.webp'

beforeEach(() => {
  vi.resetAllMocks()
  getCurrentSeller.mockResolvedValue(sellerContext())
  createSellerCoverUpload.mockResolvedValue({
    method: 'PUT',
    url: 'https://r2.test/put',
    key: KEY,
  })
  confirmSellerCover.mockResolvedValue(`https://cdn.test/${KEY}`)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('requestSellerCoverUploadAction', () => {
  const input = { contentType: 'image/webp' as const, size: 2048 }

  test('sucesso: pede a URL com o id do vendedor da sessão', async () => {
    expect(await requestSellerCoverUploadAction(input)).toEqual({
      success: true,
      data: { method: 'PUT', url: 'https://r2.test/put', key: KEY },
    })
    expect(createSellerCoverUpload).toHaveBeenCalledWith('s1', 'image/webp', 2048)
  })

  test('maior que 5 MB devolve a mensagem traduzida e não consulta a sessão', async () => {
    const r = await requestSellerCoverUploadAction({
      ...input,
      size: SELLER_COVER_MAX_BYTES + 1,
    })
    expect(r).toEqual({ success: false, error: errors.coverTooLarge })
    expect(getCurrentSeller).not.toHaveBeenCalled()
    expect(createSellerCoverUpload).not.toHaveBeenCalled()
  })

  test.each([
    ['tamanho zero', { contentType: 'image/png', size: 0 }],
    ['nulo', null],
  ])('entrada inválida (%s): falha genérica e não chama o serviço', async (_n, bad) => {
    const r = await requestSellerCoverUploadAction(bad as never)
    expect(r).toEqual({ success: false, error: errors.invalidData })
    expect(createSellerCoverUpload).not.toHaveBeenCalled()
  })

  test('tipo não permitido: mensagem coverInvalidType e não chama o serviço', async () => {
    const r = await requestSellerCoverUploadAction({
      contentType: 'image/gif',
      size: 10,
    } as never)
    expect(r).toEqual({ success: false, error: errors.coverInvalidType })
    expect(createSellerCoverUpload).not.toHaveBeenCalled()
  })

  test('sem vendedor na sessão: SESSION_EXPIRED', async () => {
    getCurrentSeller.mockResolvedValue(null)
    expect(await requestSellerCoverUploadAction(input)).toEqual({
      success: false,
      error: errors.sessionExpired,
      code: 'SESSION_EXPIRED',
    })
    expect(createSellerCoverUpload).not.toHaveBeenCalled()
  })

  test('vendedor suspenso: recusa genérica sem chamar o serviço', async () => {
    getCurrentSeller.mockResolvedValue(sellerContext('SUSPENDED'))
    expect(await requestSellerCoverUploadAction(input)).toEqual({
      success: false,
      error: errors.actionFailed,
    })
    expect(createSellerCoverUpload).not.toHaveBeenCalled()
  })

  test('exceção do serviço (ex.: R2 não configurado) vira falha genérica', async () => {
    createSellerCoverUpload.mockRejectedValue(new Error('R2 não configurado'))
    expect(await requestSellerCoverUploadAction(input)).toEqual({
      success: false,
      error: errors.actionFailed,
    })
  })

  test('não revalida nada (só pede URL)', async () => {
    await requestSellerCoverUploadAction(input)
    expect(revalidatePath).not.toHaveBeenCalled()
  })
})

describe('confirmSellerCoverAction', () => {
  test('sucesso: confirma com o id da sessão, revalida a vitrine e devolve a URL', async () => {
    expect(await confirmSellerCoverAction({ key: KEY })).toEqual({
      success: true,
      data: { coverUrl: `https://cdn.test/${KEY}` },
    })
    expect(confirmSellerCover).toHaveBeenCalledWith('s1', KEY)
    expect(revalidatePath).toHaveBeenCalledWith('/stores/davi')
  })

  test.each([
    ['chave vazia', { key: '' }],
    ['chave longa demais', { key: 'x'.repeat(513) }],
    ['sem chave', {}],
  ])('entrada inválida (%s): falha e não confirma', async (_n, bad) => {
    const r = await confirmSellerCoverAction(bad as never)
    expect(r).toEqual({ success: false, error: errors.invalidData })
    expect(confirmSellerCover).not.toHaveBeenCalled()
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  test('sem vendedor na sessão: SESSION_EXPIRED', async () => {
    getCurrentSeller.mockResolvedValue(null)
    const r = await confirmSellerCoverAction({ key: KEY })
    expect(r).toMatchObject({ success: false, code: 'SESSION_EXPIRED' })
    expect(confirmSellerCover).not.toHaveBeenCalled()
  })

  test('vendedor suspenso: recusa e não grava', async () => {
    getCurrentSeller.mockResolvedValue(sellerContext('SUSPENDED'))
    expect(await confirmSellerCoverAction({ key: KEY })).toEqual({
      success: false,
      error: errors.actionFailed,
    })
    expect(confirmSellerCover).not.toHaveBeenCalled()
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  test('recusa do serviço (chave de outro vendedor, upload grande) vira falha genérica sem revalidar', async () => {
    confirmSellerCover.mockRejectedValue(
      new Error('Chave de capa não pertence a este vendedor'),
    )
    expect(await confirmSellerCoverAction({ key: 'seller-covers/s2/x.png' })).toEqual({
      success: false,
      error: errors.actionFailed,
    })
    expect(revalidatePath).not.toHaveBeenCalled()
  })
})
