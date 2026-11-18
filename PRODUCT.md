# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**Prioridade 1 — vendedores:** guitarristas experientes que criam presets, IRs e tone match próprios para pedaleira. O Amplifica não existe sem catálogo, então convencê-los a virar vendedor é o objetivo principal do produto neste momento.

**Prioridade 2 — compradores:** guitarristas de qualquer nível que querem escolher um preset e comprar.

Vendedores são pessoa física ou CNPJ (o tipo de conta é escolhido no onboarding do Stripe, não no cadastro). Qualquer pessoa cadastrada pode vender.

## Product Purpose

Marketplace brasileiro onde guitarristas compram presets, IRs e tone match para pedaleira, e onde quem se cadastra também pode vender a própria criação técnica. Produto 100% digital: sem estoque, sem frete, sem agenda.

Sucesso agora: guitarristas experientes publicando produtos. Depois: compradores encontrando e comprando com confiança.

## Positioning

- Confiança na compra: preview de áudio antes de pagar.
- Simplicidade para o vendedor: mesmo sendo grátis, publicar exige conectar com a Stripe. O botão de criar produto já barra quem não estiver conectado.
- Só criação técnica própria (nunca cover, cifra ou letra de terceiros).

## Operating Context

Lançamento em fases (confirmado pelo dono do produto):

1. **Pré-lançamento:** antes de abrir ao público final, conversar com alguns guitarristas e rodar anúncios para atrair vendedores e montar o catálogo.
2. **Lançamento ao usuário final:** com a plataforma já com produtos, abrir para comprar ou virar vendedor.

O MVP lança só com guitarra; o banco já é multi-instrumento (baixo e violão planejados). Idiomas: pt-BR e en.

## Capabilities and Constraints

- Regras do vendedor: comissão de 15%, retenção de 30 dias, reembolso em 7 dias, isenção Fundador (10 vendas em 90 dias), preço mínimo R$ 10 (ver `.claude/rules/regras-de-negocio.md`; não alterar sem confirmar).
- Pagamentos via Stripe Connect; arquivos no Cloudflare R2.
- Fluxo do produto: rascunho, análise, publicado ou recusado; aprovação ainda manual.
- Pendente (fora do escopo atual): Stripe Connect no onboarding, fila de aprovação do admin, vitrines públicas lendo produtos reais.
- Indefinido: marca dos anúncios e da página de captação do pré-lançamento (não existe ainda).

## Brand Commitments

Direção visual já adotada: "Marinho" (azul), telas v4 do canvas de design como referência. Nada além disso foi tornado obrigatório nesta rodada.

## Evidence on Hand

- Área do vendedor (`/seller`) implementada e testada.
- Textos de landing existentes no código.
- **Ausentes, não inventar:** depoimentos, vendedores reais, números de vendas, catálogo publicado.

## Product Principles

1. O vendedor vem primeiro: cada decisão de design deve reduzir o atrito de quem publica.
2. Confiança antes do pagamento: o comprador ouve antes de comprar.
3. Honestidade sobre o estágio: sem prova social inventada enquanto não há catálogo.
4. Publicar é simples; receber exige o passo extra, e isso é dito com clareza.
5. Linguagem de guitarrista, direta, em português do Brasil.

## Accessibility & Inclusion

Nenhum requisito específico foi confirmado. Padrão assumido para a interface: contraste adequado, foco visível e layout responsivo (celular ao desktop).
