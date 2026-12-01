import { beforeEach, describe, expect, test, vi } from 'vitest'

const orderItemFindMany = vi.fn()

vi.mock('react', () => ({ cache: <T>(fn: T) => fn }))
vi.mock('@/lib/prisma', () => ({
  prisma: { orderItem: { findMany: orderItemFindMany } },
}))

const { getSellerItems } = await import('./salesQueries')

beforeEach(() => {
  vi.resetAllMocks()
  orderItemFindMany.mockResolvedValue([])
})

describe('salesQueries', () => {
  test('download grátis (preço 0) fica fora das vendas do produtor', async () => {
    await getSellerItems('s1')
    expect(orderItemFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ sellerId: 's1', priceCents: { gt: 0 } }),
      }),
    )
  })
})
