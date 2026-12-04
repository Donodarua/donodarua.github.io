# CLAUDE.md

## Projeto
Nome: **Dono da Rua**. Moeda: **Dóla** (D$).
Jogo de tabuleiro online de compra e venda de propriedades, inspirado nas regras do Super Banco Imobiliário. Uso apenas entre amigos e família, sem fins comerciais. Nome, arte, textos das cartas e nomes das casas devem ser originais (nada de marca, logo ou arte da Estrela).

## Restrições obrigatórias
- Custo zero. Não usar nenhum serviço pago nem que peça cartão de crédito.
- Sem servidor próprio. A partida roda em modo peer-to-peer (WebRTC) entre navegadores. Quem cria a sala é o anfitrião e o motor de regras roda no navegador dele.
- Hospedagem estática gratuita (Vercel ou GitHub Pages).
- Funciona no celular e no computador. Mobile first, com toques (sem depender de hover) e instalável como PWA.
- Fonte da verdade das regras: `REGRAS.md`. Se algo não estiver lá, perguntar antes de inventar.

## Stack
- TypeScript em tudo.
- Monorepo pnpm: `apps/web` (Vite + React + Tailwind, PWA) e `packages/game-core` (motor de regras e bot, TypeScript puro, sem DOM e sem rede).
- Conexão: PeerJS (broker de sinalização gratuito) com STUN público gratuito.
- Testes: Vitest.
- Estado salvo no navegador (localStorage/IndexedDB). Sem banco de dados.

## Arquitetura
- `game-core` expõe funções puras: `applyAction(state, action) -> novoState | erro`. Dados com semente (seed) para testes reproduzíveis.
- O anfitrião mantém o estado oficial, valida cada ação com o `game-core` e envia o novo estado aos convidados. Convidados só enviam ações.
- Bots rodam no anfitrião e usam as mesmas ações que um jogador humano.
- Chat: o texto passa pelo anfitrião como as ações. A voz usa chamadas de áudio do PeerJS em malha (cada par de jogadores se conecta), sem TURN pago. Avisar quando a voz falhar.
- Reconexão: o convidado que cair pode voltar com o mesmo código de sala e o mesmo id de jogador. O anfitrião precisa manter a aba aberta.

## Anfitrião sempre ativo
- Quando o navegador estiver hospedando uma sala, usar a Screen Wake Lock API (`navigator.wakeLock.request('screen')`) para impedir que a tela apague e o computador entre em repouso.
- Pedir o wake lock ao criar a sala e liberar ao encerrá-la.
- O wake lock é liberado automaticamente quando a aba fica oculta (troca de aba ou janela minimizada). Reativar no evento `visibilitychange` quando a aba voltar a ficar visível.
- Mostrar na tela do anfitrião um indicador "Tela mantida ativa" e um aviso quando o wake lock falhar ou não for suportado.
- Reforço opcional para navegadores sem suporte: biblioteca NoSleep.js (vídeo mínimo em loop).
- Avisar o anfitrião para manter a aba do jogo visível e ativa, pois abas em segundo plano têm os timers desacelerados e podem atrasar o jogo.
- Heartbeat: o anfitrião envia um ping aos convidados a cada poucos segundos, e os convidados mostram "anfitrião desconectado" se o ping parar.

## Convenções
- Código e comentários em inglês, textos da interface em português do Brasil.
- Valores monetários sempre em inteiros.
- Toda regra nova vem com teste. Rodar `pnpm test` antes de dar uma fase por concluída.
- Mudanças pequenas e commits frequentes, uma fase por vez.
- Ao final de cada sessão, atualizar `HANDOFF.md` com o que foi feito, decisões tomadas e o próximo passo.

## Ordem de trabalho
1. Estrutura do monorepo
2. Motor de regras com testes
3. Conexão P2P e salas
4. Interface mobile first (tabuleiro e cartas; conquistas com raridade comum, raro, épico e lendário, em que os itens mais premium vêm das conquistas mais difíceis; estatísticas; reações rápidas; molduras do avatar e frase de vitória; exportar e importar o perfil)
5. Bot (jogadas e negociação; bot substituto para quem cair da partida, `REGRAS.md` 12.1)
6. PWA, polimento e deploy gratuito
