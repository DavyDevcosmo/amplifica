import { beforeEach, describe, expect, test, vi } from 'vitest'

const entitlementFindFirst = vi.fn()
const reviewFindFirst = vi.fn()

vi.mock('server-only', () => ({}))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    entitlement: { findFirst: entitlementFindFirst },
    productReview: { findFirst: reviewFindFirst },
  },
}))

const { getMyReviewState } = await import('./productReviewQueries')

beforeEach(() => {
  vi.resetAllMocks()
})

describe('getMyReviewState', () => {
  test('sem usuário: signedOut, sem consultar o banco', async () => {
    expect(await getMyReviewState('plexi', undefined)).toEqual({ state: 'signedOut' })
    expect(entitlementFindFirst).not.toHaveBeenCalled()
    expect(reviewFindFirst).not.toHaveBeenCalled()
  })

  test('logado sem acesso ao produto: notBuyer', async () => {
    entitlementFindFirst.mockResolvedValue(null)
    expect(await getMyReviewState('plexi', 'u1')).toEqual({ state: 'notBuyer' })
  })

  test('comprador com acesso ativo: canReview, sem `mine`', async () => {
    entitlementFindFirst.mockResolvedValue({ id: 'e1' })
    const result = await getMyReviewState('plexi', 'u1')
    expect(result).toEqual({ state: 'canReview' })
    expect(result).not.toHaveProperty('mine')
  })

  test('consulta Entitlement não revogado pelo slug do produto', async () => {
    entitlementFindFirst.mockResolvedValue(null)
    await getMyReviewState('plexi', 'u1')
    expect(entitlementFindFirst).toHaveBeenCalledWith({
      where: { userId: 'u1', revokedAt: null, product: { slug: 'plexi' } },
      select: { id: true },
    })
  })

  test('não consulta mais a avaliação existente', async () => {
    entitlementFindFirst.mockResolvedValue({ id: 'e1' })
    await getMyReviewState('plexi', 'u1')
    expect(reviewFindFirst).not.toHaveBeenCalled()
  })
})
