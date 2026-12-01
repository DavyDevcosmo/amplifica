# Link da página pública no painel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O produtor acha e copia, a partir do painel, o link da própria página pública (`/stores/<slug>`) para divulgar.

**Architecture:** O layout do painel já carrega o `seller` com `requireSeller()`. Ele passa a enviar `slug` para a barra lateral e para o cabeçalho mobile. Os dois ganham o link "Ver minha página". A página de perfil do produtor ganha o endereço completo com um botão "Copiar link".

**Tech Stack:** Next.js App Router, next-intl, shadcn (`Button`), Vitest + RTL.

**Spec:** `docs/superpowers/specs/2026-12-01-auditoria-funcoes-quebradas.md` (item 7) e `PRODUCT.md`: "Vira produtor; tem página pública própria com link para divulgar onde quiser."

## Global Constraints
- Interface em pt-BR, sempre "produtor". Textos novos em `seller.*` do `ui.json` (pt-BR e en).
- URL absoluta montada com `env.BETTER_AUTH_URL` no servidor. Nunca usar `window.location` para isso.
- Não commitar sem o usuário pedir.
- Fechamento: `pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm test`.

## Review Focus
1. Produtor cujo slug mudou (troca de nome) → o link mostra o slug atual, porque vem do banco a cada request.
2. Navegador sem `navigator.clipboard` (http, permissão negada) → o botão avisa "Não deu para copiar" e o endereço continua selecionável.
3. Produtor sem produto publicado → o link funciona e a página dele abre (sem 404).
4. Mobile: o link aparece no menu do cabeçalho mobile, não só na barra lateral do desktop.

---

### Task 1: "Ver minha página" na barra lateral e no menu mobile

**Files:**
- Modify: `src/app/(seller)/seller/layout.tsx:22-29`: passar `slug={seller.slug}` aos dois componentes.
- Modify: `src/components/seller/shell/SellerSidebar.tsx`: nova prop `slug: string`; link logo abaixo do link de perfil (`:65`).
- Modify: `src/components/seller/shell/SellerMobileHeader.tsx`: nova prop `slug: string`; item no menu.
- Modify: `src/messages/{pt-BR,en}/ui.json`: `seller.viewPublicPage` = "Ver minha página" / "View my page".
- Test: `src/components/seller/shell/SellerMobileHeader.test.tsx` e `SellerSidebar.test.tsx` (criar se não existir).

- [ ] **Step 1: Testes que falham.** Em cada componente, renderizado com `slug="loja-teste"`, `getByRole('link', { name: 'Ver minha página' })` tem `href="/stores/loja-teste"`.
- [ ] **Step 2: Rodar** `pnpm test src/components/seller/shell`. Esperado: FAIL.
- [ ] **Step 3: Implementar.** Seguir o estilo dos links vizinhos e abrir na mesma aba.
- [ ] **Step 4: Rodar de novo.** Esperado: PASS.
- [ ] **Step 5: Commit** (se pedido): `feat(seller): link to the public page from the panel`

### Task 2: Endereço com "Copiar link" no perfil do produtor

**Files:**
- Create: `src/components/seller/profile/PublicPageLink.tsx` (client).
- Modify: `src/app/(seller)/seller/profile/page.tsx`: renderizar acima do formulário com `url={\`${env.BETTER_AUTH_URL}/stores/${seller.slug}\`}`.
- Modify: `ui.json`:
  - `seller.publicPage.title` = "Sua página";
  - `copy` = "Copiar link";
  - `copied` = "Link copiado";
  - `copyFailed` = "Não deu para copiar. Selecione o endereço e copie.";
  - `open` = "Abrir".
- Test: `src/components/seller/profile/PublicPageLink.test.tsx`.

**Interfaces:**
- Produces: `PublicPageLink({ url }: { url: string })`.

- [ ] **Step 1: Testes que falham.**
  - O endereço aparece em texto.
  - Clicar "Copiar link" chama `navigator.clipboard.writeText(url)` e mostra "Link copiado" num elemento com `role="status"`.
  - Com `writeText` rejeitando, mostra `copyFailed`.
  - O link "Abrir" tem `href={url}`.
- [ ] **Step 2: Rodar** `pnpm test src/components/seller/profile/PublicPageLink.test.tsx`. Esperado: FAIL.
- [ ] **Step 3: Implementar** com `Button` do shadcn e o endereço num `<output>` ou `<code>` selecionável.
- [ ] **Step 4: Rodar de novo.** Esperado: PASS.
- [ ] **Step 5: Commit** (se pedido): `feat(seller): copy the public page link`

### Fechamento
- [ ] `pnpm lint && pnpm exec tsc --noEmit && pnpm test`. Esperado: verde.
- [ ] Rodar o agente `test-engineer` (mudança de UI).
