import { expect, type Page } from '@playwright/test'

/**
 * Slug do produto PAGO mais caro publicado no catálogo. Só lê a loja (não
 * escreve no banco), então serve contra qualquer banco com produto no ar.
 */
export async function firstPaidProductSlug(page: Page): Promise<string> {
  await page.goto('/products?ordem=high')
  const link = page.locator('article h3 a').first()
  await expect(link, 'o catálogo precisa de ao menos um produto pago').toBeVisible()
  const href = await link.getAttribute('href')
  const slug = href?.replace(/^\/products\//, '')
  if (!slug) throw new Error(`href inesperado no card: ${href}`)
  return slug
}

/**
 * Os testes que criam conta/produto escrevem no banco. Só rodam com
 * AUDIT_ALLOW_DB=1, para nunca escreverem num banco que não seja o de teste
 * (o servidor reaproveitado em :3000 pode estar apontando para o de dev).
 */
export const dbWritesAllowed = process.env.AUDIT_ALLOW_DB === '1'
