import { beforeEach, describe, expect, test, vi } from 'vitest'

const productFindFirst = vi.fn()
const entitlementFindFirst = vi.fn()
const upsert = vi.fn()

vi.mock('server-only', () => ({}))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    product: { findFirst: productFindFirst },
    entitlement: { findFirst: entitlementFindFirst },
    productReview: { upsert },
  },
}))

const { saveProductReview } = await import('./productReviewService')

const input = { productSlug: 'plexi', rating: 4, text: 'Timbre muito bom no Helix.' }

beforeEach(() => {
  vi.resetAllMocks()
  productFindFirst.mockResolvedValue({ id: 'p1' })
  entitlementFindFirst.mockResolvedValue({ id: 'e1' })
  upsert.mockResolvedValue({})
})

describe('saveProductReview', () => {
  test('produto precisa estar no ar: filtra publicado, com versão no ar e vendedor ativo', async () => {
    await saveProductReview('u1', input)
    expect(productFindFirst.mock.calls[0][0].where).toEqual({
      slug: 'plexi',
      status: 'PUBLISHED',
      liveRevisionId: { not: null },
      seller: { status: 'ACTIVE' },
    })
  })

  test('produto inexistente/fora do ar: NOT_FOUND, sem checar compra e sem gravar', async () => {
    productFindFirst.mockResolvedValue(null)
    expect(await saveProductReview('u1', input)).toEqual({
      ok: false,
      reason: 'NOT_FOUND',
    })
    expect(entitlementFindFirst).not.toHaveBeenCalled()
    expect(upsert).not.toHaveBeenCalled()
  })

  test('exige acesso ativo: consulta Entitlement não revogado do usuário e produto', async () => {
    await saveProductReview('u1', input)
    expect(entitlementFindFirst.mock.calls[0][0].where).toEqual({
      userId: 'u1',
      productId: 'p1',
      revokedAt: null,
    })
  })

  test('quem não comprou (ou teve o acesso revogado): NOT_BUYER e nada é gravado', async () => {
    entitlementFindFirst.mockResolvedValue(null)
    expect(await saveProductReview('u1', input)).toEqual({
      ok: false,
      reason: 'NOT_BUYER',
    })
    expect(upsert).not.toHaveBeenCalled()
  })

  test('comprador: upsert por productId_userId (avaliar de novo troca a anterior)', async () => {
    expect(await saveProductReview('u1', input)).toEqual({ ok: true })
    expect(upsert).toHaveBeenCalledWith({
      where: { productId_userId: { productId: 'p1', userId: 'u1' } },
      create: {
        productId: 'p1',
        userId: 'u1',
        rating: 4,
        text: 'Timbre muito bom no Helix.',
      },
      update: { rating: 4, text: 'Timbre muito bom no Helix.' },
    })
  })
})
