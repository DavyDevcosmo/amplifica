import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { type CartItem, useCartStore } from '@/stores/cartStore'
import { renderWithIntl } from '@/test/renderWithIntl'
import { CartList } from './CartList'

const getCartItemDetailsAction = vi.fn()
vi.mock('@/actions/cartActions', () => ({ getCartItemDetailsAction }))

const PLEXI: CartItem = {
  id: 'p1',
  slug: 'plexi',
  title: 'Plexi 68',
  priceCents: 4900,
  compareAtCents: 6000,
  description: 'Timbre clássico de Plexi para Helix.',
  sellerName: 'Danilo Silva',
  sellerSlug: 'danilo',
}
const DJENT: CartItem = { id: 'p2', slug: 'djent', title: 'Djent', priceCents: 3000 }

function renderCart(items: CartItem[]) {
  useCartStore.setState({ items, ownerId: null })
  return renderWithIntl(<CartList heading={<h1>Carrinho</h1>} />)
}

beforeEach(() => {
  getCartItemDetailsAction.mockReset()
  getCartItemDetailsAction.mockResolvedValue({ success: true, data: [] })
  useCartStore.setState({ items: [], ownerId: null })
})

describe('CartList', () => {
  test('mostra descrição, "Vendido por" e o produtor com link', async () => {
    renderCart([PLEXI])

    expect(
      await screen.findByText('Timbre clássico de Plexi para Helix.'),
    ).toBeVisible()
    expect(screen.getByText('Vendido por:')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Danilo Silva' })).toHaveAttribute(
      'href',
      '/stores/danilo',
    )
    expect(screen.getByText(/R\$\s*60,00/)).toBeVisible()
  })

  test('item guardado sem os campos novos aparece só com o que tem', async () => {
    renderCart([DJENT])

    expect(await screen.findByRole('link', { name: 'Djent' })).toBeVisible()
    expect(screen.queryByText('Vendido por:')).not.toBeInTheDocument()
  })

  test('item guardado sem produtor ganha "Vendido por" buscado no servidor', async () => {
    getCartItemDetailsAction.mockResolvedValue({
      success: true,
      data: [
        {
          slug: 'djent',
          description: 'Djent pesado',
          sellerName: 'Luan Garcia',
          sellerSlug: 'luan',
        },
      ],
    })
    renderCart([DJENT])

    expect(await screen.findByRole('link', { name: 'Luan Garcia' })).toHaveAttribute(
      'href',
      '/stores/luan',
    )
    expect(screen.getByText('Vendido por:')).toBeVisible()
    expect(getCartItemDetailsAction).toHaveBeenCalledWith(['djent'])
  })

  test('todos entram marcados: resumo e checkout levam os dois', async () => {
    renderCart([PLEXI, DJENT])

    const summary = await screen.findByRole('complementary', { name: 'Resumo' })
    expect(within(summary).getByText(/Subtotal \(2 itens\)/)).toBeVisible()
    expect(within(summary).getAllByText(/R\$\s*79,00/)).toHaveLength(2)
    expect(
      within(summary).getByRole('link', { name: 'Finalizar compra' }),
    ).toHaveAttribute('href', '/checkout?produto=plexi&produto=djent')
  })

  test('desmarcar um item tira da conta e do checkout, sem tirar do carrinho', async () => {
    const user = userEvent.setup()
    renderCart([PLEXI, DJENT])

    await user.click(await screen.findByRole('checkbox', { name: /Incluir Plexi 68/ }))

    const summary = screen.getByRole('complementary', { name: 'Resumo' })
    expect(within(summary).getByText(/Subtotal \(1 item\)/)).toBeVisible()
    expect(within(summary).getAllByText(/R\$\s*30,00/)).toHaveLength(2)
    expect(
      within(summary).getByRole('link', { name: 'Finalizar compra' }),
    ).toHaveAttribute('href', '/checkout?produto=djent')
    expect(useCartStore.getState().items).toHaveLength(2)
    expect(useCartStore.getState().items[0]?.selected).toBe(false)
  })

  test('sem nenhum item marcado, finalizar compra fica desativado', async () => {
    const user = userEvent.setup()
    renderCart([DJENT])

    await user.click(await screen.findByRole('checkbox', { name: /Incluir Djent/ }))

    const summary = screen.getByRole('complementary', { name: 'Resumo' })
    expect(
      within(summary).getByRole('button', { name: 'Finalizar compra' }),
    ).toBeDisabled()
    expect(within(summary).queryByRole('link', { name: 'Finalizar compra' })).toBeNull()
  })

  test('excluir tira o item do carrinho', async () => {
    const user = userEvent.setup()
    renderCart([PLEXI, DJENT])

    await user.click(await screen.findByRole('button', { name: /Excluir Plexi 68/ }))

    expect(useCartStore.getState().items.map((item) => item.id)).toEqual(['p2'])
  })

  test('compartilhar copia o link do produto e avisa', async () => {
    const user = userEvent.setup()
    renderCart([PLEXI])
    // O userEvent.setup() instala um clipboard de teste; lê de volta o que foi copiado.
    await user.click(
      await screen.findByRole('button', { name: /Compartilhar Plexi 68/ }),
    )

    expect(await screen.findByText('Link copiado')).toBeVisible()
    await act(async () => {})
    expect(await navigator.clipboard.readText()).toMatch(/\/products\/plexi$/)
  })

  test('carrinho vazio mostra o convite para o catálogo', async () => {
    renderCart([])

    expect(await screen.findByText('Seu carrinho está vazio')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Explorar o catálogo' })).toHaveAttribute(
      'href',
      '/products',
    )
  })
})
