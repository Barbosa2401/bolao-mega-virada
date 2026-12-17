/**
 * Módulo de Conferência Oficial da Mega da Virada
 */
const ResultadosModule = (() => {
  function getInputsSorteio() {
    return Array.from(document.querySelectorAll('#formConferencia .draw-ball-input'));
  }

  function preencherInputsComSalvo() {
    const sorteadas = StorageManager.getState().sorteioOficial || [];
    const inputs = getInputsSorteio();
    inputs.forEach((inp, idx) => {
      inp.value = sorteadas[idx] !== undefined ? StorageManager.padDezena(sorteadas[idx]) : '';
    });
    if (sorteadas.length === 6) {
      renderConferencia();
    } else {
      document.getElementById('resultadoConferenciaArea').classList.add('hidden');
    }
  }

  function conferir(e) {
    e.preventDefault();
    const inputs = getInputsSorteio();
    const rawStr = inputs.map(i => i.value.trim()).join(' ');
    const validacao = PalpitesModule.parseEValidarDezenas(rawStr);

    if (!validacao.valid) {
      App.showToast(`Resultado inválido: ${validacao.error}`, true);
      return;
    }

    const state = StorageManager.getState();
    state.sorteioOficial = validacao.dezenas;
    StorageManager.save();

    // Formata os inputs em ordem crescente
    inputs.forEach((inp, idx) => {
      inp.value = StorageManager.padDezena(validacao.dezenas[idx]);
    });

    renderConferencia();
    App.showToast('Conferência concluída com sucesso!');
  }

  function limparResultado() {
    if (!confirm('Deseja limpar os números sorteados da conferência?')) return;
    const state = StorageManager.getState();
    state.sorteioOficial = [];
    StorageManager.save();
    getInputsSorteio().forEach(inp => (inp.value = ''));
    document.getElementById('resultadoConferenciaArea').classList.add('hidden');
    App.showToast('Resultado limpo.');
  }

  function avaliarTodosJogos() {
    const state = StorageManager.getState();
    const sorteadas = state.sorteioOficial || [];
    if (sorteadas.length !== 6) return [];

    return state.palpites.map(jogo => {
      const part = ParticipantesModule.getById(jogo.participanteId);
      const correspondentes = jogo.dezenas.filter(d => sorteadas.includes(d));
      const acertos = correspondentes.length;

      let categoria = 'NÃO PREMIADO';
      if (acertos === 6) categoria = 'SENA';
      else if (acertos === 5) categoria = 'QUINA';
      else if (acertos === 4) categoria = 'QUADRA';

      return {
        ...jogo,
        participanteNome: part ? part.nome : 'Participante removido',
        sorteadas,
        correspondentes,
        acertos,
        categoria
      };
    }).sort((a, b) => b.acertos - a.acertos || a.numeroJogo - b.numeroJogo);
  }

  function renderConferencia() {
    const resultados = avaliarTodosJogos();
    const area = document.getElementById('resultadoConferenciaArea');
    if (resultados.length === 0 && (StorageManager.getState().sorteioOficial || []).length !== 6) {
      area.classList.add('hidden');
      return;
    }

    area.classList.remove('hidden');

    const senas = resultados.filter(r => r.acertos === 6).length;
    const quinas = resultados.filter(r => r.acertos === 5).length;
    const quadras = resultados.filter(r => r.acertos === 4).length;
    const naoPremiados = resultados.filter(r => r.acertos < 4).length;

    document.getElementById('resQtdSena').textContent = senas;
    document.getElementById('resQtdQuina').textContent = quinas;
    document.getElementById('resQtdQuadra').textContent = quadras;
    document.getElementById('resQtdNaoPremiado').textContent = naoPremiados;

    const filtro = document.getElementById('filtroConferenciaCategoria').value;
    const filtrados = resultados.filter(r => {
      if (filtro === 'TODOS') return true;
      if (filtro === 'PREMIADOS') return r.acertos >= 4;
      return r.categoria === filtro;
    });

    const tbody = document.getElementById('tabelaConferenciaBody');
    if (filtrados.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-muted" style="text-align:center;padding:20px;">Nenhum jogo encontrado para este filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtrados.map(r => {
      const rowClass = r.categoria === 'SENA' ? 'row-sena' : (r.categoria === 'QUINA' ? 'row-quina' : (r.categoria === 'QUADRA' ? 'row-quadra' : ''));
      const badgeClass = r.acertos >= 4 ? 'status-pago' : 'status-pendente';

      return `
        <tr class="${rowClass}">
          <td><strong>#${String(r.numeroJogo).padStart(2, '0')}</strong></td>
          <td><strong>${ParticipantesModule.escapeHtml(r.participanteNome)}</strong></td>
          <td>
            <div style="display:flex;gap:4px;flex-wrap:wrap;">
              ${r.dezenas.map(d => {
                const acertou = r.correspondentes.includes(d);
                return `<span class="ball ball-sm ${acertou ? 'matched' : 'ball-muted'}">${StorageManager.padDezena(d)}</span>`;
              }).join('')}
            </div>
          </td>
          <td>${r.sorteadas.map(StorageManager.padDezena).join(' - ')}</td>
          <td><strong>${r.correspondentes.length > 0 ? r.correspondentes.map(StorageManager.padDezena).join(', ') : '-'}</strong></td>
          <td><strong>${r.acertos}</strong></td>
          <td><span class="status-badge ${badgeClass}">${r.categoria}</span></td>
        </tr>
      `;
    }).join('');
  }

  function init() {
    document.getElementById('formConferencia').addEventListener('submit', conferir);
    document.getElementById('btnLimparResultado').addEventListener('click', limparResultado);
    document.getElementById('filtroConferenciaCategoria').addEventListener('change', renderConferencia);

    // Auto-avanço ao digitar 2 dígitos nas bolas do sorteio
    const inputs = getInputsSorteio();
    inputs.forEach((inp, idx) => {
      inp.addEventListener('input', () => {
        if (inp.value.length >= 2 && idx < inputs.length - 1) {
          inputs[idx + 1].focus();
        }
      });
    });
  }

  return {
    init,
    preencherInputsComSalvo,
    avaliarTodosJogos,
    renderConferencia
  };
})();