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

## Sessão 3 — 2026-12-03 — Fase 2: motor de regras concluído

### O que foi feito
- `packages/game-core/src`:
  - `types.ts`: estado, ações, eventos e erros (tudo serializável em JSON)
  - `config.ts`: padrões e `createConfig` com validação
  - `rng.ts`: gerador com semente (mulberry32), cujo estado fica dentro do `GameState`
  - `data/`: tabuleiro e cartas dos anexos A e B, como dados (`Ruleset`)
  - `setup.ts`: `createGame`
  - `engine.ts`: `applyAction(state, action)`, que devolve `{ ok, state, events }` ou `{ ok: false, error }`
  - regras: `turn.ts` (dados, prisão, fim de turno, limites de rodada), `movement.ts` (casas, aluguel, cartas), `property.ts` (compra, leilão, construção, hipoteca), `debt.ts` (dívidas e falência), `trade.ts` (negociação), `overtime.ts` (Hora Extra)
  - `getPhase(state)` diz o que o jogo está esperando: dívida, leilão, negociação, compra, rolar ou encerrar.
- 98 testes em 9 arquivos, cobrindo cada regra. `pnpm typecheck`, `pnpm test` e `pnpm build` passam.
- `REGRAS.md`, seção 17: detalhes que o motor precisou decidir. Confirmados pelo usuário.

### Decisões técnicas
- O motor não altera o estado recebido: clona, aplica e devolve um novo.
- Os erros têm `code` em inglês e `message` em português, para a interface mostrar.
- Dados fixos só em testes, por `applyAction(state, action, { dice })`. O anfitrião nunca passa essa opção.
- Pagamento sem dinheiro vira dívida (`state.debts`) e trava o jogo até o devedor pagar ou falir. Isso vale também para quem não está na vez, como na carta de aniversário.
- Fila de leilões (`auctionQueue`): usada quando alguém recusa a compra e na falência para o banco.

## Sessão 4 — 2026-12-03 — Fase 3: conexão P2P, salas e chat concluídos

### O que foi feito
- `apps/web/src/profile`:
  - perfil do jogador: apelido, foto (recortada para 128 px WebP) ou avatar, título, fonte e cor do nome, peão e cor;
  - catálogo com raridade (comum, raro, épico, lendário) e `unlockedBy` para as conquistas da Fase 4;
  - validação do perfil feita pelo anfitrião.
- `apps/web/src/net`:
  - protocolo de mensagens;
  - código de sala com 6 caracteres;
  - `Transport` abstrato: em memória para os testes, PeerJS para a rede real;
  - `HostSession` e `GuestSession`:
    - sala de espera, limite de 6 jogadores;
    - reconexão pelo token salvo no navegador;
    - o `playerId` de cada ação é sempre o da conexão;
    - heartbeat a cada 3 s; o convidado mostra "anfitrião desconectado" após 10 s sem ping;
    - chat com histórico de 100 mensagens;
    - estado salvo no localStorage, para o anfitrião retomar a sala depois de recarregar.
  - `voice.ts`: malha de áudio (quem tem o id menor liga).
- Telas:
  - Início, Meu perfil, Sala de espera (com o menu Configurar partida) e Partida de teste;
  - painel de chat;
  - controles de voz;
  - aviso do wake lock.
- Testes: 98 no `game-core` e 25 no web.
- Verificado no navegador interno, com o broker real da PeerJS e duas origens (`localhost` e `guest.localhost`):
  - entrar na sala, conflito de cor resolvido e início da partida;
  - leilão entre as abas;
  - chat nos dois sentidos;
  - recarregar as duas abas e a partida continuar;
  - fechar o anfitrião mostra o aviso no convidado, e reabrir reconecta.

### Decisões
- A configuração padrão de ICE do PeerJS já traz STUN do Google e TURN gratuito da própria PeerJS. Ficou assim, sem custo.
- Para testar anfitrião e convidado na mesma máquina, use `http://guest.localhost:5173` na aba do convidado: é outra origem, com outro localStorage.
- Raridade dos itens do perfil: os itens mais premium são liberados pelas conquistas mais difíceis.
- O estado inteiro da partida vai a todos a cada ação (poucos KB).
- NoSleep.js ficou de fora: há um aviso quando o wake lock não é suportado.

### Publicação
- Repositório público: https://github.com/donodarua/donodarua.github.io (organização gratuita `donodarua`)
- Site: https://donodarua.github.io/ — o repositório `<dono>.github.io` é servido na raiz, então o build usa `BASE_PATH=/`.
- `.github/workflows/deploy.yml` publica a cada push na `main`, depois de typecheck, testes e build.
- O GitHub CLI está instalado nesta máquina e logado na conta.

### Pendente
- Testar a voz entre dois aparelhos reais (celular e computador), em redes diferentes.

### Próximo passo
Fase 4: interface mobile first. Inclui:
- tabuleiro, cartas, negociação e leilão de verdade, no lugar da tela de teste;
- conquistas: cerca de 20, funções puras no `game-core`, com os 4 níveis de raridade;
- estatísticas;
- reações rápidas;
- molduras do avatar e frase de vitória;
- exportar e importar o perfil por código.

Na Fase 5 (bot), incluir o bot substituto (`REGRAS.md` 12.1): quem cair e não voltar em 60 s passa a ser jogado por um bot médio, e retoma o controle quando reconectar. Até lá, o jogo só espera a pessoa voltar.

Ideia para depois: um servidor para guardar perfis e estatísticas na nuvem. Por enquanto, tudo fica no localStorage do navegador.
