# Admin: aprovação de produtos — design

Data: 2026-11-16 · Status: rascunho para aprovação

## Por que

O vendedor já envia produtos para análise (a versão vai para `PENDING_REVIEW`), mas não existe o outro lado: hoje a aprovação é feita à mão no Prisma Studio, mexendo em `ProductRevision.status`, `Product.status`, `publishedAt` e `liveRevisionId`. Isso é lento e fácil de errar (um campo esquecido deixa o produto num estado inválido).

A análise existe para proteger a confiança do comprador, que é a primeira promessa do Amplifica: só vai ao ar criação técnica própria, com o que a página promete. Por isso o admin precisa ver **todo o material do produto** antes de decidir (decisão do usuário), não só o título.

## Objetivos

1. O admin vê a fila de versões esperando análise, mais antiga primeiro.
2. Abre uma versão e vê tudo o que o vendedor enviou: todos os textos e campos, capa, prévia de áudio tocável, link do YouTube e **os arquivos de entrega**, que pode baixar.
3. Aprova com um clique; o produto vai ao ar com essa versão.
4. Rejeita com um motivo obrigatório; o vendedor vê o motivo na lista "Meus produtos" (a lista já mostra `rejectionReason`) e pode corrigir e reenviar.
5. A edição de um produto já publicado passa pela mesma fila; aprovada, troca a versão no ar; rejeitada, a versão no ar continua.

## Fora do escopo

- Tela de avisos e e-mail para o vendedor. O aviso é só gravado no banco (`Notification` `PRODUCT_APPROVED`/`PRODUCT_REJECTED`) para uma tela futura.
- Gerenciar quem é admin. O admin marca a própria conta uma vez (`User.role = ADMIN`) no Prisma Studio.
- Admin editar o produto, admin de vendedores (bloqueio/suspensão) e de pedidos/reembolsos.
- A loja (home/catálogo) mostrar o produto aprovado: é o item 3, para depois. Depois de aprovado, o produto aparece como "Publicado" na área do vendedor.
- Trava "só vende com Stripe conectado" (vem com o Stripe Connect).

## Não pode acontecer (anti-objetivos)

- Aprovar sem ter acesso ao material: a página de revisão é o único caminho para aprovar.
- Arquivo de entrega ficar público: o admin baixa por URL assinada de curta duração do bucket privado, gerada só para quem é `ADMIN`, nunca uma URL pública.
- Guard só no client ou só no layout: toda action e rota de arquivo confere `ADMIN` de novo no servidor.
- Produto num estado meio aprovado: aprovar/rejeitar é uma transação só.
- Duas decisões concorrentes sobre a mesma versão (dois cliques, duas abas): a segunda falha sem gravar nada.

## Abordagens consideradas

- **A) Fila + página de revisão com todo o material — escolhida pelo usuário.** Lista em `/admin/products`, cada item abre a revisão completa com "Aprovar" e "Rejeitar". É a única que permite conferir o produto antes de ir ao ar.
- B) Aprovar direto na lista: mais rápida de montar, mas aprova sem ver o material — vai contra o motivo da análise.
- C) Script de linha de comando: menos código, mas não tira o admin do Prisma Studio.

## Como funciona

### Rotas (grupo `(admin)`, como já previsto em `.claude/rules/architecture.md`)

- `src/app/(admin)/admin/layout.tsx` — guard `requireRole('ADMIN')` (já existe em `src/lib/auth.ts`); quem não é admin vai para a home.
- `/admin` → redireciona para `/admin/products`.
- `/admin/products` — fila: versões com `status = PENDING_REVIEW`, ordenadas por `submittedAt` crescente. Cada linha: capa, título, vendedor, se é **produto novo** ou **edição de produto publicado**, data de envio. Fila vazia tem estado vazio.
- `/admin/products/[revisionId]` — a revisão completa (abaixo). Versão que não está mais em análise mostra o resultado (aprovada/rejeitada, por quem, quando) sem botões.

### O que a página de revisão mostra

- Todos os campos da versão: título, descrição curta, "Sobre o pack", o que inclui, tipos (e "Outro"), estilos (e "Outro"), amp capturado e tipo de captura, preço (ou grátis), compatibilidade, "inspirado em", changelog.
- Vendedor: nome, se é Fundador.
- Capa (imagem) e prévia de áudio com player (arquivos públicos, URL pública já existe).
- Vídeo: o link do YouTube, clicável.
- Arquivos de entrega (`DELIVERABLE`): nome, tamanho, tipo, com botão **Baixar** para cada um.
- Em edição de produto publicado: indicação de que é uma edição e da versão que está no ar (o que muda pode ser só uma linha "versão N substitui a versão M"; diff campo a campo fica para o builder decidir se vale).

### Download do admin

Nova função em `src/lib/r2.ts` para gerar URL assinada de **leitura** (`GetObjectCommand` com `ResponseContentDisposition: attachment; filename="<nome original>"`), validade curta (60 s). O projeto 4 (download do comprador) usa a mesma função.

Rota `GET /api/admin/files/[fileId]`: confere sessão + `ADMIN`, busca o `ProductFile`, gera a URL do bucket privado (ou do público, para capa/prévia) e responde redirecionamento 302. Sem as variáveis do R2 no ambiente, responde erro claro em vez de quebrar. O download do admin **não** grava `Download` (a tabela exige `Entitlement`, que é de comprador).

### Aprovar (uma transação, em `src/server/services/`)

1. Muda a versão de `PENDING_REVIEW` para `APPROVED` com `updateMany` condicionado ao status (mesmo padrão de `submitProductForReview`); se `count = 0`, outra decisão chegou antes → erro "já analisada".
2. Grava `reviewedById` (o admin), `reviewedAt = agora`, `rejectionReason = null`.
3. Atualiza o `Product`: `status = PUBLISHED`, `liveRevisionId = esta versão`, `publishedAt = publishedAt ?? agora` (edição não reinicia a data de publicação), e copia os campos da versão **direto da `ProductRevision`**, sem passar por `revisionToDraft`/`draftToProductData`. Chamada minha, depois da revisão do documento: `draftToProductData` não copia `compatibility` nem `inspiredBy`, e `revisionToDraft` descarta opções que não valem mais e transforma preço nulo em 0, o que mudaria em silêncio o que o vendedor enviou. Uma função própria (ex.: `revisionToProductData`) copia todos os campos que existem nos dois modelos: título, descrição, descrição curta, tipos, `productType` (mesma regra de derivação que `draftToProductData` usa hoje), preço, compatibilidade e "inspirado em".
   - **Slug não muda na aprovação.** Chamada minha: o endereço do produto fica estável depois da primeira publicação (links compartilhados não quebram quando a loja ler o banco); o slug só muda enquanto o produto nunca foi ao ar, como `saveProductDraft` já faz.
4. Cria `Notification` `PRODUCT_APPROVED` para o usuário dono do vendedor, com `productId`.

### Rejeitar (uma transação)

1. Mesmo `updateMany` condicionado: `PENDING_REVIEW` → `REJECTED`, com `reviewedById`, `reviewedAt` e `rejectionReason`.
2. Produto que **nunca foi ao ar** (`liveRevisionId = null`): `Product.status = REJECTED`. Produto **publicado**: continua `PUBLISHED` com a versão antiga no ar.
3. Cria `Notification` `PRODUCT_REJECTED`.

Motivo: texto obrigatório, validado por um schema Zod em `src/schemas/` (aparar espaços; mínimo 10 e máximo 500 caracteres — chamada minha, ajustável). O vendedor lê esse texto, então o formulário deixa claro que ele vai para o vendedor.

### Camadas (regra do projeto)

**Conferência de admin** (chamadas minhas, depois da revisão do documento):
- O layout pode usar `requireRole('ADMIN')` como está (lê o papel do cookie de sessão, que pode ter até 5 min de atraso — serve para a navegação).
- As actions e a rota de arquivo conferem o papel **direto no banco** a cada chamada, sem o cache do cookie: quem perdeu o acesso de admin não aprova nem baixa entrega nos 5 minutos seguintes.
- Quem não é admin recebe falha de verdade, não redirecionamento: a action retorna `ActionResult` com erro e a rota de arquivo responde 403. Isso pede um helper novo (ex.: `getAdminUser()` que retorna o usuário ou `null`), já que `requireRole` redireciona.

`app/` só compõe. Leituras da fila e da revisão em `src/server/queries/` (ex.: `adminQueries.ts`). Aprovar/rejeitar em `src/server/services/` (ex.: `reviewService.ts`), chamado por actions em `src/actions/` (ex.: `reviewActions.ts`) que validam com Zod, conferem `ADMIN` e retornam `ActionResult`. Depois da decisão, revalidar `/admin/products` e as rotas do vendedor.

## Restrições

- Nada de migration nova esperada: os campos de análise já existem (`reviewedById`, `reviewedAt`, `rejectionReason`, `NotificationType`). Se precisar, migration nova, nunca editar uma aplicada.
- Textos de interface em `src/messages/pt-BR/ui.json` e `src/messages/en/ui.json` (o teste exige as mesmas chaves).
- Visual Marinho existente; componentes shadcn primeiro; alvo de toque 44 px, foco visível. É uma tela de operação: clareza e leitura rápida, sem ornamento.
- O admin pode ser o mesmo usuário que vendeu o produto (projeto solo, ambiente de desenvolvimento). Não bloquear isso — chamada minha.

## Testes esperados

- Service: aprovar produto novo (todos os campos de `Product` e da versão), aprovar edição de publicado (troca `liveRevisionId`, mantém `publishedAt`), rejeitar novo (`Product.status = REJECTED`), rejeitar edição (produto continua `PUBLISHED` com a versão antiga), decisão sobre versão que não está em análise → erro sem gravar, aviso criado.
- Action/rota: usuário não admin recebe falha; rota de arquivo nega quem não é admin.
- Schema do motivo: vazio, só espaços, curto e longo demais.
- E2E: vendedor envia → admin aprova → produto aparece como "Publicado" em "Meus produtos"; e o caminho de rejeição com o motivo visível para o vendedor.

## Fica para o builder

Layout exato da fila e da revisão (dentro do visual Marinho), se mostra diff campo a campo em edição, paginação da fila (volume baixo agora), texto exato dos botões e mensagens.
