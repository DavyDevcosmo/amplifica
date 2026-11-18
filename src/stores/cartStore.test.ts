import { beforeEach, describe, expect, test } from 'vitest'
import { type CartItem, useCartStore } from '@/stores/cartStore'

const PLEXI: CartItem = { id: 'p1', slug: 'plexi', title: 'Plexi 68', priceCents: 2990 }
const DJENT: CartItem = { id: 'p2', slug: 'djent', title: 'Djent', priceCents: 4990 }

beforeEach(() => {
  useCartStore.setState({ items: [] })
})

describe('cartStore', () => {
  test('toggle adiciona e, na segunda vez, remove', () => {
    useCartStore.getState().toggle(PLEXI)
    expect(useCartStore.getState().items).toEqual([PLEXI])

    useCartStore.getState().toggle(PLEXI)
    expect(useCartStore.getState().items).toEqual([])
  })

  test('um de cada: o mesmo produto não entra duas vezes', () => {
    useCartStore.getState().toggle(PLEXI)
    useCartStore.getState().toggle(DJENT)
    useCartStore.getState().toggle(PLEXI)
    expect(useCartStore.getState().items.map((item) => item.id)).toEqual(['p2'])
  })

  test('remove e clear', () => {
    useCartStore.getState().toggle(PLEXI)
    useCartStore.getState().toggle(DJENT)

    useCartStore.getState().remove('p1')
    expect(useCartStore.getState().items).toEqual([DJENT])

    useCartStore.getState().clear()
    expect(useCartStore.getState().items).toEqual([])
  })
})
