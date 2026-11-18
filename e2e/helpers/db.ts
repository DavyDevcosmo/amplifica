import { randomUUID } from 'node:crypto'
import { neon } from '@neondatabase/serverless'

// Acesso direto ao banco de teste (DATABASE_URL de .env.e2e, carregado pelo
// playwright.config.ts) para preparar o que a interface ainda não faz
// sozinha: dar o papel de admin e simular o envio de arquivo sem R2.
// SQL puro de propósito: o client gerado do Prisma é ESM e o Playwright
// carrega os testes como CommonJS.
function sql() {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL não definido para o E2E')
  return neon(url)
}

export async function makeAdmin(email: string) {
  await sql()`UPDATE "user" SET role = 'ADMIN' WHERE email = ${email}`
}

/**
 * Marca o vendedor (pelo e-mail da conta) como conta Stripe verificada, o que
 * libera criar e enviar produto. Nunca chama a Stripe: o id é fake
 * (`acct_e2e_...`, único porque a coluna é @unique).
 */
export async function verifySellerStripe(email: string) {
  const fakeAccountId = `acct_e2e_${randomUUID().replace(/-/g, '').slice(0, 16)}`
  const rows = await sql()`
    UPDATE seller_profiles
    SET "stripeAccountId" = ${fakeAccountId}, "stripeAccountStatus" = 'VERIFIED',
        "updatedAt" = now()
    WHERE "userId" = (SELECT id FROM "user" WHERE email = ${email})
    RETURNING id`
  if (rows.length !== 1) throw new Error(`Vendedor não encontrado para ${email}`)
}

/**
 * O que `submitProductForReview` deixaria: versão mais recente em análise,
 * com preço e um arquivo de entrega, e o produto em análise.
 */
export async function submitForReviewInDb(productId: string) {
  const db = sql()
  const [revision] = await db`
    SELECT id FROM product_revisions WHERE "productId" = ${productId}
    ORDER BY version DESC LIMIT 1`
  if (!revision) throw new Error(`Produto sem versão: ${productId}`)
  await db`
    UPDATE product_revisions
    SET status = 'PENDING_REVIEW', "submittedAt" = now(), "priceCents" = 2990, "updatedAt" = now()
    WHERE id = ${revision.id}`
  await db`
    INSERT INTO product_files (id, "revisionId", kind, "r2Key", "fileName", "contentType", "sizeBytes")
    VALUES (${randomUUID()}, ${revision.id}, 'DELIVERABLE', ${`e2e/${productId}/pack.zip`},
            'pack.zip', 'application/zip', 1024)`
  await db`UPDATE products SET status = 'PENDING_REVIEW' WHERE id = ${productId}`
}

export async function productState(productId: string) {
  const [row] = await sql()`
    SELECT status, "liveRevisionId", "publishedAt" FROM products WHERE id = ${productId}`
  return row as {
    status: string
    liveRevisionId: string | null
    publishedAt: Date | null
  }
}

/**
 * O que a aprovação do admin deixaria: versão APROVADA no ar e produto
 * PUBLICADO a R$ 29,90. Devolve o slug para abrir /products/<slug>.
 */
export async function publishProductInDb(productId: string) {
  const db = sql()
  const [revision] = await db`
    SELECT id FROM product_revisions WHERE "productId" = ${productId}
    ORDER BY version DESC LIMIT 1`
  if (!revision) throw new Error(`Produto sem versão: ${productId}`)
  await db`
    UPDATE product_revisions
    SET status = 'APPROVED', "reviewedAt" = now(), "updatedAt" = now()
    WHERE id = ${revision.id}`
  const [product] = await db`
    UPDATE products
    SET status = 'PUBLISHED', "liveRevisionId" = ${revision.id}, "publishedAt" = now(),
        "priceCents" = 2990, "updatedAt" = now()
    WHERE id = ${productId}
    RETURNING slug`
  return (product as { slug: string }).slug
}
