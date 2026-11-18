import { beforeEach, describe, expect, test, vi } from 'vitest'

// Nunca toca banco nem Stripe: prisma e getStripe são falsos.
const productFindMany = vi.fn()
const entitlementFindFirst = vi.fn()
const orderCreate = vi.fn()
const orderUpdate = vi.fn()
const orderUpdateMany = vi.fn()
const orderFindUnique = vi.fn()
const orderItemUpdateMany = vi.fn()
const entitlementCreate = vi.fn()
const sellerUpdate = vi.fn()
const notificationCreateMany = vi.fn()
const sessionsCreate = vi.fn()

const tx = {
  order: { findUnique: orderFindUnique, updateMany: orderUpdateMany },
  orderItem: { updateMany: orderItemUpdateMany },
  entitlement: { findFirst: entitlementFindFirst, create: entitlementCreate },
  sellerProfile: { update: sellerUpdate },
  notification: { createMany: notificationCreateMany },
}

const mockEnv: { BETTER_AUTH_URL: string; FOUNDER_PROGRAM_STARTS_AT?: string } = {
  BETTER_AUTH_URL: 'https://amplifica.test/qualquer/caminho',
}

vi.mock('@/lib/env', () => ({ env: mockEnv }))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    product: { findMany: productFindMany },
    entitlement: { findFirst: entitlementFindFirst },
    order: {
      create: orderCreate,
      update: orderUpdate,
      updateMany: orderUpdateMany,
    },
    $transaction: (fn: (t: typeof tx) => unknown) => fn(tx),
  },
}))
vi.mock('@/lib/stripe', () => ({
  getStripe: () => ({ checkout: { sessions: { create: sessionsCreate } } }),
}))

const { splitSale, resolveCheckoutItems, createCheckout, fulfillOrder, failOrder } =
  await import('./checkoutService')

const NOW = new Date('2026-11-17T12:00:00Z')
const DAY = 24 * 60 * 60 * 1000

function product(
  over: Record<string, unknown> = {},
  seller: Record<string, unknown> = {},
) {
  return {
    id: 'p1',
    slug: 'timbre-limpo',
    title: 'Timbre Limpo',
    priceCents: 10_000,
    liveRevisionId: 'r1',
    seller: {
      id: 's1',
      userId: 'seller-user',
      displayName: 'Tiago Tones',
      status: 'ACTIVE',
      stripeAccountStatus: 'VERIFIED',
      isFounder: false,
      founderWaivedSalesCount: 0,
      ...seller,
    },
    ...over,
  }
}

beforeEach(() => {
  vi.resetAllMocks()
  mockEnv.BETTER_AUTH_URL = 'https://amplifica.test/qualquer/caminho'
  mockEnv.FOUNDER_PROGRAM_STARTS_AT = undefined
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})

describe('splitSale', () => {
  test('vendedor comum paga 15% de comissão; taxa estimada da Stripe sai do vendedor', () => {
    const r = splitSale(10_000, { isFounder: false, founderWaivedSalesCount: 0 }, NOW)
    // processamento estimado: 3,99% (399) + 39 = 438
    expect(r).toEqual({
      commissionBps: 1500,
      platformFeeCents: 1500,
      sellerAmountCents: 10_000 - 1500 - 438,
    })
  })

  test('Fundador com vendas isentas restantes: 0% de comissão', () => {
    const r = splitSale(10_000, { isFounder: true, founderWaivedSalesCount: 9 }, NOW)
    expect(r.commissionBps).toBe(0)
    expect(r.platformFeeCents).toBe(0)
    expect(r.sellerAmountCents).toBe(10_000 - 438)
  })

  test('Fundador que já usou as 10 vendas isentas volta a 15%', () => {
    const r = splitSale(10_000, { isFounder: true, founderWaivedSalesCount: 10 }, NOW)
    expect(r.commissionBps).toBe(1500)
    expect(r.platformFeeCents).toBe(1500)
  })

  test('Fundador com a janela de 90 dias encerrada volta a 15%', () => {
    mockEnv.FOUNDER_PROGRAM_STARTS_AT = new Date(NOW.getTime() - 91 * DAY).toISOString()
    const r = splitSale(10_000, { isFounder: true, founderWaivedSalesCount: 0 }, NOW)
    expect(r.commissionBps).toBe(1500)
  })

  test('Fundador dentro da janela de 90 dias segue isento', () => {
    mockEnv.FOUNDER_PROGRAM_STARTS_AT = new Date(NOW.getTime() - 30 * DAY).toISOString()
    const r = splitSale(10_000, { isFounder: true, founderWaivedSalesCount: 0 }, NOW)
    expect(r.commissionBps).toBe(0)
  })

  test('não-fundador nunca é isento, mesmo com contador zerado', () => {
    expect(
      splitSale(5000, { isFounder: false, founderWaivedSalesCount: 0 }, NOW)
        .commissionBps,
    ).toBe(1500)
  })

  test('comissão em centavos inteiros e valor do vendedor nunca negativo', () => {
    const r = splitSale(1001, { isFounder: false, founderWaivedSalesCount: 0 }, NOW)
    expect(Number.isInteger(r.platformFeeCents)).toBe(true)
    expect(r.platformFeeCents).toBe(150) // 150,15 -> 150
    const tiny = splitSale(10, { isFounder: false, founderWaivedSalesCount: 0 }, NOW)
    expect(tiny.sellerAmountCents).toBe(0)
  })
})

describe('resolveCheckoutItems', () => {
  beforeEach(() => {
    entitlementFindFirst.mockResolvedValue(null)
  })

  test('sucesso: usa o preço e a revisão do banco e calcula a divisão', async () => {
    productFindMany.mockResolvedValue([product()])
    const r = await resolveCheckoutItems('buyer', ['timbre-limpo'], NOW)
    expect(r).toEqual({
      ok: true,
      lines: [
        {
          productId: 'p1',
          slug: 'timbre-limpo',
          title: 'Timbre Limpo',
          priceCents: 10_000,
          revisionId: 'r1',
          sellerId: 's1',
          sellerUserId: 'seller-user',
          sellerName: 'Tiago Tones',
          commissionBps: 1500,
          platformFeeCents: 1500,
          sellerAmountCents: 8062,
        },
      ],
    })
  })

  test('só busca produtos publicados com revisão no ar, sem slugs repetidos', async () => {
    productFindMany.mockResolvedValue([product()])
    await resolveCheckoutItems('buyer', ['timbre-limpo', 'timbre-limpo'], NOW)
    const args = productFindMany.mock.calls[0][0]
    expect(args.where).toEqual({
      slug: { in: ['timbre-limpo'] },
      status: 'PUBLISHED',
      liveRevisionId: { not: null },
    })
  })

  test('produto inexistente ou fora do ar: NOT_FOUND', async () => {
    productFindMany.mockResolvedValue([])
    expect(await resolveCheckoutItems('buyer', ['x'], NOW)).toEqual({
      ok: false,
      reason: 'NOT_FOUND',
      slug: 'x',
    })
  })

  test('produto sem revisão no ar: NOT_FOUND', async () => {
    productFindMany.mockResolvedValue([product({ liveRevisionId: null })])
    expect(await resolveCheckoutItems('buyer', ['timbre-limpo'], NOW)).toMatchObject({
      ok: false,
      reason: 'NOT_FOUND',
    })
  })

  test('produto do próprio usuário: OWN_PRODUCT', async () => {
    productFindMany.mockResolvedValue([product()])
    expect(await resolveCheckoutItems('seller-user', ['timbre-limpo'], NOW)).toEqual({
      ok: false,
      reason: 'OWN_PRODUCT',
      slug: 'timbre-limpo',
    })
  })

  test('produto grátis: FREE', async () => {
    productFindMany.mockResolvedValue([product({ priceCents: 0 })])
    expect(await resolveCheckoutItems('buyer', ['timbre-limpo'], NOW)).toMatchObject({
      ok: false,
      reason: 'FREE',
    })
  })

  test.each([
    [{ status: 'SUSPENDED' }],
    [{ status: 'PENDING' }],
    [{ stripeAccountStatus: 'PENDING' }],
    [{ stripeAccountStatus: 'RESTRICTED' }],
    [{ stripeAccountStatus: 'NOT_STARTED' }],
  ])('vendedor %o: SELLER_UNAVAILABLE', async (seller) => {
    productFindMany.mockResolvedValue([product({}, seller)])
    expect(await resolveCheckoutItems('buyer', ['timbre-limpo'], NOW)).toMatchObject({
      ok: false,
      reason: 'SELLER_UNAVAILABLE',
    })
  })

  test('compra duplicada: comprador que já tem o produto recebe ALREADY_OWNED', async () => {
    productFindMany.mockResolvedValue([product()])
    entitlementFindFirst.mockResolvedValue({ productId: 'p1' })
    expect(await resolveCheckoutItems('buyer', ['timbre-limpo'], NOW)).toEqual({
      ok: false,
      reason: 'ALREADY_OWNED',
      slug: 'timbre-limpo',
    })
  })

  test('a checagem de posse ignora acesso revogado (reembolso libera recompra)', async () => {
    productFindMany.mockResolvedValue([product()])
    const r = await resolveCheckoutItems('buyer', ['timbre-limpo'], NOW)
    expect(r.ok).toBe(true)
    expect(entitlementFindFirst.mock.calls[0][0].where).toMatchObject({
      userId: 'buyer',
      revokedAt: null,
    })
  })
})

describe('createCheckout', () => {
  const user = { id: 'buyer', email: 'comprador@example.com' }

  beforeEach(() => {
    productFindMany.mockResolvedValue([product()])
    entitlementFindFirst.mockResolvedValue(null)
    orderCreate.mockResolvedValue({ id: 'order1' })
    orderUpdate.mockResolvedValue({})
    orderUpdateMany.mockResolvedValue({ count: 1 })
    sessionsCreate.mockResolvedValue({
      id: 'cs_1',
      url: 'https://checkout.stripe.test/c/1',
    })
  })

  test('recusa de negócio volta sem criar pedido nem sessão', async () => {
    productFindMany.mockResolvedValue([])
    expect(await createCheckout(user, ['x'])).toEqual({
      ok: false,
      reason: 'NOT_FOUND',
      slug: 'x',
    })
    expect(orderCreate).not.toHaveBeenCalled()
    expect(sessionsCreate).not.toHaveBeenCalled()
  })

  test('cria o pedido PENDING com snapshot dos itens e total do banco', async () => {
    await createCheckout(user, ['timbre-limpo'])
    const data = orderCreate.mock.calls[0][0].data
    expect(data).toMatchObject({
      buyerId: 'buyer',
      status: 'PENDING',
      totalCents: 10_000,
    })
    expect(data.items.create).toHaveLength(1)
    expect(data.items.create[0]).toMatchObject({
      productId: 'p1',
      revisionId: 'r1',
      sellerId: 's1',
      priceCents: 10_000,
      commissionBps: 1500,
      platformFeeCents: 1500,
      sellerAmountCents: 8062,
    })
    const hold = data.items.create[0].availableAt.getTime() - Date.now()
    expect(hold).toBeGreaterThan(29.9 * DAY)
    expect(hold).toBeLessThanOrEqual(30 * DAY)
  })

  test('sessão: sem payment_method_types, referência do pedido, transfer_group e idempotency key', async () => {
    const result = await createCheckout(user, ['timbre-limpo'])
    expect(result).toEqual({ ok: true, url: 'https://checkout.stripe.test/c/1' })

    const [params, options] = sessionsCreate.mock.calls[0]
    expect(params).not.toHaveProperty('payment_method_types')
    expect(params).toMatchObject({
      mode: 'payment',
      client_reference_id: 'order1',
      customer_email: 'comprador@example.com',
      metadata: { orderId: 'order1' },
      payment_intent_data: {
        transfer_group: 'order1',
        metadata: { orderId: 'order1' },
      },
    })
    expect(params.line_items).toEqual([
      {
        quantity: 1,
        price_data: {
          currency: 'brl',
          unit_amount: 10_000,
          product_data: { name: 'Timbre Limpo' },
        },
      },
    ])
    expect(options).toEqual({ idempotencyKey: 'checkout-order1' })
  })

  test('success_url mantém o literal {CHECKOUT_SESSION_ID} e usa só a origem', async () => {
    await createCheckout(user, ['timbre-limpo'])
    const params = sessionsCreate.mock.calls[0][0]
    expect(params.success_url).toBe(
      'https://amplifica.test/checkout/success?session_id={CHECKOUT_SESSION_ID}',
    )
    expect(params.cancel_url).toBe(
      'https://amplifica.test/checkout?produto=timbre-limpo',
    )
  })

  test('a sessão expira em 30 minutos', async () => {
    const before = Math.floor(Date.now() / 1000)
    await createCheckout(user, ['timbre-limpo'])
    const { expires_at } = sessionsCreate.mock.calls[0][0]
    expect(expires_at - before).toBeGreaterThanOrEqual(30 * 60)
    expect(expires_at - before).toBeLessThanOrEqual(30 * 60 + 5)
  })

  test('grava o id da sessão no pedido', async () => {
    await createCheckout(user, ['timbre-limpo'])
    expect(orderUpdate).toHaveBeenCalledWith({
      where: { id: 'order1' },
      data: { stripeCheckoutSessionId: 'cs_1' },
    })
  })

  test('falha na Stripe: pedido PENDING vira FAILED e o erro é relançado', async () => {
    const boom = new Error('stripe fora do ar')
    sessionsCreate.mockRejectedValue(boom)
    await expect(createCheckout(user, ['timbre-limpo'])).rejects.toBe(boom)
    expect(orderUpdateMany).toHaveBeenCalledWith({
      where: { id: 'order1', status: 'PENDING' },
      data: { status: 'FAILED' },
    })
    expect(orderUpdate).not.toHaveBeenCalled()
  })

  test('falha ao marcar FAILED não esconde o erro original da Stripe', async () => {
    const boom = new Error('stripe fora do ar')
    sessionsCreate.mockRejectedValue(boom)
    orderUpdateMany.mockRejectedValue(new Error('db fora'))
    await expect(createCheckout(user, ['timbre-limpo'])).rejects.toBe(boom)
  })

  test('sessão sem URL: lança erro', async () => {
    sessionsCreate.mockResolvedValue({ id: 'cs_1', url: null })
    await expect(createCheckout(user, ['timbre-limpo'])).rejects.toThrow(/sem URL/)
  })
})

describe('fulfillOrder', () => {
  const input = { orderId: 'order1', sessionId: 'cs_1', paymentIntentId: 'pi_1' }

  function item(over: Record<string, unknown> = {}) {
    return {
      id: 'oi1',
      productId: 'p1',
      commissionBps: 1500,
      priceCents: 10_000,
      sellerId: 's1',
      seller: { userId: 'seller-user' },
      ...over,
    }
  }
  function order(items: Array<Record<string, unknown>> = [item()], extra = {}) {
    return {
      id: 'order1',
      buyerId: 'buyer',
      stripeCheckoutSessionId: 'cs_1',
      items,
      ...extra,
    }
  }

  beforeEach(() => {
    orderFindUnique.mockResolvedValue(order())
    orderUpdateMany.mockResolvedValue({ count: 1 })
    entitlementFindFirst.mockResolvedValue(null)
  })

  test('pedido inexistente: not_found', async () => {
    orderFindUnique.mockResolvedValue(null)
    expect(await fulfillOrder(input)).toBe('not_found')
    expect(orderUpdateMany).not.toHaveBeenCalled()
  })

  test('sessão diferente da gravada no pedido: not_found, nada é liberado', async () => {
    orderFindUnique.mockResolvedValue(
      order([item()], { stripeCheckoutSessionId: 'cs_outra' }),
    )
    expect(await fulfillOrder(input)).toBe('not_found')
    expect(entitlementCreate).not.toHaveBeenCalled()
  })

  test('pedido sem comprador: lança erro', async () => {
    orderFindUnique.mockResolvedValue(order([item()], { buyerId: null }))
    await expect(fulfillOrder(input)).rejects.toThrow(/sem comprador/)
  })

  test('primeira chamada: PAID, acesso por item, notificação ao vendedor', async () => {
    expect(await fulfillOrder(input)).toBe('fulfilled')

    expect(orderUpdateMany).toHaveBeenCalledWith({
      where: { id: 'order1', status: 'PENDING' },
      data: expect.objectContaining({
        status: 'PAID',
        stripeCheckoutSessionId: 'cs_1',
        stripePaymentIntentId: 'pi_1',
        paidAt: expect.any(Date),
      }),
    })
    expect(entitlementCreate).toHaveBeenCalledWith({
      data: { userId: 'buyer', productId: 'p1', orderItemId: 'oi1' },
    })
    expect(notificationCreateMany).toHaveBeenCalledWith({
      data: [
        { userId: 'seller-user', type: 'NEW_SALE', productId: 'p1', orderId: 'order1' },
      ],
    })
    expect(sellerUpdate).not.toHaveBeenCalled()
  })

  test('a retenção de 30 dias conta a partir do pagamento', async () => {
    await fulfillOrder(input)
    const { where, data } = orderItemUpdateMany.mock.calls[0][0]
    expect(where).toEqual({ orderId: 'order1' })
    const hold = data.availableAt.getTime() - Date.now()
    expect(hold).toBeGreaterThan(29.9 * DAY)
    expect(hold).toBeLessThanOrEqual(30 * DAY)
  })

  test('idempotente: segunda chamada devolve already e não cria nada', async () => {
    orderUpdateMany.mockResolvedValue({ count: 0 })
    expect(await fulfillOrder(input)).toBe('already')
    expect(orderItemUpdateMany).not.toHaveBeenCalled()
    expect(entitlementCreate).not.toHaveBeenCalled()
    expect(notificationCreateMany).not.toHaveBeenCalled()
    expect(sellerUpdate).not.toHaveBeenCalled()
  })

  test('venda com comissão 0 (Fundador) incrementa founderWaivedSalesCount', async () => {
    orderFindUnique.mockResolvedValue(order([item({ commissionBps: 0 })]))
    await fulfillOrder(input)
    expect(sellerUpdate).toHaveBeenCalledWith({
      where: { id: 's1' },
      data: { founderWaivedSalesCount: { increment: 1 } },
    })
  })

  test('item grátis com comissão 0 não consome venda isenta', async () => {
    orderFindUnique.mockResolvedValue(
      order([item({ commissionBps: 0, priceCents: 0 })]),
    )
    await fulfillOrder(input)
    expect(sellerUpdate).not.toHaveBeenCalled()
  })

  test('comprador que já tem o produto: sem 2º entitlement e sem contar Fundador', async () => {
    orderFindUnique.mockResolvedValue(order([item({ commissionBps: 0 })]))
    entitlementFindFirst.mockResolvedValue({ id: 'e1' })
    expect(await fulfillOrder(input)).toBe('fulfilled')
    expect(entitlementCreate).not.toHaveBeenCalled()
    expect(sellerUpdate).not.toHaveBeenCalled()
  })

  test('pedido com vários itens: um acesso e uma notificação por item', async () => {
    orderFindUnique.mockResolvedValue(
      order([
        item(),
        item({ id: 'oi2', productId: 'p2', sellerId: 's2', seller: { userId: 'u2' } }),
      ]),
    )
    await fulfillOrder(input)
    expect(entitlementCreate).toHaveBeenCalledTimes(2)
    expect(notificationCreateMany.mock.calls[0][0].data).toHaveLength(2)
  })

  test('pedido sem session gravada ainda é liberado', async () => {
    orderFindUnique.mockResolvedValue(
      order([item()], { stripeCheckoutSessionId: null }),
    )
    expect(await fulfillOrder(input)).toBe('fulfilled')
  })
})

describe('failOrder', () => {
  test('só muda pedido PENDING e informa se mudou algo', async () => {
    orderUpdateMany.mockResolvedValue({ count: 1 })
    expect(await failOrder('order1', 'CANCELED')).toBe(true)
    expect(orderUpdateMany).toHaveBeenCalledWith({
      where: { id: 'order1', status: 'PENDING' },
      data: { status: 'CANCELED' },
    })
    orderUpdateMany.mockResolvedValue({ count: 0 })
    expect(await failOrder('order1', 'FAILED')).toBe(false)
  })
})
