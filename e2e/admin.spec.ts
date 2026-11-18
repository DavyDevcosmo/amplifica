import { type Browser, expect, type Page, test } from '@playwright/test'
import {
  makeAdmin,
  productState,
  submitForReviewInDb,
  verifySellerStripe,
} from './helpers/db'
import { clearMailbox } from './helpers/mailbox'
import { password, signUpAndLogin, uniqueEmail } from './helpers/session'

// Análise de produtos pelo admin (/admin/products). O envio do pack precisa
// de R2 real, então o teste cria o rascunho pela interface e simula o envio
// para análise direto no banco (arquivo de entrega + status), como o
// `submitProductForReview` deixaria.

const PRODUCT_URL = /\/seller\/products\/([^/?]+)\/edit\?etapa=2$/

test.beforeAll(async () => {
  await clearMailbox()
})

/**
 * Vendedor novo com a conta Stripe marcada como verificada direto no banco de
 * teste (criar produto exige isso; a Stripe nunca é chamada no E2E).
 */
async function signUpAsSeller(page: Page, displayName: string) {
  const email = uniqueEmail('admin-seller')
  await signUpAndLogin(page, email)
  await page.goto('/seller')
  await expect(page).toHaveURL('/becomeSeller')
  await page.getByLabel('Nome de vendedor').fill(displayName)
  await page.getByRole('button', { name: 'Começar a vender' }).click()
  await expect(page).toHaveURL('/seller')
  await verifySellerStripe(email)
}

/** Cria o rascunho pela etapa 1 e o manda para análise pelo banco. */
async function submitProduct(page: Page, title: string): Promise<string> {
  await page.goto('/seller/products/new')
  await page.getByRole('button', { name: /^Preset/ }).click()
  await page.getByLabel('Nome do produto').fill(title)
  await page.getByLabel('Descrição curta').fill('Timbre quente para blues e rock')
  await page.getByLabel('Sobre o pack').fill('Gravado com um Plexi de 1968.')
  await page.getByRole('button', { name: 'Continuar' }).click()
  await expect(page).toHaveURL(PRODUCT_URL)
  const productId = PRODUCT_URL.exec(
    new URL(page.url()).pathname + new URL(page.url()).search,
  )?.[1]
  if (!productId) throw new Error(`URL de edição inesperada: ${page.url()}`)

  await submitForReviewInDb(productId)
  return productId
}

/**
 * Conta nova com papel ADMIN. O papel é dado no banco depois do cadastro, e o
 * login é refeito para o cookie de sessão (cache de 5 min) já sair com ele.
 */
async function adminPage(browser: Browser): Promise<Page> {
  const context = await browser.newContext()
  const page = await context.newPage()
  const email = uniqueEmail('admin')
  await signUpAndLogin(page, email, 'Equipe Amplifica')
  await makeAdmin(email)

  await context.clearCookies()
  await page.goto('/login')
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page).toHaveURL('/')
  return page
}

test('admin aprova: o produto fica "Publicado" para o vendedor', async ({
  page,
  browser,
}) => {
  await signUpAsSeller(page, 'Davi Timbres')
  const title = `Plexi aprovado ${Date.now()}`
  const productId = await submitProduct(page, title)

  const admin = await adminPage(browser)
  await admin.goto('/admin')
  await expect(admin).toHaveURL('/admin/products')
  await admin.getByRole('link', { name: new RegExp(title) }).click()

  // todo o material: campos, entregável com botão de baixar
  await expect(admin.getByRole('heading', { level: 1, name: title })).toBeVisible()
  await expect(admin.getByText('Gravado com um Plexi de 1968.')).toBeVisible()
  await expect(admin.getByRole('link', { name: 'Baixar pack.zip' })).toHaveAttribute(
    'href',
    /^\/api\/admin\/files\//,
  )

  await admin.getByRole('button', { name: 'Aprovar e publicar' }).click()
  await expect(admin).toHaveURL('/admin/products')
  await expect(admin.getByRole('link', { name: new RegExp(title) })).toHaveCount(0)

  const product = await productState(productId)
  expect(product.status).toBe('PUBLISHED')
  expect(product.liveRevisionId).not.toBeNull()
  expect(product.publishedAt).not.toBeNull()

  await page.goto('/seller/products')
  const row = page.getByRole('listitem').filter({ hasText: title })
  await expect(row.getByText('Publicado')).toBeVisible()

  await admin.context().close()
})

test('admin rejeita: o vendedor vê o motivo', async ({ page, browser }) => {
  await signUpAsSeller(page, 'Ana Captures')
  const title = `Plexi rejeitado ${Date.now()}`
  await submitProduct(page, title)

  const admin = await adminPage(browser)
  await admin.goto('/admin/products')
  await admin.getByRole('link', { name: new RegExp(title) }).click()

  const reason = 'Falta a prévia em áudio para o comprador ouvir antes.'
  await admin.getByRole('button', { name: 'Rejeitar' }).click()
  await admin.getByLabel('Motivo da rejeição').fill(reason)
  await admin.getByRole('button', { name: 'Enviar rejeição' }).click()
  await expect(admin).toHaveURL('/admin/products')

  await page.goto('/seller/products')
  const row = page.getByRole('listitem').filter({ hasText: title })
  await expect(row.getByText(reason)).toBeVisible()

  await admin.context().close()
})

test('quem não é admin não entra na análise', async ({ page }) => {
  await signUpAndLogin(page, uniqueEmail('not-admin'))
  await page.goto('/admin/products')
  await expect(page).toHaveURL('/')

  const response = await page.request.get('/api/admin/files/qualquer')
  expect(response.status()).toBe(403)
})
