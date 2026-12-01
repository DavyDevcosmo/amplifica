import { expect, type Page, test } from '@playwright/test'
import {
  publishProductInDb,
  submitForReviewInDb,
  verifySellerStripe,
} from './helpers/db'
import { clearMailbox } from './helpers/mailbox'
import { signUpAndLogin, uniqueEmail } from './helpers/session'

// Telas da loja (redesign Marinho). A loja lê o banco: o banco E2E é
// compartilhado com admin.spec e seller.spec, que publicam produtos, então a
// home pode estar vazia ou com produtos conforme a ordem de execução.

test('home: hero com h1 e estado "ainda não há produtos" levando a /sell', async ({
  page,
}) => {
  await page.goto('/')

  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'O timbre que você procura já está pronto.',
    }),
  ).toBeVisible()
  // deslogado: o cabeçalho flutuante oferece "Entrar", não "Minha conta"
  const header = page.getByRole('banner')
  await expect(header.getByRole('link', { name: 'Entrar' })).toBeVisible()
  await expect(header.getByRole('link', { name: 'Minha conta' })).toHaveCount(0)

  // dois estados válidos: grade com cards (banco com produto publicado) ou
  // estado vazio levando a /sell
  const catalog = page.locator('section#catalogo')
  const empty = catalog.getByText('Ainda não há produtos publicados')
  const cards = catalog.getByRole('article')
  await expect(empty.or(cards.first())).toBeVisible()

  if (await empty.isVisible()) {
    await expect(catalog.getByRole('button', { name: 'Todas' })).toHaveCount(0)
    await expect(catalog.getByRole('link', { name: 'Ver todos' })).toHaveCount(0)
    await catalog.getByRole('link', { name: 'Quero vender' }).click()
    await expect(page).toHaveURL('/sell')
  } else {
    await expect(
      catalog.getByRole('link', { name: /^(Comprar|Baixar) / }).first(),
    ).toBeVisible()
  }
})

const PRODUCT_URL = /\/seller\/products\/([^/?]+)\/edit\?etapa=2$/

async function createPublishedProduct(page: Page, title: string) {
  const email = uniqueEmail('store-seller')
  await signUpAndLogin(page, email)
  await page.goto('/seller')
  await expect(page).toHaveURL('/becomeSeller')
  await page.getByLabel('Nome de produtor').fill('Loja Teste')
  await page.getByRole('button', { name: 'Começar a vender' }).click()
  await expect(page).toHaveURL('/seller')
  await verifySellerStripe(email)

  await page.goto('/seller/products/new')
  await page.getByRole('button', { name: /^Preset/ }).click()
  await page.getByLabel('Nome do produto').fill(title)
  await page.getByLabel('Descrição curta').fill('Timbre de vitrine')
  await page.getByLabel('Sobre o pack').fill('Descrição completa do produto.')
  await page.getByRole('button', { name: 'Continuar' }).click()
  await expect(page).toHaveURL(PRODUCT_URL)
  const productId = PRODUCT_URL.exec(
    new URL(page.url()).pathname + new URL(page.url()).search,
  )?.[1]
  if (!productId) throw new Error(`URL de edição inesperada: ${page.url()}`)

  await submitForReviewInDb(productId)
  return publishProductInDb(productId)
}

test('produto publicado aparece na home e em /products/<slug> com título e preço', async ({
  page,
}) => {
  await clearMailbox()
  const title = `Vitrine ${Date.now()}`
  const slug = await createPublishedProduct(page, title)

  await page.context().clearCookies()
  await page.goto('/')
  await expect(
    page.locator('section#catalogo').getByRole('link', { name: title }).first(),
  ).toBeVisible()

  await page.goto(`/products/${slug}`)
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  await expect(page.getByText(/R\$\s29,90/).first()).toBeVisible()
})

for (const slug of ['slug-inexistente', 'nao-existe-e2e-0000']) {
  test(`produto: /products/${slug} mostra a página 404 com noindex`, async ({
    page,
  }) => {
    await page.goto(`/products/${slug}`)
    await expect(
      page.getByRole('heading', { name: 'This page could not be found.' }),
    ).toBeVisible()
    // o Next injeta a meta duas vezes (shell e boundary do not-found): basta a 1ª
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute(
      'content',
      /noindex/,
    )
  })

  // Hoje responde 200: o loading.tsx de (store) abre um Suspense e o Next já
  // enviou o status antes de o notFound() da página rodar (soft 404).
  test(`produto: /products/${slug} responde HTTP 404`, async ({ request }) => {
    const response = await request.get(`/products/${slug}`)
    expect(response.status()).toBe(404)
  })
}

test('/sell: simulador recalcula "Você recebe" ao desligar o switch de Fundador', async ({
  page,
}) => {
  await page.goto('/sell')

  await expect(
    page.getByRole('heading', { name: 'Quanto seus presets podem render?' }),
  ).toBeVisible()
  const net = page.getByText('Você recebe (estimado)').locator('..').locator('output')
  const founder = page.getByRole('switch', { name: /produtor fundador/ })

  await expect(founder).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByText(/Comissão Amplifica \(9,9%\) · 10 isentas/)).toBeVisible()
  const withFounder = (await net.textContent())?.trim()
  expect(withFounder).toMatch(/R\$/)

  await founder.click()
  await expect(founder).toHaveAttribute('aria-checked', 'false')
  await expect(
    page.getByText('Comissão Amplifica (9,9%)', { exact: true }),
  ).toBeVisible()
  // sem a isenção, a comissão incide sobre todas as vendas: o líquido cai
  await expect(net).not.toHaveText(withFounder ?? '')
})

test('/sell: cada slider do simulador tem um thumb só', async ({ page }) => {
  await page.goto('/sell')
  await expect(page.getByRole('slider', { name: 'Preço do preset' })).toHaveCount(1)
  await expect(page.getByRole('slider', { name: 'Vendas no mês' })).toHaveCount(1)
})

test.describe('header mobile (390px)', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('esconde a navegação e abre o menu com os links da loja', async ({ page }) => {
    await page.goto('/')
    const header = page.getByRole('banner')

    await expect(header.getByRole('navigation', { name: 'Principal' })).toBeHidden()
    await expect(header.getByRole('link', { name: 'Entrar' })).toBeHidden()

    await header.getByRole('button', { name: 'Abrir menu' }).click()
    const menu = page.getByRole('menu')
    await expect(menu).toBeVisible()
    for (const name of ['Explorar', 'Produtores', 'Vire produtor']) {
      await expect(menu.getByRole('menuitem', { name })).toBeVisible()
    }
    await expect(menu.getByRole('menuitem', { name: 'Entrar' })).toBeVisible()
    await expect(menu.getByRole('menuitem', { name: 'Criar conta' })).toBeVisible()

    await menu.getByRole('menuitem', { name: 'Vire produtor' }).click()
    await expect(page).toHaveURL('/sell')
  })
})
