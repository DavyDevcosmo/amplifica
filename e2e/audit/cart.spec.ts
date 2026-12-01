import { expect, test } from '@playwright/test'
import { firstPaidProductSlug } from './shared'

// AUDITORIA (fingida): "Adicionar ao carrinho" na página do produto só alterna
// um useState local (src/components/product/BuyPanel.tsx). Nada chama
// useCartStore.toggle, então o carrinho e o contador do cabeçalho ficam
// sempre vazios. PRODUCT.md: "Guarda no carrinho (só para comprar depois)" e
// "Sem login, o carrinho aparece vazio e 'adicionar ao carrinho' leva ao login".

test('visitante: "Adicionar ao carrinho" leva ao login OU guarda o item no carrinho', async ({
  page,
}) => {
  const slug = await firstPaidProductSlug(page)
  await page.goto(`/products/${slug}`)

  await page.getByRole('button', { name: 'Adicionar ao carrinho' }).click()

  // Qualquer um dos dois comportamentos serve; hoje não acontece nenhum.
  await expect
    .poll(
      async () => {
        if (new URL(page.url()).pathname === '/login') return 'login'
        const raw = await page.evaluate(() => localStorage.getItem('amplifica-cart'))
        const items: { slug: string }[] = raw
          ? (JSON.parse(raw).state?.items ?? [])
          : []
        return items.some((item) => item.slug === slug) ? 'no-carrinho' : 'nada'
      },
      { timeout: 5_000 },
    )
    .not.toBe('nada')
})

test('"Adicionar ao carrinho" marca o botão como adicionado, mas o contador e /cart continuam vazios', async ({
  page,
}) => {
  const slug = await firstPaidProductSlug(page)
  await page.goto(`/products/${slug}`)
  await page.getByRole('button', { name: 'Adicionar ao carrinho' }).click()
  test.skip(new URL(page.url()).pathname === '/login', 'visitante foi ao login')

  // o botão finge que adicionou...
  await expect(page.getByRole('button', { name: /no carrinho/i })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  // ...então o cabeçalho e /cart precisam mostrar o item
  await expect(
    page
      .getByRole('banner')
      .getByRole('link', { name: /^Carrinho/ })
      .first(),
  ).not.toHaveAccessibleName(/vazio/i)
  await page.goto('/cart')
  await expect(page.getByText(/carrinho está vazio/i)).toHaveCount(0)
})
