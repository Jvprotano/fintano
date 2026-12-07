# Funcionamento do FinTano — base V17

Uso pessoal de um único usuário, exclusivamente em notebook e computador, em telas grandes, com mouse e teclado. KISS: mostrar o que ajuda a decidir ou agir, com detalhes sob demanda.

Este documento descreve a base atual. Melhorias ainda não entregues estão em [prioridades](prioridades.md).

## Responsabilidade das abas

| Aba | Função |
| --- | --- |
| Ciclo | Registrar recebido/pago, acompanhar verba para Desejos, consultar prévia do próximo ciclo e revisar o fechamento. |
| Planejar | Editar o plano da competência ativa ou consultar e criar cenários independentes com renda, descontos, custos, Desejos e aporte. Fixar a referência do plano real para comparação posterior. |
| Cartões | Conferir/importar compras por ciclo, separar minha parte e confirmar faturas pagas pelo valor total. |
| Patrimônio | Consultar e registrar posições, reserva, metas, bens, dívidas e livros de movimentos. |
| Futuro | Consultar projeção e premissas; agrupar metas e dividir entradas previstas entre elas; acompanhar ocorrências, registrar ou vincular fatos. |
| Histórico | Consultar fechamentos, diferenças contra o plano, evolução e faturas antigas sem cartão identificado; acessar a correção dos registros. |
| Dados | Filtrar registros e consultar a evolução das faturas por cartão e dos custos fixos em conta, por categoria ou custo. |

A navegação segue a ordem da tabela, com o mesmo destaque visual para todas as abas. Os atalhos numéricos acompanham essa ordem: **5** abre Futuro e **6** abre Histórico.

## Configurações

O menu de três pontos → **Configurações** reúne ajustes de uso ocasional: competência ativa, teto pessoal somando todos os cartões, cadastro de cartões, fechamento, vencimento, limite do banco e correção de calendário/faturas. Todos os cards são recolhíveis pelo cabeçalho, com mouse ou teclado, e começam recolhidos. Cada seção guarda sua preferência de aberta ou fechada neste navegador. A tela permite voltar à aba de origem; as abas principais continuam disponíveis.

O cabeçalho mostra o ciclo apenas como referência visual. Para corrigir a competência operacional, escolher **Ciclo ativo → Revisar alteração → Ativar ciclo** em Configurações. A mudança exige confirmação, define o padrão dos novos lançamentos e edições e não transfere fatos entre ciclos, confirma pagamentos ou fecha o mês. O fechamento e a virada normal continuam na aba Ciclo; consultar o passado continua no Histórico. A competência específica de uma movimentação permanece no formulário correspondente.

O **Teto pessoal mensal** fica em **Configurações → Cartões e vencimentos**. A aba Cartões mostra o uso e o valor disponível. Sem cartões cadastrados, a aba oferece um atalho para o cadastro em Configurações. Renda, descontos, custos, Desejos e aporte continuam em Planejar, pois pertencem ao plano da competência; as premissas de simulação continuam junto à projeção no Futuro.

**Dados e backup** reúne exportação/importação. **Recuperação e limpeza**, recolhida inicialmente, dá acesso às cópias automáticas, ao original pré-migração quando disponível e à limpeza com confirmação. Importar/restaurar conserva a conferência antes da substituição. Exportar backup também continua como atalho no menu de três pontos, junto aos atalhos de teclado.

## Cotações e metas em moeda estrangeira

**Configurações → Cotações para metas** mostra Euro (EUR) e Dólar americano (USD), com a PTAX de venda do último fechamento publicado pelo Banco Central, a data de referência e o custo efetivo utilizado. A consulta pública não exige conta ou chave e não recebe dados financeiros. A busca automática vem ativa, consulta ao abrir quando a referência não foi buscada nas últimas seis horas e verifica novamente a cada seis horas ou ao voltar à janela. **Atualizar cotações** permite consultar a qualquer momento, mesmo com a busca automática desativada. Uma falha conserva a última cotação e permite ajuste manual; referências com mais de quatro dias são sinalizadas para conferência.

Em **Ajustar**, informar custos percentuais estimados sobre a PTAX ou escolher **Usar meu custo efetivo** e informar quantos reais custam uma unidade da moeda, já incluindo tarifas e tributos. O custo manual prevalece, sem receber novamente o percentual estimado; consultas automáticas continuam mostrando a referência do Banco Central, sem sobrescrever o ajuste. Desmarcar o custo manual volta a usar a referência mais os custos configurados. Salvar/cancelar conserva o rascunho em falhas e recusa ajustes concorrentes da mesma moeda.

No cadastro de uma meta, escolher BRL, EUR ou USD e informar o valor na unidade correspondente. O prazo opcional **Dinheiro pronto até** é o mês em que os recursos precisam estar preparados. Metas estrangeiras permitem uma **Margem de segurança (%)**, separada dos custos de câmbio. A necessidade em reais é alvo × custo efetivo × (1 + margem/100), arredondada em centavos. Livros de aportes e resgates e totais patrimoniais permanecem em reais; posições e destinações também podem guardar quantidades em moeda estrangeira; mudar cotação não cria movimentos, rendimentos ou mudanças nos fechamentos passados.

O objetivo em moeda estrangeira aparece em destaque; a meta mostra reais destinados, equivalente estimado, percentual coberto e falta nas duas moedas. O progresso e o ritmo mensal consideram a margem quando informada. O equivalente representa o que os reais comprariam pelo câmbio utilizado, sem afirmar que a moeda já foi comprada. Posições em moeda estrangeira guardam as quantidades já compradas, conforme o fluxo abaixo.

**Editar objetivo e prazo** abre uma edição com salvar/cancelar para moeda, alvo, prazo e margem. Trocar a moeda limpa o valor-alvo do rascunho e exige informar o novo objetivo; nenhum saldo guardado é convertido. Metas existentes permanecem em reais até alteração explícita. A moeda não é inferida pelo nome da viagem.

Sem cotação, a quantidade já disponível na moeda da meta continua conhecida. O Futuro calcula saldo projetado e falta na própria moeda quando as fontes já estão nessa unidade. Saldos em outra moeda precisam de cotação para entrar no cálculo. Os grupos e o ritmo conjunto ficam parciais quando falta a conversão para reais, e a divisão automática de entradas ignora necessidades sem cotação. Metas de diferentes moedas são somadas pelo equivalente em reais. Entradas previstas são destinadas em reais e aparecem separadas do dinheiro guardado.

## Posições em euro e dólar

Na criação de uma posição em Patrimônio, selecionar a moeda e informar a quantidade já disponível. Um saldo anterior é avaliado pela referência do Banco Central e não consome verba do ciclo; para um aporte inicial, informar também os reais efetivamente pagos. Na posição existente, **Dados da posição → Cadastrar saldo em moeda** permite informar explicitamente a moeda, o saldo exato do extrato e a data. Nenhuma quantidade é deduzida do saldo antigo em reais; o histórico em reais é conservado. A moeda fica definida para essa posição, sem reinterpretar o histórico como outra moeda.

A posição destaca a quantidade nativa e mostra seu equivalente patrimonial em reais. A avaliação patrimonial usa a referência do Banco Central, sem custos de compra nem margem da meta. Sem nova referência, conserva a taxa da última avaliação conhecida. Atualizar o câmbio muda o equivalente em reais, sem criar aporte ou alterar quantidades, fluxos ou fechamentos passados. A variação contra o livro em reais inclui a variação cambial e os custos efetivamente pagos.

**Comprar / aportar moeda** registra juntos a quantidade efetivamente recebida e os reais pagos, com tarifas e tributos, data real e competência. **Resgatar para reais** informa quantidade retirada e reais efetivamente recebidos. Transferências entre posições exigem a quantidade de cada ponta estrangeira e conservam os vínculos de uma única operação. O livro continua em reais e exibe também a quantidade e a moeda quando registradas. Desfazer um movimento reverte suas quantidades e seus reais juntos, recusando saldo insuficiente. Movimentos anteriores ao cadastro da moeda mantêm os valores originais em reais e não recebem quantidades presumidas.

**Conferir saldo em moeda** atualiza a quantidade atual por extrato, sem lançar aporte. Inclui todos os movimentos já registrados. Posições de previdência vinculadas à folha não aceitam esse cadastro, pois exigem divisão pessoal/empresarial em reais.

Uma meta ligada a 100% de uma posição na mesma moeda usa diretamente o saldo nativo: € 400 contam como € 400 mesmo que o câmbio e os custos configurados mudem. Sua falta em euros considera alvo e margem; somente a parte ainda não comprada usa o custo estimado de compra. Outras fontes continuam sendo avaliadas em reais e convertidas como estimativa. Ao dividir uma posição em euro ou dólar entre metas, **Valor fixo destinado** usa a moeda da posição, mesmo quando a meta tem outra moeda. A quantidade destinada fica estável com mudanças do câmbio; seu equivalente em reais acompanha a avaliação da posição. O limite considera as outras metas, inclusive vínculos arquivados; uma queda do saldo sinaliza a parcela sem cobertura, sem apagar a destinação. O vínculo de 100% continua acompanhando toda a quantidade. Destinações antigas salvas em reais conservam seu comportamento e mostram o equivalente atual: editar o campo ou escolher **Fixar** grava explicitamente a quantidade exibida, limitada ao saldo disponível. Abrir a tela ou atualizar cotações não converte destinações antigas. A posição participa uma única vez do patrimônio.

A projeção mantém a cotação de referência constante e aplica as premissas de rentabilidade, contribuições e saídas às fontes; quantidades futuras são hipóteses, com conversão de aportes futuros pela referência simples, sem antecipar tarifas efetivas de operações ainda não registradas. A fotografia para análise informa a quantidade efetivamente disponível na posição, separada do equivalente patrimonial em reais.

## Plano, referência e simulação

Cada competência tem seu próprio plano, inicialmente derivado do modelo recorrente. Abra **Plano do ciclo** no seletor de planejamento para editar a competência ativa. As alterações são salvas automaticamente e usadas no Ciclo e nas projeções.

Selecionar um cenário salvo, como **IDEAL**, abre em Planejar a renda, descontos, custos, Desejos, aporte e destinos daquele cenário, com seus próprios totais. Os indicadores da simulação usam valores planejados. As outras abas continuam usando o plano da competência ativa. **Voltar ao plano do ciclo** reabre esse plano. Um cenário chamado **Atual** aparece pelo nome em **Cenários salvos** e pode ser o modelo dos próximos meses.

Para experimentar, usar o seletor → **Criar variação**, informar o nome e **Criar cenário** antes de alterar os valores. A variação copia o plano exibido completo e começa independente do modelo. Editar um cenário cria um rascunho. **Salvar cenário → Revisar gravação → Salvar cenário** guarda suas alterações no cenário escolhido ou em um novo. **Descartar alterações** recupera o cenário salvo. Rascunhos permanecem ao alternar cenários e abas na mesma sessão, mas ficam fora do backup. O navegador avisa antes de sair se houver rascunhos. Ao reabrir a aplicação, a consulta começa no plano do ciclo.

Fixar plano do ciclo guarda uma cópia independente com data, uma vez por competência. Ajustes posteriores preservam a referência. O fechamento compara custos fora do cartão, Desejos fora do cartão, investimentos pessoais e cartão com essa referência. Sem referência fixada, compara com o plano vigente no fechamento. Não reconstruir uma intenção original que não foi registrada.

Em um ciclo aberto e sem referência, **Fixar plano do ciclo** guarda a referência dos valores em uso. A partir de um cenário salvo, **Revisar para usar e fixar** compara os totais planejados. **Usar e fixar neste ciclo** substitui o plano da competência ativa e guarda a referência na mesma gravação. A confirmação mantém o ciclo aberto, os fatos registrados e o modelo recorrente. A adoção exige preservar os itens já registrados e sua forma de pagamento em conta, além de custos vinculados a dívidas em aberto. Se os dados mudarem durante a revisão, é preciso revisar novamente.

**Salvar plano como cenário** copia o plano completo para um cenário existente ou novo, incluindo renda, descontos, custos, Desejos, aporte e destinos. O plano do ciclo continua aberto na tela após gravar. Revisar o destino e a renda antes de **Salvar cenário**. Cancelar descarta a gravação. Falha mantém o formulário e o rascunho. Uma origem modificada por outra operação exige reabrir o cenário, preservando o rascunho para conferência.

**Usar como modelo dos próximos ciclos** define esse cenário como origem dos novos meses e atualiza também os planos futuros do modelo anterior ou do cenário escolhido que ainda estejam intactos. Planos editados, fixados, fechados ou com folha/custos/Desejos/extras realizados são preservados. Atualizar o cenário que já é o modelo inclui esse alcance. Um novo cenário ou outro cenário existente pode ser salvo separadamente, desmarcando a opção. O plano atual e sua referência fixada permanecem preservados; salvar cenário não registra recebimentos ou pagamentos.

Exemplo: editar a renda de novembro de R$ 8.800 para R$ 8.980 no **Plano do ciclo** salva novembro imediatamente. Para usar o novo salário em dezembro e nos meses seguintes, salvar o plano no cenário **Atual** com **Usar como modelo dos próximos ciclos**. A prévia passa a usar esse modelo, salvo se dezembro já tiver um plano protegido pelas condições acima. Para estudar uma renda de R$ 12.000, criar **IDEAL**, alterar a renda e os gastos e salvar com a opção de modelo desmarcada. Ao voltar ao plano de novembro, a renda planejada continua em R$ 8.980.

## Ciclo e cartão

O ciclo ativo é a competência padrão dos lançamentos. A data real existe para auditoria e cálculo de tempo; não muda a competência automaticamente.

Exemplo: o salário do fim de setembro financia outubro. A fatura de cada cartão associada a outubro pode vencer no próprio outubro ou em novembro, conforme seu calendário. O vencimento do cartão e a competência operacional são conceitos diferentes. A data original de uma compra parcelada não reatribui sua parcela atual.

Cartões usa **Este ciclo** e **Próximo ciclo**, ancorados na competência operacional para todos os cartões. Confirmar o pagamento de um cartão preserva sua composição e mantém as parcelas pagas na lista deste ciclo, com estado textual, data e acento verde; elas não têm edição comum. A próxima parcela continua em Próximo ciclo. Só a virada operacional avança o período consultado. O total do ciclo conserva as faturas pagas; Ainda a pagar ao banco exclui apenas as já pagas.

Novas compras em um cartão cuja fatura deste ciclo já foi paga entram no próximo ciclo, com aviso no formulário. Importação exige escolher Próximo ciclo nessa situação; faturas pagas não podem ser substituídas ou reimportadas. Trocar o cartão de uma compra mantém sua competência e recusa uma fatura de destino já paga.

O fechamento permite **Confirmar pendentes e virar ciclo**. A revisão mostra os cartões, meses de vencimento e o valor total ao banco, incluindo faturas anteriores abertas com lançamentos. A confirmação grava os pagamentos e a virada juntos. Créditos excedentes passam uma vez para a fatura seguinte. Também é possível fechar apenas o ciclo e deixar faturas com lançamentos em aberto.

No Ciclo, **Minha parte da fatura** e a previsão de caixa descontam a parte pessoal já reservada para pagamento. O total ainda a pagar ao banco permanece integral; reserva não equivale a pagamento e não altera o valor da despesa preservada no Histórico.

Uma fatura sem lançamentos vale R$ 0,00 automaticamente na consulta, no Ciclo e na prévia. Ao pagar faturas ou virar o ciclo, o FinTano pula vencimentos vazios sem registrar pagamento para eles. Se um pagamento antigo foi registrado sem valor total disponível, a leitura continua parcial.

**Faturas dos cartões** mostra as faturas do ciclo com lançamentos, mesmo quando antecipações ou abatimentos zeram o saldo. Pagamentos antigos desse ciclo sem composição continuam visíveis quando há valor movimentado ou o total é desconhecido. Faturas anteriores pendentes continuam disponíveis para confirmação. Se não houver fatura para mostrar, o painel fica oculto.

Cadastrar cartão exige somente o nome. Dias de fechamento e vencimento e limite do banco são opcionais. Cartões novos começam atribuídos ao ciclo ativo, inicialmente com vencimento no mês seguinte. A fatura anterior começa zerada.

Em **Configurações → Cartões e vencimentos**, use **Remover** na linha do cartão e confirme. A ação fica indisponível quando há lançamentos, histórico de faturas ou registros de terceiros vinculados. O motivo aparece ao lado do controle.

Em **Configurações → Cartões e vencimentos**, informar **Vence dia** uma vez. **Faturas dos cartões** mostra o vencimento completo de cada fatura usando esse dia e seu mês de vencimento. Se o dia não existir no mês, usa o último dia disponível; a referência não ajusta feriados ou fins de semana. Sem dia cadastrado, mostra **Vencimento não informado**. Após confirmar o pagamento, conserva a data da fatura paga e mostra também o próximo vencimento; ao virar o ciclo, a data principal acompanha a nova fatura. Faturas anteriores pendentes mostram seu próprio vencimento.

Cada cartão tem um calendário independente: **no mesmo mês do ciclo** ou **no mês seguinte ao ciclo**. A consulta, os lançamentos, a importação e o fechamento usam essa definição; pagar avança apenas a fatura aberta daquele cartão. A prévia do próximo salário usa as faturas que vencem naquele mês civil, incluindo parcelas de cartões com calendários diferentes.

Em **Configurações → Cartões e vencimentos → Ajustar calendário e faturas de [cartão] → Preparar ajuste**, escolher o mês de vencimento da fatura aberta e sua relação com o ciclo. Informar motivo, **Revisar ajuste** e **Salvar ajuste de calendário**. Nada grava enquanto é rascunho; **Cancelar** ou Escape descarta. Mudanças nos dados durante a revisão recusam a gravação e conservam o rascunho.

A diferença de meses desloca todas as compras, parcelas seguintes, abatimentos e registros antigos de faturas vazias daquele cartão, preservando IDs, números de parcelas, valores e datas reais. **Corrigir também os meses das faturas já pagas deste cartão** desloca também seus vencimentos e composição; sem essa opção, as pagas permanecem intactas e uma colisão é recusada. A revisão apresenta antes/depois e diferenças nos fechamentos afetados. O Histórico conserva marcas patrimoniais e registra o motivo; calendário e registros relacionados são gravados juntos. Não refazer um pagamento para corrigir sua data de vencimento.

Se o caixa usa uma fatura antiga agregada sem cartão identificado, a correção guarda somente a diferença dos fatos deslocados, com motivo, sem sobrescrever o pagamento antigo. A revisão mostra esse efeito; a parte que ainda está aberta continua pendente até seu pagamento individual. Assim, mover uma cobrança para outubro também a faz participar do caixa de outubro, uma vez.

Exemplo no ciclo de outubro: Itaú pode ter fatura aberta de 05/11, Nubank de 13/11 e ML de 16/10. Para corrigir Nubank cuja Hering 1/5 paga foi registrada em novembro, ajustar a aberta para novembro, manter **mês seguinte** e incluir pagas: Hering 1/5 passa para outubro, 2/5 para novembro e 3/5 para dezembro. Para ML com Umbro 1/3 registrada em novembro, ajustar a aberta para outubro e escolher **mesmo mês**: 1/3 passa para outubro e 2/3 para novembro. O ciclo ativo continua outubro.

Novas compras manuais começam com a área Desejos selecionada; é possível escolher outra área ou deixar sem classificação. Após salvar, a próxima compra mantém a última Área e o texto de OBS/DE (pessoa ou observação), assim como a data e o cartão, enquanto o formulário estiver aberto. Limpar OBS/DE também mantém o campo vazio para a próxima compra. O bloco Faturas dos cartões pode ser recolhido pelo cabeçalho e guarda essa preferência no navegador.

Para renomear uma compra editável, digite no campo **Descrição** da linha. O nome é salvo com **Enter** ou ao sair do campo, preservando os espaços entre palavras.

Na lista de **Cartões**, a consulta ocupa um único painel compacto: Este ciclo/Próximo ciclo/Importar, mês consultado e valor a pagar ficam no cabeçalho; busca, cartão, **Filtros**, **Abatimento avulso** e **Exportar relatório** dividem a faixa seguinte. A busca combina palavras na descrição/cartão/OBS/DE com o cartão selecionado. **Filtros** abre pessoa ou observação (com sugestões dos textos registrados), participação na compra (com parte minha, com parte de outras pessoas, só minhas, só de outras pessoas ou compartilhadas), tipo (sem parcelamento, parceladas, assinaturas ou abatimentos), área, pagamento, intervalo da data real da compra e valor mínimo/máximo da linha na fatura. O botão indica quantos critérios estão ativos, mesmo recolhido. Participação e área filtram compras, sem atribuir abatimentos a uma pessoa ou área.

Datas são inclusivas. `DD/MM` consulta dia/mês sem presumir ano; `20/12` a `10/01` cruza dezembro. `DD/MM/AAAA` exige ano registrado na compra; as duas pontas, quando preenchidas, precisam usar o mesmo formato. Datas ausentes, inválidas ou sem o ano exigido não entram no intervalo. Datas ISO completas registradas também são reconhecidas. Valores comparam o total da linha/parcela, não o saldo restante nem a soma de todas as parcelas.

Os filtros permanecem ao alternar Este ciclo/Próximo ciclo, durante a permanência na aba. Afetam somente os lançamentos e os totais do recorte; faturas, pagamentos, teto e resumos gerais continuam completos. No cabeçalho da consulta, **A pagar** destaca o saldo dos lançamentos exibidos, com indicação de recorte filtrado quando houver critérios ativos. Exclui compras antecipadas e faturas já pagas e desconta os abatimentos aplicáveis. **Detalhes** abre a parte pessoal e a de outras pessoas ainda devidas, o total das compras e, quando existentes, os valores antecipados ou reservados, o pago em faturas e os abatimentos aplicados. Essa composição começa recolhida. O rodapé conta todos os lançamentos exibidos. **Limpar filtros** restaura a consulta completa. A filtragem não altera registros financeiros nem o backup.

**Exportar relatório**, junto aos filtros de Cartões, abre diretamente uma leitura dos lançamentos exibidos no ciclo selecionado, preservando todos os filtros e a ordenação, sempre com o valor integral de cada linha. Na nova aba, **Salvar PDF / Imprimir** abre a impressão do navegador; escolher **Salvar como PDF** para gerar o arquivo compartilhável. O documento usa fundo claro, título genérico, cabeçalho da tabela repetido nas páginas, cartão, data real, descrição, parcela, pessoa/observação e valor, com **Total a pagar** em destaque no início e no fim. Total das compras e valores já antecipados, reservados, pagos em faturas ou abatidos aparecem como informação secundária. Não identifica os filtros usados nem explica a exportação. O mês de vencimento aparece uma única vez como referência no cabeçalho; se os lançamentos tiverem vencimentos em meses diferentes, a referência reúne esses meses. A data e hora de geração ficam discretas no canto direito do rodapé.

O texto livre de pessoa/observação seleciona compras, sem atribuir ou dividir automaticamente valores entre pessoas. Tela e relatório usam o mesmo cálculo em centavos: o total das compras inclui as pagas/antecipadas, enquanto o valor a pagar exclui antecipações e faturas já pagas. Uma compra antecipada em fatura paga é descontada uma única vez. Abatimentos reduzem apenas a parte pessoal ainda devida na mesma identidade de cartão e vencimento; excedentes não reduzem outras faturas nem a parte de outras pessoas. Na consulta filtrada, somente os lançamentos exibidos participam do cálculo. Essas explicações não são incluídas no documento compartilhável. A exportação é somente leitura e não altera o backup. Sem lançamentos ou com filtros inválidos, não permite gerar o relatório. Se o navegador bloquear a nova aba, a aplicação orienta a liberá-la.

Na linha do lançamento, **Já paguei antecipado** tira o valor da fatura e do teto pessoal. **Já tenho reservado** mantém o valor na fatura e no limite utilizado pelo banco, mas desconta a parte pessoal do teto configurado; use quando o dinheiro já está separado e será usado para pagar a fatura depois que fechar. As duas marcações são exclusivas e podem ser desfeitas pela mesma ação. A reserva não registra pagamento nem altera o caixa.

**Antecipar parcelas**, na linha de uma compra parcelada em **Este ciclo**, abre um modal sobre a lista. Escolha a quantidade ou use **Todas**, confira o valor e selecione **Confirmar antecipação**. **Cancelar** ou Escape fecha sem registrar a antecipação. A lista mantém a posição de rolagem.

Separar total a pagar ao banco, parte pessoal, valores de terceiros e valores antecipados ou reservados. Antecipação é dinheiro já pago; reserva continua pendente na fatura, mas não consome o teto pessoal; recompensa é abatimento sem nova saída. Créditos excedentes passam para a próxima fatura sem repetir movimento de caixa.

O envelope Cartão inclui seus itens filhos. Não somar novamente seus detalhes ou contabilizar a mesma compra como conta e fatura.

## Importação e terceiros

A colagem é revisada antes de gravar: linhas aceitas, descartadas com motivo, compras novas, alterações e possíveis duplicatas. Descrição, data e parcela identificam uma compra existente; quando a identidade é ambígua, a linha fica ignorada até decisão explícita. Repetir a colagem preserva o ID das compras reconhecidas. Substituir mostra o que sairá, inclusive abatimentos e vínculos, e alcança somente a fatura e o cartão selecionados. Dados alterados depois da revisão exigem nova conferência.

Você paga a fatura inteira e sua mãe repassa exatamente a parte dela antes do vencimento. A diferença entre o total da compra e **Minha parte** é considerada recebida nesse fluxo, sem cadastro, cobrança, pendência ou confirmação de reembolso. O nome livre da compra continua disponível como contexto.

Somente a parte pessoal entra nas despesas, no fluxo pessoal do Ciclo, na verba para Desejos e na prévia do próximo ciclo. A parte da sua mãe permanece no total a pagar ao banco, mas seu repasse não é renda nem dinheiro adicional para alocar. Não registrar esse repasse como entrada extra.

Exemplo: compra de R$ 300, sendo R$ 100 pessoais e R$ 200 da sua mãe, exige R$ 300 ao banco e consome apenas R$ 100 dos seus recursos. Pagar a fatura, virar o ciclo ou importar a compra não cria adiantamento ou valor a receber. A prévia identifica **Minha parte da fatura** para explicitar o valor descontado do próximo salário.

Registros antigos de devoluções e fechamentos permanecem preservados no backup por compatibilidade e auditoria. Não participam dos cálculos do ciclo ativo nem das prévias, e não exigem operação para quitar pendências antigas.

## Realizado, verba e fechamento

Previsão não é dinheiro disponível. Campo ausente significa desconhecido; zero informado é conhecido. Confirmar como no plano registra a confirmação, inclusive sua origem. Estimativas ajudam a planejar compromissos, mas não são recebimentos ou pagamentos confirmados.

Em **Ciclo → Custos em conta**, os botões **+** e **−** guardam cada ajuste junto com o total, na competência ativa. Após confirmar com **OK** ou **Enter**, o campo fica vazio e com foco para receber outro valor. Clique novamente no botão ativo para fechar. Abaixo de cada custo aparecem discretamente os três últimos lançamentos, do mais recente ao mais antigo, com sinal, valor, data e hora. Uma redução limitada pelo zero registra somente o valor efetivamente reduzido. Editar o total diretamente não cria um lançamento; limpar o custo também limpa sua lista. Totais antigos não têm lançamentos reconstruídos por inferência.

**Verba para Desejos** = recursos do ciclo − faturas com vencimento no ciclo − contas do ciclo − aporte comprometido − extraordinários que precisam desses recursos. Desejos não são subtraídos antes de calcular a própria verba; destinações realizadas são mostradas depois.

No resumo do Ciclo, **Verba antes de Desejos** usa os custos informados e o plano dos itens ainda sem valor, além das pendências conhecidas. **Saldo após Desejos destinados** desconta também as destinações efetivamente registradas fora do cartão. Custos informados parcialmente, como supermercado e combustível, ainda podem crescer; essa leitura não pressupõe que todo o plano será consumido.

**Saldo projetado pelo plano** considera o consumo do restante do plano vigente em cada custo e Desejo em conta, mantendo o maior entre planejado, realizado e compromisso conhecido por item. Assim, gastar acima do plano em um item não é compensado pelo valor ainda não consumido de outro. A tela informa a reserva adicional de custos e Desejos em relação ao saldo pelos valores atuais. Por exemplo, mercado planejado de R$ 1.330 e registrado de R$ 295,55 reserva mais R$ 1.034,45 na projeção. Compromissos já incluídos pela agenda não são duplicados; faturas, aporte líquido e extraordinários continuam considerados uma vez. Itens no cartão participam pela fatura, sem somar seus planos novamente. A projeção usa a renda recebida, sem acrescentar entradas futuras, e só mostra saldo com folha e faturas conhecidas. Nenhum desses saldos representa saldo bancário conferido. Calcular a projeção não confirma o plano, registra pagamentos ou muda a referência fixada.

O aporte comprometido considera o líquido executado e o restante programado. Com renda de R$ 5.000, fatura de R$ 1.000, contas de R$ 2.000 e aporte de R$ 1.000, a verba é R$ 1.000. Executar R$ 400 desse aporte mantém a verba; executar R$ 1.200 reduz para R$ 800.

Renda recebida mostra somente folha e extras. Resgate é uso de patrimônio existente. No orçamento, resgates e aportes do mesmo ciclo se compensam antes de comparar o aporte líquido ao programado: resgatar R$ 1.000 e reaplicar R$ 1.000 em outra posição não aumenta a verba para Desejos nem cumpre o aporte do plano. Se os resgates excederem os aportes, o excedente aparece separadamente como recurso patrimonial usado no ciclo. O fluxo registrado conserva entradas e saídas brutas, sem alterar os livros. Para novas mudanças entre posições, usar a transferência em Patrimônio.

Fluxo registrado é entrada efetiva menos saída efetiva. Sem abertura e conciliação bancárias completas, não representa o saldo disponível da conta.

Entradas extras recebidas e saídas extraordinárias pagas começam recolhidas no Ciclo. O total e previsões pendentes continuam visíveis. Futuro só vira realizado mediante registro de recebimento/pagamento; vínculos identificam a ocorrência correspondente.

Fechar exige confirmação da folha, custos e Desejos fora do cartão, além de faturas conhecidas. A revisão permite resolver pendências antes de confirmar. Fechamento registra o ciclo no Histórico e avança uma vez; o plano não é convertido silenciosamente em pagamento.

## Movimentos em Patrimônio

Aportes e resgates nos livros das posições/metas registram caixa e aporte líquido. O valor do resgate precisa existir na origem; não é reduzido silenciosamente. A seção recolhida de movimentos permite transferir entre posições e metas de acumulação, incluindo a reserva, ou amortizar uma dívida com recursos da conta ou de uma posição. Origem, destino, valor, ciclo e data real pertencem à mesma operação.

Transferir R$ 1.000 conserva patrimônio e aporte líquido; não cria entrada disponível. Amortização extraordinária reduz a dívida e consome os recursos uma vez. Se sair de uma posição, o resgate e a amortização se compensam no caixa, mantendo a redução da posição e do saldo devedor. Para amortizar o principal de uma parcela já confirmada no Ciclo, usar o custo vinculado à dívida: o principal reduz a dívida sem registrar a parcela outra vez. Ajustar saldo por extrato continua sem pagamento.

Remover uma movimentação vinculada desfaz todas as suas partes, inclusive caixa dos ciclos fechados, e mantém as marcas patrimoniais passadas. Se o destino já usou o saldo, a reversão é recusada até recomposição. Alterar competência move as partes juntas e preserva a data real; amortização de parcela já paga conserva o ciclo do pagamento.

## Patrimônio e passado

Saldo inicial compõe patrimônio, mas não aporte do ciclo. Tipo, competência e data dos movimentos têm significado próprio; observação livre não muda seu efeito financeiro.

Previdência descontada em folha é investimento pessoal e não sai novamente do caixa. Em Planejar, vincular cada previdência a uma posição de carteira e definir o desconto pessoal e a contribuição da empresa. Confirmar uma nova folha no Ciclo grava os dois aportes automaticamente nas posições vinculadas, na competência ativa. Reconfirmar atualiza os mesmos registros; corrigir ou limpar a folha concilia o saldo na mesma gravação. A contrapartida da empresa vai direto à previdência: não é renda recebida, não integra a base de orçamento, não financia Desejos nem cumpre o aporte pessoal programado. Aumentar essa contrapartida muda o saldo da previdência, sem mudar a verba do ciclo ou a prévia do próximo. O formulário manual da posição é para aportes pessoais extras pela conta; não repetir nele a folha ou a empresa.

Em Patrimônio → Posições, a previdência separa saldo pessoal, saldo da empresa com direito adquirido e saldo empresarial em carência. Conferir por extrato permite salvar saldo total, saldo total da empresa e quanto dela ainda está em carência, incluindo rendimentos, com salvar/cancelar. Novos aportes da empresa entram em carência; quando houver liberação pelo plano, atualizar a divisão pelo extrato. O sistema não presume datas ou regras de liberação. Direito adquirido não significa liquidez imediata.

Saldos antigos não têm divisão presumida: informar a composição do extrato uma vez. Até conhecer a divisão, a posição não financia metas nem permite saída de recursos no controle. A parcela conhecida em carência também não financia metas ou resgates/transferências; o saldo pessoal sai primeiro, seguido da parcela empresarial adquirida. O patrimônio total inclui o saldo condicionado, identificado como tal. Atualizar avaliação/divisão não cria aporte; o livro mostra separadamente os aportes automáticos pessoais e empresariais.

Folhas já confirmadas antes da automação não são relançadas, inclusive após limpar e reconfirmar. Sua composição patrimonial deve ser conferida por extrato; a automação começa nos ciclos com novas folhas. Destinos capturados na confirmação permanecem os mesmos após editar o plano. Correção de folha histórica com automação atualiza a posição atual, preservando a marca patrimonial do fechamento. Os aportes automáticos são corrigidos pela folha, sem exclusão ou mudança de competência isolada no livro.

Reserva, carteira e metas atribuem finalidade ao dinheiro existente; não duplicam ativos. Bens físicos e dívidas entram no patrimônio líquido. Destinar saldo a uma meta não cria dinheiro novo.

Em **Patrimônio → Metas**, cada meta com valor-alvo mostra o valor atual, o percentual alcançado e **Falta R$**, sem precisar abrir os detalhes. O restante considera somente o saldo atual da meta; entradas previstas não o reduzem. Metas atingidas ou ultrapassadas mostram falta de R$ 0,00; metas sem alvo não exibem restante.

Em **Patrimônio → Metas → Onde está o dinheiro desta meta**, marcar **100% da posição** vincula todo o saldo utilizável à meta. Aportes, resgates, transferências e avaliações passam a atualizar o progresso automaticamente, inclusive depois de zerar e recompor a posição. O vínculo continua acompanhando o saldo acima do alvo, sem criar movimentos na meta ou duplicar patrimônio. Na previdência, valores em carência ou com divisão desconhecida continuam excluídos.

Uma posição inteira é exclusiva de uma meta. Para ativar 100%, remover antes qualquer destinação da posição em outras metas, inclusive arquivadas. Desmarcar converte o vínculo para um valor fixo igual ao saldo utilizável atual; informar zero remove a destinação. Valores fixos continuam disponíveis para posições compartilhadas e não crescem automaticamente. Nenhuma destinação existente é convertida por inferência.

Fechamentos preservam folha, metas de comparação e marca patrimonial do fechamento. Aportes diretos históricos acompanham a competência do livro de movimentos. Consultar o passado não troca a competência operacional. Cadastros com fatos são arquivados em vez de apagar seu histórico.

Posições, reserva, bens e dívidas mostram a última data de avaliação informada. Salvar uma avaliação grava saldo e data juntos, sem aporte, resgate ou pagamento. Cancelar não grava; vazio não confirma zero; conflito de revisão ou falha conserva o rascunho. O extrato precisa incluir os movimentos já registrados. Movimentos posteriores ajustam o saldo sem mudar a data da última avaliação. Dados antigos sem essa data continuam identificados como desconhecidos; a data de exportação do backup não é presumida como avaliação.

Variação contra o livro compara o saldo com saldo inicial e movimentos líquidos. Não representa aporte do ciclo nem presume rentabilidade de um residual sem origem. O retorno anualizado usa a data da avaliação, exige histórico suficiente e fica indisponível quando há movimentos posteriores. A visão principal concentra patrimônio líquido, ativos financeiros e bens; os detalhes ficam em cada registro.

O comparador de taxas usa as taxas e o valor informados, antes de impostos e tarifas, sem garantir rendimento ou considerar liquidez e renegociação. A comparação mensal de moradia é parcial: juros e valorização estimada contra aluguel informado. Não inclui custo de oportunidade, impostos da operação, seguros, IPTU, condomínio e manutenção; valorização não paga a parcela.

## Destinos do aporte e reserva

Em Planejar → Plano de aportes, **Editar destinos** divide o aporte direto entre posições e metas de acumulação, por referências estáveis. Uma posição com finalidade Reserva é um destino da reserva; indicadores patrimoniais apenas acompanham fontes e não recebem promessa de aporte. Salvar registra intenção, sem alterar saldos ou criar movimentos. A edição usa salvar/cancelar, aceita Escape e preserva o rascunho em recusa ou conflito.

A capacidade é limitada pelo aporte escolhido e pelo que sobra do salário depois dos custos e Desejos, incluindo parcelas de dívida que não estejam cobertas por custos vinculados. A folha tem destinos próprios e não entra novamente nessa divisão. Dois destinos de R$ 800 não cabem em R$ 1.000: a gravação é recusada, com a diferença indicada. Reduzir depois a capacidade ou arquivar um destino exige revisar a divisão; uma divisão inviável não financia metas na projeção. Valores sem destino entram apenas no patrimônio geral projetado.

Os destinos pertencem ao plano da competência. Publicar esse plano como modelo recorrente leva a divisão aos próximos ciclos ainda intactos; planos futuros personalizados conservam seus próprios destinos. Classes de diversificação descrevem composição, sem reservar outra vez o mesmo aporte. Destinar saldo de uma posição a uma meta mantém o ativo contado uma vez; acompanhar saldo em um indicador não o reserva.

A reserva usa a média de custos fora do cartão mais Necessidades pessoais classificadas no cartão, nos últimos até seis fechamentos disponíveis, com mínimo de dois. Sem classificação suficiente, usa os custos pessoais do plano; zero conhecido continua zero. A fatura inteira não é somada novamente; Desejos e aportes ficam fora da base. O prazo simples depende somente do aporte explicitamente destinado às posições de reserva, sem supor rendimento ou destinação automática da renda fixa.

## Projeção mensal

Futuro começa por **Projeção e premissas**, aberto ao entrar na aba, com o gráfico e os controles da simulação. É possível recolher esse bloco pelo título. Em seguida vêm as metas e, ao final, as entradas e saídas esperadas.

Na projeção, é possível escolher **Base sem entradas** ou **Se as entradas ocorrerem**. A base usa os saldos atuais e o aporte possível, sem somar recebimentos ainda previstos, inclusive os marcados como confirmados. A hipótese acrescenta somente a parcela ainda esperada que se planeja guardar; receber continua diferente de aportar. Cancelamento, parcial, adiamento e vínculos usam a mesma conciliação da agenda.

O primeiro ponto considera o restante do aporte e as pendências conhecidas do ciclo ativo. A renda ainda não confirmada usa o plano, com indicação explícita. Os meses seguintes usam seus planos personalizados ou o modelo recorrente e os fatos já registrados naquela competência. Aportes e folha confirmados não são projetados novamente, inclusive quando têm competência futura. O aporte informado na simulação é limitado pela capacidade; contribuição da empresa fica separada e condicionada. Saldos em carência ou com divisão desconhecida não financiam saídas.

Uma saída ligada a custo ou cartão ocupa sua verba uma vez. Parcelas de dívida sem cobertura no plano reduzem a capacidade; faturas conhecidas e cobranças ainda não lançadas são comparadas com o plano do cartão sem repetir a mesma compra. Fatura sem total conhecido usa o maior entre a parte conhecida e o plano, com aviso. Extras reduzem o que pode ser guardado; apenas a insuficiência além dos recursos do mês exige patrimônio. A primeira insuficiência e a maior falta no horizonte são identificadas, mesmo no ciclo inicial.

Metas projetam as próprias fontes, incluindo saldo do livro, parcela destinada de posições, destinos mensais e, na hipótese, divisões explícitas de entradas por ocorrência. Indicadores acompanham as fontes escolhidas. Redução de dívida melhora os indicadores que a incluem. Saídas além do caixa mensal usam primeiro o patrimônio utilizável sem destinação, inclusive a parcela livre de posições compartilhadas. Se esses recursos acabarem, a projeção rateia o restante entre os saldos destinados às metas. Essa regra é uma hipótese de financiamento mensal.

Em **Metas no prazo**, saldo atual, alvo, saldo projetado e eventual falta aparecem em valores nominais na moeda da meta, com indicação de cobertura hoje e no prazo. Quantidades já disponíveis na própria moeda entram diretamente. Para estimar quanto os demais saldos comprariam, a projeção mantém o custo efetivo de Configurações ao longo do horizonte. A cobertura considera a margem cadastrada. No gráfico patrimonial, Nominal e Reais de hoje mudam todas as séries para a mesma unidade, inclusive dívidas. Taxas, valorização e inflação são premissas. Reinvestir parcelas liberadas preserva a regra de uso único da sobra quando a opção de incluir sobras já está ativa ou quando foi fixado um aporte na simulação.

## Metas e entradas previstas

Ao abrir uma meta de acumulação em **Patrimônio → Metas**, a seção **Onde está o dinheiro desta meta** mostra quanto do saldo utilizável de cada posição está sem destinação, descontando o valor já destinado à meta aberta e os vínculos de outras metas, inclusive arquivadas. A prévia mostra quanto a meta teria e quanto faltaria na moeda do objetivo. **Somar … à meta** acrescenta a sobra ao valor fixo da posição, na moeda da posição. Para destinar apenas parte da sobra, ajuste **Valor fixo destinado**. **Remover vínculo** libera a destinação daquela posição.

Use **Ocultar nesta meta** nas posições sem vínculo com a meta aberta. Para voltar a exibir uma delas, abra **Posições ocultas** e selecione **Mostrar nesta meta**. A preferência é guardada por meta neste navegador e afeta somente a lista. Posições vinculadas ficam sempre visíveis.

Em **Patrimônio → Metas**, **Total que falta** soma a necessidade restante de cada meta ativa, incluindo indicadores como a reserva. **Guardar por mês** soma o que falta dividido pelos meses disponíveis até o prazo de cada meta, do ciclo ativo ao mês final, incluindo ambos. Cada parcela é arredondada para cima em centavos e aparece também na linha da meta. O ritmo diminui conforme os objetivos são cumpridos. Os totais comparam as necessidades individuais; indicadores podem acompanhar fontes já medidas por outros objetivos e não representam outra destinação patrimonial.

Essa leitura usa somente os saldos atuais vinculados, sem antecipar rendimentos, aportes planejados ou entradas previstas. Uma sobra em uma meta não cobre automaticamente outra. Metas estrangeiras usam as quantidades já disponíveis, o câmbio configurado e a margem. Metas arquivadas ficam fora dos totais; ausência de cotação ou valor-alvo deixa o resumo parcial. Metas sem prazo ou com prazo vencido conservam sua falta no total, mas exigem definir/revisar o prazo para entrar no ritmo mensal. O resumo anterior de “destinado” somava apenas o dinheiro vinculado aos objetivos de acumulação, sem representar o total aplicado.

Em Futuro, **Organizar grupos** reúne metas de acumulação pelo mesmo nome, como Eurotrip 2027. O grupo soma os objetivos e suas necessidades; não cria outro saldo. Indicadores patrimoniais ficam separados. A edição tem salvar/cancelar e recusa uma revisão desatualizada.

**Destinar entradas** escolhe uma ocorrência concreta, como o décimo terceiro de dezembro/2026, e divide valores entre várias metas. **Dividir pelo que falta** sugere uma divisão proporcional às necessidades restantes após as outras entradas destinadas, limitada à parcela que se planeja guardar e ao que falta para cada meta. É possível ajustar os valores antes de salvar. Destinações a metas de outros grupos são preservadas e consomem a mesma verba. Um valor destinado nesta ocorrência não é repetido automaticamente no décimo terceiro do ano seguinte. A associação antiga “Meta relacionada” continua sendo apenas contexto.

O resumo mostra dinheiro já guardado, falta sem as entradas, entradas que cobrem as metas e falta se elas ocorrerem, com o ritmo mensal até os prazos. Os totais do grupo e as entradas usam reais. Os detalhes mostram a origem dos valores, o saldo e a falta na moeda de cada meta. Só entradas previstas até o mês-alvo reduzem a necessidade condicional; entradas posteriores e atrasadas são identificadas. Metas sem prazo ou com prazo vencido não entram no ritmo mensal. Uma entrada acima da necessidade de uma meta deixa uma sobra que pode ser redestinada ao revisar a divisão.

Receber não é guardar. Em recebimentos parciais, a parcela ainda esperada de cada destinação cai proporcionalmente ao restante da entrada. A parcela recebida aparece como contexto e só conta no guardado quando destinada à posição/meta em Patrimônio. Cancelar ou adiar para depois do prazo retira a cobertura prevista, preservando os fatos e a divisão. Reduzir o valor ou o percentual guardado exige primeiro ajustar uma divisão que exceda a nova verba.

Exemplo: metas de R$ 14.350, com R$ 1.000 já destinados, exigem R$ 13.350 sem depender de entradas. Destinar R$ 7.500 do décimo terceiro e R$ 1.200 do dissídio deixa R$ 4.650 a guardar se ambas ocorrerem, ou R$ 465/mês de outubro/2026 a julho/2027, incluindo esses meses. A base continua exigindo R$ 13.350. Os totais deste planejamento são nominais em reais. Metas em euro e dólar usam o custo de câmbio configurado e sua margem de segurança; o valor resultante é uma estimativa revisável, sem prever a cotação na data da viagem. Ajustar alvo e prazo da meta conforme o orçamento e a data em que os recursos precisam estar preparados.
## Ocorrências e agenda

A lista principal de Futuro ordena cada previsão pela próxima ocorrência pendente conciliada. O resumo mostra data e restante, incluindo vencidas e parciais; realizar uma ocorrência avança para a próxima. O detalhe permite consultar outras ocorrências e os registros realizados/cancelados.

Entradas e saídas esperadas também pode ser recolhido pelo cabeçalho. Esse bloco e Faturas dos cartões começam abertos e conservam a última escolha de exibição no navegador.

Editar permite escolher esta ocorrência ou esta e próximas pendentes. A identidade mantém o mês original mesmo após adiamento; data prevista e competência realizada continuam distintas. As liquidadas guardam a definição que acompanhou seus fatos e não são reabertas por uma revisão da série. Pagamentos e recebimentos parciais sobrevivem ao adiamento, com valor, ciclo e data real intactos. A repetição da série mantém sua origem.

Cancelar ocorrência ou previsão conserva todos os fatos e vínculos; reativar recupera as pendências. Corrigir um pagamento ou compra acontece na origem. Desvincular não desfaz nem apaga o fato financeiro. A edição composta usa salvar/cancelar; falhas mantêm o rascunho.

Uma saída incluída no plano identifica o custo ou Desejo correspondente e acompanha o realizado desse item no ciclo previsto. Custos vinculados reservam também o restante no Ciclo, uma vez; Desejos continuam fora dos compromissos-base. Para fatos já existentes, vincular extra, compra ou movimento compatível de posição/meta/dívida evita criar outro lançamento. A meta relacionada dá contexto; marcar uma meta não cria aporte nem reserva dinheiro.

Cobrança no cartão fica lançada e ainda a pagar até o pagamento da fatura; a parte já lançada não pode ser registrada outra vez. Novas cobranças usam o calendário do cartão escolhido. A realização em conta pelo Futuro ou pelo Ciclo usa a mesma ocorrência e gravação, com o ciclo ativo como padrão e data real separada. Valores acima do restante são recusados.

## Consulta e correção do Histórico

A tabela é a leitura principal: renda, custos, Desejos em conta, cartão pessoal, aporte pessoal e marca patrimonial de cada fechamento. Os desvios contra o plano ficam junto ao realizado. O período de 6 ou 12 meses representa calendário e termina no último fechamento; Tudo alcança o primeiro registro. A evolução usa o mesmo período, começa recolhida e não liga pontos separados por meses ausentes. Lacunas não são zero. O acumulado é contado desde o primeiro fechamento disponível e fica desconhecido após lacunas ou contrapartidas sem informação.

Abrir ciclo revela categorias, destinações, composição dos aportes, extras, faturas preservadas e revisões. Valores do patrimônio atual e resumos concorrentes foram retirados. Fechamentos legados identificam plano estimado, meta de aporte ausente e contrapartida desconhecida; um residual sem origem não é chamado de rentabilidade.

Corrigir registros abre um rascunho. Nenhum campo grava sozinho. Revisar antes/depois e ciclos envolvidos, informar motivo e Salvar correção; Cancelar ou Escape descarta a edição. Campo vazio não confirma zero. Falha de gravação mantém o rascunho; revisão desatualizada recusa a operação para evitar sobrescrever outros dados.

Extras, custos e Desejos com origem são corrigidos nos fatos correspondentes, conservando IDs, data real e vínculos da agenda. A folha confirmada atualiza também sua base de orçamento. Quando só existe agregado, a correção é identificada como ajuste explícito, sem inventar movimentações ou distribuição por categoria. Contrapartida desconhecida pode continuar vazia; informar zero a confirma.

A competência dos movimentos pode ser revisada no mesmo rascunho. Todas as partes vinculadas mudam juntas; a data real e o valor continuam os do fato. Aportes e caixa dos ciclos envolvidos são reconciliados e os fechamentos existentes registram o motivo e os ciclos revisados. Amortização de parcela confirmada acompanha o ciclo de seu pagamento. O patrimônio passado não é substituído pelos saldos de hoje. Para corrigir valor ou desfazer uma operação patrimonial, usar o livro de movimentos em Patrimônio.

Faturas pagas podem ser consultadas com sua composição disponível. Um total histórico não substitui compras, créditos ou o pagamento ao banco: a edição isolada do agregado só existe quando não há fatura preservada. As referências de plano continuam as capturadas no fechamento.

**Faturas antigas → Identificar cartões e pessoas** permite distribuir manualmente um pagamento agregado entre os cartões, com total ao banco, minha parte e nomes/valores das outras pessoas. É possível adicionar cartões e mais de uma pessoa por cartão. A soma precisa conferir com o total original conhecido e com a parte pessoal original; valores ausentes não viram zero. Informar motivo, revisar e salvar. Cancelar ou Escape descarta o rascunho; conflito de revisão ou falha de gravação o conserva. Editar identificação permite conferir novamente a divisão.

Essa identificação serve à consulta em Dados, sem criar compras, repasses ou pagamentos e sem alterar o caixa, os fechamentos ou o calendário. O pagamento original e sua data permanecem preservados. Não incluir na divisão pagamentos separados nem diferenças posteriores de calendário. Se houver outro pagamento identificado para o mesmo cartão e vencimento, Dados soma os valores dos dois registros, uma vez.

O mês exibido nesses pagamentos antigos é o **vencimento**, e a data ao lado é a do pagamento registrado. Uma fatura com vencimento em outubro paga em setembro já está paga; não representa a fatura aberta do ciclo de outubro. O ciclo ativo continua indicado no cabeçalho.

## Consultas na aba Dados

Dados reúne consultas dos registros financeiros, selecionadas em **Cartões** ou **Custos fixos**. O atalho de teclado é **7**. Histórico continua responsável pelos fechamentos e suas correções.

**Evolução dos cartões** mostra um gráfico de linhas por cartão, com filtros de período (6 meses, 12 meses, todo o histórico ou intervalo personalizado), seleção de cartões, minha parte da fatura, total ao banco, **Parte de outras pessoas** ou **Pessoa específica**, e somente pagas ou pagas e em aberto. Ao escolher pessoa específica, selecionar um nome, como Mãe, encontrado nas compras ou na identificação das faturas antigas.

O eixo do tempo usa o **mês de vencimento**, independente do calendário de cada cartão, da data da compra e da data do pagamento. Parcelas entram na fatura correspondente. Por padrão, a consulta inclui somente pagamentos preservados e termina no último vencimento registrado; o período é de calendário. Incluir abertas acrescenta os lançamentos existentes até a fatura do ciclo ativo de cada cartão, com estado provisório explícito. Parcelas de ciclos futuros não são projetadas nessa consulta.

Os valores são os da fatura após abatimentos e antecipações, não o total bruto de compras. Minha parte exclui a parte não pessoal; total ao banco a inclui. Reduzir a fatura por crédito ou antecipação não significa necessariamente reduzir compras. A composição paga prevalece sobre lançamentos abertos da mesma identidade de cartão e vencimento. A consulta não precisa de fechamento mensal e não altera os registros ou o backup.

A comparação por cartão mostra a última fatura no período e sua diferença em reais e percentual contra o mês imediatamente anterior, quando ambos existem nos filtros. Lacunas ou valores desconhecidos não geram comparação, e uma base zero não gera percentual. Uma fatura aberta continua provisória também nessa comparação. **Ver valores por mês** abre a tabela completa dos mesmos dados, com o estado de cada fatura.

Parte de outras pessoas é o total ao banco menos a parte pessoal. Pessoa específica usa apenas a parte não pessoal atribuída ao nome, incluindo o campo livre de nome dos registros antigos; não usa o valor pessoal de compras compartilhadas. Nomes diferindo apenas em acentos, maiúsculas ou espaços externos são agrupados. Antecipações saem do valor da fatura; abatimentos afetam a parte pessoal. Se faltar composição ou houver parte não pessoal sem nome, a consulta por pessoa conserva a lacuna, sem presumir zero ou atribuir o restante a Mãe.

Meses sem registro e totais antigos desconhecidos aparecem como lacunas, sem ligar pontos separados ou estimar zero. Zero só aparece quando registrado, inclusive em faturas confirmadas vazias. Faturas antigas sem identificação manual ficam fora das séries individuais e são indicadas para consulta no Histórico; não são repartidas por inferência. Após identificar o pagamento, os cartões e as pessoas informados passam a compor o gráfico, as comparações e a tabela mensal.

**Custos fixos** mostra a evolução dos custos em conta por **competência financeira**, com os mesmos períodos, filtro de categoria e **Detalhamento → Por categoria / Por custo**. É possível comparar categorias, como Transporte e Contas & Serviços, ou seus custos individuais, como combustível, energia, água e internet. Os botões de cada série permitem ocultar e mostrar linhas; **Ver valores por mês** abre a tabela dos mesmos valores.

Por categoria, os ciclos fechados usam os totais preservados no fechamento, sem somá-los novamente aos pagamentos detalhados. Os ciclos sem fechamento usam apenas a soma dos valores explicitamente registrados no Ciclo, inclusive zero e confirmações como no plano. Eles aparecem como **Em andamento · parcial**; o filtro **Somente fechados** os exclui. Valores orçados ainda não confirmados nunca são usados para preencher pagamentos ou lacunas. Faturas, Desejos e descontos em folha ficam fora desta consulta, que considera a parte pessoal dos custos em conta.

Por custo, a consulta usa os pagamentos por ID em `actuals`, inclusive de itens arquivados. Os ajustes já estão incorporados no total do custo e não são somados outra vez. Nome e categoria vêm do plano da competência quando disponível, com o cadastro preservado como referência para IDs antigos; ausência de cadastro aparece como **Custo sem cadastro / Sem categoria**. IDs distintos não são unidos pelo nome. Meses sem pagamento detalhado ficam como lacunas, mesmo quando há total por categoria no fechamento. Quando os itens disponíveis não cobrem o total de uma categoria fechada, a tela informa essa limitação e permite consultar o agregado; não reparte a diferença nem reconstrói lançamentos. Esta consulta é somente leitura e mantém o backup v9.

## Fotografia para análise externa

**Análise financeira com IA**, no cabeçalho, gera uma fotografia datada do plano operacional e da competência ativa, pelas mesmas consultas do Ciclo, das faturas, da agenda conciliada e do Futuro. O texto distingue plano de realizado confirmado, desconhecido de zero explícito e identifica totais parciais quando salário ou fatura não estão confirmados. A sobra é o cálculo do ciclo com fatura paga/a pagar, sem representar saldo bancário conferido.

A fotografia inclui compromissos e origens, aportes brutos e líquidos, resgates, amortizações, extras, custos e Desejos sem truncar os detalhes; total ao banco, parte pessoal e parte não pessoal coberta pelo repasse; saldos, liquidez informada, meta da reserva e destinações; agenda pendente até o horizonte projetado, com valores realizados, restantes e vínculos; base sem recebimentos previstos e hipótese com entradas esperadas, premissas e primeira insuficiência. Referências já incluídas nos totais não representam novas operações. Receber, aportar e avaliar continuam distintos.

**Diagnóstico geral** abre por padrão e pede uma leitura de riscos e ações para o plano atual. Em **Planejar compra ou meta**, descreva a decisão em texto livre e inclua valor, prazo e condições quando souber. A mensagem acrescenta os fechamentos disponíveis nos seis meses que antecedem o ciclo ativo, o orçamento mensal usado pelo Futuro até o horizonte configurado e a falta projetada nas metas com prazo. A margem e os aportes simulados são hipóteses e incluem apenas o que o Futuro considera em cada competência. Lacunas de Histórico ou prazos fora do horizonte limitam a conclusão. Para um veículo, o texto pede comparação do custo inicial e mensal, efeito sobre reserva e outras metas, condições de financiamento e informações decisivas ainda ausentes.

Revise e, se necessário, edite o texto antes de **Copiar texto**. A cópia usa exatamente o conteúdo mostrado. Se as fontes ou o objetivo mudarem depois de editar a mensagem, o rascunho é conservado e a cópia espera por **Atualizar fotografia**, que substitui o texto pela leitura atual. Fechar ou Escape descarta a revisão local; reabrir gera uma nova fotografia. O foco por Tab permanece no diálogo.

**Abrir ChatGPT** e **Abrir no Claude** copiam o texto revisado e abrem o serviço sem dados financeiros na URL. Colar, revisar e enviar são ações manuais. Gerar ou editar a fotografia não envia informações nem altera registros financeiros, persistência ou backup. Se a cópia falhar, o texto continua disponível para seleção manual.
