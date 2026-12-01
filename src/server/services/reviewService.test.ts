import { beforeEach, describe, expect, test, vi } from 'vitest'

const productRevision = { findUnique: vi.fn(), updateMany: vi.fn() }
const product = { update: vi.fn() }
const notification = { create: vi.fn() }
const db = {
  productRevision,
  product,
  notification,
  $transaction: vi.fn(async (fn: (tx: unknown) => unknown) => fn(db)),
}

vi.mock('@/lib/prisma', () => ({ prisma: db }))

const notifyRevisionDecision = vi.fn()
vi.mock('@/server/services/reviewEmailService', () => ({ notifyRevisionDecision }))

const {
  RevisionAlreadyReviewedError,
  RevisionNotFoundError,
  approveRevision,
  rejectRevision,
  revisionToProductData,
} = await import('./reviewService')

const NOW = new Date('2026-11-16T12:00:00Z')
const FIRST_PUBLISHED = new Date('2026-10-01T09:00:00Z')

function revisionRow(productOverrides: Record<string, unknown> = {}) {
  return {
    id: 'r2',
    productId: 'p1',
    status: 'PENDING_REVIEW',
    title: 'Plexi 68',
    description: 'Tudo sobre o Plexi',
    shortDescription: 'Plexi completo',
    kinds: ['IR', 'PRESET'],
    priceCents: 2990,
    compatibility: ['KEMPER'],
    firmware: '3.80',
    inspiredBy: 'Marshall 1959',
    product: {
      id: 'p1',
      slug: 'plexi-68-abc123',
      productType: 'PRESET',
      priceCents: 1990,
      liveRevisionId: null,
      publishedAt: null,
      seller: { userId: 'vendedor-user', user: { email: 'produtor@example.com' } },
      ...productOverrides,
    },
  }
}

describe('revisionToProductData', () => {
  test('copia todos os campos comuns, inclusive compatibilidade e "inspirado em"', () => {
    expect(
      revisionToProductData(revisionRow() as never, {
        productType: 'PRESET',
        priceCents: 1990,
      }),
    ).toEqual({
      title: 'Plexi 68',
      description: 'Tudo sobre o Plexi',
      shortDescription: 'Plexi completo',
      kinds: ['IR', 'PRESET'],
      productType: 'IR',
      priceCents: 2990,
      compatibility: ['KEMPER'],
      firmware: '3.80',
      inspiredBy: 'Marshall 1959',
    })
  })

  test('preço nulo não vira R$ 0: mantém o preço atual do produto', () => {
    const data = revisionToProductData(
      { ...revisionRow(), priceCents: null } as never,
      { productType: 'PRESET', priceCents: 1990 },
    )
    expect(data.priceCents).toBe(1990)
  })

  test('grátis (0) continua 0', () => {
    const data = revisionToProductData({ ...revisionRow(), priceCents: 0 } as never, {
      productType: 'PRESET',
      priceCents: 1990,
    })
    expect(data.priceCents).toBe(0)
  })

  test('sem tipos guarda o productType atual', () => {
    const data = revisionToProductData({ ...revisionRow(), kinds: [] } as never, {
      productType: 'CAPTURE',
      priceCents: 1990,
    })
    expect(data.productType).toBe('CAPTURE')
  })
})

describe('approveRevision', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
    for (const fn of [
      productRevision.findUnique,
      productRevision.updateMany,
      product.update,
      notification.create,
      notifyRevisionDecision,
    ]) {
      fn.mockReset()
    }
    productRevision.updateMany.mockResolvedValue({ count: 1 })
  })

  test('produto novo: publica com esta versão, data de agora e aviso ao vendedor', async () => {
    productRevision.findUnique.mockResolvedValue(revisionRow())

    expect(await approveRevision('admin-1', 'r2')).toEqual({ productId: 'p1' })

    expect(productRevision.updateMany).toHaveBeenCalledWith({
      where: { id: 'r2', status: 'PENDING_REVIEW' },
      data: {
        status: 'APPROVED',
        reviewedById: 'admin-1',
        reviewedAt: NOW,
        rejectionReason: null,
      },
    })
    const update = product.update.mock.calls[0]?.[0]
    expect(update.where).toEqual({ id: 'p1' })
    expect(update.data).toMatchObject({
      status: 'PUBLISHED',
      liveRevisionId: 'r2',
      publishedAt: NOW,
      title: 'Plexi 68',
      priceCents: 2990,
      compatibility: ['KEMPER'],
      inspiredBy: 'Marshall 1959',
    })
    expect(update.data).not.toHaveProperty('slug')
    expect(notification.create).toHaveBeenCalledWith({
      data: { userId: 'vendedor-user', type: 'PRODUCT_APPROVED', productId: 'p1' },
    })
    expect(notifyRevisionDecision).toHaveBeenCalledTimes(1)
    expect(notifyRevisionDecision).toHaveBeenCalledWith(
      expect.objectContaining({
        decision: 'APPROVED',
        to: 'produtor@example.com',
        productSlug: 'plexi-68-abc123',
        productTitle: 'Plexi 68',
      }),
    )
  })

  test('edição de produto publicado: troca a versão no ar e mantém a data de publicação', async () => {
    productRevision.findUnique.mockResolvedValue(
      revisionRow({
        liveRevisionId: 'r1',
        publishedAt: FIRST_PUBLISHED,
        status: 'PUBLISHED',
      }),
    )

    await approveRevision('admin-1', 'r2')

    const update = product.update.mock.calls[0]?.[0]
    expect(update.data.liveRevisionId).toBe('r2')
    expect(update.data.publishedAt).toEqual(FIRST_PUBLISHED)
  })

  test('versão já analisada (outra aba): erro e nada mais é gravado', async () => {
    productRevision.findUnique.mockResolvedValue(revisionRow())
    productRevision.updateMany.mockResolvedValue({ count: 0 })

    await expect(approveRevision('admin-1', 'r2')).rejects.toBeInstanceOf(
      RevisionAlreadyReviewedError,
    )
    expect(product.update).not.toHaveBeenCalled()
    expect(notification.create).not.toHaveBeenCalled()
    expect(notifyRevisionDecision).not.toHaveBeenCalled()
  })

  test('versão inexistente: RevisionNotFoundError', async () => {
    productRevision.findUnique.mockResolvedValue(null)
    await expect(approveRevision('admin-1', 'nada')).rejects.toBeInstanceOf(
      RevisionNotFoundError,
    )
    expect(productRevision.updateMany).not.toHaveBeenCalled()
  })
})

describe('rejectRevision', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
    for (const fn of [
      productRevision.findUnique,
      productRevision.updateMany,
      product.update,
      notification.create,
      notifyRevisionDecision,
    ]) {
      fn.mockReset()
    }
    productRevision.updateMany.mockResolvedValue({ count: 1 })
  })

  test('produto que nunca foi ao ar: versão e produto ficam rejeitados, com aviso', async () => {
    productRevision.findUnique.mockResolvedValue(revisionRow())

    await rejectRevision('admin-1', 'r2', 'Falta a prévia de áudio do pack.')

    expect(productRevision.updateMany).toHaveBeenCalledWith({
      where: { id: 'r2', status: 'PENDING_REVIEW' },
      data: {
        status: 'REJECTED',
        reviewedById: 'admin-1',
        reviewedAt: NOW,
        rejectionReason: 'Falta a prévia de áudio do pack.',
      },
    })
    expect(product.update).toHaveBeenCalledWith({
      where: { id: 'p1' },
      data: { status: 'REJECTED' },
    })
    expect(notification.create).toHaveBeenCalledWith({
      data: { userId: 'vendedor-user', type: 'PRODUCT_REJECTED', productId: 'p1' },
    })
    expect(notifyRevisionDecision).toHaveBeenCalledWith(
      expect.objectContaining({
        decision: 'REJECTED',
        reason: 'Falta a prévia de áudio do pack.',
        stillLive: false,
        to: 'produtor@example.com',
      }),
    )
  })

  test('edição de produto publicado: o produto continua no ar com a versão antiga', async () => {
    productRevision.findUnique.mockResolvedValue(
      revisionRow({
        liveRevisionId: 'r1',
        publishedAt: FIRST_PUBLISHED,
        status: 'PUBLISHED',
      }),
    )

    await rejectRevision('admin-1', 'r2', 'Falta a prévia de áudio do pack.')

    expect(product.update).not.toHaveBeenCalled()
    expect(notification.create).toHaveBeenCalled()
    expect(notifyRevisionDecision).toHaveBeenCalledWith(
      expect.objectContaining({ decision: 'REJECTED', stillLive: true }),
    )
  })

  test('versão já analisada: erro sem gravar o produto nem o aviso', async () => {
    productRevision.findUnique.mockResolvedValue(revisionRow())
    productRevision.updateMany.mockResolvedValue({ count: 0 })

    await expect(
      rejectRevision('admin-1', 'r2', 'Falta a prévia de áudio do pack.'),
    ).rejects.toBeInstanceOf(RevisionAlreadyReviewedError)
    expect(product.update).not.toHaveBeenCalled()
    expect(notification.create).not.toHaveBeenCalled()
    expect(notifyRevisionDecision).not.toHaveBeenCalled()
  })
})
