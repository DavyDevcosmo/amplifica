import { beforeEach, describe, expect, test } from 'vitest'
import { type CartItem, useCartStore } from '@/stores/cartStore'

const PLEXI: CartItem = { id: 'p1', slug: 'plexi', title: 'Plexi 68', priceCents: 2990 }
const DJENT: CartItem = { id: 'p2', slug: 'djent', title: 'Djent', priceCents: 4990 }

beforeEach(() => {
  useCartStore.setState({ items: [], ownerId: null })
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

  test('setSelected marca e desmarca sem tirar o item do carrinho', () => {
    useCartStore.getState().toggle(PLEXI)
    useCartStore.getState().toggle(DJENT)

    useCartStore.getState().setSelected('p1', false)
    expect(useCartStore.getState().items).toEqual([
      { ...PLEXI, selected: false },
      DJENT,
    ])

    useCartStore.getState().setSelected('p1', true)
    expect(useCartStore.getState().items[0]?.selected).toBe(true)
  })

  test('fillDetails completa o que falta e nunca troca preço nem o que já tem', () => {
    const withSeller: CartItem = {
      ...DJENT,
      sellerName: 'Já tinha',
      description: 'Já tinha',
    }
    useCartStore.getState().toggle(PLEXI)
    useCartStore.getState().toggle(withSeller)

    useCartStore.getState().fillDetails([
      { slug: 'plexi', description: 'Nova', sellerName: 'Davi', sellerSlug: 'davi' },
      { slug: 'djent', description: 'Outra', sellerName: 'Outro' },
    ])

    const [plexi, djent] = useCartStore.getState().items
    expect(plexi).toMatchObject({
      priceCents: 2990,
      description: 'Nova',
      sellerName: 'Davi',
      sellerSlug: 'davi',
    })
    expect(djent).toMatchObject({
      priceCents: 4990,
      description: 'Já tinha',
      sellerName: 'Já tinha',
    })
  })

  test('remove e clear', () => {
    useCartStore.getState().toggle(PLEXI)
    useCartStore.getState().toggle(DJENT)

    useCartStore.getState().remove('p1')
    expect(useCartStore.getState().items).toEqual([DJENT])

    useCartStore.getState().clear()
    expect(useCartStore.getState().items).toEqual([])
  })

  describe('syncOwner', () => {
    test('itens de visitante passam para quem entra', () => {
      useCartStore.getState().toggle(PLEXI)
      useCartStore.getState().syncOwner('u1')
      expect(useCartStore.getState().items).toEqual([PLEXI])
      expect(useCartStore.getState().ownerId).toBe('u1')
    })

    test('trocar de conta descarta o carrinho da anterior', () => {
      useCartStore.getState().syncOwner('u1')
      useCartStore.getState().toggle(PLEXI)
      useCartStore.getState().syncOwner('u2')
      expect(useCartStore.getState().items).toEqual([])
      expect(useCartStore.getState().ownerId).toBe('u2')
    })

    test('sair da conta descarta o carrinho', () => {
      useCartStore.getState().syncOwner('u1')
      useCartStore.getState().toggle(PLEXI)
      useCartStore.getState().syncOwner(null)
      expect(useCartStore.getState().items).toEqual([])
    })

    test('a mesma conta mantém o carrinho', () => {
      useCartStore.getState().syncOwner('u1')
      useCartStore.getState().toggle(PLEXI)
      useCartStore.getState().syncOwner('u1')
      expect(useCartStore.getState().items).toEqual([PLEXI])
    })
  })
})
