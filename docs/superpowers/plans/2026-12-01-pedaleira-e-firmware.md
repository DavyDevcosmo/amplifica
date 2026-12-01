# Pedaleira e firmware do produto Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O produtor informa a pedaleira ou o plugin (obrigatório) e o firmware (opcional). A loja passa a mostrar esses dados de verdade, no lugar de "Informado pelo produtor", e o breadcrumb aponta para os filtros certos.

**Architecture:**
- **Pedaleira:** a coluna `compatibility Device[]` já existe em `Product` e em `ProductRevision`, mas o formulário nunca a preenche. Este plano liga a coluna ao formulário.
- **Firmware:** precisa de coluna nova (`firmware String?`) nos dois models. Ela segue o mesmo caminho de `capturedAmp`: schema → wizard → service → revisão aprovada → loja.
- **Breadcrumb:** entra neste plano porque depende da pedaleira preenchida.

**Tech Stack:** Prisma 7 (migration), Zod, React (wizard), next-intl, Vitest + RTL.

**Spec:** `docs/superpowers/specs/2026-12-01-auditoria-funcoes-quebradas.md` (itens 5 e 6) e `PRODUCT.md` › Product Principles 1: "Instrumento e pedaleira/plugin são o caminho principal de descoberta; compatibilidade nunca pode ficar ambígua."

## Global Constraints
- Nova migration com `pnpm db:migrate --name product_firmware`. Nunca editar migration aplicada.
- Interface em pt-BR, "produtor"; textos em `src/messages/{pt-BR,en}/ui.json`.
- Não editar `src/**/admin*`. A tela de admin continua sem mostrar o firmware; avisar o usuário no fim.
- Não commitar sem o usuário pedir.
- Fechamento: `pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm test`.

## Review Focus
1. **Rascunho antigo sem pedaleira:** ele abre normalmente. Só "Enviar para análise" bloqueia, com o item do checklist apontando a pedaleira.
2. **Produto publicado sem pedaleira (dados antigos):** a página não mostra breadcrumb vazio nem a linha de pedaleira em branco.
3. **Firmware em branco:** a linha "Firmware" some. Não aparece texto de espera.
4. **Edição de produto publicado:** a revisão nova herda pedaleira e firmware da anterior (`ensureWorkingRevision`).
5. **Filtro `/products?pedaleira=helix`:** passa a encontrar produto novo publicado com Helix.

---

### Task 1: Schema e service carregam `compatibility` e `firmware`

**Files:**
- Modify: `prisma/schema/product.prisma` (`firmware String?` em `Product` e `ProductRevision`), e a migration gerada
- Modify: `src/schemas/productSchema.ts:74-120`
- Modify: `src/server/services/productService.ts:91-110` (`draftToRevisionData`, `draftToProductData`), `:145-170` (`revisionToDraft`), `:285-330` (`ensureWorkingRevision`)
- Modify: `src/server/services/reviewService.ts:20-90` (`revisionToProductData` e `findRevision` copiam `firmware`)
- Test: `src/schemas/productSchema.test.ts`, `src/server/services/productService.test.ts`, `src/server/services/reviewService.test.ts`

**Interfaces:**
- Produces, em `productSchema.ts`:
  ```ts
  export const PRODUCT_DEVICES = ['LINE6_HELIX','KEMPER','QUAD_CORTEX','TONEX','FRACTAL','BOSS','HEADRUSH','ZOOM','NUX','MOOER','VALETON','NEURAL_DSP_PLUGIN','UNIVERSAL_IR','OTHER'] as const satisfies readonly Device[]
  // productDraftSchema ganha:
  compatibility: z.array(z.enum(PRODUCT_DEVICES)).max(5).default([]),
  firmware: z.string().trim().max(40).optional(),
  ```
  `productSubmitSchema` passa a exigir `compatibility.length >= 1` (mensagem `deviceRequired`, path `['compatibility']`). `submitChecklist` ganha o item `device`.

- [ ] **Step 1: Escrever os testes que falham.**
  - `productSubmitSchema` com `compatibility: []` deve falhar com `deviceRequired`. Com `['LINE6_HELIX']`, deve passar.
  - `draftToRevisionData({ ..., compatibility: ['KEMPER'], firmware: '' })` deve resultar em `{ compatibility: ['KEMPER'], firmware: null }`.
  - `revisionToDraft` deve fazer o caminho de volta.
  - `revisionToProductData` deve copiar `firmware`.
- [ ] **Step 2: Rodar os testes.** Comando: `pnpm test src/schemas/productSchema.test.ts src/server/services/productService.test.ts src/server/services/reviewService.test.ts`. Esperado: FAIL.
- [ ] **Step 3: Implementar.**
  - Rodar a migration.
  - Rodar `pnpm exec prisma generate`.
  - Acrescentar os campos seguindo `capturedAmp`.
- [ ] **Step 4: Rodar de novo.** Esperado: PASS.
- [ ] **Step 5: Commit** (se pedido): `feat(product): store device and firmware`

### Task 2: Campos no formulário (etapa Classificação)

**Files:**
- Modify: `src/components/seller/productForm/wizardSteps.ts` (`WizardDraft` ganha `compatibility: Device[]` e `firmware: string`; `toWizardDraft` e `toDraftInput` mapeiam os dois; `stepComplete` da etapa de classificação exige ao menos 1 pedaleira)
- Modify: `src/components/seller/productForm/StepClassification.tsx` (seção nova antes de "Estilos")
- Modify: `src/messages/{pt-BR,en}/ui.json` (`seller.productForm.classification`: `deviceTitle` "Pedaleira ou plugin", `deviceText` "Onde o comprador usa este produto. Escolha até 5.", `firmware` "Firmware", `firmwarePlaceholder` "Ex.: 3.80", `firmwareHelp` "A versão em que você testou. Deixe em branco se não se aplica."; `errors`/checklist `deviceRequired` "Escolha ao menos uma pedaleira ou plugin.")
- Test: `src/components/seller/productForm/wizardSteps.test.ts`, `StepClassification.test.tsx` (criar)

- [ ] **Step 1: Escrever os testes que falham.**
  - `toDraftInput` deve levar `compatibility` e um `firmware` sem espaços nas pontas. Firmware vazio vira `undefined`.
  - `stepComplete('classificacao', draftSemPedaleira)` deve dar `false`.
  - `StepClassification`: clicar no chip "Helix" deve chamar `onChange({ compatibility: ['LINE6_HELIX'] })`. O sexto chip fica desabilitado quando já há 5 marcados.
  - Digitar no campo "Firmware" deve chamar `onChange({ firmware: '3.80' })`.
- [ ] **Step 2: Rodar os testes.** Comando: `pnpm test src/components/seller/productForm`. Esperado: FAIL.
- [ ] **Step 3: Implementar.**
  - Os chips seguem o mesmo `chipClass`/`fieldset` dos estilos, com `aria-pressed`.
  - Os rótulos vêm de `CATALOG_DEVICES` (`src/schemas/catalogSchema.ts`), acrescentando `OTHER` → "Outra".
  - Primeiro confirmar o nome exato da etapa em `WIZARD_STEPS`.
- [ ] **Step 4: Rodar de novo.** Esperado: PASS. Ajustar `ProductWizard.test.tsx` se o fluxo completo depender da etapa.
- [ ] **Step 5: Commit** (se pedido): `feat(product-form): ask for device and firmware`

### Task 3: A loja mostra pedaleira, firmware e breadcrumb certos

**Files:**
- Modify: `src/server/queries/storefrontQueries.ts`
  - selecionar `firmware`;
  - `specs.firmware = row.firmware ?? undefined`;
  - `toCard` expõe `deviceSlug?: CatalogDeviceSlug` a partir de `compatibility[0]` (busca em `CATALOG_DEVICES`).
- Modify: `src/components/product/productTypes.ts` (`ProductCardData.deviceSlug?`)
- Modify: `src/app/(public)/(store)/products/[slug]/page.tsx`
  - `:66`: sem fallback;
  - `:78-96`: breadcrumb;
  - `:260`: eyebrow de relacionados.
- Modify: `src/messages/{pt-BR,en}/ui.json`
  - `product.buy.specsInfo` → "Compatibilidade informada pelo produtor";
  - remover `product.specs.bySeller`;
  - `product.breadcrumbAll` "Produtos";
  - `related.eyebrow` passa a receber `{device}`.
- Test: `src/server/queries/storefrontQueries.test.ts`; `e2e/audit/productTrust.spec.ts` (teste do firmware)

**Interfaces:**
- Breadcrumb:
  1. Primeiro item: rótulo do tipo do produto (`tCard('kind.'+kind)`), com link `catalogHref({ sort: 'recent', page: 1 }, { type })`. O `type` é o `kind` em minúsculas.
  2. Segundo item: só aparece se existir `deviceSlug`. Rótulo de `CATALOG_DEVICES`, link com `{ device: deviceSlug }`.
  3. Por último, o título.

- [ ] **Step 1: Escrever os testes que falham.**
  - `toCard` com `compatibility: ['LINE6_HELIX']` deve dar `deviceSlug: 'helix'`.
  - Com `[]`, deve dar `deviceSlug: undefined`.
  - O detalhe com `firmware: null` deve dar `specs.firmware === undefined`.
- [ ] **Step 2: Rodar os testes.** Comando: `pnpm test src/server/queries/storefrontQueries.test.ts`. Esperado: FAIL.
- [ ] **Step 3: Implementar** a query, a página e os textos.
- [ ] **Step 4: Rodar de novo.** Esperado: PASS.
  - Em seguida: `pnpm exec playwright test e2e/audit/productTrust.spec.ts -g Firmware`. Esperado: PASS, sem "Informado pelo produtor".
- [ ] **Step 5: Commit** (se pedido): `fix(store): show real device and firmware`

### Fechamento
- [ ] `pnpm lint && pnpm exec tsc --noEmit && pnpm test`. Esperado: tudo verde.
- [ ] Agente `test-engineer`: mudança de banco e UI.
- [ ] Avisar o usuário que a tela de admin (outra sessão) ainda não exibe o firmware.
