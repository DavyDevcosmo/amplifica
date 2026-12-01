# Card de exemplo do /sell sem link Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O card de exemplo da página /sell deixa de levar a um produto que não existe (404).

**Architecture:** Hoje, com `demo`, o `ProductCard` desliga só o botão. O título continua sendo um link esticado sobre o card inteiro, e o nome do produtor também é link. A mudança: com `demo`, o card não renderiza nenhum link. O título vira texto e o nome do produtor também.

**Tech Stack:** React, Vitest + RTL.

**Spec:** `docs/superpowers/specs/2026-12-01-auditoria-funcoes-quebradas.md`, item 9.

## Global Constraints
- O visual do card não muda, tanto no modo demo quanto fora dele.
- O card normal da loja continua com o link esticado e o link do produtor.
- Não commitar sem o usuário pedir.

## Review Focus
1. Card demo navegado pelo teclado: nenhum alvo de foco dentro dele, porque ele não leva a lugar nenhum.
2. Card normal: clicar no nome do produtor ainda abre a página do produtor, não a do produto.

---

### Task 1: `demo` desliga todos os links do card

**Files:**
- Modify: `src/components/product/ProductCard.tsx:76-83` (título) e o bloco do nome do produtor (`:96` em diante)
- Test: `src/components/product/ProductCard.test.tsx`

- [ ] **Step 1: Escrever os testes que falham.**
  - `card demo não tem link`: `render(<ProductCard product={exemplo} demo />)` resulta em `queryAllByRole('link')` com tamanho 0 e o título visível como texto.
  - `card normal mantém os links`: o link do título tem `href="/products/<slug>"`, e o link do produtor existe quando há `sellerSlug`.
- [ ] **Step 2: Rodar** `pnpm test src/components/product/ProductCard.test.tsx`. Esperado: FAIL no primeiro teste.
- [ ] **Step 3: Implementar.** Com `demo`, renderizar `{product.title}` direto no `h3` e o nome do produtor sem `Link`.
- [ ] **Step 4: Rodar o teste de novo.** Esperado: PASS. Depois rodar `pnpm exec playwright test e2e/audit/productTrust.spec.ts -g sell`. Esperado: PASS.
- [ ] **Step 5: Commit** (se pedido): `fix(sell): example card no longer links to a missing product`

### Fechamento
- [ ] Rodar `pnpm lint && pnpm exec tsc --noEmit && pnpm test`. Esperado: verde.
