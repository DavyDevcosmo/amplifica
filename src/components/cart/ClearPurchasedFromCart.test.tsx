import { render } from '@testing-library/react'
import { beforeEach, describe, expect, test } from 'vitest'
import { useCartStore } from '@/stores/cartStore'
import { ClearPurchasedFromCart } from './ClearPurchasedFromCart'

const base = { title: 'T', priceCents: 1000 }

beforeEach(() => {
  useCartStore.setState({
    items: [
      { id: '1', slug: 'a', ...base },
      { id: '2', slug: 'b', ...base },
    ],
    ownerId: null,
  })
})

describe('ClearPurchasedFromCart', () => {
  test('tira do carrinho só o que foi comprado', () => {
    render(<ClearPurchasedFromCart slugs={['a']} />)

    expect(useCartStore.getState().items.map((item) => item.slug)).toEqual(['b'])
  })

  test('não renderiza nada', () => {
    const { container } = render(<ClearPurchasedFromCart slugs={['a']} />)

    expect(container).toBeEmptyDOMElement()
  })
})
