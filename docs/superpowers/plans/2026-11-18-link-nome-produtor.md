# Link do nome do produtor — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Clicar no nome do produtor (nos cards e na página do produto) abre a página pública do produtor, com as informações dele e os produtos.

**Architecture:** A página `/stores/[sellerSlug]` já existe (`src/app/(public)/(store)/stores/[sellerSlug]/page.tsx`, dados de `getPublicProducerProfile`). Este plano só leva o `slug` do vendedor até os cards e transforma o nome em link. No card, o nome fica acima do link esticado do título (`relative z-10`), para o clique no nome ir para o produtor e o resto do card continuar indo para o produto.

**Tech Stack:** Next.js 16 (App Router), Prisma 7, next-intl, Tailwind v4, Vitest + RTL.

**Spec:** pedido do usuário nesta conversa: "quando o usuario clicar no nome do produtor crie uma pagina com as informações do produtor e seus produtos". Não há documento de spec separado.

## Global Constraints

- Rota da página do produtor: `/stores/<sellerSlug>`. Não criar rota nova.
- Nada de commit: o usuário pede os commits no formato do CLAUDE.md quando quiser.
- Camadas: `app → queries → prisma`. `components/` não lê banco.
- Toda mudança de UI passa pelo agente `test-engineer` no fim, como pede o CLAUDE.md.

## Review Focus

- Clicar no nome dentro do card vai para `/stores/<slug>` e não para o produto. O nome precisa ficar acima do `after:` do título. Teste: o link do produtor existe com o href certo e tem `relative z-10`.
- Card sem `sellerSlug` (dados antigos, prévia do vendedor) mostra "por X" como texto, sem link quebrado para `/stores/undefined`. Teste no ProductCard.
- Teclado: o card agora tem dois links, título e produtor, e os dois precisam mostrar o foco. O `has-[a:focus-visible]` do card já cobre isso; o link do produtor também recebe o próprio `focus-visible:underline`.
- Nome longo continua em uma linha com reticências (`truncate`), dentro do link.
- Produtor suspenso: a página já responde 404 (`getPublicProducerProfile` retorna `null`). Não muda nada aqui.

---

### Task 1: Levar o slug do vendedor até os dados do card

**Files:**
- Modify: `src/components/product/productTypes.ts` (adicionar `sellerSlug?: string` em `ProductCardData`)
- Modify: `src/server/queries/storefrontQueries.ts` (`cardSelect.seller` ganha `slug: true`; `toCard` preenche `sellerSlug: row.seller.slug`)
- Modify: `src/components/catalog/catalogTypes.ts` (adicionar `sellerSlug: string` em `CatalogCardData`)
- Modify: `src/server/queries/catalogFilters.ts` (adicionar `sellerSlug: string` em `CatalogRow`)
- Modify: `src/server/queries/catalogQueries.ts` (o select do seller ganha `slug: true`; a linha e o `toCard` repassam `sellerSlug`)
- Modify: `src/app/(public)/(store)/products/page.tsx` (passar `sellerSlug: product.sellerSlug` ao `ProductCard`)
- Test: `src/server/queries/storefrontQueries.test.ts`, `src/server/queries/catalogQueries.test.ts`

**Interfaces:**
- Produces: `ProductCardData.sellerSlug?: string` e `CatalogCardData.sellerSlug: string`.

- [ ] **Step 1:** Nos testes das duas queries, colocar `slug: 'davy-tones'` no seller do mock e verificar `expect(card.sellerSlug).toBe('davy-tones')`, tanto em `toCard` / `getPublishedProducts` quanto em `getCatalogPage().items[0]`.
- [ ] **Step 2:** Rodar `pnpm exec vitest run src/server/queries`. Esperado: FAIL, porque `sellerSlug` vem `undefined`.
- [ ] **Step 3:** Implementar os campos listados em **Files**.
- [ ] **Step 4:** Rodar `pnpm exec vitest run src/server/queries` e `pnpm exec tsc --noEmit`. Esperado: PASS e nenhum erro.

### Task 2: Nome do produtor vira link no card e na página do produto

**Files:**
- Modify: `src/components/product/ProductCard.tsx:62-66`
- Modify: `src/app/(public)/(store)/products/[slug]/page.tsx:132-145`, onde o link `#vendedor` passa a apontar para `/stores/${product.seller.slug}`
- Modify: `src/components/product/SellerSpotlight.tsx:42-47`, onde o `h2` com o nome ganha um `Link` para `/stores/${seller.slug}` (o botão "Ver os N packs" continua)
- Test: `src/components/product/ProductCard.test.tsx`

**Interfaces:**
- Consumes: `ProductCardData.sellerSlug` (Task 1) e `ProductSeller.slug`, que já existe.

- [ ] **Step 1:** Escrever os testes do ProductCard:
  - `test('nome do produtor leva à página dele')`: com `sellerName: 'Davy Tones'` e `sellerSlug: 'davy-tones'`, `getByRole('link', { name: 'Davy Tones' })` tem `href` `/stores/davy-tones` e a classe `z-10`. O texto "por" continua fora do link.
  - `test('sem slug, o produtor aparece só como texto')`: só `sellerName`, então `queryByRole('link', { name: 'Davy Tones' })` é `null` e `getByText('por Davy Tones')` existe.
- [ ] **Step 2:** Rodar `pnpm exec vitest run src/components/product/ProductCard.test.tsx`. Esperado: FAIL no primeiro teste.
- [ ] **Step 3:** No ProductCard, quando houver `sellerSlug`, renderizar `{prefixo} <Link href={`/stores/${sellerSlug}`} className="relative z-10 rounded-sm outline-none hover:underline focus-visible:underline underline-offset-3">{sellerName}</Link>`. O prefixo é a mensagem nova `productCard.byPrefix`: "por" em pt-BR e "by" em en. A mensagem `productCard.by` continua para o caso sem slug. O `p` mantém `truncate`.
- [ ] **Step 4:** Na página do produto, trocar `href="#vendedor"` por `href={`/stores/${product.seller.slug}`}` (usar `next/link`). No SellerSpotlight, envolver `{seller.name}` em `Link` com `hover:underline` e foco visível em `ring-celeste`.
- [ ] **Step 5:** Rodar `pnpm exec vitest run src/components/product`, `pnpm lint` e `pnpm exec tsc --noEmit`. Esperado: tudo PASS. No lint, só os 2 avisos antigos de `api/downloads`.
- [ ] **Step 6:** Rodar o agente `test-engineer` para revisar a cobertura (card, página do produto e spotlight) e conferir em tela, na home, em `/products` e no produto, que o clique no nome abre `/stores/<slug>`.
