/**
 * Módulo de Controle Financeiro e Histórico de Pagamentos
 */
const FinanceiroModule = (() => {
  function calcularTotais() {
    const state = StorageManager.getState();
    let totalEsperado = 0;
    let totalRecebido = 0;
    let pagantesCompletos = 0;
    let pagantesParciais = 0;
    let pendentes = 0;

    state.participantes.forEach(p => {
      const esp = Number(p.valorEsperado) || 0;
      const pago = Number(p.valorPago) || 0;
      totalEsperado += esp;
      totalRecebido += pago;

      if (p.status === 'Pago') pagantesCompletos++;
      else if (p.status === 'Parcial') pagantesParciais++;
      else pendentes++;
    });

    const totalPendente = Math.max(0, totalEsperado - totalRecebido);

    return {
      totalEsperado,
      totalRecebido,
      totalPendente,
      totalParticipantes: state.participantes.length,
      pagantesCompletos,
      pagantesParciais,
      pendentes,
      comAlgumPagamento: pagantesCompletos + pagantesParciais
    };
  }

  function sincronizarParticipanteComHistorico(participanteId) {
    const state = StorageManager.getState();
    const part = state.participantes.find(p => p.id === participanteId);
    if (!part) return;

    const pags = state.pagamentos.filter(pg => pg.participanteId === participanteId);
    const soma = pags.reduce((acc, item) => acc + (Number(item.valor) || 0), 0);

    part.valorPago = Number(soma.toFixed(2));
    part.status = ParticipantesModule.calcularStatus(part.valorEsperado, part.valorPago);

    if (pags.length > 0) {
      const datasOrdenadas = pags.map(pg => pg.data).filter(Boolean).sort();
      part.dataPagamento = datasOrdenadas[datasOrdenadas.length - 1] || '';
    } else {
      part.dataPagamento = '';
    }
  }

  function render() {
    const state = StorageManager.getState();
    const totais = calcularTotais();

    document.getElementById('finTotalEsperado').textContent = StorageManager.formatCurrency(totais.totalEsperado);
    document.getElementById('finTotalRecebido').textContent = StorageManager.formatCurrency(totais.totalRecebido);
    document.getElementById('finTotalPendente').textContent = StorageManager.formatCurrency(totais.totalPendente);
    document.getElementById('finQtdPagantes').textContent = `${totais.comAlgumPagamento} / ${totais.totalParticipantes}`;

    atualizarResumoSelecionado();
    renderHistorico();
  }

  function atualizarResumoSelecionado() {
    const id = document.getElementById('pagParticipanteId').value;
    const box = document.getElementById('pagResumoBox');
    if (!id) {
      box.classList.add('hidden');
      return;
    }
    const p = ParticipantesModule.getById(id);
    if (!p) {
      box.classList.add('hidden');
      return;
    }
    const restante = Math.max(0, p.valorEsperado - p.valorPago);
    box.classList.remove('hidden');
    box.innerHTML = `
      <strong>${ParticipantesModule.escapeHtml(p.nome)}</strong> (${p.cotas} cota(s))<br>
      Esperado: <strong>${StorageManager.formatCurrency(p.valorEsperado)}</strong> |
      Pago: <strong>${StorageManager.formatCurrency(p.valorPago)}</strong> |
      Falta: <strong style="color:var(--red);">${StorageManager.formatCurrency(restante)}</strong>
    `;
    if (restante > 0) {
      document.getElementById('pagValor').value = restante.toFixed(2);
    }
  }

  function renderHistorico() {
    const state = StorageManager.getState();
    const tbody = document.getElementById('tabelaHistoricoPagamentos');
    const filtroPart = document.getElementById('filtroFinParticipante').value;

    const lista = state.pagamentos
      .filter(pg => filtroPart === 'TODOS' || pg.participanteId === filtroPart)
      .slice()
      .sort((a, b) => (b.data || '').localeCompare(a.data || ''));

    if (lista.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="text-muted" style="text-align:center;padding:20px;">Nenhum pagamento registrado.</td></tr>`;
      return;
    }

    tbody.innerHTML = lista.map(pg => {
      const part = ParticipantesModule.getById(pg.participanteId);
      const nomePart = part ? part.nome : 'Participante removido';
      return `
        <tr>
          <td>${StorageManager.formatDate(pg.data)}</td>
          <td><strong>${ParticipantesModule.escapeHtml(nomePart)}</strong></td>
          <td><span class="status-badge status-pago">${StorageManager.formatCurrency(pg.valor)}</span></td>
          <td>${ParticipantesModule.escapeHtml(pg.observacao || '-')}</td>
          <td class="text-right">
            <button class="btn btn-outline btn-sm" onclick="FinanceiroModule.abrirModalEditar('${pg.id}')" title="Editar">✏️</button>
            <button class="btn btn-outline-danger btn-sm" onclick="FinanceiroModule.excluirPagamento('${pg.id}')" title="Excluir">🗑️</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  function registrarPagamento(e) {
    e.preventDefault();
    const state = StorageManager.getState();
    const participanteId = document.getElementById('pagParticipanteId').value;
    const valor = parseFloat(document.getElementById('pagValor').value);
    const data = document.getElementById('pagData').value || StorageManager.todayISO();
    const tipo = document.getElementById('pagTipo').value;
    const observacao = document.getElementById('pagObs').value.trim();

    if (!participanteId) {
      App.showToast('Selecione um participante.', true);
      return;
    }
    if (isNaN(valor) || valor <= 0) {
      App.showToast('Informe um valor válido maior que zero.', true);
      return;
    }

    if (tipo === 'definir') {
      // Remove lançamentos anteriores desse participante para evitar duplicidade ao redefinir total
      state.pagamentos = state.pagamentos.filter(pg => pg.participanteId !== participanteId);
    }

    state.pagamentos.push({
      id: StorageManager.generateId('pag'),
      participanteId,
      valor: Number(valor.toFixed(2)),
      data,
      observacao: observacao || (tipo === 'definir' ? 'Valor total definido' : 'Pagamento registrado')
    });

    sincronizarParticipanteComHistorico(participanteId);
    StorageManager.save();

    document.getElementById('pagObs').value = '';
    App.showToast('Pagamento registrado com sucesso!');
    App.refreshAll();
  }

  function abrirModalEditar(pagId) {
    const pg = StorageManager.getState().pagamentos.find(item => item.id === pagId);
    if (!pg) return;
    document.getElementById('editPagId').value = pg.id;
    document.getElementById('editPagValor').value = Number(pg.valor).toFixed(2);
    document.getElementById('editPagData').value = pg.data || StorageManager.todayISO();
    document.getElementById('editPagObs').value = pg.observacao || '';
    App.openModal('modalEditarPagamento');
  }

  function salvarEdicaoPagamento(e) {
    e.preventDefault();
    const state = StorageManager.getState();
    const id = document.getElementById('editPagId').value;
    const pg = state.pagamentos.find(item => item.id === id);
    if (!pg) return;

    const novoValor = parseFloat(document.getElementById('editPagValor').value);
    if (isNaN(novoValor) || novoValor <= 0) {
      App.showToast('Valor inválido.', true);
      return;
    }

    pg.valor = Number(novoValor.toFixed(2));
    pg.data = document.getElementById('editPagData').value;
    pg.observacao = document.getElementById('editPagObs').value.trim();

    sincronizarParticipanteComHistorico(pg.participanteId);
    StorageManager.save();
    App.closeModal('modalEditarPagamento');
    App.showToast('Lançamento atualizado!');
    App.refreshAll();
  }

  function excluirPagamento(pagId) {
    if (!confirm('Deseja excluir este lançamento de pagamento? O saldo do participante será recalculado.')) return;
    const state = StorageManager.getState();
    const pg = state.pagamentos.find(item => item.id === pagId);
    if (!pg) return;
    const partId = pg.participanteId;

    state.pagamentos = state.pagamentos.filter(item => item.id !== pagId);
    sincronizarParticipanteComHistorico(partId);
    StorageManager.save();
    App.showToast('Pagamento excluído e saldo atualizado.');
    App.refreshAll();
  }

  function init() {
    document.getElementById('pagData').value = StorageManager.todayISO();
    document.getElementById('pagParticipanteId').addEventListener('change', atualizarResumoSelecionado);
    document.getElementById('filtroFinParticipante').addEventListener('change', renderHistorico);
    document.getElementById('formPagamento').addEventListener('submit', registrarPagamento);
    document.getElementById('formEditarPagamento').addEventListener('submit', salvarEdicaoPagamento);
  }

  return {
    init,
    calcularTotais,
    render,
    abrirModalEditar,
    excluirPagamento
  };
})();