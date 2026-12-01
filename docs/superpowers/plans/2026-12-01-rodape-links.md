# Rodapé sem links quebrados Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O rodapé só mostra links que levam a uma página que existe, e um teste impede que um link sem página volte.

**Architecture:** O rodapé remove os links internos sem rota e os ícones de redes que apontam para a página inicial do Instagram e do YouTube. Não se cria nenhuma página nova nem texto legal: o PRODUCT.md proíbe inventar conteúdo, e termos, privacidade e reembolso precisam do texto do dono. Um teste cruza cada `href` interno com os `page.tsx` existentes.

**Tech Stack:** Next.js App Router, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-01-auditoria-funcoes-quebradas.md` (item 11) e `PRODUCT.md` › Evidence on Hand ("não inventar…").

## Global Constraints
- Não criar páginas legais nem texto de política. Isso fica para um plano próprio quando o usuário tiver o texto.
- As redes voltam quando houver o perfil real do Amplifica.
- Não commitar sem o usuário pedir.

## Review Focus
1. Um grupo do rodapé que fica sem nenhum link não deve aparecer, nem mesmo o título.
2. Âncoras (`/sell#como-funciona`): o teste confere só o caminho (`/sell`), e a âncora precisa existir no `SellLanding`.
3. Linha "Pagamentos processados pela Stripe" e o texto legal da base continuam no rodapé.

---

### Task 1: Links do rodapé batem com rotas reais

**Files:**
- Modify: `src/components/layout/SiteFooter.tsx:8-38`. Exportar `FOOTER_GROUPS` e remover `/sobre`, `/contato`, `/reembolsos`, `/ajuda`, `/termos`, `/privacidade`, `/politica-de-reembolso` e o array `SOCIAL`.
- Modify: `src/messages/{pt-BR,en}/ui.json`. Remover as chaves que ficarem sem uso em `footer`.
- Test: `src/components/layout/SiteFooter.test.ts` (criar)

- [ ] **Step 1: Escrever o teste que falha.** Para cada `link.href` de `FOOTER_GROUPS`:
  - tirar a âncora;
  - montar a rota esperada;
  - procurar `src/app/**/<rota>/page.tsx`, ignorando os route groups `(x)` com glob.

  O teste afirma que a rota existe. Para `/sell#como-funciona`, ele também afirma que `SellLanding.tsx` contém `id="como-funciona"`. Por último, afirma que nenhum grupo fica vazio.
- [ ] **Step 2: Rodar** `pnpm test src/components/layout/SiteFooter.test.ts`. Esperado: FAIL, porque `FOOTER_GROUPS` ainda não é exportado e há rotas inexistentes.
- [ ] **Step 3: Implementar.** Remover os links e o bloco de redes, e esconder o grupo que ficar vazio. Se o grupo legal ficar sem link, removê-lo inteiro.
- [ ] **Step 4: Rodar o teste de novo.** Esperado: PASS.
- [ ] **Step 5: Commit** (se pedido): `fix(footer): drop links to pages that do not exist`

### Fechamento
- [ ] Rodar `pnpm lint && pnpm exec tsc --noEmit && pnpm test`. Esperado: verde.
- [ ] Lembrar o usuário: termos de uso, privacidade e política de reembolso são obrigatórios antes do lançamento. Ele precisa fornecer os textos e o @ das redes.
