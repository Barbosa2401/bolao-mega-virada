/**
 * Módulo de Gerenciamento de Participantes
 */
const ParticipantesModule = (() => {
  function calcularStatus(valorEsperado, valorPago) {
    const esp = Number(valorEsperado) || 0;
    const pago = Number(valorPago) || 0;
    if (pago <= 0) return 'Pendente';
    if (pago >= esp && esp > 0) return 'Pago';
    return 'Parcial';
  }

  function getById(id) {
    return StorageManager.getState().participantes.find(p => p.id === id);
  }

  function renderTabela() {
    const state = StorageManager.getState();
    const tbody = document.getElementById('tabelaParticipantesBody');
    const busca = (document.getElementById('buscaParticipante').value || '').toLowerCase().trim();
    const filtroStatus = document.getElementById('filtroStatusParticipante').value;

    const filtrados = state.participantes.filter(p => {
      const matchTexto = p.nome.toLowerCase().includes(busca) || (p.telefone || '').toLowerCase().includes(busca);
      const matchStatus = filtroStatus === 'TODOS' || p.status === filtroStatus;
      return matchTexto && matchStatus;
    });

    if (filtrados.length === 0) {
      tbody.innerHTML = `<tr><td colspan="9" class="text-muted" style="text-align:center;padding:24px;">Nenhum participante encontrado.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtrados.map(p => {
      const qtdPalpites = state.palpites.filter(j => j.participanteId === p.id).length;
      const badgeClass = p.status === 'Pago' ? 'status-pago' : (p.status === 'Parcial' ? 'status-parcial' : 'status-pendente');

      return `
        <tr>
          <td><strong>${escapeHtml(p.nome)}</strong></td>
          <td>${escapeHtml(p.telefone || '-')}</td>
          <td>${p.cotas}</td>
          <td>${StorageManager.formatCurrency(p.valorEsperado)}</td>
          <td><strong>${StorageManager.formatCurrency(p.valorPago)}</strong></td>
          <td>${StorageManager.formatDate(p.dataPagamento)}</td>
          <td><span class="status-badge ${badgeClass}">${p.status}</span></td>
          <td><span class="badge-gold">${qtdPalpites} jogo(s)</span></td>
          <td class="text-right">
            <div class="btn-group" style="justify-content:flex-end;">
              <button class="btn btn-outline btn-sm" onclick="ParticipantesModule.verDetalhes('${p.id}')" title="Detalhes e Palpites">👁️</button>
              <button class="btn btn-outline btn-sm" onclick="ParticipantesModule.abrirModalEditar('${p.id}')" title="Editar">✏️</button>
              <button class="btn btn-outline-danger btn-sm" onclick="ParticipantesModule.excluir('${p.id}')" title="Excluir">🗑️</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function abrirModalNovo() {
    const state = StorageManager.getState();
    document.getElementById('modalParticipanteTitulo').textContent = 'Cadastrar Participante';
    document.getElementById('formParticipante').reset();
    document.getElementById('partId').value = '';
    document.getElementById('partCotas').value = 1;
    document.getElementById('partValorEsperado').value = Number(state.config.valorCota || 50).toFixed(2);
    document.getElementById('partValorPago').value = '0.00';
    document.getElementById('partStatus').value = 'Pendente';
    App.openModal('modalParticipante');
  }

  function abrirModalEditar(id) {
    const p = getById(id);
    if (!p) return;
    document.getElementById('modalParticipanteTitulo').textContent = 'Editar Participante';
    document.getElementById('partId').value = p.id;
    document.getElementById('partNome').value = p.nome;
    document.getElementById('partTelefone').value = p.telefone || '';
    document.getElementById('partCotas').value = p.cotas;
    document.getElementById('partValorEsperado').value = Number(p.valorEsperado).toFixed(2);
    document.getElementById('partValorPago').value = Number(p.valorPago).toFixed(2);
    document.getElementById('partDataPagamento').value = p.dataPagamento || '';
    document.getElementById('partStatus').value = p.status;
    document.getElementById('partObs').value = p.observacoes || '';
    App.openModal('modalParticipante');
  }

  function salvarFormulario(e) {
    e.preventDefault();
    const state = StorageManager.getState();
    const id = document.getElementById('partId').value;
    const nome = document.getElementById('partNome').value.trim();
    const telefone = document.getElementById('partTelefone').value.trim();
    const cotas = parseInt(document.getElementById('partCotas').value, 10) || 1;
    const valorEsperado = parseFloat(document.getElementById('partValorEsperado').value) || 0;
    const valorPago = parseFloat(document.getElementById('partValorPago').value) || 0;
    let dataPagamento = document.getElementById('partDataPagamento').value;
    const observacoes = document.getElementById('partObs').value.trim();

    if (!nome) {
      App.showToast('Informe o nome completo do participante.', true);
      return;
    }

    const status = calcularStatus(valorEsperado, valorPago);
    if (valorPago > 0 && !dataPagamento) {
      dataPagamento = StorageManager.todayISO();
    }

    if (id) {
      const idx = state.participantes.findIndex(p => p.id === id);
      if (idx !== -1) {
        const valorAnterior = Number(state.participantes[idx].valorPago) || 0;
        state.participantes[idx] = {
          ...state.participantes[idx],
          nome,
          telefone,
          cotas,
          valorEsperado,
          valorPago,
          dataPagamento,
          status,
          observacoes
        };

        // Se aumentou o valor pago via edição direta, registra diferença no histórico financeiro
        if (valorPago > valorAnterior) {
          state.pagamentos.push({
            id: StorageManager.generateId('pag'),
            participanteId: id,
            valor: Number((valorPago - valorAnterior).toFixed(2)),
            data: dataPagamento || StorageManager.todayISO(),
            observacao: 'Ajuste via cadastro do participante'
          });
        }
      }
      App.showToast('Participante atualizado com sucesso!');
    } else {
      const novoId = StorageManager.generateId('part');
      state.participantes.push({
        id: novoId,
        nome,
        telefone,
        cotas,
        valorEsperado,
        valorPago,
        dataPagamento,
        status,
        observacoes
      });

      if (valorPago > 0) {
        state.pagamentos.push({
          id: StorageManager.generateId('pag'),
          participanteId: novoId,
          valor: valorPago,
          data: dataPagamento || StorageManager.todayISO(),
          observacao: 'Pagamento inicial no cadastro'
        });
      }
      App.showToast('Participante cadastrado com sucesso!');
    }

    StorageManager.save();
    App.closeModal('modalParticipante');
    App.refreshAll();
  }

  function excluir(id) {
    const p = getById(id);
    if (!p) return;
    const qtdJogos = StorageManager.getState().palpites.filter(j => j.participanteId === id).length;
    const msg = qtdJogos > 0
      ? `Deseja excluir "${p.nome}"? ATENÇÃO: Os ${qtdJogos} palpite(s) e pagamentos vinculados também serão excluídos.`
      : `Deseja realmente excluir o participante "${p.nome}"?`;

    if (!confirm(msg)) return;

    const state = StorageManager.getState();
    state.participantes = state.participantes.filter(item => item.id !== id);
    state.palpites = state.palpites.filter(item => item.participanteId !== id);
    state.pagamentos = state.pagamentos.filter(item => item.participanteId !== id);

    // Reordena numeração sequencial dos jogos restantes
    PalpitesModule.reordenarNumeracao();

    StorageManager.save();
    App.showToast('Participante excluído.');
    App.refreshAll();
  }

  function verDetalhes(id) {
    const p = getById(id);
    if (!p) return;
    const state = StorageManager.getState();
    const jogos = state.palpites.filter(j => j.participanteId === id);
    const pags = state.pagamentos.filter(pg => pg.participanteId === id);
    const pendente = Math.max(0, p.valorEsperado - p.valorPago);

    document.getElementById('detalhesPartTitulo').textContent = `Detalhes — ${p.nome}`;
    document.getElementById('detalhesPartBody').innerHTML = `
      <div class="kpi-grid" style="grid-template-columns: repeat(3, 1fr); margin-bottom:16px;">
        <div class="kpi-card">
          <span class="kpi-label">Cotas / Esperado</span>
          <strong>${p.cotas}x (${StorageManager.formatCurrency(p.valorEsperado)})</strong>
        </div>
        <div class="kpi-card kpi-success">
          <span class="kpi-label">Valor Pago</span>
          <strong>${StorageManager.formatCurrency(p.valorPago)}</strong>
        </div>
        <div class="kpi-card ${pendente > 0 ? 'kpi-danger' : ''}">
          <span class="kpi-label">Saldo Pendente</span>
          <strong>${StorageManager.formatCurrency(pendente)}</strong>
        </div>
      </div>
      <p><strong>Telefone:</strong> ${escapeHtml(p.telefone || 'Não informado')}</p>
      <p><strong>Status:</strong> ${p.status} | <strong>Último Pagto:</strong> ${StorageManager.formatDate(p.dataPagamento)}</p>
      <p style="margin-bottom:14px;"><strong>Observações:</strong> ${escapeHtml(p.observacoes || 'Nenhuma')}</p>

      <h4 style="margin-bottom:8px; color:var(--green-dark);">Palpites Vinculados (${jogos.length})</h4>
      ${jogos.length === 0 ? '<p class="text-muted">Nenhum palpite cadastrado para este participante.</p>' : `
        <div style="display:flex; flex-direction:column; gap:8px; margin-bottom:16px;">
          ${jogos.map(j => `
            <div style="display:flex; align-items:center; justify-content:space-between; background:#f8fafc; padding:8px 12px; border-radius:6px; border:1px solid #e5e7eb;">
              <strong>Jogo #${String(j.numeroJogo).padStart(2, '0')}</strong>
              <div style="display:flex; gap:6px;">
                ${j.dezenas.map(d => `<span class="ball ball-sm">${StorageManager.padDezena(d)}</span>`).join('')}
              </div>
              <span class="text-muted">${StorageManager.formatDate(j.dataCadastro)}</span>
            </div>
          `).join('')}
        </div>
      `}

      <h4 style="margin-bottom:8px; color:var(--green-dark);">Histórico de Pagamentos (${pags.length})</h4>
      ${pags.length === 0 ? '<p class="text-muted">Nenhum pagamento registrado.</p>' : `
        <ul style="padding-left:18px;">
          ${pags.map(pg => `<li>${StorageManager.formatDate(pg.data)} — <strong>${StorageManager.formatCurrency(pg.valor)}</strong> (${escapeHtml(pg.observacao || 'Sem obs.')})</li>`).join('')}
        </ul>
      `}
    `;
    App.openModal('modalDetalhesParticipante');
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function init() {
    document.getElementById('btnNovoParticipante').addEventListener('click', abrirModalNovo);
    document.getElementById('formParticipante').addEventListener('submit', salvarFormulario);
    document.getElementById('buscaParticipante').addEventListener('input', renderTabela);
    document.getElementById('filtroStatusParticipante').addEventListener('change', renderTabela);

    // Recalcula automaticamente o valor esperado ao alterar a quantidade de cotas
    document.getElementById('partCotas').addEventListener('input', (e) => {
      const cotas = parseInt(e.target.value, 10) || 0;
      const valorCota = Number(StorageManager.getState().config.valorCota) || 0;
      document.getElementById('partValorEsperado').value = (cotas * valorCota).toFixed(2);
      atualizarPreviewStatusModal();
    });

    document.getElementById('partValorEsperado').addEventListener('input', atualizarPreviewStatusModal);
    document.getElementById('partValorPago').addEventListener('input', atualizarPreviewStatusModal);
  }

  function atualizarPreviewStatusModal() {
    const esp = parseFloat(document.getElementById('partValorEsperado').value) || 0;
    const pago = parseFloat(document.getElementById('partValorPago').value) || 0;
    document.getElementById('partStatus').value = calcularStatus(esp, pago);
  }

  return {
    init,
    getById,
    calcularStatus,
    renderTabela,
    abrirModalNovo,
    abrirModalEditar,
    excluir,
    verDetalhes,
    escapeHtml
  };
})();