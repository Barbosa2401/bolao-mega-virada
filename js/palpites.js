/**
 * Módulo de Cadastro via Volante Interativo (01 a 60) e Visualização de Palpites
 */
const PalpitesModule = (() => {
  const MAX_DEZENAS = 6;
  let selecionadas = [];

  /**
   * Analisa string com dezenas separadas por espaço, vírgula, ponto e vírgula ou hífen.
   * Usado também pela Conferência Oficial e pelo modal de edição.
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
    while (set.size < MAX_DEZENAS) {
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

  // ==================== VOLANTE INTERATIVO (01 a 60) ====================
  function renderVolanteGrid() {
    const grid = document.getElementById('volanteGrid');
    if (!grid) return;

    grid.innerHTML = '';
    for (let i = 1; i <= 60; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'volante-ball';
      btn.dataset.num = i;
      btn.textContent = StorageManager.padDezena(i);

      if (selecionadas.includes(i)) {
        btn.classList.add('selected');
      }

      btn.addEventListener('click', () => toggleDezena(i));
      grid.appendChild(btn);
    }
    atualizarStatusVolante();
  }

  function toggleDezena(num) {
    const idx = selecionadas.indexOf(num);
    if (idx !== -1) {
      selecionadas.splice(idx, 1);
    } else {
      if (selecionadas.length >= MAX_DEZENAS) {
        App.showToast(`Você já selecionou ${MAX_DEZENAS} dezenas! Desmarque uma ou clique em "Adicionar jogo".`, true);
        return;
      }
      selecionadas.push(num);
      selecionadas.sort((a, b) => a - b);
    }

    const btn = document.querySelector(`.volante-ball[data-num="${num}"]`);
    if (btn) btn.classList.toggle('selected', selecionadas.includes(num));
    atualizarStatusVolante();
  }

  function atualizarStatusVolante() {
    const contador = document.getElementById('volanteContador');
    const preview = document.getElementById('volantePreviewTexto');
    const btnAdd = document.getElementById('btnAdicionarJogoVolante');

    if (contador) contador.textContent = selecionadas.length;
    if (preview) {
      preview.textContent = selecionadas.length > 0
        ? `(${selecionadas.map(StorageManager.padDezena).join(' - ')})`
        : '';
    }
    if (btnAdd) {
      btnAdd.disabled = selecionadas.length !== MAX_DEZENAS;
      btnAdd.style.opacity = selecionadas.length === MAX_DEZENAS ? '1' : '0.6';
    }
  }

  function limparSelecaoVolante() {
    selecionadas = [];
    document.querySelectorAll('.volante-ball.selected').forEach(b => b.classList.remove('selected'));
    atualizarStatusVolante();
  }

  function aplicarSurpresinhaVolante() {
    selecionadas = gerarSurpresinha();
    document.querySelectorAll('.volante-ball').forEach(b => {
      const n = parseInt(b.dataset.num, 10);
      b.classList.toggle('selected', selecionadas.includes(n));
    });
    atualizarStatusVolante();
  }

  function adicionarJogoDoVolante() {
    if (selecionadas.length !== MAX_DEZENAS) {
      App.showToast(`Selecione exatamente ${MAX_DEZENAS} dezenas para adicionar o jogo.`, true);
      return;
    }

    const state = StorageManager.getState();
    const hoje = StorageManager.todayISO();
    const proximoNumero = state.palpites.length + 1;

    state.palpites.push({
      id: StorageManager.generateId('jogo'),
      numeroJogo: proximoNumero,
      participanteId: '', // Sem vínculo obrigatório com participante
      dezenas: [...selecionadas].sort((a, b) => a - b),
      dataCadastro: hoje
    });

    StorageManager.save();
    limparSelecaoVolante();
    App.showToast(`Jogo #${String(proximoNumero).padStart(2, '0')} adicionado com sucesso!`);
    App.refreshAll();
  }

  function obterNomeParticipante(jogo) {
    if (!jogo.participanteId) return 'Bolão Geral';
    const part = ParticipantesModule.getById(jogo.participanteId);
    return part ? part.nome : 'Bolão Geral';
  }

  function renderCardJogoHTML(j) {
    return `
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
    `;
  }

  // ==================== VISUALIZAÇÃO DE TODOS OS PALPITES ====================
  function renderTodos() {
    const state = StorageManager.getState();

    // 1. Atualiza lista rápida na própria aba de cadastro
    const listaRecentes = document.getElementById('listaJogosRecentes');
    const qtdRecentes = document.getElementById('qtdJogosRecentes');
    if (qtdRecentes) qtdRecentes.textContent = state.palpites.length;
    if (listaRecentes) {
      if (state.palpites.length === 0) {
        listaRecentes.innerHTML = `<div class="text-muted" style="grid-column:1/-1;text-align:center;padding:20px;">Nenhum jogo adicionado ainda. Selecione 6 bolinhas acima!</div>`;
      } else {
        const recentes = state.palpites.slice().reverse().map(j => ({
          ...j,
          participanteNome: obterNomeParticipante(j)
        }));
        listaRecentes.innerHTML = recentes.map(renderCardJogoHTML).join('');
      }
    }

    // 2. Atualiza aba "Todos os Palpites"
    const grid = document.getElementById('gridCardsPalpites');
    if (!grid) return;

    const busca = (document.getElementById('buscaPalpiteTexto')?.value || '').toLowerCase().trim();
    const filtroPart = document.getElementById('filtroPalpiteParticipante')?.value || 'TODOS';
    const ordenacao = document.getElementById('ordenacaoPalpites')?.value || 'numero_asc';

    let lista = state.palpites.map(jogo => ({
      ...jogo,
      participanteNome: obterNomeParticipante(jogo)
    }));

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

    const badge = document.getElementById('contadorJogosBadge');
    if (badge) badge.textContent = `${lista.length} jogo(s) exibido(s) de ${state.palpites.length}`;

    if (lista.length === 0) {
      grid.innerHTML = `<div class="text-muted" style="grid-column:1/-1;text-align:center;padding:30px;">Nenhum palpite encontrado.</div>`;
      return;
    }

    grid.innerHTML = lista.map(renderCardJogoHTML).join('');
  }

  function abrirModalEditar(id) {
    const state = StorageManager.getState();
    const jogo = state.palpites.find(j => j.id === id);
    if (!jogo) return;

    document.getElementById('modalEditarPalpiteTitulo').textContent = `Editar Jogo #${String(jogo.numeroJogo).padStart(2, '0')}`;
    document.getElementById('editPalpiteId').value = jogo.id;
    document.getElementById('editPalpiteParticipante').value = jogo.participanteId || '';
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

    const participanteId = document.getElementById('editPalpiteParticipante').value || '';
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
    renderVolanteGrid();

    document.getElementById('btnSurpresinhaVolante')?.addEventListener('click', aplicarSurpresinhaVolante);
    document.getElementById('btnLimparVolante')?.addEventListener('click', limparSelecaoVolante);
    document.getElementById('btnAdicionarJogoVolante')?.addEventListener('click', adicionarJogoDoVolante);

    document.getElementById('buscaPalpiteTexto')?.addEventListener('input', renderTodos);
    document.getElementById('filtroPalpiteParticipante')?.addEventListener('change', renderTodos);
    document.getElementById('ordenacaoPalpites')?.addEventListener('change', renderTodos);

    document.getElementById('formEditarPalpite')?.addEventListener('submit', salvarEdicaoIndividual);
    document.getElementById('editPalpiteDezenas')?.addEventListener('input', (e) => {
      const res = parseEValidarDezenas(e.target.value);
      const preview = document.getElementById('editPalpitePreview');
      if (!preview) return;
      if (res.valid) {
        preview.style.color = 'var(--green-primary)';
        preview.textContent = `Ordenado: ${res.dezenas.map(StorageManager.padDezena).join(' - ')}`;
      } else {
        preview.style.color = 'var(--red)';
        preview.textContent = res.error;
      }
    });

    document.getElementById('btnExportPalpitesExcel')?.addEventListener('click', () => RelatoriosModule.exportarPalpitesCSV());
    document.getElementById('btnExportPalpitesPdf')?.addEventListener('click', () => RelatoriosModule.imprimirSecao('page-todos-palpites'));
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