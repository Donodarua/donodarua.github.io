# REGRAS.md — Dono da Rua

Este arquivo é a fonte da verdade do jogo. Itens marcados com [DEFINIR] ainda precisam de decisão antes de virar código.

Escala de valores: os valores clássicos foram divididos por 100 (ex.: 1.500.000 vira 15.000). Todos os valores são inteiros.

## 1. Geral
- Nome do jogo: **Dono da Rua**. Tema: uma cidade grande e bem-humorada, do beco à avenida chique. As estações são linhas de metrô.
- Jogadores: 2 a 6 (humanos e/ou bots)
- Dinheiro inicial por jogador: 25.000 Dólas
- Moeda: **Dóla** (plural: Dólas). Símbolo: D$.
- Fim de jogo: vence quem for o último sem falir. Opcional: modo curto, em que vence quem tiver mais patrimônio após N rodadas. Ver também a Hora Extra (seção 14).

## 2. Tabuleiro
- 40 casas em volta do tabuleiro (ajustável).
- Tipos de casa: Largada, Propriedade, Companhia/Serviço, Estação de metrô, Sorte, Revés, Imposto, Prisão/Visita, Parada Livre, Vá para a Prisão.
- Lista completa das casas (nome, tipo, preço, aluguel base, grupo de cor): [DEFINIR]. Será gerada no início da Fase 2, na escala acima, para revisão.

## 3. Turno
1. Rolar dois dados.
2. Andar a soma dos dados.
3. Resolver a casa onde parou.
4. Opcional: construir, hipotecar, negociar.
5. Se tirou dados iguais, joga de novo. Três duplas seguidas levam à prisão.
6. Encerrar o turno.

## 4. Compra, aluguel e leilão
- Casa sem dono: o jogador pode comprar pelo preço de tabela.
- Se não comprar: vai a leilão entre todos os jogadores (regra da casa ligada por padrão; se desligada, fica sem dono).
- Aluguel: valor da tabela da propriedade. Dobra se o dono tem o grupo de cor completo e sem construções.
- Companhias e estações: o aluguel cresce conforme a quantidade que o dono possui.

## 5. Construções
- Só é possível construir com o grupo de cor completo.
- Construção uniforme: não passar de 1 nível de diferença entre propriedades do mesmo grupo.
- Níveis: casa 1 a 4, depois hotel. O custo por nível é definido na tabela de cada propriedade.
- Venda de construções: pela metade do custo.
- Limite de construções no banco: ilimitado. Constrói quem tiver dinheiro.

## 6. Hipoteca
- Hipotecar uma propriedade rende 50% do preço. Ela não cobra aluguel enquanto estiver hipotecada.
- Para desfazer, paga o valor da hipoteca mais 10% de juros.
- Propriedade com construções: vender as construções antes de hipotecar.

## 7. Prisão
- Entra por: casa "Vá para a Prisão", carta ou três duplas seguidas.
- Sair: pagar 500 Dólas, usar carta de saída livre ou tirar dados iguais (até 3 tentativas; na terceira, paga e sai).
- Quem está preso ainda recebe aluguel e pode negociar.

## 8. Cartas
- Dois baralhos: Sorte e Revés. São embaralhados no início. A carta usada vai para o fim do baralho.
- Lista de cartas com texto e efeito: [DEFINIR]. Serão 16 cartas originais por baralho, geradas no início da Fase 2 para revisão.

## 9. Impostos e Largada
- Passar pela Largada: recebe 2.000 Dólas.
- Casas de imposto: pagam 2.000 Dólas ao banco (valor ajustável quando a lista de casas for definida).
- Parada Livre: nada acontece.

## 10. Negociação entre jogadores
- Só pode ser feita durante o próprio turno.
- Uma proposta contém dinheiro, propriedades e cartas de saída livre de cada lado.
- Propriedades com construções não podem ser negociadas até as construções serem vendidas.
- Propriedades hipotecadas podem ser negociadas. Quem recebe escolhe na hora: desfaz a hipoteca (valor + 10%) ou paga só os 10% de juros e a mantém hipotecada.
- O outro jogador pode aceitar, recusar ou fazer contraproposta.

## 11. Falência
- Quem não consegue pagar uma dívida precisa vender construções e hipotecar para levantar dinheiro.
- Se ainda não bastar, está falido: todos os bens vão para o credor. Se a dívida era com o banco, as propriedades vão a leilão.

## 12. Bots
- Níveis: fácil, médio, difícil.
- Fácil: compra quase tudo o que pode e nunca negocia.
- Médio: compra com critério, constrói e aceita trocas claramente vantajosas.
- Difícil: avalia grupos de cor, bloqueia adversários, propõe trocas e mantém reserva de caixa.
- Bots devem seguir exatamente as mesmas regras de um humano.
- Bots sempre aceitam a proposta de Hora Extra (seção 14).

## 13. Regras da casa (ligar/desligar na criação da sala)
- [x] Leilão ao recusar compra (ligada por padrão)
- [ ] Dinheiro acumulado na Parada Livre
- [ ] Receber o dobro ao parar exatamente na Largada
- [ ] Sem aluguel enquanto o dono está preso
- [ ] Modo curto (limite de rodadas)

## 14. Hora Extra (overtime)
- Qualquer jogador vivo pode propor a Hora Extra a qualquer momento. Ela só começa se **todos** os jogadores vivos aceitarem. Bots sempre aceitam.
- Durante a Hora Extra, todo pagamento por prejuízo é multiplicado (padrão: **dobro**). Isso vale para aluguéis, impostos, multas, cartas de pagar e a saída da prisão.
- Não mudam: o que se recebe (Largada, cartas de receber) e os preços de compra, construção, venda de construção e hipoteca.
- Prazo: **10 rodadas** a partir do início da Hora Extra (padrão). Se ninguém falir até lá, vence quem tiver o maior patrimônio.
- Patrimônio = dinheiro + preço de tabela dos imóveis (metade, se hipotecados) + custo das construções.
- No menu de configuração da sala, o anfitrião ajusta: Hora Extra ligada/desligada, número de rodadas e multiplicador.

## 15. Comunicação
- A sala tem chat de texto e de voz, com botão de microfone (ligado/desligado).
- O chat de texto passa pelo anfitrião, como as ações do jogo.
- A voz usa chamadas de áudio diretas entre cada par de jogadores.
- Os bots não usam o chat.
- Sem servidor de retransmissão pago, a voz pode falhar em algumas redes (ex.: dados móveis). A interface avisa quando isso acontecer, e o texto continua funcionando.
