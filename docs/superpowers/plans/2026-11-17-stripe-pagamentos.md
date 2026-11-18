# Plano — Pagamentos com Stripe (Payments + Connect)

Data: 2026-11-17 · Conta Stripe: "Amplifica" (`acct_1UcSyNPQNxTSka9Y`, modo de teste, BR/BRL)
Base: `stripe_implementation_planner` (guide `iguide_61Vm8LHUxoX5aN3AY41PQNxTSka9Y`, aceito) + skill `stripe-best-practices`.

## Decisão de arquitetura (saída do planner)

| Ponto | Escolha | Por quê |
| --- | --- | --- |
| Tipo de plataforma | **Marketplace** | comprador compra *pelo* Amplifica; a plataforma tira 15% |
| Tipo de cobrança | **Separate charges and transfers** | retenção de 30 dias + carrinho com vários vendedores num pagamento só. Destination charges repassam na hora e não seguram saldo |
| Comissão | **Repassar menos** (`transfer.amount` = valor do vendedor) | `application_fee_amount` é proibido nesse tipo de cobrança |
| Checkout | **Stripe Checkout hospedado** (redirect) | menos código, resumo do pedido pronto, Pix/cartão via métodos dinâmicos |
| Conta do vendedor | **Accounts v2**, `configuration.recipient` com `stripe_balance.stripe_transfers` | vendedor só recebe repasse; não pedir `card_payments`/merchant (onboarding mais longo à toa) |
| Painel do vendedor | `dashboard: "express"` + login link | visão leve de saldo e saques na Stripe |
| Taxas e perdas | `fees_collector: "application"`, `losses_collector: "application"` | obrigatório para marketplace: a plataforma paga a taxa da Stripe e responde por chargeback |
| Onboarding / KYC | **Hospedado pela Stripe** (Account Link) | bate com o CLAUDE.md ("KYC hospedado"); nada de documento no nosso banco |
| Fraude | Radar (padrão) ativo desde o início | plataforma é o merchant of record |
| Invoicing | **Fora do escopo agora** | Checkout de compra avulsa não precisa; nota fiscal brasileira (NF-e) não é emitida pela Stripe |

Regras do projeto respeitadas: 15% (`SELLER_RULES.commissionBps`), Fundador 0% nas 10 primeiras vendas em 90 dias,
retenção 30 dias, reembolso 7 dias — todas lidas de `src/components/seller/sellerEarnings.ts`, fonte única. Nada muda nelas.

## Pré-requisitos no Dashboard da Stripe (você faz, uma vez)

1. Ativar **Connect** na conta de teste e preencher o perfil da plataforma (marketplace).
2. Em *Settings → Connect → Platform profile*, **aceitar a responsabilidade por perdas** (exigido antes de criar contas com `losses_collector: "application"`).
3. Em *Settings → Payment methods*, deixar ligados cartão e Pix (o código não fixa métodos — usa os do Dashboard).
4. Produção (só no lançamento): criar uma **chave restrita** `rk_live_` com as permissões mínimas e configurá-la na Vercel, nunca no `.env` local.

## Fase 0 — Base (pequena)

- Instalar `stripe` (Node SDK 23.x), API version fixada em `2026-10-28.endive`.
- `src/lib/env.ts`: exigir `STRIPE_SECRET_KEY` e `STRIPE_WEBHOOK_SECRET` (Zod), e `NEXT_PUBLIC_APP_URL`/`BETTER_AUTH_URL` para as URLs de retorno.
- `src/lib/stripe.ts` (`server-only`): uma instância `new Stripe(key, { apiVersion })`. Nada de chave global.
- `.env.example`: os dois nomes, sem valor.

## Fase 1 — Compra simulada (Payments) ← objetivo imediato

**Fluxo:** "Comprar agora" → `/checkout?produto=slug` → action cria pedido PENDING → redirect para a Stripe → paga com `4242…` ou Pix de teste → webhook marca PAGO e libera o download → página de sucesso.

1. `src/schemas/checkoutSchema.ts` — entrada: lista de `{ productSlug }` (1 item por enquanto; já em lista para o carrinho).
2. `src/server/services/checkoutService.ts`
   - `createCheckout(userId, items)`: carrega a revisão publicada de cada produto (preço do banco, nunca do client), recusa produto próprio, já comprado (entitlement ativo) ou grátis.
   - Cria `Order` PENDING + `OrderItem`s com o snapshot: `priceCents`, `commissionBps` (1500 ou 0 se Fundador elegível), `platformFeeCents`, `availableAt = agora + 30d` (recalculado no pagamento). As consultas de vendas/carteira já filtram por `order.status` pago, então itens de pedido pendente não aparecem.
   - Cria a Checkout Session: `mode: "payment"`, `line_items` com `price_data` em BRL, `client_reference_id = order.id`, `metadata.orderId`, `payment_intent_data.transfer_group = order.id`, `success_url` com `{CHECKOUT_SESSION_ID}`, `customer_email` do comprador, `integration_identifier` com sufixo aleatório. **Sem** `payment_method_types`.
   - Grava `stripeCheckoutSessionId`.
   - `fulfillOrder(sessionId)`: idempotente. Em transação: `Order` → PAID + `paidAt` + `stripePaymentIntentId`; cria `Entitlement` por item; incrementa `founderWaivedSalesCount` quando o item saiu com 0%; recalcula `availableAt` a partir de `paidAt`; cria notificação para o vendedor.
   - `failOrder(sessionId)`: PENDING → FAILED / CANCELED (sessão expirada).
3. `src/actions/checkoutActions.ts` — `startCheckout`: exige sessão, valida (Zod), chama o service, devolve `ActionResult<{ url }>`.
4. `src/app/(customer)/checkout/page.tsx` — resumo do item + botão "Ir para o pagamento" (já protegido pelo guard do grupo `(customer)`; sem login vai para o login e volta).
5. `src/app/api/webhooks/payments/route.ts` — corpo cru + `stripe.webhooks.constructEvent` (assinatura). Grava `StripeEvent(id)` antes de processar (duplicado → 200 sem refazer). Eventos:
   - `checkout.session.completed` → `fulfillOrder` **só se** `payment_status !== "unpaid"`
   - `checkout.session.async_payment_succeeded` → `fulfillOrder` (Pix/boleto)
   - `checkout.session.async_payment_failed` / `checkout.session.expired` → `failOrder`
6. `src/app/(customer)/checkout/success/page.tsx` — só mostra o estado (lê o pedido pelo session id); **não** libera nada — quem libera é o webhook. Se ainda PENDING, mostra "confirmando pagamento" (Pix).
7. Local: `stripe listen --forward-to localhost:3000/api/webhooks/payments` → copiar o `whsec_` impresso para `STRIPE_WEBHOOK_SECRET`.

**Pronto quando:** comprar com `4242 4242 4242 4242` deixa o pedido PAGO, o download aparece em "Meus pedidos", a venda aparece na carteira do vendedor como retida por 30 dias; reenviar o mesmo evento (`stripe events resend`) não duplica nada; cartão recusado `4000 0000 0000 0002` não cria acesso.

## Fase 2 — Vendedor na Stripe (Connect)

1. `sellerService.startStripeOnboarding(sellerId)`: se não houver conta, `POST /v2/core/accounts` (país BR, `dashboard: "express"`, responsabilidades `application`/`application`, `configuration.recipient` pedindo `stripe_transfers`); grava só `stripeAccountId` e `stripeAccountStatus = PENDING`. Depois cria Account Link (onboarding hospedado) e redireciona.
2. Rotas de retorno/refresh do Account Link em `/seller/payouts`.
3. Webhook (thin events v2 de conta / requisitos): relê a conta e mapeia `configuration.recipient.capabilities.stripe_balance.stripe_transfers.status` → `VERIFIED` / `PENDING` / `RESTRICTED`. Nunca usar `charges_enabled`/`payouts_enabled`.
4. Botão "Ver saques na Stripe" → login link do Express Dashboard.
5. `/seller/payouts` (já existe) passa a refletir o status real.
6. **Bloqueio de criar produto:** `productActions` (criar) recusa vendedor sem `VERIFIED` com erro claro; na UI, o "Criar produto" (lista de produtos e sidebar) abre um aviso "Conecte sua conta Stripe para criar produtos" com o botão "Conectar Stripe" em vez de ir ao formulário. `/seller/products/new` acessado direto mostra o mesmo aviso.

## Fase 3 — Repasse após 30 dias

- Cron diário (`src/app/api/cron/releasePayouts`, mesmo padrão do `cleanupUnverifiedUsers`): itens PAID, sem reembolso, `availableAt <= agora`, sem `stripeTransferId`, vendedor com transfers `active` → `stripe.transfers.create({ amount: sellerAmountCents, currency: "brl", destination, source_transaction: charge, transfer_group: orderId })` com idempotency key = `orderItem.id`. Grava `stripeTransferId` + `transferredAt`.
- Vendedor ainda não verificado: o item fica na fila e repassa quando verificar.
- Conferir em teste o prazo de liquidação do cartão no Brasil (pode coincidir com os 30 dias) e o limite de tempo entre cobrança e transferência com `source_transaction`.

## Fase 4 — Reembolso e disputa

- Reembolso dentro de 7 dias: antes do repasse (sempre, porque o repasse é aos 30 dias) → `stripe.refunds.create({ payment_intent, amount: item.priceCents })`, `Refund` + item REFUNDED + entitlement revogado; pedido vira PARTIALLY_REFUNDED/REFUNDED. Sem reversão de transferência.
- Webhooks `charge.refunded` / `refund.updated` para confirmar.
- Chargeback (`charge.dispute.created`): revoga o acesso; se já houve repasse, reverter a transferência (`transfers.createReversal`) quando o saldo do vendedor permitir.

## Testes (Vitest + Playwright, via `test-engineer`)

- `checkoutService`: preço vem do banco, comissão 15% vs Fundador 0% (11ª venda volta a 15%, fora dos 90 dias volta a 15%), produto próprio/grátis/já comprado recusado, idempotência do `fulfillOrder`.
- Webhook: assinatura inválida → 400; evento repetido → sem efeito; `payment_status: "unpaid"` não libera.
- E2E: fluxo de compra com Stripe mockado na fronteira (o E2E não fala com a Stripe real).

## Decisões (respondidas em 2026-11-17)

1. **Taxa da Stripe — provisória.** Durante o desenvolvimento, `sellerAmountCents = priceCents − platformFeeCents − estimateProcessingCents(priceCents)`, a mesma conta que as telas já mostram (`saleBreakdown`). O dono corrige a regra no fim do desenvolvimento; deixar um `TODO(taxa-stripe)` no ponto único do cálculo.
2. **Criar produto exige Stripe conectada.** O vendedor só cria produto com a conta Stripe **verificada** (`stripe_transfers` ativo → `stripeAccountStatus = VERIFIED`). Ao clicar em "Criar produto" sem isso, aparece uma mensagem dizendo que só poderá criar depois de conectar, com o botão para conectar. A regra vale no servidor também (action de criar produto recusa), não só no botão. Consequência: **a Fase 2 (Connect) vem antes da Fase 1** — ver "Ordem de execução". Isso substitui o princípio "publicar não exige dado bancário" do CLAUDE.md, que precisa ser atualizado.
   - Produtos já existentes de vendedor sem Stripe verificada: a compra também é recusada no `createCheckout` (nunca cobrar sem ter para quem repassar).
3. **Pix — no fim do projeto.** Por enquanto só cartão: desligar o Pix em *Settings → Payment methods* do Dashboard (sem `payment_method_types` no código). Os handlers assíncronos do webhook ficam mesmo assim — são obrigatórios e custam pouco.

## Descobertas na implementação (2026-11-17)

- **Brasil exige `card_payments`.** Conta só `recipient` é recusada (`capability_not_available_without_other_capability`): o `stripe_transfers` exige `configuration.merchant.capabilities.card_payments`. A conta do vendedor leva as duas configurações; as cobranças continuam sendo da plataforma (separate charges and transfers), o que muda é só o cadastro pedir dados de merchant.
- **Precisa de sandbox.** No modo de teste compartilhado ("test mode") a Stripe não cria Account Link para essa conta: "Please switch to an account created in a sandbox to test." Testar com a chave `sk_test_` de uma **sandbox** (Dashboard → seletor de conta → Sandboxes), com Connect ativado e a responsabilidade por perdas aceita nela.
- **HTTPS no retorno:** a doc diz que `return_url`/`refresh_url` precisam de HTTPS até em sandbox. Se a sandbox recusar `http://localhost:3000`, rodar `pnpm dev --experimental-https` e usar `BETTER_AUTH_URL=https://localhost:3000`.
- **Status sem webhook por enquanto:** o status é relido na Stripe na volta do cadastro e ao abrir Recebimentos enquanto não estiver verificado. O webhook de conta (eventos v2 `v2.core.account[...]`) entra junto com o webhook de pagamento, para pegar restrições que aparecem depois da verificação.

- **Sandbox funcionou** (2026-11-17): com a chave `sk_test_` do sandbox, o Connect aceitou `losses_collector: application` depois de aceitar a responsabilidade no Perfil da plataforma, e `http://localhost:3000` serve como `return_url`/`refresh_url` (HTTPS só é exigido no modo live).
- **Fase 1 implementada** (checkoutService, paymentWebhookService, `/api/webhooks/payments`, `startCheckoutAction`, `/checkout`, `/checkout/success`). Escolhas minhas:
  - O pedido é achado no webhook por `client_reference_id`/`metadata.orderId`, não só pelo id da sessão: se a gravação de `stripeCheckoutSessionId` falhar depois de a sessão existir, o pagamento ainda é liberado.
  - `StripeEvent` é gravado antes de processar e apagado se o processamento falhar, para a Stripe reenviar.
  - A sessão de pagamento dura 30 min (mínimo da Stripe); depois vira `CANCELED` pelo evento `checkout.session.expired`.
  - Comprar exige `STRIPE_SECRET_KEY` **e** `STRIPE_WEBHOOK_SECRET` (`paymentsEnabled`): sem o segredo o pagamento passaria e nunca seria liberado.
  - Produto grátis não passa por este checkout (recusa `FREE`); o fluxo de grátis fica para o carrinho/download.
  - Comprador que paga duas vezes o mesmo produto em abas diferentes: o 2º pagamento fica sem acesso (índice único parcial) e precisa de reembolso manual até a Fase 4.
- **Falta para a compra de ponta a ponta:** a página pública `/products/[slug]` ainda mostra produtos de exemplo (não lê o banco) e não existe "Meus pedidos"/download. Ver `docs/superpowers/specs/2026-11-16-compra-download-design.md`. Por enquanto compra-se pela URL `/checkout?produto=<slug do produto real>`.

## Ordem de execução

0 → **2 (Connect + bloqueio de criar produto)** → 1 (compra simulada) → 3 (repasse) → 4 (reembolso/disputa).

Para simular uma compra: entrar como vendedor de teste, conectar a Stripe com os dados de teste do onboarding hospedado, criar e publicar um produto, entrar com outra conta e comprar com `4242 4242 4242 4242`.
