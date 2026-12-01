# E-mail do resultado da análise Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cumprir a promessa da tela de produtos: o produtor recebe um e-mail quando o produto é aprovado ou volta para ajuste.

**Architecture:** Um serviço de e-mail novo, no padrão de `securityEmailService.ts` (`after()` + `sendEmail`, falha só vai para o log), é chamado por `approveRevision`/`rejectRevision` **depois** que a transação confirma. Assim, um e-mail nunca sai para uma decisão desfeita.

**Tech Stack:** Resend via `src/lib/email.ts` (em E2E grava em `.e2e/mailbox`), Prisma, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-01-auditoria-funcoes-quebradas.md` (item 4); texto prometido em `ui.json:775` ("Você recebe um e-mail quando ela termina").

## Global Constraints
- Texto em pt-BR, "produtor" e não "vendedor"; o estado recusado se chama "Precisa de ajuste" (PRODUCT.md › Ciclo de publicação).
- Todo texto vindo do usuário (título, motivo) é escapado no HTML.
- Links absolutos usam `env.BETTER_AUTH_URL`.
- `src/server/services/reviewService.ts` pode ser editado; **arquivos `src/**/admin*` não** (outra sessão).
- Não commitar sem o usuário pedir.
- Fechamento: `pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm test`.

## Review Focus
1. Motivo da recusa com `<script>` ou `&` → aparece escapado no HTML e literal no texto.
2. Duas decisões concorrentes (a segunda lança `RevisionAlreadyReviewedError`) → só um e-mail.
3. Falha do Resend → a decisão continua gravada e o erro vai para `console.error('[email]', …)`.
4. Edição de produto já publicado recusada → o e-mail diz que a versão no ar continua no ar.
5. Produtor sem e-mail verificado ou conta suspensa → mesmo assim recebe (o e-mail é da conta).

---

### Task 1: `reviewEmailService`

**Files:**
- Create: `src/server/services/reviewEmailService.ts`
- Test: `src/server/services/reviewEmailService.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type RevisionDecisionEmail = {
    to: string
    productTitle: string
    productSlug: string
    productId: string
    decision: 'APPROVED' | 'REJECTED'
    reason?: string
    stillLive: boolean // recusa de edição: a versão anterior segue no ar
  }
  export function buildRevisionDecisionEmail(input: RevisionDecisionEmail): { subject: string; html: string; text: string }
  export function notifyRevisionDecision(input: RevisionDecisionEmail): void // after(() => sendEmail(...).catch(log))
  ```
- Texto fixo:
  - Aprovado: assunto `Seu produto foi aprovado — Amplifica`. Corpo: "“{título}” foi aprovado e já está publicado na loja." + link `${BETTER_AUTH_URL}/products/{slug}`.
  - Recusado: assunto `Seu produto precisa de ajuste — Amplifica`. Corpo: "“{título}” precisa de ajuste antes de ser publicado. Motivo: {motivo}" + link `${BETTER_AUTH_URL}/seller/products/{id}/edit`. Com `stillLive`, acrescentar: "A versão que já está na loja continua publicada."

- [ ] **Step 1: Failing tests** de `buildRevisionDecisionEmail`: os assuntos exatos acima; o HTML contém o link certo de cada caso; `reason: '<b>x</b> & y'` → HTML contém `&lt;b&gt;x&lt;/b&gt; &amp; y` e o texto contém `<b>x</b> & y`; `stillLive` acrescenta a frase. `notifyRevisionDecision` (mock de `next/server` `after` executando o callback e de `@/lib/email`) chama `sendEmail` com `to`.
- [ ] **Step 2: Run** `pnpm test src/server/services/reviewEmailService.test.ts` — Expected: FAIL (módulo não existe).
- [ ] **Step 3: Implement** com um `escapeHtml` local (`& < > " '`).
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** (se pedido): `feat(review): add review decision e-mail`

### Task 2: Disparar após aprovar ou recusar

**Files:**
- Modify: `src/server/services/reviewService.ts:68-93` (`findRevision`: adicionar `product.slug` e `product.seller.user.email`) e `:111-180` (`approveRevision`, `rejectRevision`)
- Test: `src/server/services/reviewService.test.ts`

**Interfaces:**
- Consumes: `notifyRevisionDecision` (Task 1).
- Produces: assinaturas públicas de `approveRevision`/`rejectRevision` **inalteradas** (as actions de admin não mudam).

- [ ] **Step 1: Failing tests** (mock de `@/server/services/reviewEmailService`):
  - `approveRevision` → `notifyRevisionDecision` chamado uma vez com `{ decision: 'APPROVED', to: <email do produtor>, productSlug, productTitle: <título da revisão> }`.
  - `rejectRevision` de produto nunca publicado → `{ decision: 'REJECTED', reason, stillLive: false }`; de produto publicado → `stillLive: true`.
  - Transação lança `RevisionAlreadyReviewedError` → `notifyRevisionDecision` **não** é chamado.
- [ ] **Step 2: Run** `pnpm test src/server/services/reviewService.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**: a transação devolve também os dados do e-mail; chamar `notifyRevisionDecision` fora de `prisma.$transaction`, depois do `await`, e devolver só `{ productId }`.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** (se pedido): `feat(review): e-mail the producer when review ends`

### Fechamento
- [ ] `pnpm lint && pnpm exec tsc --noEmit && pnpm test` — Expected: verde.
- [ ] Com o banco de teste funcionando: `AUDIT_ALLOW_DB=1 pnpm exec playwright test e2e/audit/reviewEmail.spec.ts` — Expected: PASS.
