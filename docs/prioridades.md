# Pendências do FinTano

A fotografia para IA oferece diagnóstico geral e planejamento de compra ou meta com objetivo livre, histórico recente, margem mês a mês e compromissos com outras metas. Sem pendências de implementação para essa exportação; uso e limites em [funcionamento](funcionamento.md).

Metas permitem alvos em real, euro e dólar, com margem de segurança e necessidade em reais pelo custo de câmbio de Configurações. Cotações públicas do Banco Central podem ser atualizadas automaticamente ou substituídas por custo manual; Patrimônio, Futuro e backup preservam suas unidades. Sem pendências de implementação para esse fluxo; posições em euro e dólar guardam a quantidade real, compras/resgates conservam os reais efetivos e a meta vinculada acompanha a moeda já disponível. Divisões fixas entre metas usam a moeda da posição e conservam a quantidade ao atualizar o câmbio; destinações antigas em reais permitem fixação explícita na moeda. Uso e limites em [funcionamento](funcionamento.md), contrato em [dados e backup](dados-e-backup.md).

Ciclo distingue o saldo após Desejos destinados do **Saldo projetado pelo plano**, que reserva o consumo restante por custo e Desejo em conta e preserva gastos acima do plano. Sem pendências de implementação para essa leitura; cálculo e limites em [funcionamento](funcionamento.md).

Planejar distingue **Plano do ciclo** dos cenários salvos, inclusive quando um cenário se chama **Atual**. Salvar o plano como cenário mantém a consulta do ciclo aberta. Um cenário salvo pode ser revisado, adotado e fixado no ciclo aberto sem referência, com preservação dos fatos registrados. A edição de cenários continua em rascunho e a escolha do modelo dos próximos ciclos fica na gravação revisada. Sem pendências de implementação para esse fluxo. [Funcionamento](funcionamento.md)

Ciclo e a prévia usam R$ 0,00 para faturas sem lançamentos. Cartões oculta essas faturas no painel e a revisão de pagamentos pula vencimentos vazios. Sem pendências de implementação para esse fluxo.

Configurações permite remover cartões sem lançamentos ou histórico vinculado e explica bloqueios na linha do cartão.

Cartões concentra período, saldo a pagar, busca, filtros e ações em um painel compacto, com filtros detalhados e composição dos totais sob demanda. Permite exportar diretamente a consulta filtrada e ordenada em relatório para salvar como PDF pelo navegador, com os valores integrais das compras e sem identificar os filtros usados. Tela e relatório destacam o saldo a pagar dos lançamentos exibidos, descontando antecipações, faturas pagas e abatimentos aplicáveis; o total das compras é secundário. Sem pendências de implementação para essa consulta; uso e significado dos totais em [funcionamento](funcionamento.md).

Nenhuma pendência de implementação registrada para o calendário independente por cartão. O funcionamento atual e o ajuste explícito das faturas estão em [funcionamento](funcionamento.md); o contrato de persistência está em [dados e backup](dados-e-backup.md).

Cartões permite combinar busca, cartão, pessoa/observação, participação, parcelamento/assinatura/abatimento, área, pagamento, datas e valores na lista do ciclo. A consulta preserva os resumos completos e mostra os totais do recorte. A antecipação de parcelas abre um modal na posição atual da lista. Sem pendências de implementação para esses ajustes; detalhes em [funcionamento](funcionamento.md).

Metas já permitem acompanhar automaticamente 100% de uma posição, além de destinar valores fixos, e mostram quanto falta em reais junto ao percentual alcançado. Patrimônio resume o total que falta nas metas ativas, incluindo indicadores, e quanto guardar por mês conforme o prazo individual, com composição por meta e indicação de necessidades ainda sem cotação, alvo ou prazo válido. Futuro aparece antes de Histórico na navegação, com o mesmo destaque das demais abas, e começa por Projeção e premissas, aberto ao entrar para consultar os gráficos. Sem pendências de implementação para esses ajustes; o uso está descrito em [funcionamento](funcionamento.md).

Calendários pessoais existentes precisam ser conferidos e ajustados pela aplicação, com motivo e revisão. Não alterar dados antigos por inferência.

Futuro mostra a cobertura atual e a projeção no prazo na moeda de cada meta. A simulação usa primeiro os saldos utilizáveis sem destinação para cobrir faltas do caixa mensal. Os saldos destinados às metas entram somente quando esses recursos se esgotam. [Funcionamento](funcionamento.md)

Configurações centraliza os ajustes ocasionais pelo menu de três pontos. O ciclo no cabeçalho é apenas visual. O cadastro dos cartões e o teto pessoal ficam no mesmo card, **Cartões e vencimentos**. Todos os cards podem ser expandidos e recolhidos individualmente, com a preferência lembrada neste navegador; começam recolhidos no primeiro acesso. Sem pendências de implementação para essa centralização.

A aba Dados reúne consultas filtráveis de cartões e custos fixos. A evolução das faturas por cartão está disponível com gráfico de linhas, período, seleção de cartões, valor pessoal/total, parte de outras pessoas ou pessoa específica, pagas/em aberto e tabela mensal. Histórico permite identificar manualmente os pagamentos antigos por cartão e pessoa, com conferência dos totais e preservação do original. Custos fixos permite comparar categorias e detalhar por custo, com período, seleção de séries, ciclos fechados/em andamento e tabela mensal; conserva lacunas de detalhes antigos e sinaliza valores parciais. Sem pendências de implementação para essas consultas e a identificação histórica. Novas consultas serão definidas conforme a necessidade.
