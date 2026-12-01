import { expect, test } from '@playwright/test'
import { firstPaidProductSlug } from './shared'

// AUDITORIA (fingida): a página do produto promete "Modelo e firmware
// informados pelo produtor" e mostra a linha "Firmware: Informado pelo
// produtor", mas não existe campo de firmware no schema nem no formulário de
// produto: `specs.firmware` nunca é preenchido em storefrontQueries.ts.
// PRODUCT.md, princípio 1: "compatibilidade nunca pode ficar ambígua".

test('produto: a linha "Firmware" só aparece com firmware de verdade, sem o texto de espera', async ({
  page,
}) => {
  const slug = await firstPaidProductSlug(page)
  await page.goto(`/products/${slug}`)

  const firmware = page
    .locator('dl > div')
    .filter({ has: page.locator('dt', { hasText: /^Firmware$/i }) })
    .locator('dd')
  // Firmware em branco: a linha some. Preenchido: mostra o valor do produtor.
  expect(await firmware.count()).toBeLessThanOrEqual(1)
  await expect(page.getByText('Informado pelo produtor')).toHaveCount(0)
})

// AUDITORIA (fingida, cosmético): a faixa "Quem criou este pack" mostra o texto
// literal "[Foto]" no lugar da foto do produtor, embora a foto exista
// (avatarUrlOf em storefrontQueries.ts) e apareça no card e em /stores.
test('produto: a faixa do produtor não mostra o texto de espera "[Foto]"', async ({
  page,
}) => {
  const slug = await firstPaidProductSlug(page)
  await page.goto(`/products/${slug}`)
  await expect(page.locator('#vendedor')).toBeVisible()
  await expect(page.locator('#vendedor').getByText('[Foto]')).toHaveCount(0)
})

// O card de exemplo do Programa Fundador em /sell usa <ProductCard demo>: não
// leva a lugar nenhum, então não pode ter link para /products/<slug> (o slug de
// exemplo não existe).
test('/sell: o card de exemplo não leva a uma página inexistente', async ({ page }) => {
  await page.goto('/sell')
  const links = await page
    .locator('article a[href^="/products/"]')
    .evaluateAll((anchors) => anchors.map((a) => a.getAttribute('href')))
  await expect(
    page.locator('article').first(),
    'o card de exemplo existe',
  ).toBeVisible()
  expect(links, 'card demo não tem link para /products/*').toEqual([])
})
