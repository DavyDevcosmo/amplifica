import { createTranslator } from 'next-intl'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import errors from '@/messages/pt-BR/errors.json'

const getSession = vi.fn()
const createCheckout = vi.fn()
const claimFreeProduct = vi.fn()
const state = { paymentsEnabled: true }

vi.mock('next-intl/server', () => ({
  getTranslations: async () =>
    createTranslator({ locale: 'pt-BR', messages: { errors }, namespace: 'errors' }),
}))
vi.mock('@/lib/auth', () => ({ getSession }))
vi.mock('@/lib/env', () => ({
  get paymentsEnabled() {
    return state.paymentsEnabled
  },
}))
vi.mock('@/server/services/checkoutService', () => ({ createCheckout }))
vi.mock('@/server/services/freeClaimService', () => ({ claimFreeProduct }))

const { startCheckoutAction, claimFreeProductAction } = await import(
  './checkoutActions'
)

const session = (status = 'ACTIVE') => ({
  user: { id: 'u1', email: 'u1@example.com', status },
})
const input = { items: [{ productSlug: 'a' }, { productSlug: 'b' }] }

beforeEach(() => {
  vi.resetAllMocks()
  state.paymentsEnabled = true
  getSession.mockResolvedValue(session())
  createCheckout.mockResolvedValue({ ok: true, url: 'https://checkout.stripe.test/x' })
  claimFreeProduct.mockResolvedValue({ ok: true, alreadyOwned: false })
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('startCheckoutAction', () => {
  test('sem sessão: sessão expirada, sem criar pedido', async () => {
    getSession.mockResolvedValue(null)
    const r = await startCheckoutAction(input)
    expect(r.success).toBe(false)
    expect(createCheckout).not.toHaveBeenCalled()
  })

  test('entrada inválida: falha e não cria pedido', async () => {
    for (const bad of [null, {}, { items: [] }, { items: [{ productSlug: '' }] }]) {
      const r = await startCheckoutAction(bad)
      expect(r.success).toBe(false)
    }
    expect(createCheckout).not.toHaveBeenCalled()
  })

  test('usuário que não está ACTIVE: recusa genérica', async () => {
    getSession.mockResolvedValue(session('SUSPENDED'))
    const r = await startCheckoutAction(input)
    expect(r).toEqual({ success: false, error: errors.actionFailed })
    expect(createCheckout).not.toHaveBeenCalled()
  })

  test('pagamentos indisponíveis: CHECKOUT_UNAVAILABLE', async () => {
    state.paymentsEnabled = false
    expect(await startCheckoutAction(input)).toEqual({
      success: false,
      error: errors.checkout.unavailable,
      code: 'CHECKOUT_UNAVAILABLE',
    })
    expect(createCheckout).not.toHaveBeenCalled()
  })

  test.each([
    'NOT_FOUND',
    'OWN_PRODUCT',
    'ALREADY_OWNED',
    'FREE',
    'SELLER_UNAVAILABLE',
  ] as const)('recusa de negócio %s vira fail com code = motivo', async (reason) => {
    createCheckout.mockResolvedValue({ ok: false, reason, slug: 'a' })
    expect(await startCheckoutAction(input)).toEqual({
      success: false,
      error: errors.checkout[reason],
      code: reason,
    })
  })

  test('exceção do serviço vira CHECKOUT_FAILED', async () => {
    createCheckout.mockRejectedValue(new Error('stripe fora'))
    expect(await startCheckoutAction(input)).toEqual({
      success: false,
      error: errors.checkout.failed,
      code: 'CHECKOUT_FAILED',
    })
  })

  test('sucesso: devolve a url e chama o serviço só com usuário e slugs', async () => {
    expect(await startCheckoutAction(input)).toEqual({
      success: true,
      data: { url: 'https://checkout.stripe.test/x' },
    })
    expect(createCheckout).toHaveBeenCalledWith({ id: 'u1', email: 'u1@example.com' }, [
      'a',
      'b',
    ])
  })

  test('preço enviado pelo cliente é ignorado', async () => {
    await startCheckoutAction({ items: [{ productSlug: 'a', priceCents: 1 }] })
    expect(createCheckout).toHaveBeenCalledWith(expect.anything(), ['a'])
  })
})

describe('claimFreeProductAction', () => {
  test('sem sessão: SESSION_EXPIRED, sem liberar acesso', async () => {
    getSession.mockResolvedValue(null)
    const r = await claimFreeProductAction({ productSlug: 'a' })
    expect(r).toMatchObject({ success: false, code: 'SESSION_EXPIRED' })
    expect(claimFreeProduct).not.toHaveBeenCalled()
  })

  test('entrada inválida: falha e não chama o serviço', async () => {
    for (const bad of [null, {}, { productSlug: '' }, { productSlug: 1 }]) {
      expect((await claimFreeProductAction(bad)).success).toBe(false)
    }
    expect(claimFreeProduct).not.toHaveBeenCalled()
  })

  test('usuário que não está ACTIVE: recusa genérica', async () => {
    getSession.mockResolvedValue(session('SUSPENDED'))
    expect(await claimFreeProductAction({ productSlug: 'a' })).toEqual({
      success: false,
      error: errors.actionFailed,
    })
    expect(claimFreeProduct).not.toHaveBeenCalled()
  })

  test.each(['NOT_FOUND', 'OWN_PRODUCT', 'NOT_FREE'] as const)(
    'recusa %s vira fail com code = motivo',
    async (reason) => {
      claimFreeProduct.mockResolvedValue({ ok: false, reason })
      expect(await claimFreeProductAction({ productSlug: 'a' })).toEqual({
        success: false,
        error: errors.freeClaim[reason],
        code: reason,
      })
    },
  )

  test('exceção do serviço vira falha traduzida', async () => {
    claimFreeProduct.mockRejectedValue(new Error('banco fora'))
    expect(await claimFreeProductAction({ productSlug: 'a' })).toEqual({
      success: false,
      error: errors.freeClaim.failed,
      code: 'FREE_CLAIM_FAILED',
    })
  })

  test('sucesso (e já é seu): leva a /purchases', async () => {
    expect(await claimFreeProductAction({ productSlug: 'a' })).toEqual({
      success: true,
      data: { redirectTo: '/purchases' },
    })
    expect(claimFreeProduct).toHaveBeenCalledWith('u1', 'a')
    claimFreeProduct.mockResolvedValue({ ok: true, alreadyOwned: true })
    expect((await claimFreeProductAction({ productSlug: 'a' })).success).toBe(true)
  })
})
