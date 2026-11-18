import type Stripe from 'stripe'
import { beforeEach, describe, expect, test, vi } from 'vitest'

const createMany = vi.fn()
const del = vi.fn()
const fulfillOrder = vi.fn()
const failOrder = vi.fn()

vi.mock('@/lib/prisma', () => ({
  prisma: { stripeEvent: { createMany, delete: del } },
}))
vi.mock('./checkoutService', () => ({ fulfillOrder, failOrder }))

const { handlePaymentEvent } = await import('./paymentWebhookService')

function event(type: string, session: Record<string, unknown> = {}, id = 'evt_1') {
  return {
    id,
    type,
    data: {
      object: {
        id: 'cs_1',
        client_reference_id: 'order1',
        payment_status: 'paid',
        payment_intent: 'pi_1',
        metadata: {},
        ...session,
      },
    },
  } as unknown as Stripe.Event
}

beforeEach(() => {
  vi.resetAllMocks()
  createMany.mockResolvedValue({ count: 1 })
  del.mockResolvedValue({})
  fulfillOrder.mockResolvedValue('fulfilled')
  failOrder.mockResolvedValue(true)
})

describe('handlePaymentEvent', () => {
  test('tipo não tratado: ignored, sem gravar nada', async () => {
    expect(await handlePaymentEvent(event('charge.refunded'))).toBe('ignored')
    expect(createMany).not.toHaveBeenCalled()
  })

  test('grava o StripeEvent antes de processar, com skipDuplicates', async () => {
    createMany.mockImplementation(async () => {
      expect(fulfillOrder).not.toHaveBeenCalled()
      return { count: 1 }
    })
    await handlePaymentEvent(event('checkout.session.completed'))
    expect(createMany).toHaveBeenCalledWith({
      data: [{ id: 'evt_1', type: 'checkout.session.completed' }],
      skipDuplicates: true,
    })
  })

  test('evento repetido: duplicate, sem reprocessar', async () => {
    createMany.mockResolvedValue({ count: 0 })
    expect(await handlePaymentEvent(event('checkout.session.completed'))).toBe(
      'duplicate',
    )
    expect(fulfillOrder).not.toHaveBeenCalled()
  })

  test('completed + paid libera o pedido com session e payment intent', async () => {
    expect(await handlePaymentEvent(event('checkout.session.completed'))).toBe(
      'processed',
    )
    expect(fulfillOrder).toHaveBeenCalledWith({
      orderId: 'order1',
      sessionId: 'cs_1',
      paymentIntentId: 'pi_1',
    })
  })

  test('completed + unpaid (Pix/boleto): NÃO libera', async () => {
    const r = await handlePaymentEvent(
      event('checkout.session.completed', { payment_status: 'unpaid' }),
    )
    expect(r).toBe('processed')
    expect(fulfillOrder).not.toHaveBeenCalled()
  })

  test('async_payment_succeeded libera o pedido', async () => {
    await handlePaymentEvent(event('checkout.session.async_payment_succeeded'))
    expect(fulfillOrder).toHaveBeenCalledTimes(1)
  })

  test('payment_intent expandido (objeto) usa o id; ausente vira null', async () => {
    await handlePaymentEvent(
      event('checkout.session.completed', { payment_intent: { id: 'pi_obj' } }),
    )
    expect(fulfillOrder.mock.calls[0][0].paymentIntentId).toBe('pi_obj')
    await handlePaymentEvent(
      event('checkout.session.completed', { payment_intent: null }, 'evt_2'),
    )
    expect(fulfillOrder.mock.calls[1][0].paymentIntentId).toBeNull()
  })

  test('sem client_reference_id usa metadata.orderId', async () => {
    await handlePaymentEvent(
      event('checkout.session.completed', {
        client_reference_id: null,
        metadata: { orderId: 'order9' },
      }),
    )
    expect(fulfillOrder.mock.calls[0][0].orderId).toBe('order9')
  })

  test('sem referência de pedido: processa sem liberar nada', async () => {
    const r = await handlePaymentEvent(
      event('checkout.session.completed', {
        client_reference_id: null,
        metadata: null,
      }),
    )
    expect(r).toBe('processed')
    expect(fulfillOrder).not.toHaveBeenCalled()
  })

  test('async_payment_failed -> FAILED', async () => {
    await handlePaymentEvent(event('checkout.session.async_payment_failed'))
    expect(failOrder).toHaveBeenCalledWith('order1', 'FAILED')
    expect(fulfillOrder).not.toHaveBeenCalled()
  })

  test('expired -> CANCELED', async () => {
    await handlePaymentEvent(event('checkout.session.expired'))
    expect(failOrder).toHaveBeenCalledWith('order1', 'CANCELED')
  })

  test('erro no processamento: apaga o StripeEvent e relança', async () => {
    const boom = new Error('db caiu')
    fulfillOrder.mockRejectedValue(boom)
    await expect(handlePaymentEvent(event('checkout.session.completed'))).rejects.toBe(
      boom,
    )
    expect(del).toHaveBeenCalledWith({ where: { id: 'evt_1' } })
  })

  test('falha ao apagar o StripeEvent não esconde o erro original', async () => {
    const boom = new Error('db caiu')
    fulfillOrder.mockRejectedValue(boom)
    del.mockRejectedValue(new Error('delete falhou'))
    await expect(handlePaymentEvent(event('checkout.session.completed'))).rejects.toBe(
      boom,
    )
  })
})
