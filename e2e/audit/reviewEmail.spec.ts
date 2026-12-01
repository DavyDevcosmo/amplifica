import { expect, test } from '@playwright/test'
import { makeAdmin, submitForReviewInDb, verifySellerStripe } from '../helpers/db'
import { clearMailbox, waitForEmail } from '../helpers/mailbox'
import { password, signUpAndLogin, uniqueEmail } from '../helpers/session'
import { dbWritesAllowed } from './shared'

// AUDITORIA (fingida): /seller/products diz "Você recebe um e-mail quando ela
// [a análise] termina". approveRevision/rejectRevision (reviewService.ts) só
// gravam uma linha em `notifications`, que nada no app lê; nenhum e-mail sai.
// Escreve no banco: só roda com AUDIT_ALLOW_DB=1 contra a branch de teste.

const PRODUCT_URL = /\/seller\/products\/([^/?]+)\/edit\?etapa=2$/

test.skip(
  !dbWritesAllowed,
  'cria contas e produto: rode com AUDIT_ALLOW_DB=1 contra o banco de teste',
)

test('admin aprova: o produtor recebe o e-mail prometido em /seller/products', async ({
  page,
  browser,
}) => {
  await clearMailbox()
  const sellerEmail = uniqueEmail('audit-seller')
  await signUpAndLogin(page, sellerEmail)
  await page.goto('/seller')
  await expect(page).toHaveURL('/becomeSeller')
  await page.getByLabel('Nome de produtor').fill('Auditoria Timbres')
  await page.getByRole('button', { name: 'Começar a vender' }).click()
  await expect(page).toHaveURL('/seller')
  await verifySellerStripe(sellerEmail)

  await page.goto('/seller/products')
  await expect(
    page.getByText('Você recebe um e-mail quando ela termina.'),
  ).toBeVisible()

  const title = `Auditoria e-mail ${Date.now()}`
  await page.goto('/seller/products/new')
  await page.getByRole('button', { name: /^Preset/ }).click()
  await page.getByLabel('Nome do produto').fill(title)
  await page.getByLabel('Descrição curta').fill('Timbre de auditoria')
  await page.getByLabel('Sobre o pack').fill('Descrição completa.')
  await page.getByRole('button', { name: 'Continuar' }).click()
  await expect(page).toHaveURL(PRODUCT_URL)
  const productId = PRODUCT_URL.exec(
    new URL(page.url()).pathname + new URL(page.url()).search,
  )?.[1]
  if (!productId) throw new Error(`URL de edição inesperada: ${page.url()}`)
  await submitForReviewInDb(productId)

  const adminContext = await browser.newContext()
  const admin = await adminContext.newPage()
  const adminEmail = uniqueEmail('audit-admin')
  await signUpAndLogin(admin, adminEmail, 'Equipe Amplifica')
  await makeAdmin(adminEmail)
  await adminContext.clearCookies()
  await admin.goto('/login')
  await admin.getByLabel('E-mail').fill(adminEmail)
  await admin.getByLabel('Senha', { exact: true }).fill(password)
  await admin.getByRole('button', { name: 'Entrar' }).click()
  await expect(admin).toHaveURL('/')

  // a caixa fake guarda um arquivo por destinatário: apaga o OTP do cadastro
  await clearMailbox()
  await admin.goto('/admin/products')
  await admin.getByRole('link', { name: new RegExp(title) }).click()
  await admin.getByRole('button', { name: 'Aprovar e publicar' }).click()
  await expect(admin).toHaveURL('/admin/products')

  // falha hoje com "Nenhum e-mail chegou pra <produtor>"
  const email = await waitForEmail(sellerEmail, 15_000)
  expect(email.subject).toMatch(/aprovad|publicad|análise/i)

  await adminContext.close()
})
