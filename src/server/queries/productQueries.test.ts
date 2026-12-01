import { beforeEach, describe, expect, test, vi } from 'vitest'

const productFindMany = vi.fn()

vi.mock('@/lib/prisma', () => ({ prisma: { product: { findMany: productFindMany } } }))
vi.mock('@/lib/env', () => ({ env: {}, r2Enabled: false }))
vi.mock('@/lib/images', () => ({ imageUrlFor: vi.fn() }))
vi.mock('@/lib/r2', () => ({ publicUrlFor: vi.fn() }))
vi.mock('@/server/services/productService', () => ({ revisionToDraft: vi.fn() }))

const { getSellerProducts } = await import('./productQueries')

beforeEach(() => {
  vi.resetAllMocks()
  productFindMany.mockResolvedValue([])
})

describe('getSellerProducts', () => {
  test('o "vendidos" ignora download grátis (preço 0)', async () => {
    await getSellerProducts('s1')
    const arg = productFindMany.mock.calls[0]?.[0]
    expect(arg.select._count.select.orderItems.where).toMatchObject({
      status: 'PAID',
      priceCents: { gt: 0 },
    })
  })
})
