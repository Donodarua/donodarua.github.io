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
- ~~Testar a voz entre dois aparelhos reais~~: testado pelo usuário, funcionou.

## Sessão 5 — 2026-12-04 — Fase 4A: o jogo jogável

A Fase 4 foi dividida: **4A** (o jogo de verdade, esta sessão) e **4B** (extras do perfil).

### O que foi feito
- **Tabuleiro** (`components/board/Board.tsx`):
  - quadrado 11×11 em CSS grid, com as 40 casas na borda e tamanhos em `cqw`, para acompanhar a largura;
  - zoom por pinça, dois toques e botões +/−; arrasto quando ampliado;
  - tocar numa casa abre a ficha (`SpaceSheet`).
  - `game/board-style.ts` guarda as posições no grid, as cores dos grupos, os nomes curtos e os ícones.
- **Animações:**
  - `game/animation.ts` (função pura, testada) transforma os eventos de cada ação em passos: dados, peão casa por casa, carta, +/− dinheiro e sons;
  - `hooks/useAnimatedGame.ts` toca a fila; um lote novo substitui o anterior; respeita `prefers-reduced-motion`;
  - `SessionView.logSeq` diz quantos eventos são novos.
- **Painel da vez** (centro do tabuleiro): dados, de quem é a vez e o botão principal. Os botões ficam escondidos durante a animação.
- **Barra de jogadores** no topo. Tocar num jogador mostra as propriedades dele.
- **Folhas:**
  - Minhas propriedades: construir, vender, hipotecar e desfazer. O motivo de recusa vem do próprio motor, por simulação local (`game/dry-run.ts`);
  - Leilão: abre sozinho para todos, com atalhos de lance;
  - Negociação: propor, aceitar, recusar, contrapropor e escolher as hipotecas a desfazer (`game/trade-form.ts`, testado);
  - Partida: Hora Extra, regras da sala e acontecimentos.
- Votação da Hora Extra em janela própria, faixa durante a Hora Extra e tela de fim de jogo com classificação.
- `HostSession.backToLobby()` leva todos de volta à sala depois do fim, para a revanche.
- Sons gerados com Web Audio (`game/sound.ts`), botão 🔊/🔇 no topo e preferência salva.
- Barra inferior da partida: Minhas, Negociar, Partida, Chat e Áudio (versão compacta da voz).
- Testes: 98 no `game-core` e 43 no web.
- Verificado no navegador, com duas abas no celular (375 px) e no computador:
  - tabuleiro, zoom e ficha;
  - rolagem com dados e peão andando;
  - compra recusada indo a leilão;
  - lances entre as abas;
  - negociação com contraproposta e aceite;
  - motivo de recusa ao construir.

### Não verificado no navegador (depende da sorte dos dados)
- Carta sorteada no centro, prisão, dívida, falência e tela de fim de jogo. As regras estão cobertas pelos testes do motor; as telas, só pelo typecheck.

### Observações
- No servidor de desenvolvimento, uma recarga parcial (HMR) pode deixar a conexão PeerJS antiga viva e dar "ID taken". Recarregar a página resolve. Isso não acontece no site publicado.
- Com a aba do anfitrião em segundo plano, o navegador desacelera os timers e os convidados veem "anfitrião desconectado". Já há o aviso para manter a aba visível.

### Próximo passo
Fase 4B: extras do perfil.
- conquistas: cerca de 20, funções puras no `game-core`, com os 4 níveis de raridade;
- estatísticas;
- reações rápidas;
- molduras do avatar e frase de vitória;
- exportar e importar o perfil por código.

Na Fase 5 (bot), incluir o bot substituto (`REGRAS.md` 12.1): quem cair e não voltar em 60 s passa a ser jogado por um bot médio, e retoma o controle quando reconectar. Até lá, o jogo só espera a pessoa voltar.

Ideia para depois: um servidor para guardar perfis e estatísticas na nuvem. Por enquanto, tudo fica no localStorage do navegador.

## Sessão 6 — 2026-12-04 — Ajustes da Fase 4A pedidos depois de jogar

### O que foi feito
- Visual: fonte Fredoka na interface, Barlow Condensed nas casas, casas creme com moldura verde-escura, faixa da cor do dono na borda externa, peões maiores com contorno e brilho em quem está na vez.
- Celular: o tabuleiro estica na vertical (até 1,6× a largura) para usar a altura livre (`useBoardHeight` em `Board.tsx`). O zoom agora considera largura e altura.
- Centro do tabuleiro: cidade animada (`CityScene.tsx`), com estrelas, janelas piscando, nuvens e carros, tudo em CSS e SVG. O painel da vez fica num cartão por cima.
- Dados 3D (cubos em CSS): sobem, giram e caem no valor. `DICE_MS` passou para 950 ms.
- "Encerrar a vez" passa sozinho em 3 s. Dá para desligar no próprio painel (`game/prefs.ts`, salvo por aparelho). A contagem pausa com uma folha aberta.
- "Minhas" virou "Propriedades": botões em verde quando o motor aceita a ação, em vermelho apagado quando não (o toque mostra o motivo), e um selo "grupo completo" ou "faltam N para construir".
- Celular: caixa com os 3 últimos acontecimentos ao vivo embaixo do tabuleiro (`EventFeed.tsx`). O toque abre o histórico.
- Sons: som de dados sintetizado novo. Arquivos em `apps/web/src/assets/sounds/` substituem os sons sintetizados pelo nome (ver o LEIA-ME da pasta). `music*.mp3` vira trilha de fundo, com botão 🎵 no topo (aparece só se houver música).

### Observações
- `backdrop-blur` em cima do tabuleiro fez o Chrome desenhar o tabuleiro por cima das folhas. Não usar `backdrop-filter` dentro do tabuleiro.

### Próximo passo
- Receber os arquivos de som e música do usuário e colocá-los na pasta de sons.
- Depois, a Fase 4B.

## Sessão 7 — 2026-12-04 — Fase 4B: extras do perfil concluídos

### O que foi feito
- **Conquistas e estatísticas** (`packages/game-core/src/career.ts`, funções puras e testadas):
  - 21 conquistas: 6 comuns, 6 raras, 5 épicas e 4 lendárias;
  - `observeGame(record, state, events, me)` soma as estatísticas do jogador e devolve as conquistas novas;
  - cada partida conta uma vez só, pelo novo `GameState.gameId` (o anfitrião gera um id aleatório);
  - `normalizeCareer` valida o que vem do localStorage ou de um código importado.
- **No navegador:**
  - `game/career-tracker.ts` acompanha a sala inteira (mesmo com a tela do perfil aberta) e salva em `dono-da-rua:career`;
  - aviso "Conquista desbloqueada!" no topo, com som, e o que ela libera.
- **Itens liberados:** toda conquista libera pelo menos um item da mesma raridade (títulos, peões, cores do nome, fontes e molduras). Um teste garante isso.
- **Molduras do avatar:** 10, de comum a lendária; as lendárias giram ou brilham (classes `frame-*` no `index.css`).
- **Frase de vitória:** até 60 caracteres, aparece na tela final para todos.
- **Meu perfil** ganhou abas: Visual, Conquistas, Números (estatísticas) e Levar (exportar/importar).
- **Exportar/importar** (`profile/share.ts`): código `DDR1.` + JSON comprimido (deflate) em base64url. Leva o visual, as estatísticas e as conquistas. O import pede confirmação antes de substituir.
- **Reações rápidas:** botão "Reagir" na barra da partida com 8 emojis. Passam pelo anfitrião (só durante a partida, uma a cada 0,8 s por jogador). Aparecem em balão no jogador e subindo sobre o tabuleiro.
- **Início:** resumo de conquistas e vitórias.
- Testes: 109 no `game-core` e 53 no web. Typecheck e build passam.
- Verificado no navegador (375 px, duas origens): molduras, abas do perfil, exportar num navegador e importar no outro, entrar na sala com itens desbloqueados e reações entre as abas.

### Decisões
- O anfitrião confia na lista de conquistas que cada convidado envia (`hello` e `updateProfile`): o jogo é entre amigos.
- As conquistas e estatísticas ficam por aparelho. Para levar a outro aparelho, usar o código.
- Mensagens de item bloqueado/inválido ficaram neutras: "Item ainda bloqueado (Moldura)."
- Perfis salvos antes desta fase ganham moldura "Clássica" e frase vazia automaticamente.
- Novos sons: `pop` (reação) e `achievement`. Também podem vir de arquivos na pasta de sons.

### Não verificado no navegador
- A frase de vitória na tela final e as conquistas de fim de partida (dependem de terminar uma partida). Cobertas por testes e typecheck.

### Próximo passo
Fase 5: bot (jogadas e negociação) e bot substituto para quem cair (`REGRAS.md` 12.1).

---

## Sessão 8 — 2026-12-04 — Novas regras de leilão, venda ao banco e hipoteca

Pedido depois de uma partida de teste: o leilão de casas sem dono deixava comprar barato quando os outros estavam sem dinheiro.

### O que mudou nas regras (`REGRAS.md` seções 4, 6, 10, 11, 13 e 17)
- **Recusar a compra:** quem cai numa casa sem dono e não compra paga ao banco o **aluguel base** (5% do preço, arredondado para cima). Vale para propriedades, companhias e estações. Dobra na Hora Extra.
- **Venda ao banco:** o dono vende um imóvel ao banco pelo preço de tabela; se estiver hipotecado, recebe só 25% do preço. As construções do grupo precisam ser vendidas antes. Na própria vez ou quando está devendo.
- **Leilão:** só de imóveis que já têm dono. Na sua vez, o dono abre o leilão com um lance mínimo. Os outros dão lances em rodada. No fim, o dono aceita (o comprador paga a ele) ou recusa. Sem lances, o imóvel fica com o dono. Não dá para leiloar imóvel hipotecado nem de grupo com construções.
- **Hipoteca:** continua rendendo 50%. Desfazer agora custa valor + **20%** de juros (antes 10%). Imóvel hipotecado não pode ser negociado nem leiloado.
- **Falência com o banco:** as propriedades voltam a ficar sem dono (não há mais leilão do banco).
- A regra da casa "Leilão ao recusar compra" foi removida.

### Código
- `game-core`:
  - ações novas: `sellToBank`, `startAuction` (com `minBid`) e `decideAuction`;
  - `Auction` ganhou `id`, `seller`, `minBid` e `closed`; `GameState.auctionQueue` virou `auctionsHeld`;
  - eventos novos: `soldToBank` e `biddingEnded`; `auctionEnded` agora traz `seller`;
  - helpers novos: `baseRent` e `bankSaleValue`; `liquidationValue` conta a venda ao banco;
  - a negociação perdeu toda a parte de hipoteca (`unmortgage`, `fromUnmortgage`).
- Web:
  - botão "Pagar aluguel D$ X" no lugar de "Leiloar";
  - em Minhas propriedades: "Vender ao banco" (com segundo toque para confirmar, sem `window.confirm` para não travar a aba do anfitrião) e "Leiloar" (com campo de lance mínimo);
  - a tela do leilão mostra o dono e o mínimo, e no fim dá Aceitar/Recusar ao dono;
  - a casa sem dono mostra o "Aluguel sem dono".
- Testes: 120 no `game-core` e 53 no web. Typecheck passa.
- Verificado no navegador com dois jogadores: o botão "Pagar aluguel" e a cobrança (propriedade e companhia), "Leiloar" bloqueado fora da vez, leilão com lance mínimo, lance do convidado, aceite do dono e o dinheiro indo do comprador para o dono.

### Não verificado no navegador
- Venda ao banco e recusa do lance (cobertas por testes).

### Próximo passo
Fase 5: bot (jogadas e negociação) e bot substituto para quem cair (`REGRAS.md` 12.1). O bot já precisa conhecer as regras novas: recusar compra paga aluguel, vender ao banco, leilão do dono.

## Sessão 9 — 2026-12-04 — Fase 5: bots e bot substituto

### O que foi feito
- **Bot no `game-core`** (`packages/game-core/src/bot.ts`, puro e testado):
  - `decideBotAction(state, botId, { level, mayProposeTrade, skipTrades })` devolve a próxima ação, ou `null` se o jogo não espera esse jogador. Toda escolha é conferida com `applyAction` antes de sair, com alternativas seguras; o bot nunca faz jogada inválida;
  - `waitingFor(state)` e `pendingVoters(state)` dizem por quem o jogo espera;
  - avaliação: `positionValue` dá bônus a grupo completo (×2), grupo com uma faltando (×1,3), várias estações e as duas companhias; `tradeGain` desconta parte do que o outro ganha (monopólio do adversário é ameaça);
  - **Fácil:** compra tudo que pode, lance até o preço de tabela, nunca negocia, constrói com pouca reserva;
  - **Médio:** reserva de 10% do dinheiro inicial, compra com critério (quebra a reserva para completar grupo), constrói, lance até o valor para ele, aceita trocas claramente boas (ganho ≥ 15%);
  - **Difícil:** reserva pelo pior aluguel da mesa, compra para bloquear e estações, constrói onde o aluguel mais sobe por Dóla, fica na prisão no fim do jogo, aceita trocas com ganho ≥ 5% e propõe dinheiro (1,6× o preço) pela propriedade que falta num grupo;
  - dívida: paga se dá; senão hipoteca (se bastar) ou vende ao banco os imóveis menos úteis, vende construções, e só declara falência quando nada cobre;
  - leilão: bots nunca abrem leilão nem vendem ao banco fora de dívida; um substituto que herda um leilão fechado aceita o maior lance;
  - Hora Extra: substitutos votam sim (os bots de verdade já entram votando).
- Testes: 38 novos no `game-core`, incluindo 6 partidas inteiras só de bots (até o modo curto de 80 rodadas) sem nenhuma jogada inválida ou travada.
- **No anfitrião** (`net/host-session.ts`):
  - Adicionar bot (Fácil/Médio/Difícil), trocar o nível e tirar, na sala de espera. Contam no limite de 6. Perfil com nome e peão livres (`net/bots.ts`). Ficam salvos para retomar a sala;
  - `scheduleBots()`: depois de cada ação, se o jogo espera um bot, ele age após 0,9 s + o tempo da animação da última ação. Uma proposta de troca por vez do bot; a mesma proposta não se repete por 4 rodadas;
  - **Bot substituto (`REGRAS.md` 12.1):** quem cair durante a partida tem `takeoverAt`; ao fim do prazo um bot médio joga por ele. Ao voltar (mesmo navegador), retoma na hora. Prazo no menu da sala: 30 s, 1, 2, 5 min ou nunca (padrão 1 min). Depois de recarregar o anfitrião, os convidados ganham um prazo novo.
  - Os convidados convertem `takeoverAt` para o relógio deles pela diferença medida no ping.
- **Interface:** controles de bot e do prazo na sala de espera; selo 🤖 nos bots e "🤖 bot" em quem está sendo substituído; aviso "Fulano caiu, o bot assume em 0:45" (`TakeoverBanner.tsx`).
- Testes: 158 no `game-core` e 62 no web. Typecheck passa.
- Verificado no navegador: sala com bot médio e difícil, partida começando e os dois jogando a vez sozinhos (compra, carta) e devolvendo a vez, sem erros no console.

### Não verificado no navegador
- Bot substituto e o aviso de contagem (precisa de duas origens e esperar o prazo). Coberto pelos testes com relógio falso.
- Troca proposta por um bot difícil a uma pessoa e a resposta de um bot a uma proposta (cobertas pelos testes do `game-core`).

### Decisões
- Bots não usam aleatoriedade: com o mesmo estado, a mesma decisão.
- Substituto joga como médio, como diz a regra.
- Bots nunca leiloam nem vendem ao banco por conta própria.

### Próximo passo
Fase 6: PWA, polimento e deploy. Vale jogar uma partida contra bots difíceis e ajustar os números (reserva, lances, ofertas) se ficarem fáceis ou chatos.

## Sessão 10 — 2026-12-05 — Fase 6: PWA (instalável e offline)

### O que foi feito
- **Ícone** próprio (casa creme, telhado vermelho e porta dourada no fundo roxo do app), gerado por `apps/web/scripts/make-icons.mjs` sem dependências (`node scripts/make-icons.mjs` ou `pnpm --filter @dono-da-rua/web icons`). Saem em `apps/web/public/`: `icon.svg`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` e `apple-touch-icon.png`.
- **Manifesto** `public/manifest.webmanifest` (caminhos relativos, `standalone`, tema `#17141f`) e metas do iPhone no `index.html`.
- **Service worker** gerado no build por um plugin no `vite.config.ts`, a partir de `src/pwa/sw-source.ts` (testado):
  - pré-carrega o app (JS, CSS, ícones e só as fontes latinas `.woff2`, ~1 MB); áudio e o resto entram no cache quando forem usados;
  - páginas: rede primeiro, com o `index.html` do cache se estiver offline;
  - o nome do cache muda a cada build, e o antigo é apagado.
- **Atualização:** a versão nova espera. Aparece "Nova versão disponível — Atualizar" (`src/pwa/UpdateBanner.tsx`); só recarrega com o toque, para não derrubar um anfitrião no meio da partida (a sala é retomada depois da recarga). O app procura versão nova a cada 30 min.
- **Instalar:** cartão na tela inicial (`src/pwa/InstallCard.tsx`): botão "📲 Instalar o jogo" quando o navegador oferece, e o passo a passo no iPhone/iPad Safari. Some quando já está instalado.
- O service worker só é registrado no build de produção (no dev atrapalharia o HMR).
- Polimento: barras fixas de baixo e as folhas respeitam a área segura do iPhone (`env(safe-area-inset-bottom)`).
- `.claude/launch.json`: nova configuração `web-prod` (build de produção na porta 4173, via `node`).
- Testes: 158 no `game-core` e 70 no web. Typecheck e build passam.
- Verificado no navegador (build de produção): service worker ativo, app aberto com o servidor desligado (offline), aviso de nova versão e atualização pelo botão.

### Observações
- Nesta máquina, o `pnpm.exe` foi bloqueado pelo Controle de Aplicativo do Windows. Dá para rodar as ferramentas pelo Node: `node_modules/.bin/tsc`, `node_modules/.bin/vitest` e `apps/web/node_modules/.bin/vite` (no Git Bash).
- O servidor de preview do Vite manda `Vary: Origin`; o service worker usa `ignoreVary` para achar os arquivos no cache.

### Não verificado
- O botão de instalar e o cartão do iPhone (o navegador interno não oferece instalação). Cobertos por teste; conferir no celular depois do deploy.

### Próximo passo
- Publicado em 2026-12-05 (service worker ativo em https://donodarua.github.io/). Falta instalar no celular para conferir o botão e o ícone.
- Depois: jogar contra bots difíceis e ajustar os números se ficarem fáceis ou chatos.

## Sessão 10 (cont.) — 2026-12-05 — Cores nos acontecimentos

Pedido do usuário: os acontecimentos passam rápido e ficava difícil entender o que houve.
- `game/text.ts`: `describeEventParts` devolve o texto em partes, algumas com tom `gain` (verde) ou `loss` (vermelho). `describeEvent` continua dando o texto puro.
  - Pagamento: "Fulano pagou D$ X" em vermelho e quem recebe em verde; dinheiro recebido e passar pela Largada em verde; prisão, dívida e falência em vermelho; "Sorte:" verde e "Revés:" vermelho.
  - Os emojis saíram dos acontecimentos, a pedido do usuário.
  - `received` agora diz o motivo (pela carta, da hipoteca, pela venda ao banco...).
- `components/game/EventText.tsx` pinta as partes. Nas listas (coluna do computador e histórico), as linhas de dinheiro ganham uma faixa verde ou vermelha à esquerda (`eventRowClass`).
- Na caixa do celular, as linhas antigas ficam apagadas por opacidade, para manter as cores.
- `.claude/launch.json`: o servidor `web` agora roda pelo Node (o `pnpm.exe` está bloqueado nesta máquina).
- Testes: 75 no web. Verificado no navegador com dois bots, no computador e no celular.

## Sessão 10 (cont.) — 2026-12-05 — Novas regras da prisão

Pedido do usuário (`REGRAS.md` seções 2, 7, 17 e Anexo A):
- Cair na casa da Prisão (dados ou carta) leva para a prisão. Não existe mais "Só Visitando"; a casa se chama só "Prisão". Com dupla, vai preso e não joga de novo.
- Sair: carta de saída livre a qualquer momento da vez, dados iguais em qualquer tentativa, ou fiança só depois de 2 rodadas presas (`JAIL_TURNS_BEFORE_FINE = 2`, a partir da 3ª tentativa). Na 3ª tentativa sem dupla, paga e sai, como antes.
- Motor: `payJailFine` recusa com `FINE_NOT_YET` antes disso; `resolveLanding` manda para a prisão na casa `jail`. O bot só tenta pagar quando pode.
- Tela: "Você está na prisão (tentativa N de 3)", botão "Tentar dados iguais", "Usar carta" e o aviso "Fiança liberada daqui a N rodadas" até liberar o botão da fiança.
- Testes: 161 no `game-core` e 75 no web. Tela verificada no navegador nas tentativas 1 e 3.
- Interpretação adotada (a confirmar com o usuário se quiser outra): "depois de 2 rodadas" = a partir da 3ª vez na prisão.

## Sessão 11 — 2026-12-05 — iPhone sem entrar, companhias e acordo de dívida

Três pedidos do usuário, feitos e commitados um por vez.

### 1. Convidado de iPhone preso em "Entrando na sala..."
- Causa: o PeerJS 1.5 recusa mensagens JSON de 16.300 bytes ou mais (`Message too big for JSON channel`) e descarta a mensagem. A foto de perfil (no iPhone o Safari não gera WebP e cai no JPEG, maior) fazia o `hello` ou a sala de espera passar disso. O estado da partida já começa com ~11 KB e também passaria em partidas longas.
- Reproduzido no navegador com foto de ~15 KB: com o código antigo o convidado ficou preso e o anfitrião registrou o erro; com a correção entrou e a partida começou.
- Correção: `net/chunking.ts` (testado) divide mensagens grandes em pedaços de 5.000 caracteres e junta do outro lado; `peer-transport.ts` usa isso. Anfitrião e convidado precisam estar na versão nova (o PWA avisa a atualização).
- `Room.tsx`: depois de 15 s em "Conectando", aparece uma dica (conferir o código e manter a aba do anfitrião aberta).

### 2. Companhias
- Aluguel = soma dos dados × D$ 500, com 1 ou 2 companhias (`utilityMultipliers: [500, 500]`). `REGRAS.md` A.4 e a ficha da casa atualizados.

### 3. Negociar a dívida ou leiloar (`REGRAS.md` 11.1)
- Motor:
  - `getPhase`: leilão e negociação agora vêm antes da dívida (só podem coexistir quando o devedor os usa para pagar).
  - `startAuction` aceito na fase de dívida para quem deve, mesmo fora da vez; os lances começam pelo jogador seguinte ao vendedor.
  - Nova ação `proposeDebtDeal { to, properties, jailFreeCards, relief }`: vira um `Trade` com `debtRelief`. O credor só aceita ou recusa (`counterTrade` dá `DEBT_DEAL`). Ao aceitar, os itens vão ao credor e a dívida cai; evento `debtForgiven`.
  - Bot credor: trata o abatimento como dinheiro dado e aceita se ganhar com a troca (fácil sempre recusa).
- Tela: na dívida, botão "🤝 Negociar ou leiloar" abre a folha de negociação com "Leiloar um imóvel" (abre Minhas propriedades) e o formulário do acordo (imóveis, cartas, quanto abater). O credor vê "Aceitar / Recusar" e o valor do abatimento.
- Testes: 172 no `game-core` e 79 no web. Verificado no navegador (convidado no celular): acordo de D$ 6.000 numa dívida de D$ 10.000 e leilão durante a dívida, com o dinheiro indo ao devedor.

### Observação
- O bot ainda avalia as companhias pelo preço de tabela (1.500); com o aluguel novo elas valem mais. Ajustar se os bots ficarem fáceis.

### Próximo passo
- Fazer push para publicar e pedir à jogadora de iPhone para testar de novo (recarregar a página para pegar a versão nova).

## Sessão 12 — 2026-12-14 — Bônus da Largada, acompanhar negociação, bots menos previsíveis e bot por inatividade

### O que foi feito
- **Bônus da Largada** (`REGRAS.md` 9): parar exatamente na Largada paga mais D$ 1.000 (3.000 no total), com os dados ou com a carta "Dia de pagamento" (texto da carta atualizado para 3.000). `GameConfig.exactStartBonus` (padrão 1.000); partidas salvas antes ganham o padrão. O evento `passedStart` traz `bonus`, e o texto diz "parou na Largada... (bônus de D$ 1.000)". Com a regra da casa do dobro, soma: 4.000 + 1.000.
- **Negócio fechado no chat** (`REGRAS.md` 10): `tradeAccepted` agora traz `give`, `receive` e `debtRelief`. O anfitrião posta uma mensagem do sistema (`ChatMessage.system`), ex.: "🤝 Negócio fechado: Ana comprou Rua X de Beto por D$ 3.000." (`describeClosedTrade` em `game/text.ts`, testado). No chat aparece centralizada, em verde.
- **Acompanhar a negociação:** quem não está na proposta vê a faixa "🤝 Fulano está negociando com Beltrano — 👀 Acompanhar" e o botão "Negociar" da barra vira "Acompanhar". A folha mostra a proposta só para leitura.
- **Bot por inatividade** (`REGRAS.md` 12.2):
  - o anfitrião guarda quando o jogo passou a esperar cada pessoa e o último toque dela; depois de 30 s sem jogar, um bot médio joga por ela (`HostPlayer.idle`, `armIdle()`);
  - qualquer toque ou tecla manda `{ t: 'active' }` ao anfitrião (no máximo a cada 5 s; na hora, se o bot estiver jogando); a pessoa retoma o controle na hora;
  - vale para o anfitrião também; quem caiu segue a regra 12.1;
  - o bot da inatividade não negocia (não propõe e recusa propostas), para ninguém aproveitar a ausência;
  - aviso nos últimos 10 s ("O bot joga por você em 0:08", calculado no próprio aparelho) e faixa "Você demorou e o bot está jogando por você";
  - tempo no menu da sala: 30 s, 1 min, 2 min ou nunca (`idleSec`, salvo com a sala).
- **Bots menos previsíveis** (`bot.ts`, `REGRAS.md` 12):
  - `BotOptions.random`: o anfitrião passa `Math.random`; sem ele, os testes usam 0,5 fixo;
  - aceite: o peso do ganho do adversário caiu (médio 0,2–0,45, difícil 0,3–0,55, antes 0,5 e 0,8) e a margem exigida varia a cada decisão. Para vender o imóvel que completa um grupo, pedem por volta de 1,4–1,8× o preço (antes ~2×);
  - contraproposta: quando uma pessoa oferece pouco, o bot muitas vezes pede mais dinheiro (só com pessoas, para dois bots não ficarem nisso para sempre);
  - propostas: médio e difícil propõem (não toda vez: 30%/55% por vez, +30% se tiver muito dinheiro sobrando). Alvos: o imóvel que falta num grupo (1,3–2× o preço), troca que completa um grupo para cada lado e, com dinheiro sobrando, imóveis de grupos que já começou (1,05–1,45×);
  - lances e compras também variam um pouco.
- Testes: 182 no `game-core` e 88 no web (incluindo inatividade com relógio falso e o anúncio no chat). Typecheck passa.
- Verificado no navegador: aviso de 10 s, bot assumindo a vez do anfitrião, faixa sumindo ao tocar, mensagem do negócio no chat do anfitrião e do convidado, e a faixa "está negociando" aparecendo para o convidado (aba em `guest.localhost`).

### Decisões
- Bônus vale também para a carta que leva à Largada.
- O bot da inatividade não negocia; o bot substituto de quem caiu (12.1) continua negociando como médio.

### Próximo passo
- Fazer push para publicar e jogar uma partida contra bots médios e difíceis para ajustar as faixas de preço, se ainda ficarem duros ou moles demais.

## Sessão 13 — 2026-12-14 — Melhorias de qualidade de vida, dinâmica e código (branch `feat/melhorias`)

### O que foi feito
Tudo na branch `feat/melhorias` (ainda não enviada ao GitHub nem juntada à `main`), um commit por etapa.
- **Rede e código:** `host-session.ts` dividido em `host-player`, `host-presence`, `host-bots`, `host-chat` e `bot-reactions`. O anfitrião manda só as diferenças do estado (`state-patch.ts`, `{t:'patch', ops, v}`); o convidado pede o estado inteiro (`resync`) se perder uma versão. Convidados antigos (sem `patches` no hello) continuam recebendo o estado inteiro.
- **Gravação da partida:** o anfitrião grava as ações (`net/recording.ts`) e baixa o arquivo ("💾 Baixar a gravação"). A tela inicial abre a gravação ("🎬 Ver a gravação de uma partida"), com o tabuleiro passo a passo (`screens/Replay.tsx`, `game-core/src/replay.ts`).
- **Qualidade de vida:** aviso de vez (som, vibração e título piscando), atalhos de teclado no computador (Espaço/R, Enter, C, N, P, T, L), diálogo de confirmação do próprio jogo no lugar do `window.confirm`, decisões antecipadas (comprar sempre, passar leilões acima de um valor), resumo "enquanto você estava fora" e dicas da primeira partida. Preferências no "📱 Neste aparelho" do menu da partida.
- **Dinâmica:** retrospectiva no fim da partida (gráfico de patrimônio por rodada e destaques, `game-core/src/chronicle.ts`); regra da casa "Eventos da cidade" (`REGRAS.md` 18, `game-core/src/city.ts`); 6 cartas novas, 2 delas de escolha (fase `cardChoice`, ação `chooseCard`); moedas voando de quem paga para quem recebe; bots reagem a pagamentos grandes; bots valorizam as companhias pelo aluguel esperado (dados × 500).
- **Desempenho e ferramentas:** Perfil, Gravação e PeerJS carregam sob demanda. ESLint (typescript-eslint + react-hooks) e Prettier (`pnpm lint`, `pnpm format`, `pnpm format:check`); código todo formatado uma vez. Teste E2E com Playwright (`pnpm e2e`, anfitrião e convidado em dois navegadores pelo broker real do PeerJS). Workflow `ci.yml` para branches e PRs; o deploy também roda lint e formatação.
- Testes: 205 no `game-core`, 114 no `web`, 1 E2E. Typecheck, lint e build passam.

### Decisões
- typescript-eslint ainda não suporta TypeScript 7. Seguindo a orientação oficial do TS 7, `typescript` na raiz é o pacote de compatibilidade `@typescript/typescript6` e `@typescript/native` é o TypeScript 7, que continua sendo o `tsc` dos scripts. Remover o alias quando o typescript-eslint suportar o TS 7.1.
- Eventos da cidade: desligados por padrão; um evento a cada 4 rodadas, por 1 rodada; sorteados com o gerador da partida (a gravação reproduz tudo).
- Cartas de escolha: a vez espera a escolha; o bot escolhe a opção mais barata olhando onde a casa de destino cai.
- A raiz do monorepo agora é `"type": "module"` (exigido pelo `eslint.config.js`).

### Não verificado no navegador
- Aviso de vez com vibração e título piscando, e o resumo "enquanto você estava fora" (só testes de unidade).
- O workflow `ci.yml` ainda não rodou no GitHub.

### Próximo passo
- Do item 1 da análise ainda faltam: salvar a sala no IndexedDB em vez do localStorage e exportar a partida para continuar em outro aparelho.
- Enviar a branch e abrir o PR para a `main`.

## Sessão 13 (cont.) — 2026-12-14 — Convidados não conseguem mais prever dados e cartas

### O que foi feito
- `game-core/src/secrets.ts`: `publicState` (sem `rngState`, baralhos em ordem alfabética) e `reseed`.
- O anfitrião manda aos convidados só o estado público (estado inteiro, diferenças e `resync`).
- Antes de cada ação, o anfitrião troca a semente dos dados por uma nova, do gerador criptográfico do navegador (`crypto.getRandomValues`). A semente inicial da partida também vem dele. Assim, nem quem anotar todos os dados consegue descobrir o gerador.
- A gravação guarda a semente de cada ação (`reseed`), e `replayGame` a usa: a gravação continua reproduzindo a partida exata. Gravações antigas, sem `reseed`, continuam funcionando.
- Testes: estado público, ação com semente nova no replay, e nenhuma mensagem ao convidado com o gerador ou a ordem real dos baralhos.

### Decisões
- O anfitrião continua vendo tudo (o motor roda no navegador dele). O arquivo de gravação tem o estado completo, então só o anfitrião o baixa.
- Nos testes, a semente nova vem do `random` injetado, para os testes continuarem reproduzíveis.

## Sessão 14 — 2026-12-19 — Visual com cara de jogo (branch `feat/melhorias`)

### O que foi feito
- **Paleta "noite na cidade"** (`index.css`): a escala `stone` do Tailwind foi redefinida para tons violeta-escuros, então todos os painéis e textos apagados combinam com o céu do tabuleiro sem mexer em cada componente. Fundo com brilhos coloridos e pontinhos de luz da cidade.
- **Botões e painéis com relevo** (`@layer components` em `index.css`): botões dourados brilhantes com borda inferior grossa que afunda ao toque; botões secundários e coloridos com o mesmo bisel; painéis com luz no topo; campos de texto rebaixados. Todo botão afunda 1 px ao ser tocado. Como fica na camada `components`, qualquer utilitário escrito no elemento (ring, sombra) continua valendo.
- **Tabuleiro** (`Board.tsx`): moldura escura com brilho violeta, feltro verde com luz no meio, casas em papel creme com volume, cantos dourados, faixas de cor com brilho. Peões com reflexo, sombra no chão e um **pulinho a cada casa** (`animate-pawn-hop`, o miolo do peão remonta a cada casa).
- **Centro do tabuleiro** (`CenterPanel.tsx`): painel de vidro com desfoque, título em Bungee com efeito 3D (`.title-3d`), cartas de Sorte/Revés com degradê e borda interna.
- **Computador**: os jogadores vão para a coluna da direita (`PlayersBar vertical`), e o tabuleiro ocupa quase a altura toda da tela. `MoneyFlights` agora procura o chip visível, já que a barra de jogadores é desenhada duas vezes.
- **Tela inicial**: capa com a cidade animada e o título 3D flutuando; "🎲 Criar sala" maior.
- Barra inferior com vidro e destaque no item ativo; folhas com alça e fundo desfocado.
- Verificado no navegador em 375×812 e 1280×800 (tela inicial, partida, dados, peão andando). Typecheck, lint, Prettier, 208 + 115 testes, build e o E2E passam.

### Decisões
- Nada de biblioteca nova nem imagens: tudo em CSS, para manter o PWA leve e offline.
- O `prefers-reduced-motion` já existente também desliga o pulo dos peões e a capa flutuante.

### Próximo passo
- Possíveis próximos passos visuais: casas com ícone/ilustração por grupo, construções desenhadas no tabuleiro (casinhas em vez de "2🏠"), confete na vitória e vibração curta ao rolar os dados no celular.

## Sessão 14 (cont.) — 2026-12-19 — Casinhas, ícones das ruas, confete e vibração

### O que foi feito
- **Construções desenhadas** (`Board.tsx`, `Buildings`): casinhas verdes em SVG (1 a 4) e um hotel vermelho com janelas (nível 5) na faixa de cor, no lugar do texto "2🏠". Nas laterais elas ficam empilhadas.
- **Ícone de cada rua** (`game/board-style.ts`, `propertyIcon`, testado): um desenho por rua (☕ Café, 🎬 Cinema, 💎 Diamante...) como marca-d'água atrás do nome, e no título da ficha da casa. A chave é a última palavra do nome curto.
- **Confete na vitória** (`components/game/Confetti.tsx`): 90 peças em CSS puro, caem uma vez só; o troféu flutua e brilha. Desligado com "reduzir movimento".
- **Vibração nos dados** (`hooks/useDiceHaptics.ts`): chacoalhar curto ao lançar e um toque quando param, só no lançamento do próprio jogador e nunca com o som desligado. Não funciona no iPhone (o Safari não tem `navigator.vibrate`).
- Verificado no navegador (aba `guest.localhost`, para não mexer na sala do usuário): casinhas e hotel forçados temporariamente em todas as casas, e o confete congelado no meio da queda. 208 + 116 testes, lint, build e E2E passam.

### Não verificado
- A vibração (precisa de um celular Android de verdade) e o confete numa partida que termine de fato.

## Sessão 14 (cont.) — 2026-12-19 — Convidados não conseguiam entrar na sala

### Causa
- Reproduzido no site publicado: na mesma máquina a entrada funciona, então o problema é de rede entre aparelhos diferentes.
- Os servidores TURN gratuitos que a PeerJS usa por padrão (`eu-0.turn.peerjs.com` e `us-0.turn.peerjs.com`) não existem mais: o DNS não resolve. O broker (`0.peerjs.com`) e o STUN do Google funcionam.
- Sem TURN, quem está atrás de CGNAT ou de uma rede que bloqueia conexão direta (muito comum no 4G/5G e em provedores no Brasil) fica preso em "Conectando à sala...". Não tem relação com a atualização do visual; foi coincidência de época.
- Também não funcionam mais sem cadastro: `freeturn.net` (não existe) e as credenciais públicas antigas do `openrelay.metered.ca`.

### O que foi feito
- `net/ice.ts` (testado): 4 servidores STUN públicos (Google, Cloudflare, Twilio), conferidos hoje, e o TURN vindo das configurações de build `VITE_TURN_URLS`, `VITE_TURN_USERNAME` e `VITE_TURN_CREDENTIAL`. Os TURN mortos da PeerJS saíram. O `peer-transport.ts` passa essa configuração ao PeerJS, e a voz usa o mesmo Peer.
- `deploy.yml` lê os secrets `TURN_URLS`, `TURN_USERNAME` e `TURN_CREDENTIAL` do repositório. `apps/web/.env.example` documenta isso para testes locais.
- Sem TURN configurado, a mensagem de demora ao entrar sugere trocar os dados móveis pelo Wi-Fi.

### Pendente (precisa do usuário)
- Criar uma conta gratuita de TURN sem cartão (recomendado: Open Relay da Metered, 20 GB/mês) e passar URLs, usuário e senha para gravar como secrets do repositório. Depois, publicar de novo (`workflow_dispatch` do Deploy).

### Sessão 14 (cont.): TURN configurado
- Conta gratuita na Metered (plano Free Trial · Global, 500 MB/mês, sem cartão). Credencial "dono-da-rua" criada no painel deles.
- Secrets `TURN_URLS`, `TURN_USERNAME` e `TURN_CREDENTIAL` gravados no repositório e o Deploy rodou de novo. Conferido: o bundle publicado contém `global.relay.metered.ca` e o servidor devolveu candidatos `relay` com essas credenciais.
- Se a cota de 500 MB acabar, o jogo volta a depender só da conexão direta até o mês virar. Alternativa: plano Free · 20 GB (só trocar as credenciais nos secrets).
- Para trocar a senha: criar nova credencial no painel da Metered, atualizar os 3 secrets e rodar `gh workflow run deploy.yml`.
