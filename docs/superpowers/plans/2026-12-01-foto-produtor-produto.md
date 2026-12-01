# Foto do produtor na página do produto Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A faixa "Quem criou este pack" da página do produto passa a mostrar a foto real do produtor (ou as iniciais) no lugar de "[Foto]". A linha de dados deixa de terminar em "·" quando o produtor não tem pedaleiras cadastradas.

**Architecture:** `storefrontQueries` já resolve a foto com `avatarUrlOf` para o card e para /stores. O detalhe do produto passa a incluir `avatarUrl` em `ProductSeller`, e o `SellerSpotlight` usa o `ProducerAvatar`, que já existe, mantendo o selo de Fundador por cima.

**Tech Stack:** Next.js (Server Component), next-intl, Cloudinary (URL pronta), Vitest + RTL.

**Spec:** `docs/superpowers/specs/2026-12-01-auditoria-funcoes-quebradas.md` (item 10).

## Global Constraints
- Interface em pt-BR, sempre "produtor".
- Imagem pública vem do Cloudinary, por `avatarUrlOf` (foto da conta primeiro, depois `avatarKey`).
- Não commitar sem o usuário pedir.

## Review Focus
1. Produtor sem foto: as iniciais aparecem no círculo e o selo de Fundador continua no canto.
2. Produtor que trocou a foto há pouco: a página do produto mostra a foto nova, a mesma que o card mostra.
3. Texto alternativo: a foto tem `alt` com o nome do produtor, ou é decorativa porque o nome já está ao lado. Seguir o que o `ProducerAvatar` já faz.

---

### Task 1: `avatarUrl` no detalhe do produto

**Files:**
- Modify: `src/components/product/productTypes.ts:34-42`. `ProductSeller` ganha `avatarUrl?: string`.
- Modify: `src/server/queries/storefrontQueries.ts:~283`. Preencher `avatarUrl: avatarUrlOf(seller)` e acrescentar ao select do seller `avatarKey: true, user: { select: { image: true } }` se ainda não estiverem lá.
- Test: `src/server/queries/storefrontQueries.test.ts`

- [ ] **Step 1: Teste que falha.** O detalhe de um produtor com `user.image = 'https://res.cloudinary.com/x.jpg'` deve resultar em `seller.avatarUrl` igual a essa URL. Sem imagem e sem `avatarKey`, deve resultar em `undefined`.
- [ ] **Step 2: Rodar** `pnpm test src/server/queries/storefrontQueries.test.ts`. Esperado: FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar de novo.** Esperado: PASS.
- [ ] **Step 5: Commit** (se pedido): `feat(store): load producer photo on product page`

### Task 2: `SellerSpotlight` com a foto e a linha sem "·" sobrando

**Files:**
- Modify: `src/components/product/SellerSpotlight.tsx:30-38` (círculo) e `:52-56` (linha de dados).
- Modify: `src/messages/{pt-BR,en}/ui.json`, em `product.seller`:
  - remover `photo`;
  - criar `metaNoDevices` com o mesmo texto de `meta`, sem o trecho `· {devices}`.
- Test: `src/components/product/SellerSpotlight.test.tsx`

- [ ] **Step 1: Testes que falham.**
  - Com `avatarUrl`, existe um `img` com essa `src` e não existe o texto "[Foto]".
  - Sem `avatarUrl`, aparecem as iniciais.
  - Com `devices: ''`, a linha de dados não termina em "·".
  - Com `founder`, o selo continua renderizado.
- [ ] **Step 2: Rodar** `pnpm test src/components/product/SellerSpotlight.test.tsx`. Esperado: FAIL.
- [ ] **Step 3: Implementar** com `<ProducerAvatar name url className="size-24 lg:size-35 border-2 border-celeste" />` dentro do `div` relativo que já existe, mantendo o `FounderSeal`. Usar `metaNoDevices` quando `devices` estiver vazio.
- [ ] **Step 4: Rodar de novo.** Esperado: PASS. Depois rodar `pnpm exec playwright test e2e/audit/productTrust.spec.ts -g Foto`. Esperado: PASS.
- [ ] **Step 5: Commit** (se pedido): `fix(store): show producer photo instead of a placeholder`

### Fechamento
- [ ] Rodar `pnpm lint && pnpm exec tsc --noEmit && pnpm test`. Esperado: verde.
