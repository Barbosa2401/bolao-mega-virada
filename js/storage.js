/**
 * Módulo de Persistência Híbrida (Firebase Realtime Database + Cache LocalStorage)
 */
const StorageManager = (() => {
  const STORAGE_KEY = 'bolao_mega_virada_v1';
  const DB_NODE = 'bolao_mega_virada/dados_principais';

  // COLE AQUI AS CREDENCIAIS DO SEU PROJETO FIREBASE:
  const firebaseConfig = {
    apiKey: "AIzaSyB4bwr7n9iKcqGg6DRCPfYiSaokyVc7Cug",
    authDomain: "bolao-mega-virada-e7e51.firebaseapp.com",
    databaseURL: "https://bolao-mega-virada-e7e51-default-rtdb.firebaseio.com",
    projectId: "bolao-mega-virada-e7e51",
    storageBucket: "bolao-mega-virada-e7e51.firebasestorage.app",
    messagingSenderId: "847006863811",
    appId: "1:847006863811:web:e3496b1e4a4bc210786d76"
  };

  const defaultState = {
    config: {
      nomeBolao: 'Bolão Mega da Virada',
      ano: new Date().getFullYear(),
      valorCota: 50.00,
      responsavel: '',
      observacoes: ''
    },
    participantes: [],
    pagamentos: [],
    palpites: [],
    sorteioOficial: []
  };

  let state = loadFromCache();
  let dbRef = null;
  let isSyncingFromCloud = false;

  function normalizarEstado(rawObj) {
    if (!rawObj || typeof rawObj !== 'object') return structuredClone(defaultState);
    return {
      config: { ...defaultState.config, ...(rawObj.config || {}) },
      participantes: Array.isArray(rawObj.participantes) ? rawObj.participantes : Object.values(rawObj.participantes || {}),
      pagamentos: Array.isArray(rawObj.pagamentos) ? rawObj.pagamentos : Object.values(rawObj.pagamentos || {}),
      palpites: Array.isArray(rawObj.palpites) ? rawObj.palpites : Object.values(rawObj.palpites || {}),
      sorteioOficial: Array.isArray(rawObj.sorteioOficial) ? rawObj.sorteioOficial : Object.values(rawObj.sorteioOficial || {})
    };
  }

  function loadFromCache() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(defaultState);
      return normalizarEstado(JSON.parse(raw));
    } catch (e) {
      console.error('Erro ao ler cache local:', e);
      return structuredClone(defaultState);
    }
  }

  function atualizarBadgeStatus(texto, classe) {
    const badge = document.getElementById('syncStatusBadge');
    if (!badge) return;
    badge.textContent = texto;
    badge.className = `status-badge ${classe}`;
  }

  function initFirebase() {
    if (typeof firebase === 'undefined' || !firebaseConfig.databaseURL || firebaseConfig.apiKey === 'SUA_API_KEY') {
      atualizarBadgeStatus('⚠️ Modo Local (Configure o Firebase)', 'status-pendente');
      return;
    }

    try {
      if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
      }
      const db = firebase.database();
      dbRef = db.ref(DB_NODE);

      // Monitora conexão real com o servidor Firebase
      db.ref('.info/connected').on('value', (snap) => {
        if (snap.val() === true) {
          atualizarBadgeStatus('🟢 Sincronizado (Tempo Real)', 'status-pago');
        } else {
          atualizarBadgeStatus('🔴 Offline (Usando Cache)', 'status-pendente');
        }
      });

      // Escuta alterações feitas por qualquer usuário no link compartilhado
      dbRef.on('value', (snapshot) => {
        const cloudData = snapshot.val();
        if (cloudData) {
          isSyncingFromCloud = true;
          state = normalizarEstado(cloudData);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
          if (typeof App !== 'undefined' && App.refreshAll) {
            App.refreshAll();
          }
          isSyncingFromCloud = false;
        } else {
          // Se o banco na nuvem ainda estiver vazio, envia o estado inicial
          save();
        }
      }, (error) => {
        console.error('Erro de leitura no Firebase:', error);
        atualizarBadgeStatus('🔴 Erro de Permissão/URL', 'status-pendente');
      });
    } catch (err) {
      console.error('Falha ao inicializar Firebase:', err);
      atualizarBadgeStatus('🔴 Erro no Firebase', 'status-pendente');
    }
  }

  function save() {
    // 1. Salva imediatamente no cache local
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));

    // 2. Envia para o Firebase Realtime Database (se conectado e não for eco da própria leitura)
    if (dbRef && !isSyncingFromCloud) {
      atualizarBadgeStatus('⏳ Salvando...', 'status-parcial');
      dbRef.set(state)
        .then(() => {
          atualizarBadgeStatus('🟢 Sincronizado (Tempo Real)', 'status-pago');
        })
        .catch((err) => {
          console.error('Erro ao gravar no Firebase:', err);
          atualizarBadgeStatus('🔴 Falha ao sincronizar', 'status-pendente');
          if (typeof App !== 'undefined' && App.showToast) {
            App.showToast('Erro ao salvar na nuvem. Verifique sua conexão e as regras do Firebase.', true);
          }
        });
    }
  }

  function getState() {
    return state;
  }

  function generateId(prefix = 'id') {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  }

  function formatCurrency(value) {
    return Number(value || 0).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    });
  }

  function formatDate(dateStr) {
    if (!dateStr) return '-';
    const parts = dateStr.split('T')[0].split('-');
    if (parts.length !== 3) return dateStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  function padDezena(num) {
    return String(num).padStart(2, '0');
  }

  function todayISO() {
    return new Date().toISOString().split('T')[0];
  }

  function exportJSON() {
    const dataStr = JSON.stringify(state, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-bolao-mega-${state.config.ano}-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function importJSON(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const parsed = JSON.parse(event.target.result);
          if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.participantes) || !Array.isArray(parsed.palpites)) {
            throw new Error('Arquivo JSON inválido ou incompatível com este sistema.');
          }
          state = normalizarEstado(parsed);
          save();
          resolve(state);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(new Error('Falha ao ler o arquivo.'));
      reader.readAsText(file);
    });
  }

  function clearAll() {
    state = structuredClone(defaultState);
    save();
  }

  function loadDemoData() {
    const cota = state.config.valorCota || 50;
    const hoje = todayISO();

    const p1 = { id: generateId('part'), nome: 'João Silva', telefone: '(11) 98765-4321', cotas: 2, valorEsperado: cota * 2, valorPago: cota * 2, dataPagamento: hoje, status: 'Pago', observacoes: 'Pago via PIX' };
    const p2 = { id: generateId('part'), nome: 'Mariana Costa', telefone: '(11) 99123-4567', cotas: 1, valorEsperado: cota, valorPago: cota / 2, dataPagamento: hoje, status: 'Parcial', observacoes: 'Falta metade até sexta' };
    const p3 = { id: generateId('part'), nome: 'Carlos Eduardo', telefone: '(11) 97654-3210', cotas: 3, valorEsperado: cota * 3, valorPago: 0, dataPagamento: '', status: 'Pendente', observacoes: 'Vai pagar no dia 20' };
    const p4 = { id: generateId('part'), nome: 'Fernanda Oliveira', telefone: '(11) 96543-2109', cotas: 2, valorEsperado: cota * 2, valorPago: cota * 2, dataPagamento: hoje, status: 'Pago', observacoes: '' };

    state.participantes = [p1, p2, p3, p4];
    state.pagamentos = [
      { id: generateId('pag'), participanteId: p1.id, valor: cota * 2, data: hoje, observacao: 'Quitação 2 cotas' },
      { id: generateId('pag'), participanteId: p2.id, valor: cota / 2, data: hoje, observacao: '1ª parcela' },
      { id: generateId('pag'), participanteId: p4.id, valor: cota * 2, data: hoje, observacao: 'PIX confirmado' }
    ];
    state.palpites = [
      { id: generateId('jogo'), numeroJogo: 1, participanteId: p1.id, dezenas: [5, 12, 23, 34, 45, 58], dataCadastro: hoje },
      { id: generateId('jogo'), numeroJogo: 2, participanteId: p1.id, dezenas: [3, 17, 21, 39, 44, 60], dataCadastro: hoje },
      { id: generateId('jogo'), numeroJogo: 3, participanteId: p2.id, dezenas: [8, 14, 26, 33, 41, 55], dataCadastro: hoje },
      { id: generateId('jogo'), numeroJogo: 4, participanteId: p3.id, dezenas: [1, 10, 20, 30, 40, 50], dataCadastro: hoje },
      { id: generateId('jogo'), numeroJogo: 5, participanteId: p4.id, dezenas: [7, 13, 24, 36, 48, 59], dataCadastro: hoje }
    ];
    state.sorteioOficial = [];
    save();
  }

  return {
    initFirebase,
    getState,
    save,
    generateId,
    formatCurrency,
    formatDate,
    padDezena,
    todayISO,
    exportJSON,
    importJSON,
    clearAll,
    loadDemoData
  };
})();