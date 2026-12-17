/**
 * Controlador Principal: Navegação, Dashboard, Gráficos Chart.js, Configurações e Modais
 */
const App = (() => {
  let chartStatus = null;
  let chartFinanceiro = null;
  let chartPalpites = null;

  const pageMeta = {
    'dashboard': { title: 'Dashboard Geral', sub: 'Visão consolidada do bolão em tempo real' },
    'participantes': { title: 'Gerenciamento de Participantes', sub: 'Cadastro, cotas e status individual' },
    'financeiro': { title: 'Controle Financeiro', sub: 'Arrecadação, parcelas e histórico de recebimentos' },
    'cadastrar-palpites': { title: 'Cadastrar Palpites', sub: 'Insira um ou vários jogos simultaneamente' },
    'todos-palpites': { title: 'Todos os Palpites', sub: 'Cartões com todas as dezenas registradas' },
    'conferencia': { title: 'Conferência Oficial', sub: 'Compare os números sorteados com os jogos do bolão' },
    'relatorios': { title: 'Relatórios & Exportações', sub: 'Exporte planilhas Excel (CSV), PDF ou imprima' },
    'configuracoes': { title: 'Configurações & Backup', sub: 'Parâmetros do bolão e backup JSON no navegador' }
  };

  function navigateTo(pageKey) {
    document.querySelectorAll('.page-section').forEach(sec => sec.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(btn => btn.classList.remove('active'));

    const targetSec = document.getElementById(`page-${pageKey}`);
    const targetBtn = document.querySelector(`.nav-item[data-page="${pageKey}"]`);
    if (targetSec) targetSec.classList.add('active');
    if (targetBtn) targetBtn.classList.add('active');

    if (pageMeta[pageKey]) {
      document.getElementById('pageTitle').textContent = pageMeta[pageKey].title;
      document.getElementById('pageSubtitle').textContent = pageMeta[pageKey].sub;
    }

    // Fecha menu mobile ao navegar
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarOverlay').classList.remove('open');

    if (pageKey === 'dashboard') updateDashboard();
    if (pageKey === 'relatorios') RelatoriosModule.renderPreview();
  }

  function showToast(message, isError = false) {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${isError ? 'toast-error' : ''}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3800);
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('open');
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('open');
  }

  function popularSelectsParticipantes() {
    const participantes = StorageManager.getState().participantes;
    const selects = [
      { id: 'pagParticipanteId', placeholder: 'Selecione um participante...' },
      { id: 'palpiteParticipanteId', placeholder: 'Selecione o participante...' },
      { id: 'editPalpiteParticipante', placeholder: 'Selecione o participante...' },
      { id: 'filtroFinParticipante', placeholder: 'Todos os participantes', allValue: 'TODOS' },
      { id: 'filtroPalpiteParticipante', placeholder: 'Todos os Participantes', allValue: 'TODOS' }
    ];

    selects.forEach(cfg => {
      const el = document.getElementById(cfg.id);
      if (!el) return;
      const valorAtual = el.value;
      const firstOpt = cfg.allValue
        ? `<option value="${cfg.allValue}">${cfg.placeholder}</option>`
        : `<option value="">${cfg.placeholder}</option>`;

      el.innerHTML = firstOpt + participantes.map(p =>
        `<option value="${p.id}">${ParticipantesModule.escapeHtml(p.nome)}</option>`
      ).join('');

      if (valorAtual && Array.from(el.options).some(o => o.value === valorAtual)) {
        el.value = valorAtual;
      }
    });
  }

  function updateDashboard() {
    const state = StorageManager.getState();
    const totais = FinanceiroModule.calcularTotais();
    const totalCotas = state.participantes.reduce((acc, p) => acc + (Number(p.cotas) || 0), 0);
    const totalPalpites = state.palpites.length;
    const totalDezenas = totalPalpites * 6;
    const pct = totais.totalEsperado > 0 ? ((totais.totalRecebido / totais.totalEsperado) * 100).toFixed(1) : 0;

    document.getElementById('kpiTotalParticipantes').textContent = totais.totalParticipantes;
    document.getElementById('kpiTotalCotas').textContent = `${totalCotas} cota(s) adquirida(s)`;
    document.getElementById('kpiParticipantesPagos').textContent = totais.pagantesCompletos;
    document.getElementById('kpiParticipantesPendentes').textContent = totais.pendentes + totais.pagantesParciais;
    document.getElementById('kpiValorArrecadado').textContent = StorageManager.formatCurrency(totais.totalRecebido);
    document.getElementById('kpiPercentualArrecadado').textContent = `${pct}% do esperado`;
    document.getElementById('kpiValorEsperado').textContent = StorageManager.formatCurrency(totais.totalEsperado);
    document.getElementById('kpiValorPendente').textContent = StorageManager.formatCurrency(totais.totalPendente);
    document.getElementById('kpiTotalPalpites').textContent = totalPalpites;
    document.getElementById('kpiTotalDezenas').textContent = totalDezenas;

    renderCharts(totais);
  }

  function renderCharts(totais) {
    if (typeof Chart === 'undefined') return;
    const state = StorageManager.getState();

    // 1. Gráfico Participantes Pagos x Parciais x Pendentes
    const ctxStatus = document.getElementById('chartStatusParticipantes');
    if (chartStatus) chartStatus.destroy();
    chartStatus = new Chart(ctxStatus, {
      type: 'doughnut',
      data: {
        labels: ['Pagos', 'Parciais', 'Pendentes'],
        datasets: [{
          data: [totais.pagantesCompletos, totais.pagantesParciais, totais.pendentes],
          backgroundColor: ['#16a34a', '#d97706', '#dc2626'],
          borderWidth: 2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom' } }
      }
    });

    // 2. Gráfico Valores Arrecadados x Pendentes
    const ctxFin = document.getElementById('chartFinanceiro');
    if (chartFinanceiro) chartFinanceiro.destroy();
    chartFinanceiro = new Chart(ctxFin, {
      type: 'bar',
      data: {
        labels: ['Esperado', 'Arrecadado', 'Pendente'],
        datasets: [{
          label: 'Valores (R$)',
          data: [totais.totalEsperado, totais.totalRecebido, totais.totalPendente],
          backgroundColor: ['#073b24', '#16a34a', '#dc2626'],
          borderRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true } }
      }
    });

    // 3. Gráfico Palpites por Participante
    const ctxPalp = document.getElementById('chartPalpitesParticipante');
    if (chartPalpites) chartPalpites.destroy();
    const labels = state.participantes.map(p => p.nome);
    const counts = state.participantes.map(p => state.palpites.filter(j => j.participanteId === p.id).length);

    chartPalpites = new Chart(ctxPalp, {
      type: 'bar',
      data: {
        labels: labels.length ? labels : ['Sem participantes'],
        datasets: [{
          label: 'Quantidade de Palpites',
          data: counts.length ? counts : [0],
          backgroundColor: '#d4af37',
          borderColor: '#073b24',
          borderWidth: 1,
          borderRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } }
      }
    });
  }

  function carregarConfiguracoesUI() {
    const cfg = StorageManager.getState().config;
    document.getElementById('sidebarBolaoNome').textContent = cfg.nomeBolao;
    document.getElementById('sidebarBolaoAno').textContent = `Edição ${cfg.ano}`;
    document.getElementById('sidebarCotaValor').textContent = StorageManager.formatCurrency(cfg.valorCota);

    document.getElementById('cfgNomeBolao').value = cfg.nomeBolao;
    document.getElementById('cfgAno').value = cfg.ano;
    document.getElementById('cfgValorCota').value = Number(cfg.valorCota).toFixed(2);
    document.getElementById('cfgResponsavel').value = cfg.responsavel || '';
    document.getElementById('cfgObservacoes').value = cfg.observacoes || '';
  }

  function salvarConfiguracoes(e) {
    e.preventDefault();
    const state = StorageManager.getState();
    const novaCota = parseFloat(document.getElementById('cfgValorCota').value) || 50;

    state.config = {
      nomeBolao: document.getElementById('cfgNomeBolao').value.trim() || 'Bolão Mega da Virada',
      ano: parseInt(document.getElementById('cfgAno').value, 10) || new Date().getFullYear(),
      valorCota: novaCota,
      responsavel: document.getElementById('cfgResponsavel').value.trim(),
      observacoes: document.getElementById('cfgObservacoes').value.trim()
    };

    // Recalcula valor esperado dos participantes com base nas cotas e atualiza status
    state.participantes.forEach(p => {
      p.valorEsperado = Number((p.cotas * novaCota).toFixed(2));
      p.status = ParticipantesModule.calcularStatus(p.valorEsperado, p.valorPago);
    });

    StorageManager.save();
    showToast('Configurações salvas e valores financeiros atualizados!');
    refreshAll();
  }

  function refreshAll() {
    carregarConfiguracoesUI();
    popularSelectsParticipantes();
    ParticipantesModule.renderTabela();
    FinanceiroModule.render();
    PalpitesModule.renderTodos();
    ResultadosModule.preencherInputsComSalvo();
    RelatoriosModule.renderPreview();
    updateDashboard();
  }

  function init() {
    // Navegação Sidebar e atalhos
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.addEventListener('click', () => navigateTo(btn.dataset.page));
    });
    document.querySelectorAll('[data-goto]').forEach(btn => {
      btn.addEventListener('click', () => navigateTo(btn.dataset.goto));
    });

    // Menu Mobile
    document.getElementById('openSidebarBtn').addEventListener('click', () => {
      document.getElementById('sidebar').classList.add('open');
      document.getElementById('sidebarOverlay').classList.add('open');
    });
    const closeMobile = () => {
      document.getElementById('sidebar').classList.remove('open');
      document.getElementById('sidebarOverlay').classList.remove('open');
    };
    document.getElementById('closeSidebarBtn').addEventListener('click', closeMobile);
    document.getElementById('sidebarOverlay').addEventListener('click', closeMobile);

    // Fechar Modais
    document.querySelectorAll('.close-modal').forEach(btn => {
      btn.addEventListener('click', () => closeModal(btn.dataset.close));
    });

    // Configurações & Backup
    document.getElementById('formConfiguracoes').addEventListener('submit', salvarConfiguracoes);
    document.getElementById('btnExportarJson').addEventListener('click', () => {
      StorageManager.exportJSON();
      showToast('Backup JSON exportado!');
    });

    document.getElementById('inputImportarJson').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        await StorageManager.importJSON(file);
        refreshAll();
        showToast('Backup restaurado com sucesso!');
      } catch (err) {
        showToast(err.message, true);
      } finally {
        e.target.value = '';
      }
    });

    document.getElementById('btnResetarSistema').addEventListener('click', () => {
      if (!confirm('ATENÇÃO: Isso apagará TODOS os participantes, pagamentos e palpites permanentemente. Deseja continuar?')) return;
      StorageManager.clearAll();
      refreshAll();
      showToast('Todos os dados foram removidos.');
    });

    document.getElementById('btnCarregarDemo').addEventListener('click', () => {
      if (StorageManager.getState().participantes.length > 0) {
        if (!confirm('Já existem dados cadastrados. Deseja substituir pelos dados de demonstração?')) return;
      }
      StorageManager.loadDemoData();
      refreshAll();
      showToast('Dados de demonstração carregados! Você pode removê-los em Configurações.');
    });

    // Inicializa submódulos
    ParticipantesModule.init();
    FinanceiroModule.init();
    PalpitesModule.init();
    ResultadosModule.init();
    RelatoriosModule.init();

    // Renderização inicial
    refreshAll();
    StorageManager.initFirebase();
  }

  document.addEventListener('DOMContentLoaded', init);

  return {
    navigateTo,
    showToast,
    openModal,
    closeModal,
    refreshAll
  };
})();