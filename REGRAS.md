# REGRAS.md — Dono da Rua

Este arquivo é a fonte da verdade do jogo. Itens marcados com [DEFINIR] ainda precisam de decisão antes de virar código.

Escala de valores: os valores clássicos foram divididos por 100 (ex.: 1.500.000 vira 15.000). Todos os valores são inteiros.

## 1. Geral
- Nome do jogo: **Dono da Rua**. Tema: uma cidade grande e bem-humorada, do beco à avenida chique. As estações são linhas de metrô.
- Jogadores: 2 a 6 (humanos e/ou bots)
- Dinheiro inicial por jogador: 15.000 Dólas (padrão). O anfitrião pode mudar esse valor na criação da sala.
- Moeda: **Dóla** (plural: Dólas). Símbolo: D$.
- Fim de jogo: vence quem for o último sem falir. Opcional: modo curto, em que vence quem tiver mais patrimônio após N rodadas. Ver também a Hora Extra (seção 14).

## 2. Tabuleiro
- 40 casas em volta do tabuleiro (ajustável).
- Tipos de casa: Largada, Propriedade, Companhia/Serviço, Estação de metrô, Sorte, Revés, Imposto, Prisão, Parada Livre, Vá para a Prisão.
- Lista completa das casas (nome, tipo, preço, aluguéis, grupo de cor): ver o Anexo A.

## 3. Turno
1. Rolar dois dados.
2. Andar a soma dos dados.
3. Resolver a casa onde parou.
4. Opcional: construir, hipotecar, vender ao banco, leiloar, negociar.
5. Se tirou dados iguais, joga de novo. Três duplas seguidas levam à prisão.
6. Encerrar o turno.

## 4. Compra, aluguel, venda ao banco e leilão
- Casa sem dono: o jogador escolhe entre comprar pelo preço de tabela ou não comprar e pagar ao banco o **aluguel base** (5% do preço, arredondado para cima). Vale para propriedades, companhias e estações. A casa continua sem dono.
- Casa com dono: o aluguel é obrigatório. Valor da tabela da propriedade. Dobra se o dono tem o grupo de cor completo e sem construções.
- Companhias e estações: o aluguel cresce conforme a quantidade que o dono possui.
- **Venda ao banco:** o dono pode vender um imóvel ao banco a qualquer momento da própria vez (ou quando está devendo). O banco paga o preço de tabela. Se o imóvel estiver hipotecado, o banco paga só 25% do preço (o dono já recebeu 50% na hipoteca e perde os 25% restantes). As construções do grupo precisam ser vendidas antes (pela metade do custo, seção 5). O imóvel volta a ficar sem dono.
- **Leilão:** só para imóveis que já têm dono. Na própria vez (ou quando está devendo, seção 11.1), o dono abre o leilão de um imóvel dele e define um lance mínimo. Os outros jogadores dão lances em rodada, começando pelo jogador seguinte ao dono; o dono não dá lance. O primeiro lance precisa ser pelo menos o mínimo e cada lance seguinte precisa cobrir o atual. Quem desiste sai do leilão. Quando sobra só quem deu o maior lance, o dono aceita (o comprador paga ao dono e leva o imóvel) ou recusa (fica tudo como estava). Se ninguém der lance, o imóvel fica com o dono.
- Não é possível leiloar imóvel hipotecado nem imóvel de grupo com construções.

## 5. Construções
- Só é possível construir com o grupo de cor completo.
- Construção uniforme: não passar de 1 nível de diferença entre propriedades do mesmo grupo.
- Níveis: casa 1 a 4, depois hotel. O custo por nível é definido na tabela de cada propriedade.
- Venda de construções: pela metade do custo.
- Limite de construções no banco: ilimitado. Constrói quem tiver dinheiro.

## 6. Hipoteca
- Hipotecar uma propriedade rende 50% do preço. Ela não cobra aluguel enquanto estiver hipotecada.
- Para desfazer, paga o valor da hipoteca mais 20% de juros.
- Imóvel hipotecado não pode ser negociado nem leiloado. Só o banco compra (25% do preço, seção 4).
- Propriedade com construções: vender as construções antes de hipotecar.

## 7. Prisão
- Entra por: cair na casa da Prisão (pelos dados ou andando por carta), casa "Vá para a Prisão", carta ou três duplas seguidas. Não existe "só visitando". Mudou em 2026-12-05.
- Sair, na própria vez, antes de rolar ou rolando:
  - carta de saída livre: a qualquer momento;
  - dados iguais: em qualquer tentativa;
  - fiança de 500 Dólas: só depois de 2 rodadas preso sem sair (a partir da 3ª vez na prisão).
- Na 3ª tentativa sem dados iguais, paga a fiança e sai.
- Quem está preso ainda recebe aluguel e pode negociar.

## 8. Cartas
- Dois baralhos: Sorte e Revés. São embaralhados no início. A carta usada vai para o fim do baralho.
- Lista de cartas com texto e efeito: ver o Anexo B.
- Sorte traz mais coisas boas e Revés mais coisas ruins.
- Ao andar por causa de uma carta, a casa de destino é resolvida normalmente (comprar, pagar aluguel etc.).
- Passar pela Largada ao andar para frente rende 2.000. Ir para a prisão ou andar para trás não rende nada.

## 9. Impostos e Largada
- Passar pela Largada: recebe 2.000 Dólas.
- Parar exatamente na Largada (com os dados ou com uma carta): recebe mais 1.000 Dólas de bônus, 3.000 no total (adicionada em 2026-12-14). Com a regra da casa do dobro ligada, recebe 4.000 + 1.000.
- Casas de imposto: Imposto de Renda paga 2.000 Dólas ao banco; Taxa de Luxo paga 1.000 Dólas ao banco.
- Parada Livre: nada acontece.

## 10. Negociação entre jogadores
- Só pode ser feita durante o próprio turno. Exceção: o acordo de dívida da seção 11.1.
- Uma proposta contém dinheiro, propriedades e cartas de saída livre de cada lado.
- Propriedades com construções não podem ser negociadas até as construções serem vendidas.
- Propriedades hipotecadas não podem ser negociadas.
- O outro jogador pode aceitar, recusar ou fazer contraproposta.
- Os outros jogadores podem acompanhar a proposta na tela, sem interferir (botão "Acompanhar").
- Quando um negócio fecha, o chat da sala anuncia quem comprou o quê e por quanto.

## 11. Falência
- Quem não consegue pagar uma dívida precisa vender construções, hipotecar ou vender imóveis ao banco para levantar dinheiro.
- Se ainda não bastar, está falido: todos os bens vão para o credor. Se a dívida era com o banco, as propriedades voltam ao banco, sem dono.

### 11.1 Negociar a dívida ou leiloar para pagar (adicionada em 2026-12-05)
- Quem está devendo (aluguel ou outra dívida), mesmo fora da própria vez, pode:
  - **Leiloar** um imóvel dele, como na seção 4. Todos os outros jogadores dão lance, começando pelo seguinte ao devedor. O dinheiro do lance aceito vai para o devedor, que depois paga a dívida.
  - **Propor um acordo ao credor**, se a dívida for com um jogador: oferece imóveis e/ou cartas de saída livre e diz quanto quer abater da dívida (de D$ 1 até o valor devido àquele credor). O valor do abatimento fica a critério do devedor.
- O credor só aceita ou recusa o acordo; não há contraproposta. Aceito: os itens passam para o credor e a dívida diminui no valor combinado. O que sobrar continua para pagar.
- Valem as mesmas restrições da negociação: sem imóveis hipotecados e sem imóveis de grupo com construções.
- Dívida com o banco (imposto, por exemplo) não tem acordo, só leilão.

## 12. Bots
- Níveis: fácil, médio, difícil.
- Fácil: compra quase tudo o que pode e nunca negocia.
- Médio: compra com critério, constrói e aceita trocas claramente vantajosas.
- Difícil: avalia grupos de cor, bloqueia adversários, propõe trocas e mantém reserva de caixa.
- Médio e difícil propõem compras e trocas (o médio com menos frequência). Quanto mais dinheiro sobrando, mais propostas: um bot rico tenta comprar imóveis dos grupos que já começou.
- Os bots variam: o quanto oferecem, pedem e aceitam muda um pouco a cada decisão. Para vender o imóvel que completa o grupo de alguém, costumam pedir entre 1,4 e 1,8 vez o preço.
- Quando uma pessoa faz uma proposta quase boa, o bot muitas vezes responde com uma contraproposta pedindo mais dinheiro. Bots não fazem contraproposta a outros bots.
- Bots devem seguir exatamente as mesmas regras de um humano.
- Bots sempre aceitam a proposta de Hora Extra (seção 14).

### 12.1 Bot substituto (quem cair da partida)
- Se um jogador humano perder a conexão durante a partida e não voltar em **60 segundos**, um bot passa a jogar por ele.
- O tempo pode ser ajustado no menu da sala.
- O bot substituto joga como um bot normal, de nível médio, com o dinheiro, as propriedades e a posição do jogador.
- Durante a espera, o jogo fica parado se depender dessa pessoa (vez dela, lance ou decisão de leilão, dívida ou votação). Todos veem o aviso "Fulano caiu, o bot assume em 0:45".
- Quando a pessoa reconectar (mesmo código de sala e mesmo navegador), ela retoma o controle na hora. Se o bot estiver no meio de uma decisão, ele termina essa decisão antes.
- Os outros jogadores veem um selo "🤖 jogando pelo bot" no cartão de quem caiu.
- Em votações (Hora Extra), o bot substituto segue a regra dos bots: aceita.

### 12.2 Bot por inatividade (adicionada em 2026-12-14)
- Se o jogo estiver esperando uma pessoa conectada (vez dela, lance, decisão, dívida ou resposta a uma proposta) e ela não jogar nem tocar na tela por **30 segundos**, um bot de nível médio joga por ela.
- Nos últimos 10 segundos, a pessoa vê o aviso "O bot joga por você em 0:08".
- O bot continua jogando por ela até ela tocar na tela; aí ela retoma o controle na hora.
- Esse bot não negocia: não faz propostas e recusa as que receber, para ninguém aproveitar a ausência da pessoa.
- O tempo pode ser ajustado no menu da sala (30 s, 1 min, 2 min ou nunca).
- Vale também para o anfitrião. Quem caiu segue a regra 12.1.

## 13. Regras da casa (ligar/desligar na criação da sala)
- [ ] Dinheiro acumulado na Parada Livre
- [ ] Receber o dobro ao parar exatamente na Largada
- [ ] Sem aluguel enquanto o dono está preso
- [ ] Modo curto (limite de rodadas)
- [ ] Eventos da cidade (seção 18)

Além dessas regras, o anfitrião ajusta na criação da sala: o dinheiro inicial (padrão 15.000) e a Hora Extra (seção 14).

## 14. Hora Extra (overtime)
- Qualquer jogador vivo pode propor a Hora Extra a qualquer momento. Ela só começa se **todos** os jogadores vivos aceitarem. Bots sempre aceitam.
- Durante a Hora Extra, todo pagamento por prejuízo é multiplicado (padrão: **dobro**). Isso vale para aluguéis, impostos, multas, cartas de pagar e a saída da prisão.
- Não mudam: o que se recebe (Largada, cartas de receber), os lances de leilão e os preços de compra, construção, venda ao banco, venda de construção e hipoteca.
- Prazo: **10 rodadas** a partir do início da Hora Extra (padrão). Se ninguém falir até lá, vence quem tiver o maior patrimônio.
- Patrimônio = dinheiro + preço de tabela dos imóveis (metade, se hipotecados) + custo das construções.
- No menu de configuração da sala, o anfitrião ajusta: Hora Extra ligada/desligada, número de rodadas e multiplicador.

## 15. Comunicação
- A sala tem chat de texto e de voz, com botão de microfone (ligado/desligado).
- O chat de texto passa pelo anfitrião, como as ações do jogo.
- A voz usa chamadas de áudio diretas entre cada par de jogadores.
- Os bots não usam o chat.
- Sem servidor de retransmissão pago, a voz pode falhar em algumas redes (ex.: dados móveis). A interface avisa quando isso acontecer, e o texto continua funcionando.

## 16. Ideias para modos de jogo futuros (não implementar agora)
- Modo "como em casa": seguir o jogo físico que o grupo já joga, com **6 companhias** no tabuleiro (aluguel pelos dados) e sem estações de metrô.
- O motor deve deixar o tabuleiro e as regras de aluguel vindos de dados configuráveis, para que novos modos não exijam reescrever as regras.

## 17. Detalhes adotados no motor
Pontos que as seções acima não definiam. O motor segue o jogo clássico. Confirmados pelo grupo em 2026-12-03. Leilão, venda ao banco, aluguel base e juros de 20% mudaram em 2026-12-04, depois de uma partida de teste.
- **Construir** exige que nenhuma propriedade do grupo esteja hipotecada.
- **Hipotecar e negociar** exigem que o grupo inteiro esteja sem construções.
- **Na sua vez:** construir, vender construções, hipotecar, desfazer hipoteca, vender ao banco e leiloar só na própria vez. Exceção: quem está devendo pode vender construções, hipotecar e vender ao banco para pagar.
- **Prisão:** quem sai com dados iguais anda o valor dos dados, mas não joga de novo. A fiança, quando já liberada (seção 7), pode ser paga antes de rolar os dados. Quem cai na Prisão tirando dados iguais vai preso e não joga de novo.
- **Estações de metrô:** as hipotecadas também contam para o aluguel das outras.
- **Falência com vários credores** (ex.: carta de pagar a cada jogador): tudo vai para o banco e as propriedades ficam sem dono.
- **Quem herda um imóvel hipotecado** na falência de outro jogador paga na hora os 20% de juros.
- **Aluguel base** pago ao banco é um prejuízo: dobra na Hora Extra e vai para a Parada Livre quando o acumulado está ligado.
- **Hora Extra:** as rodadas contam a partir da rodada em que ela foi aprovada. Com o padrão de 10, se for aprovada na rodada 5, o jogo termina quando a rodada 15 começar. A fiança dobra também quando é paga antes de rolar.
- **Empate no patrimônio** (Hora Extra ou modo curto): a vitória é dividida.
- **Parada Livre com acumulado:** recebe impostos, multas, cartas de pagar e fiança.
- **Ordem dos jogadores:** a da sala. A tela de criação da sala pode sorteá-la.

---

## 18. Eventos da cidade (regra da casa, adicionada em 2026-12-14)
- Desligada por padrão. O anfitrião liga no menu da sala.
- No começo de toda rodada múltipla de 4 (rodada 4, 8, 12...), um evento é sorteado e vale até o começo da rodada seguinte.
- Eventos (sorteados com o mesmo gerador dos dados, então a gravação da partida reproduz tudo):
  - **Festival no bairro:** um grupo de cor sorteado cobra aluguel em dobro.
  - **Greve do metrô:** as estações não cobram aluguel.
  - **Apagão na cidade:** as companhias não cobram aluguel.
  - **Feriado de impostos:** as casas de imposto não cobram nada.
  - **Mês do 13º:** passar pela Largada paga o dobro (o bônus de parar nela não dobra).
- O evento aparece numa faixa acima do tabuleiro e nos acontecimentos.

---

## Anexo A. Casas do tabuleiro

O tabuleiro vai do beco à avenida chique: começa na periferia e termina nos bairros dos magnatas.
As casas são numeradas de 0 a 39, no sentido do movimento.
A hipoteca de qualquer imóvel rende 50% do preço (seção 6).

### A.1 Ordem das casas
| # | Casa | Tipo |
|---|---|---|
| 0 | Largada | Largada |
| 1 | Beco do Gato Preto | Propriedade (marrom) |
| 2 | Revés | Revés |
| 3 | Viela da Goteira | Propriedade (marrom) |
| 4 | Imposto de Renda | Imposto (2.000) |
| 5 | Metrô Linha Norte | Estação de metrô |
| 6 | Rua do Varal | Propriedade (azul-claro) |
| 7 | Sorte | Sorte |
| 8 | Travessa da Fofoca | Propriedade (azul-claro) |
| 9 | Ladeira do Tropeço | Propriedade (azul-claro) |
| 10 | Prisão | Prisão |
| 11 | Rua da Feira Livre | Propriedade (rosa) |
| 12 | Companhia Força e Luz | Companhia |
| 13 | Largo do Pastel | Propriedade (rosa) |
| 14 | Avenida do Camelô | Propriedade (rosa) |
| 15 | Metrô Linha Leste | Estação de metrô |
| 16 | Praça do Coreto | Propriedade (laranja) |
| 17 | Revés | Revés |
| 18 | Rua dos Boêmios | Propriedade (laranja) |
| 19 | Largo do Chorinho | Propriedade (laranja) |
| 20 | Parada Livre | Parada Livre |
| 21 | Avenida dos Ipês | Propriedade (vermelho) |
| 22 | Sorte | Sorte |
| 23 | Rua do Cinema | Propriedade (vermelho) |
| 24 | Praça da Catedral | Propriedade (vermelho) |
| 25 | Metrô Linha Sul | Estação de metrô |
| 26 | Rua das Galerias | Propriedade (amarelo) |
| 27 | Boulevard do Café | Propriedade (amarelo) |
| 28 | Companhia Águas da Cidade | Companhia |
| 29 | Alameda dos Arquitetos | Propriedade (amarelo) |
| 30 | Vá para a Prisão | Vá para a Prisão |
| 31 | Avenida Beira-Mar | Propriedade (verde) |
| 32 | Alameda das Palmeiras | Propriedade (verde) |
| 33 | Revés | Revés |
| 34 | Morro do Mirante | Propriedade (verde) |
| 35 | Metrô Linha Oeste | Estação de metrô |
| 36 | Sorte | Sorte |
| 37 | Avenida Diamante | Propriedade (azul-escuro) |
| 38 | Taxa de Luxo | Imposto (1.000) |
| 39 | Ilha dos Magnatas | Propriedade (azul-escuro) |

### A.2 Propriedades
"Aluguel" vale para o terreno sem construções; ele dobra se o dono tiver o grupo completo (seção 4). "Constr." é o custo de cada nível: cada casa custa esse valor, e o hotel custa mais um nível depois da 4ª casa.

| # | Propriedade | Grupo | Preço | Aluguel | 1 casa | 2 casas | 3 casas | 4 casas | Hotel | Constr. |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Beco do Gato Preto | marrom | 600 | 20 | 100 | 300 | 900 | 1.600 | 2.500 | 500 |
| 3 | Viela da Goteira | marrom | 600 | 40 | 200 | 600 | 1.800 | 3.200 | 4.500 | 500 |
| 6 | Rua do Varal | azul-claro | 1.000 | 60 | 300 | 900 | 2.700 | 4.000 | 5.500 | 500 |
| 8 | Travessa da Fofoca | azul-claro | 1.000 | 60 | 300 | 900 | 2.700 | 4.000 | 5.500 | 500 |
| 9 | Ladeira do Tropeço | azul-claro | 1.200 | 80 | 400 | 1.000 | 3.000 | 4.500 | 6.000 | 500 |
| 11 | Rua da Feira Livre | rosa | 1.400 | 100 | 500 | 1.500 | 4.500 | 6.250 | 7.500 | 1.000 |
| 13 | Largo do Pastel | rosa | 1.400 | 100 | 500 | 1.500 | 4.500 | 6.250 | 7.500 | 1.000 |
| 14 | Avenida do Camelô | rosa | 1.600 | 120 | 600 | 1.800 | 5.000 | 7.000 | 9.000 | 1.000 |
| 16 | Praça do Coreto | laranja | 1.800 | 140 | 700 | 2.000 | 5.500 | 7.500 | 9.500 | 1.000 |
| 18 | Rua dos Boêmios | laranja | 1.800 | 140 | 700 | 2.000 | 5.500 | 7.500 | 9.500 | 1.000 |
| 19 | Largo do Chorinho | laranja | 2.000 | 160 | 800 | 2.200 | 6.000 | 8.000 | 10.000 | 1.000 |
| 21 | Avenida dos Ipês | vermelho | 2.200 | 180 | 900 | 2.500 | 7.000 | 8.750 | 10.500 | 1.500 |
| 23 | Rua do Cinema | vermelho | 2.200 | 180 | 900 | 2.500 | 7.000 | 8.750 | 10.500 | 1.500 |
| 24 | Praça da Catedral | vermelho | 2.400 | 200 | 1.000 | 3.000 | 7.500 | 9.250 | 11.000 | 1.500 |
| 26 | Rua das Galerias | amarelo | 2.600 | 220 | 1.100 | 3.300 | 8.000 | 9.750 | 11.500 | 1.500 |
| 27 | Boulevard do Café | amarelo | 2.600 | 220 | 1.100 | 3.300 | 8.000 | 9.750 | 11.500 | 1.500 |
| 29 | Alameda dos Arquitetos | amarelo | 2.800 | 240 | 1.200 | 3.600 | 8.500 | 10.250 | 12.000 | 1.500 |
| 31 | Avenida Beira-Mar | verde | 3.000 | 260 | 1.300 | 3.900 | 9.000 | 11.000 | 12.750 | 2.000 |
| 32 | Alameda das Palmeiras | verde | 3.000 | 260 | 1.300 | 3.900 | 9.000 | 11.000 | 12.750 | 2.000 |
| 34 | Morro do Mirante | verde | 3.200 | 280 | 1.500 | 4.500 | 10.000 | 12.000 | 14.000 | 2.000 |
| 37 | Avenida Diamante | azul-escuro | 3.500 | 350 | 1.750 | 5.000 | 11.000 | 13.000 | 15.000 | 2.000 |
| 39 | Ilha dos Magnatas | azul-escuro | 4.000 | 500 | 2.000 | 6.000 | 14.000 | 17.000 | 20.000 | 2.000 |

### A.3 Estações de metrô (casas 5, 15, 25, 35)
- Preço: 2.000 cada.
- Aluguel conforme quantas estações o dono tem: 1 = 250; 2 = 500; 3 = 1.000; 4 = 2.000.

### A.4 Companhias (casas 12 e 28)
- Preço: 1.500 cada.
- Aluguel = soma dos dados de quem parou × D$ 500, tanto para o dono de 1 companhia quanto para o dono das 2. Exemplo: dados somam 6, paga D$ 3.000.

## Anexo B. Cartas

### B.1 Sorte (19 cartas)
| # | Texto | Efeito |
|---|---|---|
| 1 | Você achou uma nota esquecida no bolso da jaqueta. | Receba 500 |
| 2 | Seu vídeo do gato tocando pandeiro viralizou. | Receba 1.000 |
| 3 | Você ganhou o bolão da firma! | Receba 1.500 |
| 4 | A restituição do imposto caiu na conta. | Receba 1.000 |
| 5 | Hoje é seu aniversário! | Receba 200 de cada jogador |
| 6 | Você vendeu o sofá velho pela internet. | Receba 500 |
| 7 | Uma tia-avó que você nem conhecia deixou uma herança. | Receba 2.000 |
| 8 | Dia de pagamento! | Avance até a Largada e receba 3.000 (2.000 + bônus de 1.000 por parar nela) |
| 9 | O trem chegou na hora certa. | Avance até a estação de metrô mais próxima |
| 10 | Um amigo rico te deu carona no conversível. | Avance até a Avenida Diamante |
| 11 | Tem roda de samba hoje! | Avance até o Largo do Chorinho |
| 12 | Você pegou um atalho pela praça. | Avance 3 casas |
| 13 | O vizinho advogado te deve um favor. | Saída livre da prisão (guarde esta carta) |
| 14 | Você ganhou o prêmio de vizinho nota 10. | Receba 1.000 |
| 15 | O dinheiro de volta das compras do mês caiu na conta. | Receba 300 |
| 16 | Seu bolo de fubá ganhou o concurso do bairro. | Receba 800 |
| 17 | Um vizinho te ofereceu carona de patinete. | Escolha: avance 2 casas ou receba 300 |
| 18 | Você virou síndico do prédio! | Cobre 300 do jogador mais perto, à sua frente |
| 19 | Sua rua ganhou ciclovia nova e os imóveis valorizaram. | Receba 100 por imóvel que tiver |

### B.2 Revés (19 cartas)
| # | Texto | Efeito |
|---|---|---|
| 1 | Multa por estacionar na calçada. | Pague 300 |
| 2 | O cano estourou no apartamento. | Pague 1.000 |
| 3 | Consulta de emergência no dentista. | Pague 500 |
| 4 | Fiscalização de obras na cidade. | Pague 250 por casa e 1.000 por hotel que você tiver |
| 5 | Taxa de manutenção dos imóveis. | Pague 400 por casa e 1.150 por hotel que você tiver |
| 6 | Você foi pego dançando no meio do trânsito. | Vá para a prisão (sem passar pela Largada) |
| 7 | Você esqueceu de pagar o condomínio. | Pague 1.500 |
| 8 | Você prometeu um churrasco para a turma. | Pague 200 a cada jogador |
| 9 | Você esqueceu a carteira em casa. | Volte 3 casas |
| 10 | O celular caiu na privada. | Pague 800 |
| 11 | O seguro do carro venceu. | Pague 1.200 |
| 12 | Você pegou o ônibus errado. | Avance até o Beco do Gato Preto |
| 13 | Seu primo é advogado e resolve tudo. | Saída livre da prisão (guarde esta carta) |
| 14 | Três assinaturas de streaming que você nem usa. | Pague 300 |
| 15 | O pneu da bicicleta furou. | Pague 150 |
| 16 | A mensalidade da academia que você nunca frequenta. | Pague 400 |
| 17 | O guarda te parou na blitz. | Escolha: pague 500 ou volte 3 casas |
| 18 | Você bateu no carro da frente. | Pague 300 ao jogador mais perto, à sua frente |
| 19 | Chegou o carnê do imposto dos imóveis. | Pague 100 por imóvel que tiver |

Tipos de efeito usados pelo motor: receber, pagar, receber de cada jogador, pagar a cada jogador, avançar até uma casa, avançar até o metrô mais próximo, andar N casas (para frente ou para trás), ir para a prisão, saída livre da prisão, pagar por casa e por hotel, escolher entre duas opções, cobrar do (ou pagar ao) jogador mais perto à frente, receber ou pagar por imóvel.

Cartas adicionadas em 2026-12-14 (Sorte 17–19 e Revés 17–19):
- **Carta de escolha:** a vez para até o jogador escolher uma das duas opções. Os bots escolhem a que custa menos, olhando onde a casa de destino cai (prisão, imposto, aluguel de outro jogador).
- **Jogador mais perto, à sua frente:** o jogador vivo mais próximo no sentido do movimento. Quem está na mesma casa não conta. Se não houver ninguém, nada acontece.
- **Por imóvel:** conta todos os imóveis do jogador (propriedades, estações e companhias), hipotecados ou não.
