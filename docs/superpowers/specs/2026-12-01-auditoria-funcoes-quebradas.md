# Auditoria: funções que parecem prontas mas não funcionam (2026-12-01)

Fonte: auditoria por agente (código + Playwright contra o servidor em :3000, só leitura).
Testes que provam os defeitos: `e2e/audit/*.spec.ts` (hoje falham; passam quando o defeito some).
Referência de produto: `PRODUCT.md`.

| # | Função | Caso | Estrago | Plano |
|---|---|---|---|---|
| 1 | "Adicionar ao carrinho" só muda o botão (`BuyPanel.tsx:32`); `cartStore.toggle`/`clear` sem chamador | fingida + desligada | perde venda | carrinho-e-retorno-do-login |
| 2 | "Criar conta" a partir do login e o CTA do /sell perdem o `callbackUrl` | quebrada | perde venda | carrinho-e-retorno-do-login |
| 3 | "Baixar grátis" leva ao checkout, que recusa `FREE` | quebrada | perde download | download-gratis |
| 4 | "Você recebe um e-mail quando a análise termina": nenhum e-mail sai | fingida | confiança | email-analise |
| 5 | "Firmware: Informado pelo produtor" sem campo; o formulário também não tem pedaleira (`compatibility` sempre vazio) | fingida | confiança | pedaleira-e-firmware |
| 6 | Breadcrumb com marca vazia e sempre "Presets" | cosmético | — | pedaleira-e-firmware (depende da pedaleira) |
| 7 | Painel do produtor sem link para a própria página `/stores/<slug>` | desligada | perde venda | link-pagina-publica |
| 8 | Cron de limpeza sem `crons` no `vercel.json` | desligada | operacional | cron-limpeza |
| 9 | Card de exemplo no /sell leva a 404 | quebrada | cosmético | card-demo-sell |
| 10 | "[Foto]" no lugar da foto do produtor + "6 PACKS · " pendurado | fingida | cosmético | foto-produtor-produto |
| 11 | Rodapé com links para páginas inexistentes e redes genéricas | quebrada | cosmético | rodape-links |

## Regras do PRODUCT.md citadas
- "Guarda no carrinho (só para comprar depois) ou clica em 'Comprar', que vai direto ao checkout."
- "Sem login, o carrinho aparece vazio e 'adicionar ao carrinho' leva ao login."
- "Produto gratuito exige login para baixar, não gera comissão e não entra em 'mais vendidos'."
- "O equipamento do comprador vem primeiro… compatibilidade nunca pode ficar ambígua."
- "Vira produtor; tem página pública própria com link para divulgar onde quiser."
- "Nenhuma evidência… não inventar" (rodapé: não criar texto legal nem perfis de rede falsos).
