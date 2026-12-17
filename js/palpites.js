/**
 * Módulo de Cadastro Inteligente, Validação e Visualização de Palpites
 */
const PalpitesModule = (() => {
  /**
   * Analisa string com dezenas separadas por espaço, vírgula, ponto e vírgula ou hífen.
   * Valida exatamente 6 dezenas únicas entre 01 e 60 e retorna ordenadas.
   */
  function parseEValidarDezenas(inputStr) {
    const limpo = String(inputStr || '').trim();
    if (!limpo) {
      return { valid: false, error: 'Campo vazio. Insira 6 dezenas entre 01 e 60.' };
    }

    const tokens = limpo.split(/[\s,;\-\/]+/).filter(Boolean);
    if (tokens.length !== 6) {
      return {
        valid: false,
        error: `Você informou ${tokens.length} número(s). Cada jogo deve ter exatamente 6 dezenas.`
      };
    }

    const numeros = [];
    for (const tok of tokens) {
      if (!/^\d{1,2}$/.test(tok)) {
        return { valid: false, error: `Valor inválido "${tok}". Use apenas números de 01 a 60.` };
      }
      const n = parseInt(tok, 10);
      if (n < 1 || n > 60) {
        return { valid: false, error: `A dezena "${tok}" está fora do intervalo permitido (01 a 60).` };
      }
      if (numeros.includes(n)) {
        return { valid: false, error: `Número repetido (${StorageManager.padDezena(n)}) no mesmo jogo.` };
      }
      numeros.push(n);
    }

    numeros.sort((a, b) => a - b);
    return { valid: true, dezenas: numeros };
  }

  function gerarSurpresinha() {
    const set = new Set();
    while (set.size < 6) {
      set.add(Math.floor(Math.random() * 60) + 1);
    }
    return Array.from(set).sort((a, b) => a - b);
  }

  function reordenarNumeracao() {
    const palpites = StorageManager.getState().palpites;
    palpites.forEach((p, idx) => {
      p.numeroJogo = idx + 1;
    });
  }

  // ==================== CONSTRUTOR DE LOTE ====================
  function criarLinhaBuilder(valorInicial = '') {
    const container = document.getElementById('linhasPalpitesContainer');
    const index = container.children.length + 1;

    const row = document.createElement('div');
    row.className = 'palpite-row-item';
    row.innerHTML = `
      <span class="palpite-row-label">Jogo ${String(index).padStart(2, '0')}</span>
      <input type="text" class="form-control palpite-input" placeholder="Ex: 05 - 12 - 23 - 34 - 45 - 58" value="${valorInicial}">
      <div class="palpite-preview-balls"></div>
      <button type="button" class="btn btn-outline-danger btn-sm btn-remove-row" title="Remover linha">✕</button>
      <div class="row-error-msg hidden"></div>
    `;

    const input = row.querySelector('.palpite-input');
    const preview = row.querySelector('.palpite-preview-balls');
    const errDiv = row.querySelector('.row-error-msg');
    const removeBtn = row.querySelector('.btn-remove-row');

    const atualizarPreview = () => {
      const val = input.value.trim();
      if (!val) {
        row.classList.remove('has-error');
        errDiv.classList.add('hidden');
        preview.innerHTML = '';
        return;
      }
      const res = parseEValidarDezenas(val);
      if (res.valid) {
        row.classList.remove('has-error');
        errDiv.classList.add('hidden');
        preview.innerHTML = res.dezenas
          .map(d => `<span class="ball ball-sm">${StorageManager.padDezena(d)}</span>`)
          .join('');
      } else {
        preview.innerHTML = '';
      }
    };

    input.addEventListener('input', atualizarPreview);
    input.addEventListener('blur', () => {
      if (!input.value.trim()) return;
      const res = parseEValidarDezenas(input.value);
      if (res.valid) {
        // Formata automaticamente em ordem crescente
        input.value = res.dezenas.map(StorageManager.padDezena).join(' - ');
        atualizarPreview();
      } else {
        row.classList.add('has-error');
        errDiv.textContent = res.error;
        errDiv.classList.remove('hidden');
      }
    });

    removeBtn.addEventListener('click', () => {
      if (container.children.length <= 1) {
        input.value = '';
        atualizarPreview();
        return;
      }
      row.remove();
      atualizarLabelsBuilder();
    });

    container.appendChild(row);
    if (valorInicial) atualizarPreview();
  }

  function atualizarLabelsBuilder() {
    const rows = document.querySelectorAll('#linhasPalpitesContainer .palpite-row-item');
    rows.forEach((row, idx) => {
      row.querySelector('.palpite-row-label').textContent = `Jogo ${String(idx + 1).padStart(2, '0')}`;
    });
  }

  function preencherVaziosSurpresinha() {
    const inputs = document.querySelectorAll('#linhasPalpitesContainer .palpite-input');
    inputs.forEach(inp => {
      if (!inp.value.trim()) {
        const nums = gerarSurpresinha();
        inp.value = nums.map(StorageManager.padDezena).join(' - ');
        inp.dispatchEvent(new Event('input'));
      }
    });
  }

  function salvarLote(e) {
    e.preventDefault();
    const state = StorageManager.getState();
    const participanteId = document.getElementById('palpiteParticipanteId').value;

    if (!participanteId) {
      App.showToast('Cadastre e selecione um participante antes de salvar palpites.', true);
      return;
    }

    const rows = Array.from(document.querySelectorAll('#linhasPalpitesContainer .palpite-row-item'));
    let temErro = false;
    const jogosValidos = [];

    rows.forEach((row, idx) => {
      const input = row.querySelector('.palpite-input');
      const errDiv = row.querySelector('.row-error-msg');
      const res = parseEValidarDezenas(input.value);

      if (!res.valid) {
        temErro = true;
        row.classList.add('has-error');
        errDiv.textContent = `Jogo ${String(idx + 1).padStart(2, '0')}: ${res.error}`;
        errDiv.classList.remove('hidden');
      } else {
        row.classList.remove('has-error');
        errDiv.classList.add('hidden');
        input.value = res.dezenas.map(StorageManager.padDezena).join(' - ');
        jogosValidos.push(res.dezenas);
      }
    });

    // Não apaga os outros jogos caso algum apresente erro
    if (temErro) {
      App.showToast('Corrija os jogos destacados em vermelho antes de salvar.', true);
      return;
    }

    const hoje = StorageManager.todayISO();
    let proximoNumero = state.palpites.length + 1;

    jogosValidos.forEach(dezenas => {
      state.palpites.push({
        id: StorageManager.generateId('jogo'),
        numeroJogo: proximoNumero++,
        participanteId,
        dezenas,
        dataCadastro: hoje
      });
    });

    StorageManager.save();

    // Reseta construtor para 1 linha limpa
    const container = document.getElementById('linhasPalpitesContainer');
    container.innerHTML = '';
    criarLinhaBuilder();

    App.showToast(`${jogosValidos.length} palpite(s) salvo(s) com sucesso!`);
    App.refreshAll();
  }

  // ==================== VISUALIZAÇÃO DE TODOS OS PALPITES ====================
  function renderTodos() {
    const state = StorageManager.getState();
    const grid = document.getElementById('gridCardsPalpites');
    const busca = (document.getElementById('buscaPalpiteTexto').value || '').toLowerCase().trim();
    const filtroPart = document.getElementById('filtroPalpiteParticipante').value;
    const ordenacao = document.getElementById('ordenacaoPalpites').value;

    let lista = state.palpites.map(jogo => {
      const part = ParticipantesModule.getById(jogo.participanteId);
      return {
        ...jogo,
        participanteNome: part ? part.nome : 'Participante removido'
      };
    });

    if (filtroPart !== 'TODOS') {
      lista = lista.filter(j => j.participanteId === filtroPart);
    }

    if (busca) {
      lista = lista.filter(j => {
        const matchNome = j.participanteNome.toLowerCase().includes(busca);
        const matchDezena = j.dezenas.some(d => StorageManager.padDezena(d).includes(busca) || String(d) === busca);
        return matchNome || matchDezena;
      });
    }

    lista.sort((a, b) => {
      if (ordenacao === 'numero_asc') return a.numeroJogo - b.numeroJogo;
      if (ordenacao === 'numero_desc') return b.numeroJogo - a.numeroJogo;
      if (ordenacao === 'nome_asc') return a.participanteNome.localeCompare(b.participanteNome);
      if (ordenacao === 'nome_desc') return b.participanteNome.localeCompare(a.participanteNome);
      return 0;
    });

    document.getElementById('contadorJogosBadge').textContent = `${lista.length} jogo(s) exibido(s) de ${state.palpites.length}`;

    if (lista.length === 0) {
      grid.innerHTML = `<div class="text-muted" style="grid-column:1/-1;text-align:center;padding:30px;">Nenhum palpite encontrado.</div>`;
      return;
    }

    grid.innerHTML = lista.map(j => `
      <article class="game-card">
        <div class="game-card-header">
          <span class="game-number">JOGO #${String(j.numeroJogo).padStart(2, '0')}</span>
          <span class="text-muted">${StorageManager.formatDate(j.dataCadastro)}</span>
        </div>
        <div class="game-participant">${ParticipantesModule.escapeHtml(j.participanteNome)}</div>
        <div class="game-balls">
          ${j.dezenas.map(d => `<span class="ball">${StorageManager.padDezena(d)}</span>`).join('')}
        </div>
        <div class="game-card-footer">
          <span>ID: ${j.id.slice(-6)}</span>
          <div class="btn-group">
            <button class="btn btn-outline btn-sm" onclick="PalpitesModule.abrirModalEditar('${j.id}')" title="Editar">✏️ Editar</button>
            <button class="btn btn-outline-danger btn-sm" onclick="PalpitesModule.excluir('${j.id}')" title="Excluir">🗑️</button>
          </div>
        </div>
      </article>
    `).join('');
  }

  function abrirModalEditar(id) {
    const state = StorageManager.getState();
    const jogo = state.palpites.find(j => j.id === id);
    if (!jogo) return;

    document.getElementById('modalEditarPalpiteTitulo').textContent = `Editar Jogo #${String(jogo.numeroJogo).padStart(2, '0')}`;
    document.getElementById('editPalpiteId').value = jogo.id;
    document.getElementById('editPalpiteParticipante').value = jogo.participanteId;
    document.getElementById('editPalpiteDezenas').value = jogo.dezenas.map(StorageManager.padDezena).join(' - ');
    document.getElementById('editPalpitePreview').textContent = 'Dezenas válidas.';
    App.openModal('modalEditarPalpite');
  }

  function salvarEdicaoIndividual(e) {
    e.preventDefault();
    const state = StorageManager.getState();
    const id = document.getElementById('editPalpiteId').value;
    const jogo = state.palpites.find(j => j.id === id);
    if (!jogo) return;

    const participanteId = document.getElementById('editPalpiteParticipante').value;
    const res = parseEValidarDezenas(document.getElementById('editPalpiteDezenas').value);

    if (!res.valid) {
      App.showToast(res.error, true);
      return;
    }

    jogo.participanteId = participanteId;
    jogo.dezenas = res.dezenas;
    StorageManager.save();

    App.closeModal('modalEditarPalpite');
    App.showToast('Palpite atualizado com sucesso!');
    App.refreshAll();
  }

  function excluir(id) {
    const state = StorageManager.getState();
    const jogo = state.palpites.find(j => j.id === id);
    if (!jogo) return;
    if (!confirm(`Deseja realmente excluir o Jogo #${String(jogo.numeroJogo).padStart(2, '0')}?`)) return;

    state.palpites = state.palpites.filter(j => j.id !== id);
    reordenarNumeracao();
    StorageManager.save();
    App.showToast('Palpite excluído.');
    App.refreshAll();
  }

  function init() {
    criarLinhaBuilder();
    document.getElementById('btnAddLinhaPalpite').addEventListener('click', () => criarLinhaBuilder());
    document.getElementById('btnGerarSurpresinha').addEventListener('click', preencherVaziosSurpresinha);
    document.getElementById('formLotePalpites').addEventListener('submit', salvarLote);

    document.getElementById('buscaPalpiteTexto').addEventListener('input', renderTodos);
    document.getElementById('filtroPalpiteParticipante').addEventListener('change', renderTodos);
    document.getElementById('ordenacaoPalpites').addEventListener('change', renderTodos);

    document.getElementById('formEditarPalpite').addEventListener('submit', salvarEdicaoIndividual);
    document.getElementById('editPalpiteDezenas').addEventListener('input', (e) => {
      const res = parseEValidarDezenas(e.target.value);
      const preview = document.getElementById('editPalpitePreview');
      if (res.valid) {
        preview.style.color = 'var(--green-primary)';
        preview.textContent = `Ordenado: ${res.dezenas.map(StorageManager.padDezena).join(' - ')}`;
      } else {
        preview.style.color = 'var(--red)';
        preview.textContent = res.error;
      }
    });

    document.getElementById('btnExportPalpitesExcel').addEventListener('click', () => RelatoriosModule.exportarPalpitesCSV());
    document.getElementById('btnExportPalpitesPdf').addEventListener('click', () => RelatoriosModule.imprimirSecao('page-todos-palpites'));
  }

  return {
    init,
    parseEValidarDezenas,
    reordenarNumeracao,
    renderTodos,
    abrirModalEditar,
    excluir
  };
})();