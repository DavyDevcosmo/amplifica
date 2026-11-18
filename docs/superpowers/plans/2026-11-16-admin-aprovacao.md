# Admin: aprovação de produtos — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O admin vê a fila de versões em análise, abre cada uma com todo o material (inclusive baixar os entregáveis) e aprova ou rejeita com motivo, numa transação só.

**Architecture:** Rotas em `src/app/(admin)/admin/` só compõem. Leituras em `src/server/queries/adminQueries.ts`; aprovar/rejeitar em `src/server/services/reviewService.ts`; actions em `src/actions/reviewActions.ts`; download por `GET /api/admin/files/[fileId]` → 302 para URL assinada de leitura criada por uma função nova em `src/lib/r2.ts`.

**Tech Stack:** Next.js 16 App Router, Prisma 7 (Neon), Better Auth, Zod 4 (`import * as z`), next-intl, Vitest (prisma mockado como em `productService.test.ts`), Playwright.

**Spec:** `docs/superpowers/specs/2026-11-16-admin-aprovacao-design.md`

## Global Constraints

- Camadas: `app/` → `actions/` e `server/queries/` → `server/services/` → prisma. `app/` nunca importa `@/generated/prisma`.
- Actions retornam `ActionResult` (`ok`/`fail` de `@/lib/actionResult`).
- Textos em `src/messages/pt-BR/*.json` e `src/messages/en/*.json` com as mesmas chaves (`messages.test.ts`).
- Arquivos camelCase; componentes React em PascalCase; shadcn primeiro; visual Marinho; alvo de toque 44 px (`min-h-11`); foco visível.
- Sem migration nova. Nunca editar migration aplicada.
- Motivo da rejeição: aparar espaços, mínimo 10 e máximo 500 caracteres.
- URL assinada de leitura: validade 60 s, `ResponseContentDisposition: attachment; filename="<nome original>"`.
- Download do admin não grava `Download`.
- Slug não muda na aprovação; `publishedAt = publishedAt ?? agora`.
- Admin pode ser o mesmo usuário que vende o produto.
- O usuário faz os próprios commits: nenhum passo de commit roda `git commit`.
- Testes só rodam com autorização do usuário ("não rode nenhum teste"): os testes são escritos, a verificação local é `pnpm exec tsc --noEmit` + `pnpm lint`.

## Review Focus

1. Admin rebaixado com cookie de sessão ainda válido → actions e rota de arquivo negam (papel lido do banco), coberto no teste de `getAdminUser`.
2. Duas decisões na mesma versão (aprovar em duas abas) → a segunda recebe "já analisada" e nada é gravado (teste do service com `count = 0`).
3. Versão com `priceCents = null` (linha antiga) ao aprovar → não vira R$ 0; mantém o preço atual do produto (teste de `revisionToProductData`).
4. `fileId` de arquivo inexistente ou de nome com aspas/acentos → 404 / `filename` escapado (teste da rota e de `contentDisposition`).
5. Rejeitar edição de produto publicado → produto continua `PUBLISHED` com a `liveRevisionId` antiga (teste do service).

---

### Task 1: Schema do motivo de rejeição

**Files:**
- Create: `src/schemas/reviewSchema.ts`, `src/schemas/reviewSchema.test.ts`
- Modify: `src/messages/{pt-BR,en}/errors.json` (chaves `rejectionReasonTooShort`, `rejectionReasonTooLong`)

**Interfaces:**
- Produces: `REJECTION_REASON_MIN = 10`, `REJECTION_REASON_MAX = 500`, `rejectRevisionSchema = z.object({ revisionId: z.string().trim().min(1).max(64), reason })`, `type RejectRevisionInput = z.input<typeof rejectRevisionSchema>`. Mensagens do schema são chaves de `errors`.

- [ ] Teste: `''`, `'          '`, `'curto'` → falha com `rejectionReasonTooShort`; 501 chars → `rejectionReasonTooLong`; `'  motivo válido aqui  '` → `reason === 'motivo válido aqui'`.
- [ ] Implementar o schema e as mensagens (pt-BR: "Escreva o motivo com pelo menos 10 caracteres." / "O motivo pode ter até 500 caracteres.").
- [ ] Verificar: `pnpm exec tsc --noEmit`.

### Task 2: Conferência de admin no banco

**Files:**
- Create: `src/server/queries/adminQueries.ts` (só `getAdminUser` nesta task), `src/server/queries/adminQueries.test.ts`

**Interfaces:**
- Produces: `getAdminUser(): Promise<{ id: string } | null>` — `getSession()`; sem sessão → `null`; lê `prisma.user.findUnique({ where: { id }, select: { id, role, status } })`; `role === 'ADMIN' && status === 'ACTIVE'` → `{ id }`, senão `null`.

- [ ] Teste (mock de `@/lib/auth` e `@/lib/prisma`): sem sessão → null; sessão com `role: 'ADMIN'` no cookie mas `USER` no banco → null; ADMIN `SUSPENDED` → null; ADMIN ativo → `{ id }`.
- [ ] Implementar.

### Task 3: URL assinada de leitura + rota de download do admin

**Files:**
- Modify: `src/lib/r2.ts`
- Create: `src/app/api/admin/files/[fileId]/route.ts`, `src/app/api/admin/files/[fileId]/route.test.ts`
- Modify: `src/server/queries/adminQueries.ts` (`getFileForAdmin`)

**Interfaces:**
- Produces (r2): `contentDisposition(fileName: string): string` (pura: `attachment; filename="<ascii com aspas/barras trocadas por _>"; filename*=UTF-8''<encodeURIComponent>`), `createPresignedGetUrl(bucket: string, key: string, fileName: string): Promise<string>` (`GetObjectCommand` + `ResponseContentDisposition`, `expiresIn: 60`).
- Produces (queries): `getFileForAdmin(fileId: string): Promise<{ r2Key: string; fileName: string; kind: FileKind } | null>`.
- Rota: sem admin → 403 JSON; `!r2ProductsEnabled` → 503 JSON; arquivo não existe → 404; bucket = `R2_PUBLIC_BUCKET` para `COVER_IMAGE`/`PREVIEW_AUDIO`, `R2_PRIVATE_BUCKET` para `DELIVERABLE`; responde `NextResponse.redirect(url, 302)` com `Cache-Control: no-store`.

- [ ] Teste de `contentDisposition('pack "final".zip')` e `'timbre ção.zip'`.
- [ ] Teste da rota: não admin → 403 sem chamar `getFileForAdmin`; arquivo ausente → 404; DELIVERABLE → 302 com o bucket privado.
- [ ] Implementar.

### Task 4: reviewService (aprovar / rejeitar)

**Files:**
- Create: `src/server/services/reviewService.ts`, `src/server/services/reviewService.test.ts`

**Interfaces:**
- Produces: `RevisionNotFoundError`, `RevisionAlreadyReviewedError`; `revisionToProductData(revision, current: { productType; priceCents })` → `{ title, description, shortDescription, kinds, productType: kinds[0] ?? current.productType, priceCents: revision.priceCents ?? current.priceCents, compatibility, inspiredBy }`; `approveRevision(adminId: string, revisionId: string): Promise<{ productId: string }>`; `rejectRevision(adminId: string, revisionId: string, reason: string): Promise<{ productId: string }>`.
- Fluxo (ambos em `prisma.$transaction`): `findUnique` da revisão com `product { id, priceCents, productType, liveRevisionId, publishedAt, seller { userId } }` → ausente: `RevisionNotFoundError`; `updateMany({ where: { id, status: 'PENDING_REVIEW' } })` → `count 0`: `RevisionAlreadyReviewedError`. Aprovar: `product.update` com `status PUBLISHED`, `liveRevisionId`, `publishedAt ?? now`, `...revisionToProductData` (sem `slug`); `notification.create({ type: 'PRODUCT_APPROVED', userId: seller.userId, productId })`. Rejeitar: `rejectionReason`, e `product.update({ status: 'REJECTED' })` só se `liveRevisionId === null`; `notification.create PRODUCT_REJECTED`.

- [ ] Testes: aprovar novo (dados do produto, publishedAt novo, sem slug, aviso); aprovar edição (mantém publishedAt antigo, troca liveRevisionId); `count 0` → erro e nenhum `product.update`/`notification.create`; revisão inexistente → `RevisionNotFoundError`; rejeitar novo → REJECTED; rejeitar edição → nenhum `product.update`; `revisionToProductData` com `priceCents: null` mantém o preço atual e copia compatibility/inspiredBy.
- [ ] Implementar.

### Task 5: reviewActions

**Files:**
- Create: `src/actions/reviewActions.ts`, `src/actions/reviewActions.test.ts`
- Modify: `src/messages/{pt-BR,en}/errors.json` (`admin.notAdmin`, `admin.revisionNotFound`, `admin.alreadyReviewed`)

**Interfaces:**
- Consumes: `getAdminUser` (Task 2), `approveRevision`/`rejectRevision` e erros (Task 4), `rejectRevisionSchema` (Task 1).
- Produces: `approveRevisionAction(revisionId: string): Promise<ActionResult<null>>`, `rejectRevisionAction(input: RejectRevisionInput): Promise<ActionResult<null>>`. Ordem: validar → `getAdminUser()` (null → `fail(t('admin.notAdmin'), { code: 'NOT_ADMIN' })`) → service → `revalidatePath('/admin/products')`, `revalidatePath('/admin/products/<id>')`, `revalidatePath('/seller/products')`.

- [ ] Teste (mocks de service, `getAdminUser`, `next/cache`, `next-intl/server`): não admin → `{ success: false, code: 'NOT_ADMIN' }` e service não chamado; motivo curto → falha sem service; `RevisionAlreadyReviewedError` → `code: 'ALREADY_REVIEWED'`; sucesso → `ok(null)`.
- [ ] Implementar.

### Task 6: Leituras da fila e da revisão

**Files:**
- Modify: `src/server/queries/adminQueries.ts`

**Interfaces:**
- Produces: `type ReviewQueueRow = { revisionId; productId; title; sellerName; isEdit: boolean; version; submittedAt: Date | null; coverUrl: string | null }`; `getReviewQueue(): Promise<ReviewQueueRow[]>` (status `PENDING_REVIEW`, `orderBy submittedAt asc`, `isEdit = product.liveRevisionId !== null`); `type RevisionReview` com todos os campos da revisão, `status`, `rejectionReason`, `reviewedAt`, `reviewerName`, `seller { displayName, isFounder }`, `liveVersion: number | null`, `isEdit`, `files: { id; kind; fileName; contentType; sizeBytes; publicUrl: string | null }[]`; `getRevisionForReview(revisionId: string): Promise<RevisionReview | null>`. URL pública via `publicUrlFor` só para capa/prévia com `r2Enabled`.

- [ ] Implementar (leitura simples, coberta pelo E2E).

### Task 7: Telas do admin

**Files:**
- Create: `src/app/(admin)/admin/layout.tsx`, `src/app/(admin)/admin/page.tsx`, `src/app/(admin)/admin/products/page.tsx`, `src/app/(admin)/admin/products/[revisionId]/page.tsx`
- Create: `src/components/admin/ReviewQueue.tsx`, `src/components/admin/RevisionDetails.tsx`, `src/components/admin/ReviewDecision.tsx` (client), `src/components/admin/ReviewDecision.test.tsx`
- Modify: `src/messages/{pt-BR,en}/ui.json` (bloco `admin`)

**Interfaces:**
- Consumes: Tasks 5 e 6. Download do entregável é um `<a href="/api/admin/files/<id>">`.
- Layout: `requireRole('ADMIN', '/admin')` e casca simples (título "Análise de produtos", link de volta à loja). `/admin` → `redirect('/admin/products')`. Página da revisão: `notFound()` se `null`; sem botões quando `status !== 'PENDING_REVIEW'` (mostra resultado, por quem, quando, motivo).
- `ReviewDecision({ revisionId })`: botão "Aprovar e publicar"; "Rejeitar" abre um textarea com contador e aviso "O vendedor vai ler este motivo."; erro da action aparece em `role="alert"`; sucesso → `toast` + `router.push('/admin/products')`.

- [ ] Teste de `ReviewDecision`: motivo com menos de 10 caracteres mantém "Enviar rejeição" desabilitado; clicar "Aprovar e publicar" chama a action com o `revisionId`.
- [ ] Implementar com a skill frontend-design (tela de operação, visual Marinho).

### Task 8: E2E

**Files:**
- Create: `e2e/admin.spec.ts`

- [ ] Vendedor cria e envia produto (via Prisma no teste, com revisão `PENDING_REVIEW` e um entregável) → usuário ADMIN (role setada no banco) abre `/admin/products`, abre a revisão, aprova → em "Meus produtos" do vendedor aparece "Publicado". Caminho de rejeição: motivo visível na lista do vendedor. Não admin em `/admin/products` volta à home.
