import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { renderWithIntl } from '@/test/renderWithIntl'
import { SocialSignIn } from './SocialSignIn'

const signInSocial = vi.fn()

vi.mock('@/lib/authClient', () => ({
  authClient: { signIn: { social: (...args: unknown[]) => signInSocial(...args) } },
}))

beforeEach(() => {
  vi.clearAllMocks()
  signInSocial.mockResolvedValue({ error: null })
})

async function clickGoogle() {
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: /google/i }))
}

describe('SocialSignIn - callbackUrl', () => {
  test('Google volta para a página de origem', async () => {
    renderWithIntl(<SocialSignIn callbackUrl="/products/plexi" />)
    await clickGoogle()
    await waitFor(() =>
      expect(signInSocial).toHaveBeenCalledWith({
        provider: 'google',
        callbackURL: '/products/plexi',
      }),
    )
  })

  test('sem callbackUrl cai em /', async () => {
    renderWithIntl(<SocialSignIn />)
    await clickGoogle()
    await waitFor(() =>
      expect(signInSocial).toHaveBeenCalledWith({
        provider: 'google',
        callbackURL: '/',
      }),
    )
  })

  test('callbackUrl externo (//evil.com) vira /', async () => {
    renderWithIntl(<SocialSignIn callbackUrl="//evil.com" />)
    await clickGoogle()
    await waitFor(() =>
      expect(signInSocial).toHaveBeenCalledWith({
        provider: 'google',
        callbackURL: '/',
      }),
    )
  })

  test('erro do provedor destrava o botão e mostra o aviso', async () => {
    signInSocial.mockResolvedValue({ error: { message: 'x' } })
    renderWithIntl(<SocialSignIn />)
    await clickGoogle()
    expect(
      await screen.findByText(/Não foi possível continuar com o Google/),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /google/i })).toBeEnabled()
  })
})
