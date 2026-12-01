import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { ClaimFreeButton } from '@/components/product/ClaimFreeButton'
import { renderWithIntl } from '@/test/renderWithIntl'

const claimFreeProductAction = vi.fn()
vi.mock('@/actions/checkoutActions', () => ({ claimFreeProductAction }))

const assign = vi.fn()

beforeEach(() => {
  vi.resetAllMocks()
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: { pathname: '/products/x', search: '', assign },
  })
})

function setup() {
  renderWithIntl(<ClaimFreeButton slug="x">Baixar grátis</ClaimFreeButton>)
  return userEvent.click(screen.getByRole('button', { name: 'Baixar grátis' }))
}

describe('ClaimFreeButton', () => {
  test('sucesso: chama a action com o slug e vai para /purchases', async () => {
    claimFreeProductAction.mockResolvedValue({
      success: true,
      data: { redirectTo: '/purchases' },
    })
    await setup()
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/purchases'))
    expect(claimFreeProductAction).toHaveBeenCalledWith({ productSlug: 'x' })
  })

  test('sem login: vai ao login e volta para o produto', async () => {
    claimFreeProductAction.mockResolvedValue({
      success: false,
      error: 'x',
      code: 'SESSION_EXPIRED',
    })
    await setup()
    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith('/login?callbackUrl=%2Fproducts%2Fx'),
    )
  })

  test('recusa: mostra o erro e não navega', async () => {
    claimFreeProductAction.mockResolvedValue({
      success: false,
      error: 'Este produto não é grátis.',
      code: 'NOT_FREE',
    })
    await setup()
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Este produto não é grátis.',
    )
    expect(assign).not.toHaveBeenCalled()
  })
})
