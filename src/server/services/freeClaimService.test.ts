import { beforeEach, describe, expect, test, vi } from 'vitest'

// Nunca toca banco: prisma é falso.
const productFindFirst = vi.fn()
const entitlementFindFirst = vi.fn()
const orderCreate = vi.fn()
const entitlementCreate = vi.fn()
const notificationCreate = vi.fn()
const notificationCreateMany = vi.fn()

const tx = {
  order: { create: orderCreate },
  entitlement: { create: entitlementCreate },
  notification: { create: notificationCreate, createMany: notificationCreateMany },
}

vi.mock('@/lib/prisma', () => ({
  prisma: {
    product: { findFirst: productFindFirst },
    entitlement: { findFirst: entitlementFindFirst },
    $transaction: (fn: (t: typeof tx) => unknown) => fn(tx),
  },
}))

const { claimFreeProduct } = await import('./freeClaimService')

const NOW = new Date('2026-12-01T12:00:00Z')

function product(over: Record<string, unknown> = {}) {
  return {
    id: 'p1',
    priceCents: 0,
    liveRevisionId: 'r1',
    seller: { id: 's1', userId: 'seller-user' },
    ...over,
  }
}

beforeEach(() => {
  vi.resetAllMocks()
  productFindFirst.mockResolvedValue(product())
  entitlementFindFirst.mockResolvedValue(null)
  orderCreate.mockResolvedValue({ id: 'o1', items: [{ id: 'oi1' }] })
  entitlementCreate.mockResolvedValue({ id: 'e1' })
})

describe('claimFreeProduct', () => {
  test('cria pedido PAID de 0 com item de comissão 0 e o acesso', async () => {
    expect(await claimFreeProduct('u1', 'preset-gratis', NOW)).toEqual({
      ok: true,
      alreadyOwned: false,
    })
    expect(productFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          slug: 'preset-gratis',
          status: 'PUBLISHED',
          liveRevisionId: { not: null },
        }),
      }),
    )
    expect(orderCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          buyerId: 'u1',
          status: 'PAID',
          totalCents: 0,
          paidAt: NOW,
          items: {
            create: [
              {
                productId: 'p1',
                revisionId: 'r1',
                sellerId: 's1',
                priceCents: 0,
                commissionBps: 0,
                platformFeeCents: 0,
                sellerAmountCents: 0,
                availableAt: NOW,
                status: 'PAID',
              },
            ],
          },
        },
      }),
    )
    expect(entitlementCreate).toHaveBeenCalledWith({
      data: { userId: 'u1', productId: 'p1', orderItemId: 'oi1' },
    })
    expect(notificationCreate).not.toHaveBeenCalled()
    expect(notificationCreateMany).not.toHaveBeenCalled()
  })

  test('já tem acesso ativo: já é seu, sem criar nada', async () => {
    entitlementFindFirst.mockResolvedValue({ id: 'e0' })
    expect(await claimFreeProduct('u1', 'x', NOW)).toEqual({
      ok: true,
      alreadyOwned: true,
    })
    expect(orderCreate).not.toHaveBeenCalled()
    expect(entitlementCreate).not.toHaveBeenCalled()
  })

  test('produto pago: NOT_FREE', async () => {
    productFindFirst.mockResolvedValue(product({ priceCents: 1000 }))
    expect(await claimFreeProduct('u1', 'x', NOW)).toEqual({
      ok: false,
      reason: 'NOT_FREE',
    })
    expect(orderCreate).not.toHaveBeenCalled()
  })

  test('produto do próprio usuário: OWN_PRODUCT', async () => {
    expect(await claimFreeProduct('seller-user', 'x', NOW)).toEqual({
      ok: false,
      reason: 'OWN_PRODUCT',
    })
  })

  test('slug inexistente ou não publicado: NOT_FOUND', async () => {
    productFindFirst.mockResolvedValue(null)
    expect(await claimFreeProduct('u1', 'x', NOW)).toEqual({
      ok: false,
      reason: 'NOT_FOUND',
    })
  })

  test('corrida: P2002 no acesso vira já é seu', async () => {
    entitlementCreate.mockRejectedValue(
      Object.assign(new Error('unique'), { code: 'P2002' }),
    )
    expect(await claimFreeProduct('u1', 'x', NOW)).toEqual({
      ok: true,
      alreadyOwned: true,
    })
  })

  test('outro erro é propagado', async () => {
    entitlementCreate.mockRejectedValue(new Error('banco fora'))
    await expect(claimFreeProduct('u1', 'x', NOW)).rejects.toThrow('banco fora')
  })
})
