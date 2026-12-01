# Agendar o cron de limpeza Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Vercel passa a chamar todo dia a rota de limpeza que já existe. Ela remove cadastros abandonados e registros antigos de tentativas de login.

**Architecture:** Só configuração. Entra em `vercel.json` um `crons` apontando para `/api/cron/cleanupUnverifiedUsers`. Quando a variável `CRON_SECRET` existe no projeto, a Vercel manda sozinha o header `Authorization: Bearer <CRON_SECRET>`, que a rota já confere. Um teste impede que o caminho e a rota se desencontrem.

**Tech Stack:** Vercel Cron Jobs, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-01-auditoria-funcoes-quebradas.md` (item 8). Antes de implementar, confirmar o formato de `crons` e o envio do `CRON_SECRET` na documentação da Vercel via Context7.

## Global Constraints
- Agenda diária, porque o plano Hobby só aceita uma execução por dia: `"0 6 * * *"`, que é 06:00 UTC (03:00 em Brasília).
- Não ler nem imprimir o valor do `CRON_SECRET`.
- Não commitar sem o usuário pedir.

## Review Focus
1. Sem `CRON_SECRET` configurado na Vercel, a rota responde 401 todo dia e nada é limpo. Avisar o usuário para criar a variável.
2. Se a rota mudar de nome e o `vercel.json` não acompanhar, o teste da Task 1 falha.

---

### Task 1: `crons` no `vercel.json` com teste de consistência

**Files:**
- Modify: `vercel.json`
- Create: `src/app/api/cron/vercelCrons.test.ts`

- [ ] **Step 1: Escrever o teste que falha.** O teste lê o `vercel.json` com `fs` e verifica:
  - `crons` contém `{ path: '/api/cron/cleanupUnverifiedUsers', schedule: '0 6 * * *' }`;
  - cada `path` de `crons` tem um `src/app<path>/route.ts` existente.
- [ ] **Step 2: Rodar** `pnpm test src/app/api/cron/vercelCrons.test.ts`. Esperado: FAIL, porque `crons` não existe.
- [ ] **Step 3: Implementar.** Acrescentar ao `vercel.json`:
  `"crons": [{ "path": "/api/cron/cleanupUnverifiedUsers", "schedule": "0 6 * * *" }]`.
  Corrigir o comentário da rota se ele disser algo diferente.
- [ ] **Step 4: Rodar o teste de novo.** Esperado: PASS.
- [ ] **Step 5: Commit** (se pedido): `chore(cron): schedule the daily cleanup on Vercel`

### Fechamento
- [ ] Rodar `pnpm lint && pnpm test`. Esperado: verde.
- [ ] Avisar o usuário para conferir se `CRON_SECRET` existe nas variáveis do projeto na Vercel (Production).
