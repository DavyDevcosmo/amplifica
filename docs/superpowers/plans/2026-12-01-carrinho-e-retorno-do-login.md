# Carrinho e retorno do login Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** "Adicionar ao carrinho" guarda o produto de verdade (logado) ou leva ao login (visitante), e quem cria conta no meio do caminho volta para onde estava.

**Architecture:** O `BuyPanel` passa a usar `useCart().toggle` (store Zustand persistido) quando há sessão e, sem sessão, navega para `/login?callbackUrl=<produto>`. O `callbackUrl` atravessa login → signup → verify (o `verifyEmailAction` já redireciona para ele). As duas funções ficam no mesmo plano porque "adicionar ao carrinho leva ao login" só cumpre o PRODUCT.md se o cadastro devolver a pessoa ao produto.

**Tech Stack:** Next.js 16 App Router, Zustand (persist), next-intl, Vitest + RTL, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-01-auditoria-funcoes-quebradas.md` (itens 1 e 2) e `PRODUCT.md` › Operating Context › Comprador.

## Global Constraints
- Interface em pt-BR, sempre "produtor"; textos novos em `src/messages/{pt-BR,en}/ui.json`.
- `callbackUrl` sempre passa por `safeCallbackUrl` (`src/lib/utils.ts`) antes de navegar.
- Carrinho continua rascunho local (`stores/cartStore.ts`); preço e disponibilidade são conferidos no servidor no checkout.
- Não commitar sem o usuário pedir; não editar `src/**/admin*`.
- Fechamento: `pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm test`.

## Review Focus
1. Visitante clica "Adicionar ao carrinho" → vai ao login e, depois de entrar, volta à página do produto (não à home).
2. Produto já no carrinho: o botão mostra "No carrinho" ao abrir a página (estado vem do store, não de `useState`), e clicar de novo remove.
3. Compra concluída: os itens comprados saem do carrinho (hoje `clear` não tem chamador).
4. `callbackUrl` malicioso (`//evil.com`) na URL do signup → cai em `/`.
5. Signup pelo Google na tela de cadastro também respeita o `callbackUrl`.

---

### Task 1: BuyPanel usa o carrinho de verdade

**Files:**
- Modify: `src/components/product/BuyPanel.tsx`
- Modify: `src/app/(public)/(store)/products/[slug]/page.tsx:148-153` (props novas)
- Test: `src/components/product/BuyPanel.test.tsx` (criar)

**Interfaces:**
- Consumes: `useCart(): { items, count, has(id), toggle(item: CartItem) }` de `src/hooks/useCart.ts`; `CartItem = { id, slug, title, priceCents, coverUrl? }`.
- Produces: `BuyPanel` com props novas `productId: string`, `title: string`, `coverUrl?: string`, `signedIn: boolean`.

- [ ] **Step 1: Write the failing tests** em `BuyPanel.test.tsx` (mock de `next/navigation` `useRouter().push` e de `@/hooks/useBuyNow`):
  - `adiciona ao carrinho quando logado`: render com `signedIn`, clicar "Adicionar ao carrinho" → `useCartStore.getState().items` contém `{ id: 'p1', slug: 'plexi' }`; botão passa a "No carrinho" com `aria-pressed="true"`.
  - `remove ao clicar de novo`: segundo clique → items vazio.
  - `visitante vai ao login`: `signedIn={false}`, clique → `push('/login?callbackUrl=%2Fproducts%2Fplexi')` e store continua vazio.
  - `já no carrinho ao abrir`: store pré-populado com o item → botão nasce "No carrinho".
- [ ] **Step 2: Run** `pnpm test src/components/product/BuyPanel.test.tsx` — Expected: FAIL (props inexistentes / store vazio).
- [ ] **Step 3: Implement**: remover `useState(inCart)`; `inCart = has(productId)`; onClick: se `!signedIn` → `router.push(\`/login?callbackUrl=${encodeURIComponent(\`/products/${slug}\`)}\`)`, senão `toggle({ id: productId, slug, title, priceCents, coverUrl })`. Atualizar o comentário do topo (tirar "ainda só alterna o estado visual"). Na página, passar `productId={product.id}`, `title`, `coverUrl`, `signedIn={Boolean(session)}` (a página já tem `session`; se `ProductDetail` não expõe `id`, adicionar `id` em `toDetail` de `storefrontQueries.ts`).
- [ ] **Step 4: Run** o mesmo teste — Expected: PASS. Depois `pnpm exec playwright test e2e/audit/cart.spec.ts` — Expected: o 1º teste passa (vai ao login).
- [ ] **Step 5: Commit** (só se o usuário pedir): `feat(cart): add product to cart from the product page`

### Task 2: Esvaziar do carrinho o que foi comprado

**Files:**
- Modify: `src/app/(customer)/checkout/success/page.tsx` (montar o componente)
- Create: `src/components/cart/ClearPurchasedFromCart.tsx`
- Test: `src/components/cart/ClearPurchasedFromCart.test.tsx`

**Interfaces:**
- Produces: `ClearPurchasedFromCart({ slugs }: { slugs: string[] })` — client, não renderiza nada; após hidratar, chama `useCartStore.getState().remove(id)` para cada item cujo `slug` está em `slugs`.

- [ ] **Step 1: Failing test**: store com itens `a` e `b`; render com `slugs={['a']}` → sobra só `b`.
- [ ] **Step 2: Run** `pnpm test src/components/cart/ClearPurchasedFromCart.test.tsx` — Expected: FAIL (módulo não existe).
- [ ] **Step 3: Implement** seguindo o padrão de hidratação de `CartOwnerSync.tsx` (`persist.hasHydrated()` / `onFinishHydration`). Na página de sucesso, passar os slugs do pedido que ela já carrega (ler a página; se ela não tiver os slugs, buscar pelos itens do pedido na query que ela já usa).
- [ ] **Step 4: Run** o teste — Expected: PASS.
- [ ] **Step 5: Commit** (se pedido): `feat(cart): remove purchased items from the cart`

### Task 3: callbackUrl atravessa o cadastro

**Files:**
- Modify: `src/app/(auth)/login/page.tsx:36-40` (link "Criar conta")
- Modify: `src/app/(auth)/signup/page.tsx` (ler `searchParams.callbackUrl`)
- Modify: `src/components/auth/SignUpForm.tsx:24,67`
- Modify: `src/app/(public)/(store)/sell/page.tsx:29`
- Test: `src/components/auth/SignUpForm.test.tsx` (acrescentar casos)

**Interfaces:**
- Produces: `SignUpForm({ callbackUrl }: { callbackUrl?: string })`; signup page passa `callbackUrl` para `SignUpForm`, `SocialSignIn` e para o link "Entrar" (`/login?callbackUrl=...`).

- [ ] **Step 1: Failing tests** em `SignUpForm.test.tsx`:
  - `leva o callbackUrl para a verificação`: render com `callbackUrl="/products/plexi"`, enviar formulário válido (mock de `signUpAction` ok) → `push('/signup/verify?callbackUrl=%2Fproducts%2Fplexi')`.
  - `sem callbackUrl vai direto para /signup/verify`.
  - `callbackUrl externo vira /`: `callbackUrl="//evil.com"` → `push('/signup/verify?callbackUrl=%2F')`.
- [ ] **Step 2: Run** `pnpm test src/components/auth/SignUpForm.test.tsx` — Expected: FAIL.
- [ ] **Step 3: Implement**: no `SignUpForm`, `router.push(callbackUrl ? \`/signup/verify?callbackUrl=${encodeURIComponent(safeCallbackUrl(callbackUrl))}\` : '/signup/verify')`. Login: `href={callbackUrl ? \`/signup?callbackUrl=${encodeURIComponent(callbackUrl)}\` : '/signup'}`. Signup page: idem para o link de login e `SocialSignIn callbackUrl`. /sell: visitante → `'/signup?callbackUrl=%2FbecomeSeller'`.
- [ ] **Step 4: Run** o teste — Expected: PASS. Depois `pnpm exec playwright test e2e/audit/signupCallback.spec.ts` — Expected: PASS (os 2).
- [ ] **Step 5: Commit** (se pedido): `fix(auth): keep the return address through sign-up`

### Fechamento
- [ ] `pnpm lint && pnpm exec tsc --noEmit && pnpm test` — Expected: tudo verde.
- [ ] Rodar o agente `test-engineer` (mudança de UI e auth) e `pnpm exec playwright test e2e/audit/cart.spec.ts e2e/audit/signupCallback.spec.ts`.
