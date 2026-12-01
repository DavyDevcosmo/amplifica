import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { useCartStore } from '@/stores/cartStore'
import { renderWithIntl } from '@/test/renderWithIntl'
import { BuyPanel } from './BuyPanel'

const pushMock = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
}))

vi.mock('@/hooks/useBuyNow', () => ({
  useBuyNow: () => ({ buy: vi.fn(), busy: false, error: null }),
}))

const item = { id: 'p1', slug: 'plexi', title: 'Plexi 68', priceCents: 4900 }

function renderPanel(signedIn = true) {
  return renderWithIntl(
    <BuyPanel
      productId="p1"
      slug="plexi"
      title="Plexi 68"
      priceCents={4900}
      discount={0}
      signedIn={signedIn}
    />,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  useCartStore.setState({ items: [], ownerId: null })
})

describe('BuyPanel - carrinho', () => {
  test('adiciona ao carrinho quando logado', async () => {
    const user = userEvent.setup()
    renderPanel()

    await user.click(screen.getByRole('button', { name: 'Adicionar ao carrinho' }))

    expect(useCartStore.getState().items).toMatchObject([{ id: 'p1', slug: 'plexi' }])
    expect(screen.getByRole('button', { name: /No carrinho/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  test('remove ao clicar de novo', async () => {
    const user = userEvent.setup()
    renderPanel()

    await user.click(screen.getByRole('button', { name: 'Adicionar ao carrinho' }))
    await user.click(screen.getByRole('button', { name: /No carrinho/ }))

    expect(useCartStore.getState().items).toEqual([])
  })

  test('visitante vai ao login e o carrinho continua vazio', async () => {
    const user = userEvent.setup()
    renderPanel(false)

    await user.click(screen.getByRole('button', { name: 'Adicionar ao carrinho' }))

    expect(pushMock).toHaveBeenCalledWith('/login?callbackUrl=%2Fproducts%2Fplexi')
    expect(useCartStore.getState().items).toEqual([])
  })

  test('já no carrinho ao abrir', async () => {
    act(() => useCartStore.setState({ items: [item] }))
    renderPanel()

    expect(await screen.findByRole('button', { name: /No carrinho/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })
})
