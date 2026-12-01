# Amplifica

## Visão geral

Marketplace multi-produtor brasileiro de presets, IRs e tone match para pedaleira. O MVP lança só com guitarra, mas o banco é multi-instrumento desde o dia 1 (baixo e violão já estão planejados). Produtores são sempre pessoa física ou CNPJ (tipo de conta escolhido no onboarding do Stripe, não no cadastro) vendendo criação técnica própria (nunca cover, cifra ou letra de música de terceiro). O produto é 100% digital: sem estoque, sem frete, sem agenda.

O que o Amplifica otimiza: confiança na compra (preview de áudio antes de pagar) e simplicidade para o produtor (para publicar, inclusive produto grátis, precisa estar conectado com a Stripe; o cadastro e os dados de recebimento ficam todos na Stripe). Prefira simplicidade a abstração — este é um projeto solo, desenvolvido em ritmo de fim de semana.

Terminologia: quem vende presets é sempre **produtor** (nunca "vendedor") em toda interface, texto e documentação voltada ao usuário. No código, nomes existentes como `seller` continuam.

## Stack

- Next.js (App Router) + TypeScript + Tailwind
- Zustand (estado global no client)
- Prisma + Neon (Postgres, com connection pooling)
- Better Auth (credenciais + verificação por código)
- Zod (validação em toda fronteira de entrada)
- Stripe Connect (split de pagamento, KYC hospedado)
- Cloudflare R2 (prévia de áudio e arquivos de produto)
- Cloudinary (imagens públicas: foto e capa do produtor, capa do produto)
- Biome (lint + format, um binário só)
- Vitest + React Testing Library (unitário/integração) + Playwright (E2E)
- pnpm (gerenciador de pacotes)
- Deploy: Vercel

Fora do escopo deste projeto: NestJS, Redis, filas, microsserviços. Não sugerir essas ferramentas a menos que uma dor real de escala apareça.

## Arquitetura
@amplifica\.claude\rules\architecture.md

## Interfaces / UI
 
  - **SEMPRE** use a skill `frontend-design` ao criar/desenhar interfaces (páginas, telas, componentes visuais novos).

## Componentes

  - Prefira componentes do **shadcn/ui**. Antes de criar um novo, verifique via Context7 se já existe um shadcn equivalente; se existir,
instale-o.
  - Extraia componentes/funções reutilizáveis para evitar duplicação.
 

 

## Retorno de Server Action

Todas seguem o mesmo formato:

```ts
type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: string };
```

##  MCP

- **SEMPRE** use Context7 MCP para buscas de documentação de bibliotecas/frameworks/SDKs.

## Comandos

```bash
pnpm dev              # servidor local
pnpm build            # build de produção
pnpm test             # Vitest
pnpm test:e2e         # Playwright (funcional, contra pnpm dev)
pnpm test:perf        # Playwright de performance (contra build de produção)
pnpm perf:lighthouse  # Lighthouse CI
pnpm perf             # test:perf + perf:lighthouse
pnpm lint             # Biome
pnpm db:migrate       # prisma migrate dev
pnpm db:seed          # popular banco local
```

## Validação

- Um hook de `Stop` (`.claude/hooks/verify.mjs`) já roda `pnpm lint`, `pnpm exec tsc --noEmit` e `pnpm test` automaticamente antes de qualquer tarefa terminar — se algo falhar, a tarefa não termina até corrigir.
- Em mudança que toca **UI, navegação, banco ou auth**, rode também o agente `test-engineer` (escreve/roda testes e mede performance) e, se for uma mudança de performance, `pnpm perf` — compara contra `e2e/perf/baseline.json` e falha se estourar os budgets em `e2e/perf/budgets.ts`.
- `pnpm perf` exige a branch Neon de teste configurada em `.env.e2e` (ver `.env.e2e.example`).

## Commits

Quando eu pedir para te mandar os commits, entregue neste formato:

1. **Título do commit** e **descrição** em **português**, logo abaixo (para eu ler e entender).
2. Em seguida, o(s) comando(s) `git commit` prontos para eu colar no terminal, **todo em inglês** (título e descrição), dentro de um bloco de código.

Exemplo:

```
Título: Adiciona página de segurança da conta
Descrição: Cria a tela de troca de senha e o status da conta Google.
```

```bash
git commit -m "feat(account): add security page" -m "Add password change form and Google account status."
```

## Nunca fazer

- Nunca editar uma migration já aplicada — sempre criar uma nova
- Nunca guardar dado bancário/documento de vendedor no banco próprio — isso é só `stripeAccountId`, o resto é do Stripe
- Nunca usar `Float`/`Decimal` para valor monetário
- Nunca criar coluna `Json` sem um schema Zod validando o formato
- Nunca alterar as regras de negócio (comissão, prazo de reembolso, retenção) sem confirmar — ver `.claude/rules/regras-de-negocio.md`

