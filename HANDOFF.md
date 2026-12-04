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
- Valores clássicos divididos por 100: início 25.000; Largada 2.000; prisão 500; imposto 2.000.
- Leilão ao recusar a compra; construções ilimitadas; hipoteca de 50% + 10% de juros; Parada Livre sem efeito; negociação só no próprio turno.
- Hora Extra: proposta a qualquer momento, só começa com aceite unânime dos jogadores vivos (bots sempre aceitam). Prejuízos em dobro por 10 rodadas; depois disso vence o maior patrimônio. Tudo configurável no menu da sala.
- Chat de texto e de voz (PeerJS, malha de áudio, sem TURN), na Fase 3.
- Deploy no GitHub Pages: o build usa `BASE_PATH=/dono-da-rua/`. O repositório ainda não foi criado no GitHub.
- TypeScript 7 (compilador nativo). O `game-core` exporta o código-fonte direto, sem build próprio.

### Próximo passo (Fase 2)
1. Gerar a lista das 40 casas do Dono da Rua (nomes, preços, aluguéis, grupos), na escala de valores acima, para revisão.
2. Gerar 16 cartas de Sorte e 16 de Revés, originais, para revisão.
3. Só depois da aprovação: tipos do estado, dados com semente e `applyAction`, com testes por regra.
