import { expect, test } from '@playwright/test'

// AUDITORIA (quebrada): quem chega ao login vindo de "Comprar agora" (ou de
// qualquer rota protegida) traz ?callbackUrl. Se ainda não tem conta e clica
// em "Criar conta", o destino se perde: a página /signup não lê callbackUrl,
// SignUpForm faz router.push('/signup/verify') sem ele e verifyEmailAction cai
// em "/". O comprador novo termina na home, longe do produto que ia comprar.

test('login com callbackUrl: o link "Criar conta" leva o destino adiante', async ({
  page,
}) => {
  const target = '/products/qualquer-produto'
  await page.goto(`/login?callbackUrl=${encodeURIComponent(target)}`)

  const createAccount = page
    .getByRole('main')
    .getByRole('link', { name: 'Criar conta' })
  await expect(createAccount).toBeVisible()
  await expect(createAccount).toHaveAttribute(
    'href',
    new RegExp(`callbackUrl=${encodeURIComponent(target)}`),
  )
})

// Mesmo defeito na porta de entrada do produtor: o CTA de /sell para visitante
// é "/signup" puro; depois de confirmar o e-mail a pessoa cai na home, não em
// /becomeSeller.
test('/sell (visitante): o CTA leva ao cadastro já apontando para virar produtor', async ({
  page,
}) => {
  await page.goto('/sell')
  const cta = page.locator('main a[href^="/signup"]').first()
  await expect(cta).toBeVisible()
  await expect(cta).toHaveAttribute('href', /callbackUrl=%2F(becomeSeller|seller)/)
})
