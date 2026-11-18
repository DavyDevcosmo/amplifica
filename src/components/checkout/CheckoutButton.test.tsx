import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import ui from '@/messages/pt-BR/ui.json'
import { renderWithIntl } from '@/test/renderWithIntl'

const startCheckoutAction = vi.fn()
vi.mock('@/actions/checkoutActions', () => ({ startCheckoutAction }))

const { CheckoutButton } = await import('./CheckoutButton')

const copy = ui.checkout
const assign = vi.fn()
const originalLocation = window.location

beforeEach(() => {
  vi.resetAllMocks()
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: { ...originalLocation, assign },
  })
})

afterEach(() => {
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: originalLocation,
  })
})

describe('CheckoutButton', () => {
  test('clique chama a action só com os slugs e redireciona para a URL da Stripe', async () => {
    startCheckoutAction.mockResolvedValue({
      success: true,
      data: { url: 'https://checkout.stripe.test/x' },
    })
    const user = userEvent.setup()
    renderWithIntl(<CheckoutButton slugs={['a', 'b']} />)

    await user.click(screen.getByRole('button', { name: copy.pay }))

    expect(startCheckoutAction).toHaveBeenCalledWith({
      items: [{ productSlug: 'a' }, { productSlug: 'b' }],
    })
    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith('https://checkout.stripe.test/x'),
    )
  })

  test('depois do sucesso fica desabilitado (evita duplo clique gerar dois pedidos)', async () => {
    startCheckoutAction.mockResolvedValue({
      success: true,
      data: { url: 'https://checkout.stripe.test/x' },
    })
    const user = userEvent.setup()
    renderWithIntl(<CheckoutButton slugs={['a']} />)

    await user.click(screen.getByRole('button', { name: copy.pay }))

    const busy = await screen.findByRole('button', { name: copy.redirecting })
    expect(busy).toBeDisabled()
    await user.click(busy)
    expect(startCheckoutAction).toHaveBeenCalledTimes(1)
  })

  test('erro da action aparece em role=alert e o botão volta a ficar disponível', async () => {
    startCheckoutAction.mockResolvedValue({
      success: false,
      error: 'Você já tem este produto.',
    })
    const user = userEvent.setup()
    renderWithIntl(<CheckoutButton slugs={['a']} />)

    await user.click(screen.getByRole('button', { name: copy.pay }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Você já tem este produto.',
    )
    expect(assign).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: copy.pay })).toBeEnabled()
  })

  test('nova tentativa limpa o erro anterior', async () => {
    startCheckoutAction
      .mockResolvedValueOnce({ success: false, error: 'Falhou.' })
      .mockResolvedValueOnce({ success: true, data: { url: 'https://x.test' } })
    const user = userEvent.setup()
    renderWithIntl(<CheckoutButton slugs={['a']} />)

    await user.click(screen.getByRole('button', { name: copy.pay }))
    await screen.findByRole('alert')
    await user.click(screen.getByRole('button', { name: copy.pay }))

    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  })
})
