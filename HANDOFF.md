# HANDOFF

## Sessão 1 — 2026-12-03 — Fase 1 (estrutura do monorepo): concluída

### O que foi feito
- pnpm 12.26.0 instalado globalmente (Node v26.13.0).
- `REGRAS.md` preenchido com as decisões abaixo, mais as novas seções 14 (Hora Extra) e 15 (Comunicação).
- `CLAUDE.md`: nome, moeda e linha de arquitetura do chat.
- Monorepo pnpm:
  - raiz: `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json` (strict), `.gitignore`, `.gitattributes`, `.editorconfig` e `README.md`
  - `packages/game-core`: TypeScript puro, sem DOM. Exporta só o nome do jogo e a moeda, com um teste de fumaça (Vitest).
  - `apps/web`: Vite 8 + React 19 + Tailwind 4. Tela inicial mobile first com "Criar sala" e "Entrar na sala" desativados.
- `.claude/launch.json`: servidor de desenvolvimento `web` na porta 5173.
- Verificado: `pnpm typecheck`, `pnpm test` e `pnpm build` passam. A tela abre sem erros no console, no celular (375px) e no computador.

### Decisões
- Nome **Dono da Rua**, moeda **Dóla** (D$). Tema: cidade grande e bem-humorada; as estações são linhas de metrô.
- Valores clássicos divididos por 100: Largada 2.000; prisão 500; imposto 2.000. O dinheiro inicial mudou na sessão 2 (ver abaixo).
- Leilão ao recusar a compra; construções ilimitadas; hipoteca de 50% + 10% de juros; Parada Livre sem efeito; negociação só no próprio turno.
- Hora Extra: proposta a qualquer momento, só começa com aceite unânime dos jogadores vivos (bots sempre aceitam). Prejuízos em dobro por 10 rodadas; depois disso vence o maior patrimônio. Tudo configurável no menu da sala.
- Chat de texto e de voz (PeerJS, malha de áudio, sem TURN), na Fase 3.
- Deploy no GitHub Pages: o build usa `BASE_PATH=/dono-da-rua/`. O repositório ainda não foi criado no GitHub.
- TypeScript 7 (compilador nativo). O `game-core` exporta o código-fonte direto, sem build próprio.

## Sessão 2 — 2026-12-03 — Fase 2: conteúdo do tabuleiro aprovado

### O que foi feito
- Anexo A do `REGRAS.md`: as 40 casas, com 22 propriedades em 8 grupos, 4 estações de metrô, 2 companhias e 2 impostos.
- Anexo B: 16 cartas de Sorte e 16 de Revés, com texto e efeito.
- Seção 16 do `REGRAS.md`: ideias para modos de jogo futuros.

### Decisões
- Casas, nomes e cartas aprovados como estão.
- Impostos: o Imposto de Renda custa 2.000 e a Taxa de Luxo, 1.000.
- Dinheiro inicial: 15.000 por padrão, ajustável pelo anfitrião na criação da sala.
- Ideia para depois: no jogo físico do grupo, há 6 companhias (aluguel pelos dados) e não há estações. Isso pode virar um modo de jogo separado. Por isso, o tabuleiro e as regras de aluguel devem vir de dados configuráveis no `game-core`.

### Próximo passo (Fase 2, código)
1. No `game-core`, definir os tipos do estado e da configuração da sala (dinheiro inicial, regras da casa, Hora Extra).
2. Transformar os anexos A e B em dados (tabuleiro e baralhos), sem fixar nada no código das regras.
3. Criar dados com semente e `applyAction`, com testes para cada regra.
