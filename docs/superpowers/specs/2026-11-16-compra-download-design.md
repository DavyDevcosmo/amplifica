# Compra e download (pagamento simulado) — design

Data: 2026-11-16 · Status: rascunho para aprovação

## Por que

O vendedor já publica (com o admin aprovando, ver `2026-11-16-admin-aprovacao-design.md`), mas ninguém consegue comprar: não há carrinho, checkout, pedidos nem download. As telas do vendedor (painel, vendas, carteira) já leem `OrderItem` e mostram estado vazio porque nenhuma venda existe.

Este projeto fecha o ciclo **durante o desenvolvimento**: um comprador escolhe um produto, finaliza, recebe acesso e baixa os arquivos; o vendedor vê a venda no painel. O Stripe ainda não entra (decisão do usuário: o Stripe e o Connect ficam para depois), então o pagamento é **simulado**.

## Objetivos

1. A página do produto (`/products/[slug]`) mostra produtos **publicados de verdade**, lidos do banco, com o botão de compra.
2. O comprador adiciona produtos ao carrinho e finaliza a compra.
3. Ao finalizar, o pedido é criado **já pago** (decisão do usuário: opção B, sem etapa de pagamento pendente), com comissão, retenção e acesso calculados como numa venda real.
4. O comprador vê seus pedidos em `/account/orders` e baixa os arquivos de entrega.
5. O vendedor vê a venda no painel, em Vendas e na Carteira sem mudança nessas telas.

## Fora do escopo

- Stripe de verdade (Checkout, webhook, falha de pagamento, estados `PENDING`/`FAILED`), Stripe Connect e repasse ao vendedor (`stripeTransferId`/`transferredAt` ficam vazios).
- Trava "o vendedor só vende com Stripe conectado" (regra do usuário, vale quando o Stripe entrar; agora não se aplica porque está em desenvolvimento).
- Reembolso (garantia de 7 dias), recibo por e-mail, cupom/desconto, avaliações, bundles.
- Home e catálogo lendo o banco (item 3, depois). Eles continuam com os produtos de exemplo.
- Tela de avisos (o aviso de venda só é gravado).

## Não pode acontecer (anti-objetivos)

- **O checkout simulado chegar à produção.** Ele entrega produto pago de graça. Só funciona com a variável `SIMULATED_CHECKOUT=1` no ambiente (validada em `src/lib/env.ts`); sem ela, finalizar retorna "pagamento indisponível". Chamada minha; a forma exata da trava fica para o builder, desde que o padrão seja desligado.
- Confiar no preço do navegador: o carrinho só manda IDs; preço, comissão e tudo mais vêm do banco no servidor.
- Link de download público ou duradouro: URL assinada do bucket privado, curta (60 s), gerada a cada clique, só para quem tem acesso ativo.
- Acesso duplicado ao mesmo produto (dois cliques, duas abas): o índice único parcial de `Entitlement` já impede no banco; o erro vira "você já tem este produto".
- Vendedor comprar o próprio produto.

## Abordagens consideradas

- A) Pedido pendente + "marcar como pago" reaproveitado depois pelo webhook.
- **B) Pedido criado já pago — escolhida pelo usuário.** Menos passos agora. Para não perder trabalho quando o Stripe chegar, toda a lógica de "o que acontece numa venda paga" (comissão, Fundador, retenção, acesso, aviso) fica numa função de serviço só, que o webhook poderá chamar depois.
- C) Rota falsa de webhook: parecida demais com o real, mais trabalho agora.

## Como funciona

### 1. Página do produto lendo o banco (mínimo do item 3)

`/products/[slug]` busca um `Product` `PUBLISHED` pelo slug, com a versão no ar (`liveRevision`), arquivos públicos (capa, prévia de áudio) e o vendedor. Hoje a página usa sempre a imagem fixa `product-cover.webp` e dados de exemplo (ficha, vídeo, avaliações), então o produto real é um **ramo novo** da página, não um filtro do atual: mostra a capa e a prévia enviadas, os campos da versão no ar e o vendedor; as seções sem dado real (avaliações, nota, desconto, relacionados) não aparecem.

O `BuyPanel` hoje esconde "Adicionar ao carrinho" em produto grátis de propósito; isso muda, porque grátis passa pelo mesmo fluxo.

Os links da home e do catálogo ainda apontam para slugs de exemplo. Chamada minha: se o slug não existir no banco, a página cai nos dados de exemplo como hoje, mas **sem** botão de compra (produto de exemplo não é comprável). `generateStaticParams` deixa de listar só os exemplos.

Botão de compra no `BuyPanel` existente:
- Produto que o usuário já tem → "Baixar" (leva ao pedido).
- Produto do próprio vendedor logado → sem compra (aviso "este produto é seu").
- Senão → "Adicionar ao carrinho" (ou "Ver carrinho" se já está nele). Produto grátis segue o mesmo caminho, com total zero.

### 2. Carrinho

Zustand persistido no navegador (`src/stores/cartStore.ts`), como a regra de arquitetura manda: só **rascunho local**. Guarda `productId` mais título, preço e capa só para exibir. Sem quantidade (produto digital, um de cada). Um ícone no cabeçalho com a contagem.

Adicionar ao carrinho não exige login. `/cart` fica em `(customer)`, que exige sessão (arquitetura); sem login vai para `/login` e volta ao carrinho. A página do carrinho busca no servidor o estado atual de cada item (ainda publicado, preço atual, já comprado, é do próprio usuário) e mostra problemas antes de finalizar. Limite de 20 itens — chamada minha.

### 3. Finalizar (uma transação, `src/server/services/checkoutService.ts`)

Action em `src/actions/` valida com Zod (lista de 1 a 20 IDs únicos), confere sessão e a trava `SIMULATED_CHECKOUT`, e chama o serviço. O serviço:

1. Carrega os produtos `PUBLISHED` com `liveRevisionId` e o vendedor. Item não publicado, de vendedor **suspenso** (`SellerProfile.status = SUSPENDED` — chamada minha: conta suspensa não vende), do próprio comprador ou já comprado (acesso ativo) → falha com a lista do que precisa sair do carrinho; nada é gravado.
2. Para cada item, com os valores de `SELLER_RULES` (não alterar):
   - `priceCents` = preço atual do produto; `revisionId` = versão no ar.
   - **Fundador:** se o vendedor é Fundador, ainda tem isenção (`founderWaivedSalesCount < 10`) e a janela está aberta, `commissionBps = 0` e o contador sobe 1 (update condicionado, dentro da transação, para duas compras simultâneas não passarem de 10). Senão `commissionBps = 1500`. "Janela aberta" segue **a mesma regra de `founderStatus`** (`src/components/seller/dashboard/founderStatus.ts`), inclusive para `FOUNDER_PROGRAM_STARTS_AT` sem valor (hoje: janela aberta) — chamada minha, para o checkout cobrar exatamente o que o painel do vendedor promete. A função que incrementa o contador não existe; é nova, no serviço do domínio do vendedor, e o `checkoutService` a chama.
   - `platformFeeCents` = preço × bps / 10000 (arredondamento a definir pelo builder, uma regra só, coerente com `saleBreakdown`); `sellerAmountCents` = preço − taxa.
   - `availableAt` = agora + 30 dias; `status = PAID`.
3. Cria o `Order` com `status = PAID`, `paidAt = agora`, `totalCents` = soma.
4. Cria um `Entitlement` por item (comprador, produto, item). Violação do índice único → "você já tem este produto", transação desfeita.
5. Cria `Notification` `NEW_SALE` para o usuário de cada vendedor.

Volta o `orderId`; o carrinho é esvaziado e o comprador vai para `/account/orders/[orderId]`.

Produto grátis: mesmo fluxo, preço 0, comissão 0 (não consome isenção de Fundador — chamada minha: isenção é sobre comissão, e grátis não tem).

### 4. Meus pedidos

- `/account/orders` — lista de pedidos do usuário (data, total, itens), mais recente primeiro; estado vazio leva à loja. Novo item "Pedidos" na navegação da conta.
- `/account/orders/[orderId]` — itens com capa, título, vendedor, preço pago e a lista de arquivos de entrega de cada um com botão **Baixar**. Pedido de outro usuário → 404.

**Qual versão o comprador baixa:** chamada minha — os arquivos da **versão no ar atual** do produto (o comprador recebe as atualizações, coerente com o aviso `PRODUCT_UPDATED` que já existe no banco). Se o produto não estiver mais no ar, os arquivos da versão comprada (`OrderItem.revisionId`).

### 5. Download

**Ordem:** este projeto vem depois do projeto 2. É o projeto 2 que cria a função de URL assinada de leitura em `src/lib/r2.ts` e o único caminho para um produto chegar a `PUBLISHED` (o E2E daqui usa o fluxo de aprovação ou um produto publicado criado no próprio teste).

Rota `GET /api/downloads/[fileId]`: exige sessão; o arquivo é `DELIVERABLE`; o usuário tem `Entitlement` ativo (`revokedAt = null`) para o produto do arquivo, e o arquivo pertence à versão que ele pode baixar (regra acima). Grava `Download` (usuário, acesso, arquivo) e redireciona (302) para a URL assinada de leitura do bucket privado com `Content-Disposition: attachment; filename="<nome original>"`. Usa a mesma função de `src/lib/r2.ts` que o projeto 2 cria. Sem R2 configurado, responde erro claro.

## Restrições

- Camadas: `app/` compõe; leituras em `src/server/queries/`; regra com transação em `src/server/services/checkoutService.ts`; escrita via `src/actions/` → `ActionResult`. `checkoutService` não mexe em tabelas de outro domínio por conta própria: o contador de Fundador ganha uma função nova no serviço do vendedor. A variável `SIMULATED_CHECKOUT` entra em `src/lib/env.ts` (mudança de código, sem migration).
- Dinheiro sempre em centavos `Int`. Regras de negócio só de `SELLER_RULES`.
- Migration nova só se precisar (não esperada); nunca editar migration aplicada.
- Textos em `pt-BR` e `en`; visual Marinho; shadcn primeiro; 44 px; foco visível.

## Testes esperados

- Serviço: valores de cada item (comissão 15%, Fundador com e sem isenção, limite de 10 sob compras simultâneas, fora da janela de 90 dias), `availableAt` em 30 dias, total do pedido, acesso criado, aviso criado; falhas sem gravar nada (não publicado, próprio produto, já comprado, índice único).
- Trava `SIMULATED_CHECKOUT` desligada → falha.
- Rota de download: sem sessão, sem acesso, acesso revogado, arquivo que não é de entrega, arquivo de outra versão → negado; com acesso → 302 e `Download` gravado.
- Carrinho: adicionar/remover, sem duplicar, persistência.
- E2E: comprador adiciona produto aprovado → finaliza → vê o pedido → o botão de download existe; o vendedor vê a venda no painel.

## Fica para o builder

Desenho do carrinho e das páginas de pedido (visual Marinho), regra de arredondamento da taxa (uma só, documentada), se o carrinho mostra preço do momento em que foi adicionado ou só o atual, paginação de pedidos.
