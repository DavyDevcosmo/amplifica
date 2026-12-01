# Download de produto grátis Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** "Baixar grátis" dá acesso ao produto gratuito para quem está logado e o coloca em "Minhas compras", sem passar pela Stripe.

**Architecture:** Um serviço novo cria, numa transação, um pedido `PAID` de R$ 0 com um item de comissão 0 e o `Entitlement`. Reaproveitar o pedido mantém download, "Minhas compras" e avaliação funcionando sem mudar o schema. As leituras de vendas e de "vendidos" passam a ignorar itens de preço 0, porque produto grátis não é venda (PRODUCT.md).

**Tech Stack:** Prisma 7, Server Actions, next-intl, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-01-auditoria-funcoes-quebradas.md` (item 3) e `PRODUCT.md` › Receita e preço: "Produto gratuito exige login para baixar, não gera comissão e não entra em 'mais vendidos'."

## Global Constraints
- Interface em pt-BR, sempre "produtor"; textos em `src/messages/{pt-BR,en}/ui.json`.
- Actions: validar com Zod → chamar service → `ActionResult` (`src/lib/actionResult.ts`).
- Dinheiro em centavos; nada de Float.
- Sem migration neste plano.
- Não commitar sem o usuário pedir; não editar `src/**/admin*`.
- Fechamento: `pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm test`.

## Review Focus
1. Clique duplo ou duas abas → um só acesso (índice único parcial de `entitlements`); a segunda chamada responde "já é seu", sem erro 500.
2. Pegar o próprio produto grátis → recusado com a mensagem de `OWN_PRODUCT`.
3. Produto pago enviado à action de grátis → recusado (`NOT_FREE`), nunca libera acesso.
4. Painel do produtor: a carteira, as vendas do mês e o "vendidos" do produto não contam downloads grátis.
5. Visitante clica "Baixar grátis" → login e volta ao produto.

---

### Task 1: Serviço `claimFreeProduct`

**Files:**
- Create: `src/server/services/freeClaimService.ts`
- Test: `src/server/services/freeClaimService.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type FreeClaimRefusal = 'NOT_FOUND' | 'OWN_PRODUCT' | 'NOT_FREE'
  export type FreeClaimResult =
    | { ok: true; alreadyOwned: boolean }
    | { ok: false; reason: FreeClaimRefusal }
  export async function claimFreeProduct(userId: string, slug: string, now?: Date): Promise<FreeClaimResult>
  ```

- [ ] **Step 1: Failing tests** (mock de `@/lib/prisma` no padrão de `checkoutService.test.ts`):
  - `cria pedido PAID de 0 com item de comissão 0 e o acesso`: `order.create` recebe `{ buyerId, status: 'PAID', totalCents: 0, paidAt: now, items: { create: [{ productId, revisionId: liveRevisionId, sellerId, priceCents: 0, commissionBps: 0, platformFeeCents: 0, sellerAmountCents: 0, availableAt: now, status: 'PAID' }] } }` e `entitlement.create` recebe o `orderItemId` criado. Retorna `{ ok: true, alreadyOwned: false }`.
  - `já tem acesso ativo` → `{ ok: true, alreadyOwned: true }` e nenhum `create`.
  - `produto pago` → `{ ok: false, reason: 'NOT_FREE' }`.
  - `produto do próprio usuário` → `OWN_PRODUCT`. `slug inexistente ou não publicado` → `NOT_FOUND`.
  - `corrida: create do entitlement lança P2002` → `{ ok: true, alreadyOwned: true }`.
  - Nenhum `notification.create` (download grátis não é venda).
- [ ] **Step 2: Run** `pnpm test src/server/services/freeClaimService.test.ts` — Expected: FAIL (módulo não existe).
- [ ] **Step 3: Implement**: busca produto `status: 'PUBLISHED', liveRevisionId != null` (mesmo filtro de `resolveCheckoutItems`). Checagens nesta ordem: NOT_FOUND, OWN_PRODUCT, NOT_FREE, já tem acesso. Depois a transação; pegar `Prisma.PrismaClientKnownRequestError` com código `P2002`.
- [ ] **Step 4: Run** o teste — Expected: PASS.
- [ ] **Step 5: Commit** (se pedido): `feat(free): grant access to free products`

### Task 2: Action e botão "Baixar grátis"

**Files:**
- Modify: `src/actions/checkoutActions.ts` (nova action)
- Create: `src/hooks/useClaimFree.ts`
- Modify: `src/components/product/BuyPanel.tsx:60-69`, `src/components/product/ProductCard.tsx:~140` e a barra fixa do mobile em `src/app/(public)/(store)/products/[slug]/page.tsx:296-301`
- Modify: `src/messages/{pt-BR,en}/ui.json` (`errors.freeClaim.NOT_FOUND|OWN_PRODUCT|NOT_FREE|failed`)
- Test: `src/actions/checkoutActions.test.ts` (criar ou estender)

**Interfaces:**
- Consumes: `claimFreeProduct` (Task 1).
- Produces: `claimFreeProductAction(input: unknown): Promise<ActionResult<{ redirectTo: '/purchases' }>>`; sem sessão → `sessionExpiredFailure()` (código `SESSION_EXPIRED`). Schema: `z.object({ productSlug: z.string().trim().min(1).max(200) })`. Hook `useClaimFree(slug: string, returnTo?: string): { claim(): void; busy: boolean; error: string | null }`, no mesmo padrão de `useBuyNow` (login com `callbackUrl` em `SESSION_EXPIRED`; sucesso → `window.location.assign('/purchases')`).

- [ ] **Step 1: Failing tests** da action: sem sessão → `code: 'SESSION_EXPIRED'`; `NOT_FREE` → `success: false` com a mensagem traduzida e `code: 'NOT_FREE'`; ok → `{ success: true, data: { redirectTo: '/purchases' } }`; usuário com `status !== 'ACTIVE'` → falha genérica.
- [ ] **Step 2: Run** `pnpm test src/actions/checkoutActions.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** a action e o hook. Trocar os três `Link` de grátis (`/checkout?produto=`) por um `Button` que chama `claim()`. No card, só o caso grátis muda; o pago continua igual.
- [ ] **Step 4: Run** o teste — Expected: PASS.
- [ ] **Step 5: Commit** (se pedido): `feat(free): download free products without checkout`

### Task 3: Download grátis não conta como venda

**Files:**
- Modify: `src/server/queries/salesQueries.ts:47-49` (`getAllSellerItems`)
- Modify: `src/server/queries/productQueries.ts:53-56` (`PAID_ITEM`)
- Test: `src/server/queries/salesQueries.test.ts` / `productQueries.test.ts` (estender os existentes; criar se não houver)

- [ ] **Step 1: Failing tests**: o `where` passado a `prisma.orderItem.findMany` em `getAllSellerItems` contém `priceCents: { gt: 0 }`; `PAID_ITEM` contém `priceCents: { gt: 0 }`.
- [ ] **Step 2: Run** os testes — Expected: FAIL.
- [ ] **Step 3: Implement** acrescentando `priceCents: { gt: 0 }` aos dois filtros.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** (se pedido): `fix(seller): leave free downloads out of sales`

### Fechamento
- [ ] `pnpm lint && pnpm exec tsc --noEmit && pnpm test` — Expected: verde.
- [ ] Agente `test-engineer` com um e2e: produtor publica produto grátis (helpers `publishProductInDb`), comprador logado clica "Baixar grátis" → `/purchases` lista o produto e o download responde 200 (exige banco de teste do `.env.e2e`).
