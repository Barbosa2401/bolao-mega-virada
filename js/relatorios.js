/**
 * Módulo de Relatórios Consolidados e Exportações (CSV/Excel, PDF/Impressão)
 */
const RelatoriosModule = (() => {
  function renderPreview() {
    const state = StorageManager.getState();
    const totais = FinanceiroModule.calcularTotais();
    const container = document.getElementById('relatorioPreviewArea');
    const resultados = ResultadosModule.avaliarTodosJogos();

    container.innerHTML = `
      <div class="report-section">
        <h4>1. Resumo Geral & Financeiro — ${ParticipantesModule.escapeHtml(state.config.nomeBolao)} (${state.config.ano})</h4>
        <p><strong>Responsável:</strong> ${ParticipantesModule.escapeHtml(state.config.responsavel || 'Não informado')} |
           <strong>Valor da Cota:</strong> ${StorageManager.formatCurrency(state.config.valorCota)} |
           <strong>Data do Relatório:</strong> ${StorageManager.formatDate(StorageManager.todayISO())}</p>
        <div class="kpi-grid kpi-grid-4" style="margin-top:12px;">
          <div class="kpi-card"><span class="kpi-label">Participantes</span><strong>${totais.totalParticipantes}</strong></div>
          <div class="kpi-card kpi-success"><span class="kpi-label">Total Arrecadado</span><strong>${StorageManager.formatCurrency(totais.totalRecebido)}</strong></div>
          <div class="kpi-card kpi-danger"><span class="kpi-label">Total Pendente</span><strong>${StorageManager.formatCurrency(totais.totalPendente)}</strong></div>
          <div class="kpi-card kpi-gold"><span class="kpi-label">Total de Palpites</span><strong>${state.palpites.length} jogos</strong></div>
        </div>
      </div>

      <div class="report-section">
        <h4>2. Participantes, Pagamentos e Quantidade de Jogos</h4>
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Participante</th>
                <th>Telefone</th>
                <th>Cotas</th>
                <th>Esperado</th>
                <th>Pago</th>
                <th>Pendente</th>
                <th>Status</th>
                <th>Qtd. Jogos</th>
              </tr>
            </thead>
            <tbody>
              ${state.participantes.length === 0 ? '<tr><td colspan="8">Nenhum participante cadastrado.</td></tr>' : state.participantes.map(p => {
                const qtdJogos = state.palpites.filter(j => j.participanteId === p.id).length;
                const pend = Math.max(0, p.valorEsperado - p.valorPago);
                return `
                  <tr>
                    <td><strong>${ParticipantesModule.escapeHtml(p.nome)}</strong></td>
                    <td>${ParticipantesModule.escapeHtml(p.telefone || '-')}</td>
                    <td>${p.cotas}</td>
                    <td>${StorageManager.formatCurrency(p.valorEsperado)}</td>
                    <td>${StorageManager.formatCurrency(p.valorPago)}</td>
                    <td>${StorageManager.formatCurrency(pend)}</td>
                    <td>${p.status}</td>
                    <td>${qtdJogos}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="report-section">
        <h4>3. Relação Completa de Jogos Cadastrados</h4>
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Nº Jogo</th>
                <th>Participante</th>
                <th>Dezenas Escolhidas</th>
                <th>Data Cadastro</th>
              </tr>
            </thead>
            <tbody>
              ${state.palpites.length === 0 ? '<tr><td colspan="4">Nenhum jogo cadastrado.</td></tr>' : state.palpites.map(j => {
                const part = ParticipantesModule.getById(j.participanteId);
                return `
                  <tr>
                    <td>#${String(j.numeroJogo).padStart(2, '0')}</td>
                    <td>${ParticipantesModule.escapeHtml(part ? part.nome : 'Removido')}</td>
                    <td><strong>${j.dezenas.map(StorageManager.padDezena).join(' - ')}</strong></td>
                    <td>${StorageManager.formatDate(j.dataCadastro)}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>

      ${resultados.length > 0 ? `
        <div class="report-section">
          <h4>4. Resultado da Conferência (Sorteio: ${state.sorteioOficial.map(StorageManager.padDezena).join(' - ')})</h4>
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Jogo</th>
                  <th>Participante</th>
                  <th>Dezenas</th>
                  <th>Acertos</th>
                  <th>Resultado</th>
                </tr>
              </thead>
              <tbody>
                ${resultados.map(r => `
                  <tr>
                    <td>#${String(r.numeroJogo).padStart(2, '0')}</td>
                    <td>${ParticipantesModule.escapeHtml(r.participanteNome)}</td>
                    <td>${r.dezenas.map(StorageManager.padDezena).join(' - ')}</td>
                    <td>${r.acertos}</td>
                    <td><strong>${r.categoria}</strong></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      ` : ''}
    `;
  }

  function downloadCSV(filename, rows) {
    // Adiciona BOM UTF-8 para abrir com acentos corretos no Excel
    const csvContent = '\uFEFF' + rows.map(r => r.map(cell => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportarPalpitesCSV() {
    const state = StorageManager.getState();
    const rows = [['Numero do Jogo', 'Participante', 'Dezena 1', 'Dezena 2', 'Dezena 3', 'Dezena 4', 'Dezena 5', 'Dezena 6', 'Data Cadastro']];
    state.palpites.forEach(j => {
      const part = ParticipantesModule.getById(j.participanteId);
      rows.push([
        String(j.numeroJogo).padStart(2, '0'),
        part ? part.nome : 'Removido',
        ...j.dezenas.map(StorageManager.padDezena),
        StorageManager.formatDate(j.dataCadastro)
      ]);
    });
    downloadCSV(`palpites-mega-virada-${state.config.ano}.csv`, rows);
  }

  function exportarRelatorioCompletoCSV() {
    const state = StorageManager.getState();
    const totais = FinanceiroModule.calcularTotais();
    const rows = [
      ['RELATORIO CONSOLIDADO - ' + state.config.nomeBolao.toUpperCase()],
      ['Ano', state.config.ano, 'Valor Cota', totais.totalEsperado ? state.config.valorCota : 0],
      ['Total Esperado', totais.totalEsperado, 'Total Arrecadado', totais.totalRecebido, 'Total Pendente', totais.totalPendente],
      [],
      ['PARTICIPANTES'],
      ['Nome', 'Telefone', 'Cotas', 'Valor Esperado', 'Valor Pago', 'Saldo Pendente', 'Status', 'Qtd Jogos']
    ];

    state.participantes.forEach(p => {
      const qtdJogos = state.palpites.filter(j => j.participanteId === p.id).length;
      rows.push([
        p.nome,
        p.telefone || '',
        p.cotas,
        p.valorEsperado,
        p.valorPago,
        Math.max(0, p.valorEsperado - p.valorPago),
        p.status,
        qtdJogos
      ]);
    });

    rows.push([]);
    rows.push(['PALPITES CADASTRADOS']);
    rows.push(['Jogo', 'Participante', 'Dezenas', 'Data Cadastro']);

    state.palpites.forEach(j => {
      const part = ParticipantesModule.getById(j.participanteId);
      rows.push([
        `#${String(j.numeroJogo).padStart(2, '0')}`,
        part ? part.nome : 'Removido',
        j.dezenas.map(StorageManager.padDezena).join(' - '),
        StorageManager.formatDate(j.dataCadastro)
      ]);
    });

    downloadCSV(`relatorio-bolao-${state.config.ano}.csv`, rows);
  }

  function imprimirSecao(sectionId) {
    const target = document.getElementById(sectionId);
    if (!target) return;
    target.classList.add('print-target');
    window.print();
    target.classList.remove('print-target');
  }

  function init() {
    document.getElementById('btnRelatorioExcel').addEventListener('click', exportarRelatorioCompletoCSV);
    document.getElementById('btnRelatorioPdf').addEventListener('click', () => imprimirSecao('page-relatorios'));
  }

  return {
    init,
    renderPreview,
    exportarPalpitesCSV,
    exportarRelatorioCompletoCSV,
    imprimirSecao
  };
})();