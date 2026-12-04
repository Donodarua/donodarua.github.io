# Dono da Rua

Jogo de tabuleiro online de compra e venda de propriedades, para jogar entre amigos e família. Roda direto no navegador (celular ou computador), sem servidor: quem cria a sala hospeda a partida, e os outros entram com o código da sala.

As regras estão em [REGRAS.md](REGRAS.md). As instruções do projeto estão em [CLAUDE.md](CLAUDE.md), e o andamento em [HANDOFF.md](HANDOFF.md).

## Como rodar

Requer Node.js e pnpm (`npm install -g pnpm`).

```sh
pnpm install
pnpm dev        # abre o jogo em modo de desenvolvimento
pnpm test       # roda os testes
pnpm typecheck  # checa os tipos
pnpm build      # gera a versão final em apps/web/dist
```

## Estrutura

- `apps/web`: interface (Vite + React + Tailwind, PWA).
- `packages/game-core`: motor de regras e bot (TypeScript puro, sem DOM e sem rede).
