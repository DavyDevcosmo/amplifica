# Imagens públicas no Cloudinary — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a foto do produtor, a capa do produtor e a capa dos produtos passam a ser enviadas e entregues pelo Cloudinary (upload assinado + `f_auto,q_auto`). Prévia de áudio e arquivos de download continuam no R2.

**Architecture:** o fluxo de duas fases continua igual (pedir upload → navegador envia direto → confirmar no servidor), só muda o destino. A action devolve um `UploadTarget` (PUT para o R2 **ou** POST assinado para o Cloudinary) e um único helper client envia os dois. A chave guardada no banco continua na mesma coluna (`user.image`, `SellerProfile.coverKey`, `ProductFile.r2Key`): chave que começa com `amplifica/` é public ID do Cloudinary, o resto é chave do R2. `imageUrlFor(key, variant)` monta a URL certa para cada uma, então imagem antiga do R2 continua aparecendo sem migração. Sem as variáveis do Cloudinary (dev com MinIO, e2e), tudo segue no R2 como hoje.

**Tech Stack:** Next.js 16 (Server Actions), SDK `cloudinary` (Node, v2), Zod, Prisma 7, Vitest + RTL.

**Spec:** conversa de 19/11/2026. Decisões do usuário: Cloudinary só para upload e entrega (sem IA, sem Gemini, sem "Melhorar"); imagens no Cloudinary; prévia de áudio e downloads no R2 (limite de 10 MB por arquivo e 25 créditos/mês do plano grátis).

## Global Constraints

- Variáveis novas, todas server-side e opcionais: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. Nunca `NEXT_PUBLIC_`. `cloudinaryEnabled` = as três presentes.
- O usuário coloca as chaves no `.env` sozinho. Não pedir chave no chat e não imprimir valores do `.env`.
- Todo public ID começa com `amplifica/`. Formatos (o uuid é `randomUUID()`):
  - foto: `amplifica/avatars/{userId}/{uuid}`
  - capa do produtor: `amplifica/seller-covers/{sellerId}/{uuid}`
  - capa do produto: `amplifica/products/{productId}/cover/{uuid}`
- Os limites de tamanho não mudam: foto 2 MB (`MAX_AVATAR_BYTES`), capa do produtor 5 MB (`SELLER_COVER_MAX_BYTES`), capa do produto 5 MB (`FILE_RULES.COVER_IMAGE`). Formatos aceitos: `jpg,png,webp`.
- Variantes de entrega (`ImageVariant`):
  - `avatar` → `c_fill,g_face,w_336,h_336/f_auto,q_auto`
  - `sellerCover` → `c_fill,g_auto,w_2400,h_750/f_auto,q_auto`
  - `productCover` → `c_limit,w_1200/f_auto,q_auto`
- `PREVIEW_AUDIO` e `DELIVERABLE` não mudam nada.
- Não editar arquivos da área admin (`src/**/admin*`): outra sessão cuida deles. Ver o item 6 de Review Focus.
- Sem commit: o usuário faz os commits. Cada task termina com `pnpm lint`, `pnpm exec tsc --noEmit` e os testes da task passando.
- Layers: `lib/` só infra, `actions/` valida e chama o service, e o service decide R2 ou Cloudinary.

## Review Focus

1. **Imagem antiga do R2 continua no banco depois de ligar o Cloudinary.** Ela tem que continuar aparecendo, porque `imageUrlFor` cai no `publicUrlFor` do R2. E trocar a foto tem que apagar a antiga do R2, não do Cloudinary. Testado nas Tasks 1, 3, 4 e 5.
2. **Sem as variáveis do Cloudinary** (dev/e2e com MinIO): o upload segue exatamente o fluxo atual do R2. Testado nas Tasks 3, 4 e 5 (ramo `cloudinaryEnabled = false`).
3. **Public ID forjado** (de outro usuário, outro produto, com `..` ou com extensão): a confirmação recusa antes de qualquer `destroy`. Testado nas Tasks 3, 4 e 5.
4. **Upload chegou ao Cloudinary mas a confirmação recusa** (maior que o limite, formato fora da lista, recurso inexistente): o arquivo é apagado (`destroy`) e nada é gravado. Testado nas Tasks 3, 4 e 5.
5. **Capa do produto compartilhada entre a versão no ar e o rascunho** (mesma chave em duas linhas de `ProductFile`): não apagar do Cloudinary enquanto alguma linha usa a chave. Testado na Task 5.
6. **Tela de análise do admin** (`src/server/queries/adminQueries.ts:48` usa `publicUrlFor`): a capa vinda do Cloudinary sai com URL errada nessa tela. Esse arquivo não pode ser editado aqui. Ao final, avisar o usuário que a outra sessão precisa trocar `publicUrlFor(r2Key)` por `imageUrlFor(r2Key, 'productCover')` quando `kind === 'COVER_IMAGE'`.

---

### Task 1: Infra do Cloudinary e URL de imagem

**Files:**
- Modify: `src/lib/env.ts` (as três variáveis + `cloudinaryEnabled`), `.env.example` (bloco comentado explicando as três), `next.config.ts` (`{ protocol: 'https', hostname: 'res.cloudinary.com' }` em `remotePatterns`), `CLAUDE.md` (na Stack, "Cloudinary (imagens públicas: foto e capa do produtor, capa do produto)" e "Cloudflare R2 (prévia de áudio e arquivos de produto)")
- Create: `src/lib/cloudinary.ts`, `src/lib/images.ts`
- Test: `src/lib/images.test.ts`, `src/lib/cloudinary.test.ts`
- Run: `pnpm add cloudinary`

**Interfaces:**
- Produces, em `src/lib/cloudinary.ts` (`server-only`). As funções lançam um erro se `!cloudinaryEnabled`:
  - `signImageUpload(publicId: string): { url: string; fields: Record<string, string> }`
    - `url` = `https://api.cloudinary.com/v1_1/{cloud}/image/upload`.
    - `fields` = `api_key`, `timestamp`, `public_id`, `allowed_formats: 'jpg,png,webp'` e `signature`. A assinatura vem de `cloudinary.utils.api_sign_request` sobre `timestamp`, `public_id` e `allowed_formats`.
  - `getImage(publicId: string): Promise<{ bytes: number; format: string } | null>`
    - Usa `cloudinary.api.resource`. Recurso inexistente ou erro da API resulta em `null`.
  - `destroyImage(publicId: string): Promise<void>`
    - Usa `cloudinary.uploader.destroy(publicId, { invalidate: true })`.
  - `cloudinaryUrl(publicId: string, transformation: string): string`
    - Usa `cloudinary.url` com `secure: true` e a transformação crua.
- Produces, em `src/lib/images.ts` (`server-only`):
  - `type ImageVariant = 'avatar' | 'sellerCover' | 'productCover'`
  - `CLOUDINARY_PREFIX = 'amplifica/'`
  - `isCloudinaryId(key: string): boolean`
  - `imageUrlFor(key: string | null | undefined, variant: ImageVariant): string | undefined`
    - Para um ID do Cloudinary, quando `cloudinaryEnabled`, devolve `cloudinaryUrl` com a transformação da variante.
    - Para uma chave do R2, quando `r2Enabled`, devolve `publicUrlFor(key)`.
    - Nos demais casos, devolve `undefined`.
  - `deleteStoredImage(key: string): Promise<void>`
    - Para um ID do Cloudinary, chama `destroyImage`. Para os outros, chama `deleteObject(env.R2_PUBLIC_BUCKET, key)`.
    - Nunca lança: em caso de falha, faz `console.error` com `[images]`.

- [ ] **Step 1: Write the failing tests.** Mockar `@/lib/env`, `@/lib/r2` e `@/lib/cloudinary` como em `sellerCoverService.test.ts`.
  - `imageUrlFor('amplifica/avatars/u1/<uuid>', 'avatar')` chama `cloudinaryUrl` com `'c_fill,g_face,w_336,h_336/f_auto,q_auto'`.
  - `imageUrlFor('seller-covers/s1/x.webp', 'sellerCover')` devolve `https://cdn.test/seller-covers/s1/x.webp`.
  - `imageUrlFor(null, 'avatar')` devolve `undefined`.
  - Um ID do Cloudinary com `cloudinaryEnabled = false` devolve `undefined`.
  - `deleteStoredImage` chama `destroyImage` só quando o ID começa com `amplifica/`, e chama `deleteObject` nos outros casos.
  - Quando a deleção falha, `deleteStoredImage` resolve sem lançar.
  - Em `cloudinary.test.ts`, com o SDK mockado:
    - `signImageUpload('amplifica/x')` devolve `fields.public_id === 'amplifica/x'` e `fields.allowed_formats === 'jpg,png,webp'`;
    - `fields.api_key` é o da env;
    - `api_sign_request` é chamado sem `api_key` nos parâmetros assinados;
    - `getImage` devolve `null` quando `api.resource` rejeita.
- [ ] **Step 2:** Run `pnpm test src/lib/images.test.ts src/lib/cloudinary.test.ts`. Expected: FAIL (módulos não existem).
- [ ] **Step 3:** Implementar os dois módulos, a env, o `.env.example`, o `next.config.ts` e o `CLAUDE.md`. `cloudinary.config({ cloud_name, api_key, api_secret, secure: true })` roda uma vez no import, só se `cloudinaryEnabled`.
- [ ] **Step 4:** Run the same tests, then `pnpm exec tsc --noEmit`. Expected: PASS.

---

### Task 2: `UploadTarget` e envio pelo navegador

**Files:**
- Create: `src/lib/uploadTarget.ts` (isomórfico, sem `server-only`)
- Modify: `src/components/seller/productForm/FileUploader.tsx` (o `putFile` local sai e entra `sendUpload`)
- Test: `src/lib/uploadTarget.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type UploadTarget =
    | { method: 'PUT'; url: string; key: string }
    | { method: 'POST'; url: string; key: string; fields: Record<string, string> }
  export function sendUpload(
    target: UploadTarget,
    file: File,
    contentType: string,
    onProgress?: (percent: number) => void,
  ): Promise<void>
  ```
  - `PUT` funciona igual ao `putFile` atual: XHR, header `Content-Type` e corpo `file`.
  - `POST` usa XHR sem header manual. O `FormData` leva os `fields` e depois `file`.
  - Status fora da faixa 2xx gera `Error(String(status))`, e erro de rede gera `Error('network')`.

- [ ] **Step 1: Write the failing tests** com um `XMLHttpRequest` falso (`vi.stubGlobal`).
  - Com PUT, abre `('PUT', url)`, define `Content-Type` e envia o `File`.
  - Com POST, abre `('POST', url)`, não define `Content-Type` e envia um `FormData` em que `get('public_id')` vem de `fields` e `get('file')` é o arquivo.
  - O status 400 rejeita com `'400'`.
  - `onprogress` chama `onProgress(50)` para `loaded 5 / total 10`.
- [ ] **Step 2:** Run `pnpm test src/lib/uploadTarget.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implementar e trocar `putFile` por `sendUpload({ method: 'PUT', url: signed.data.url, key: signed.data.key }, …)` no `FileUploader`. Nessa task o comportamento ainda não muda; a Task 5 troca o formato da resposta.
- [ ] **Step 4:** Run `pnpm test src/lib/uploadTarget.test.ts src/components/seller/productForm`. Expected: PASS.

---

### Task 3: Foto do produtor

**Files:**
- Modify: `src/server/services/avatarService.ts`, `src/actions/userActions.ts:101-122`, `src/components/account/AvatarUpload.tsx`
- Test: `src/server/services/avatarService.test.ts` (criar, se não existir) e o teste de `AvatarUpload`, se existir

**Interfaces:**
- Consumes: Task 1 (`signImageUpload`, `getImage`, `deleteStoredImage`, `imageUrlFor`, `isCloudinaryId`, `cloudinaryEnabled`) e Task 2 (`UploadTarget`, `sendUpload`).
- Produces:
  - `createAvatarUpload(userId, contentType, size): Promise<UploadTarget>`
    - Com o Cloudinary, devolve `{ method: 'POST', key: 'amplifica/avatars/{userId}/{uuid}', ...signImageUpload(key) }`.
    - Sem o Cloudinary, devolve `{ method: 'PUT', url, key }`, como hoje.
  - `requestAvatarUploadAction` passa a devolver `ActionResult<UploadTarget>`.
  - `confirmAvatar(userId, key): Promise<string>`, que continua devolvendo a URL salva em `user.image`.
- O dono confere por regex: `^amplifica/avatars/{userId}/[0-9a-f-]{36}$` para o Cloudinary. A checagem atual por prefixo do R2 continua para chaves do R2.
- A validação do Cloudinary passa por `getImage(key)`:
  - recusa quando o resultado é `null`, quando `bytes > MAX_AVATAR_BYTES` ou quando o formato não é `jpg|png|webp`;
  - antes de lançar, chama `deleteStoredImage(key)` nos casos em que o recurso existe.
- O valor gravado é `user.image = imageUrlFor(key, 'avatar')`.
- A foto anterior sai com `deleteStoredImage(previousKey)`, onde `previousKey` é obtido assim:
  - URL do R2 (começa com `env.R2_PUBLIC_URL`): a chave, como hoje.
  - URL do Cloudinary: o public ID extraído por `/(amplifica\/avatars\/[^/]+\/[0-9a-f-]{36})(?:\.\w+)?$/`.
  - Foto do Google: não apaga nada.

- [ ] **Step 1: Write the failing tests:**
  - Com o Cloudinary ligado, `createAvatarUpload('u1', 'image/png', 1000)` devolve `method 'POST'` e uma `key` que casa com `^amplifica/avatars/u1/[0-9a-f-]{36}$`.
  - Com o Cloudinary desligado, devolve `method 'PUT'` e a chave `avatars/u1/…`.
  - `confirmAvatar('u1', 'amplifica/avatars/u2/<uuid>')` lança e não chama `getImage` nem `destroyImage`.
  - `confirmAvatar('u1', 'amplifica/avatars/u1/../x')` lança.
  - Com `getImage` devolvendo `{ bytes: MAX_AVATAR_BYTES + 1, format: 'png' }`, lança e chama `destroyImage(key)`, sem `user.update`.
  - Com `format: 'gif'`, lança e chama `destroyImage`.
  - No caminho feliz, `user.update` recebe `image` igual a `imageUrlFor(key,'avatar')`.
  - Uma foto anterior do R2 é apagada do R2, uma anterior do Cloudinary é apagada com `destroyImage(publicIdAntigo)` e uma do Google não apaga nada.
  - No componente, a action mockada devolve `{ method: 'POST', url, key, fields }` e o `sendUpload` mockado é chamado com esse alvo.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implementar no service. A action só repassa o resultado. No componente, trocar o `fetch PUT` por `sendUpload(upload.data, file, file.type)`.
- [ ] **Step 4:** Run `pnpm test src/server/services/avatarService src/components/account src/actions`. Expected: PASS.

---

### Task 4: Capa do produtor

**Files:**
- Modify: `src/server/services/sellerCoverService.ts`, `src/actions/sellerActions.ts` (`requestSellerCoverUploadAction`), `src/components/seller/profile/CoverUpload.tsx`, `src/app/(seller)/seller/profile/page.tsx:38`, `src/server/queries/producerQueries.ts:98`
- Test: `src/server/services/sellerCoverService.test.ts`, `src/actions/sellerActions.test.ts`, `src/components/seller/profile/CoverUpload.test.tsx`, `src/server/queries/producerQueries.test.ts`

**Interfaces:**
- Consumes: Tasks 1 e 2.
- Produces:
  - `createSellerCoverUpload(sellerId, contentType, size): Promise<UploadTarget>`
    - Com o Cloudinary, a chave é `amplifica/seller-covers/{sellerId}/{uuid}`.
  - `requestSellerCoverUploadAction` passa a devolver `ActionResult<UploadTarget>`.
  - `confirmSellerCover(sellerId, key): Promise<string>`
    - Devolve `imageUrlFor(key, 'sellerCover')`.
  - `coverKeyBelongsTo` passa a aceitar os dois formatos:
    - o regex atual do R2;
    - `^amplifica/seller-covers/{sellerId}/[0-9a-f-]{36}$`.
  - A validação no Cloudinary segue o mesmo modelo da Task 3, com o limite `SELLER_COVER_MAX_BYTES`.
  - A capa anterior sai com `deleteStoredImage(previousKey)`, seja ela do R2 ou do Cloudinary.
- Leitura: `page.tsx` e `producerQueries` trocam `r2Enabled && coverKey ? publicUrlFor(coverKey) : …` por `imageUrlFor(coverKey, 'sellerCover')`. A página continua passando `null` quando o resultado é `undefined`.

- [ ] **Step 1: Write the failing tests:**
  - Com o Cloudinary ligado, o upload devolve `method 'POST'` e uma chave `amplifica/seller-covers/s1/<uuid>`.
  - Com o Cloudinary desligado, os testes R2 atuais continuam passando, ajustados para `{ method: 'PUT', url, key }`.
  - Recusa uma chave de outro vendedor e uma chave com `.webp` no fim do ID do Cloudinary, sem chamar `destroyImage`.
  - Com 5 MB + 1 ou formato `gif`, chama `destroyImage` e não grava.
  - Uma capa anterior do R2 é apagada com `deleteStoredImage`, que roteia para o R2.
  - `producerQueries` com `coverKey: 'amplifica/seller-covers/s1/<uuid>'` devolve a URL do Cloudinary mockada.
  - `CoverUpload` com um alvo POST chama `sendUpload` com ele.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Run `pnpm test src/server/services/sellerCoverService src/actions/sellerActions src/components/seller/profile src/server/queries/producerQueries`. Expected: PASS.

---

### Task 5: Capa do produto

**Files:**
- Modify: `src/server/services/productFileService.ts`, `src/actions/productActions.ts:160-174`, `src/components/seller/productForm/FileUploader.tsx`, `src/server/queries/storefrontQueries.ts:79-82`, `src/server/queries/catalogQueries.ts:133`, `src/server/queries/productQueries.ts:44-48`
- Test: `src/server/services/productFileService.test.ts`, `src/actions/productActions.test.ts`, `src/components/seller/productForm/ProductWizard.test.tsx` (mock da action), `src/server/queries/storefrontQueries.test.ts`, `src/server/queries/catalogQueries.test.ts`

**Interfaces:**
- Consumes: Tasks 1 e 2.
- Produces:
  - `requestProductUpload(sellerId, input): Promise<UploadTarget>`
    - `kind === 'COVER_IMAGE' && cloudinaryEnabled`: devolve POST com a chave `amplifica/products/{productId}/cover/{uuid}`.
    - Demais casos: PUT, como hoje.
  - `requestProductUploadAction` passa a devolver `ActionResult<UploadTarget>`.
  - `keyBelongsTo(key, productId, kind)` passa a aceitar também `^amplifica/products/{productId}/cover/[0-9a-f-]{36}$`, mas só quando `kind === 'COVER_IMAGE'`.
  - `confirmProductUpload` faz a checagem do Cloudinary quando `isCloudinaryId(key)`:
    - `getImage` substitui `headObject`;
    - o `contentType` gravado é `image/${format === 'jpg' ? 'jpeg' : format}`;
    - `sizeBytes = bytes`;
    - `validateUpload` continua decidindo.
  - O delete passa a ser roteado por chave, não por bucket.
    - `deleteUnreferenced(keys)` usa `deleteStoredImage` para IDs do Cloudinary e `deleteObject(bucketFor(kind), key)` para os outros.
    - A regra "só apaga se `productFile.count({ where: { r2Key } }) === 0`" continua valendo.
- Leitura (`storefrontQueries.coverUrlOf`, `catalogQueries`, `productQueries.publicFileUrl`):
  - `COVER_IMAGE` passa a usar `imageUrlFor(key, 'productCover')`;
  - `PREVIEW_AUDIO` continua com `publicUrlFor`.

- [ ] **Step 1: Write the failing tests:**
  - Um pedido `COVER_IMAGE` com o Cloudinary ligado devolve POST com uma chave `amplifica/products/p1/cover/<uuid>`.
  - `PREVIEW_AUDIO` e `DELIVERABLE` com o Cloudinary ligado continuam em PUT para o R2.
  - `keyBelongsTo('amplifica/products/p1/cover/<uuid>', 'p1', 'DELIVERABLE')` dá `false`.
  - `keyBelongsTo` dá `false` para uma chave do produto `p2`.
  - A confirmação com `getImage` acima de 5 MB chama `destroyImage` e não cria a linha.
  - O caminho feliz grava `contentType 'image/jpeg'` para `format 'jpg'`.
  - Ao substituir uma capa que ainda é referenciada por outra revisão (`count` > 0), `destroyImage` não é chamado.
  - Ao substituir uma capa sem referência, `destroyImage(chaveAntiga)` é chamado.
  - `removeProductFile` de uma capa do Cloudinary sem referência chama `destroyImage`.
  - Card e catálogo com um `r2Key` do Cloudinary devolvem a URL do Cloudinary, e com uma chave do R2 continuam devolvendo a URL do R2.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implementar. No `FileUploader`, `sendUpload(signed.data, file, contentType, onProgress)`.
- [ ] **Step 4:** Run `pnpm test src/server/services/productFileService src/actions/productActions src/components/seller/productForm src/server/queries`. Expected: PASS.

---

### Task 6: Verificação final

- [ ] **Step 1:** Run `pnpm lint`, `pnpm exec tsc --noEmit` e `pnpm test`. Expected: tudo verde.
- [ ] **Step 2:** Chamar o agente `test-engineer` para revisar a cobertura dos três fluxos (a mudança mexe em UI, banco e upload).
- [ ] **Step 3:** Run `grep -rn "publicUrlFor" src --include=*.ts --include=*.tsx | grep -v test`. Expected: só sobram `src/lib/r2.ts`, `src/lib/images.ts`, `src/server/services/*` (caminho do R2), a prévia de áudio em `productQueries` e `adminQueries.ts`, que fica com a outra sessão (Review Focus 6).
- [ ] **Step 4:** Teste manual, depois que o usuário puser as três variáveis no `.env` e reiniciar o `pnpm dev`:
  - trocar a foto em /account;
  - trocar a capa em /seller/profile;
  - trocar a capa de um produto;
  - conferir em `/stores/{slug}` e `/products` que as URLs são `res.cloudinary.com/...` e que o Media Library do Cloudinary mostra os arquivos em `amplifica/`.
- [ ] **Step 5:** Avisar o usuário sobre `adminQueries.ts:48` (Review Focus 6).
