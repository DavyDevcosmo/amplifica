```markdown
# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

Só web: site responsivo, usado no computador e no celular pelo navegador. Sem app nativo.

## Users

**Comprador.** Músico brasileiro que tem uma pedaleira ou plugin (guitarra, violão ou baixo) e quer um timbre pronto, sem passar horas ajustando. Procura pela pedaleira dele, ouve a prévia grátis e, depois de comprar, baixa na hora.

**Produtor.** Músico que cria timbres e quer vendê-los sem montar site próprio e sem depender só da própria audiência para ser encontrado.

## Product Purpose

O Amplifica é um marketplace brasileiro de timbres digitais para guitarra, violão e baixo: presets de pedaleira e plugin, IRs, captures e packs.

Para o comprador, resolve achar um timbre que funcione no equipamento que ele já tem, ouvir antes de pagar e receber o arquivo na hora. Para o produtor, resolve vender sem custo fixo e ser encontrado por quem ainda não o conhece. A plataforma cuida de pagamento, entrega, reembolso e aviso de nova versão a quem já comprou.

Sucesso: compradores encontram e compram timbres compatíveis com o equipamento deles; produtores vendem para além da própria audiência.

## Positioning

Hoje quem vende preset tem dois caminhos: site próprio (paga antes de saber se vai vender) ou plataforma de infoproduto (só vende para quem ele mesmo consegue atrair). O Amplifica reúne vários produtores numa vitrine só de timbre, navegável por instrumento, pedaleira, gênero, tipo e produtor, com prévia em áudio grátis antes da compra. O produtor publica sem custo e paga comissão só quando vende.

## Operating Context

### Comprador
- Navega sem login; busca e filtra por instrumento, pedaleira, gênero, tipo e nome do produtor.
- Ouve a prévia em áudio (grátis e pública).
- Guarda no carrinho (só para comprar depois) ou clica em "Comprar", que vai direto ao checkout.
- Sem login, o carrinho aparece vazio e "adicionar ao carrinho" leva ao login.
- Baixa em "Minhas compras"; pede reembolso; avalia o produto.

### Produtor
- Vira produtor; tem página pública própria com link para divulgar onde quiser.
- Publica e edita produtos, sempre sujeitos a análise.
- Acompanha painel privado com vendas, reembolsos, saldo, liberações, carteira e extrato.
- Conecta a Stripe antes de publicar, inclusive produto gratuito.

### Ciclo de publicação

| Estado | Significado |
|---|---|
| Rascunho | Ainda não enviado |
| Em análise | Aguardando revisão |
| Aprovado / publicado | No ar |
| Precisa de ajuste | Recusado com motivo; o produtor corrige e reenvia |
| Rejeitado | Recusa definitiva (ex.: violação de autoria); não pode reenviar |

- Edição de produto aprovado volta para análise; a versão atual continua no ar enquanto isso.
- Quem já comprou não paga de novo, recebe aviso de nova versão e baixa a mais recente.
- Versões anteriores continuam disponíveis para quem comprou (compatibilidade de firmware).
- Mudança de preço não afeta quem já comprou.
- Produto com compras não pode ser excluído, só despublicado.

## Capabilities and Constraints

### Escopo do lançamento
- **Instrumentos:** guitarra, violão e baixo. Instrumento é obrigatório em todo produto.
- **Tipos de produto:**
  - **Preset:** para pedaleira ou plugin.
  - **IR:** resposta de caixa e microfone, em `.wav`.
  - **Capture:** profile de amplificador real (Kemper, ToneX, NAM).
  - **Pack:** combinação de tipos (ex.: presets + IRs + guia em PDF).
- **Entrega:** sempre por download de arquivo.
- **Pagamento:** cartão, via Stripe.

### Receita e preço
- A plataforma ganha só com comissão: **9,9% por venda**. Sem mensalidade nem taxa de cadastro.
- A taxa de processamento da Stripe é cobrada à parte e **precisa aparecer para o produtor**.
- O produtor define o preço. Mínimo **R$ 10**. O produto pode ser gratuito por escolha explícita do produtor.
- Produto gratuito exige login para baixar, não gera comissão e não entra em "mais vendidos".
- Comissão, preço mínimo e prazos vêm de **uma única configuração**, usada pelo checkout, pelo formulário e pelas páginas.

### Compra e entrega
- Comprar de novo um produto que a pessoa já tem é bloqueado, com aviso.
- Download vitalício e ilimitado enquanto a compra estiver ativa.
- Arquivos de produto nunca ficam públicos; o download só é liberado depois de conferir a compra.

### Reembolso
- Prazo de 7 dias após a compra, sem precisar de motivo. O motivo é pedido e registrado, mas não bloqueia.
- Self-service e automático, sem aprovação de admin.
- O reembolso revoga o acesso ao download.
- O valor sai do saldo retido do produtor daquela venda, não da comissão da plataforma.

### Repasse ao produtor
- Cada venda fica **"liberando" por 30 dias** e depois passa para **"disponível"**.
- Publicar (inclusive produto gratuito) e sacar exigem conta Stripe Connect verificada.
- O produtor escolhe PF ou CNPJ no onboarding da Stripe; a escolha é definitiva depois de verificada.

### Programa Fundador (pré-lançamento)
Produtores que publicarem até a data limite ganham:
- selo de Fundador no perfil;
- prioridade de destaque na home (não influencia a busca);
- 0% de comissão da plataforma nas 10 primeiras vendas, válido até 90 dias após o lançamento.

A taxa de processamento da Stripe se aplica normalmente.

### Terminologia
Timbre, preset, IR, capture, pack, pedaleira, plugin, produtor, comprador, prévia, Minhas compras, carteira, extrato, liberando, disponível, Fundador. Os estados de publicação seguem a tabela acima.

### Decisões em aberto
- Data de lançamento e data limite do Programa Fundador.
- Pack como tipo próprio (recomendado pelo usuário, não confirmado).
- Regra de saldo negativo para chargeback/contestação depois da liberação do saldo.
- Prazo da análise de produtos.

## Brand Commitments

- Nome: **Amplifica**.
- Produto brasileiro; interface e comunicação em português do Brasil, preços em reais (R$).
- "Fundador" é nome e selo oficial do programa de pré-lançamento.
- Nenhum logo, paleta, tipografia ou tom de voz foi definido ainda.

## Evidence on Hand

Nenhuma ainda. O repositório está vazio. Não existem produtores cadastrados, produtos, prévias em áudio, avaliações, depoimentos, números de vendas, logo ou imagens. Trabalho futuro não deve inventar produtores, nomes de presets, avaliações, contagens de vendas ou depoimentos; use espaços reservados claramente marcados até haver conteúdo real.

## Product Principles

1. **O equipamento do comprador vem primeiro.** Instrumento e pedaleira/plugin são o caminho principal de descoberta; compatibilidade nunca pode ficar ambígua.
2. **Ouvir antes de pagar.** A prévia em áudio é pública, grátis e central na decisão de compra.
3. **Dinheiro transparente para o produtor.** Comissão, taxa da Stripe, saldo liberando e disponível ficam sempre visíveis e consistentes com a configuração única.
4. **Comprou, é seu.** Download vitalício, versões anteriores preservadas, atualização sem novo pagamento, reembolso sem burocracia dentro do prazo.
5. **Vitrine coletiva, identidade individual.** Todo produtor ganha descoberta pela vitrine e uma página própria para divulgar.

```
