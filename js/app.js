// ═══════════════════════════════════════════════════
// APP.JS — CMS Diárias PWA
// Lógica principal: formulário, localStorage, API GAS
// ═══════════════════════════════════════════════════

import { aplicarMascaras, validarCPF } from './mascaras.js';
import { iniciarTooltips, toggleTooltips } from './tooltips.js';

// ── CONFIG ──────────────────────────────────────────
const GAS_URL = 'https://script.google.com/macros/s/AKfycbys0aFDatds_EGFBL9dNgJlD2HdDhltQc645GCGnizYtQxpbQ_N-i_xb76ziJPC0D3KuA/exec';
const LS_KEY  = 'cms_diarias_dados';

// Todos os campos do formulário
const CAMPOS = [
  'VERBA','NOME','NASCIMENTO','TEL','ENDERECO','RG','EMAIL','CARGO','CPF',
  'BANCO','AG','CONTA','SECRETARIA','REG',
  'MOTIVO','OBJETIVO','DATAIDA','DATAVOLTA','QTD','LOCAL','FAIXA',
  'IDA','VOLTA','RSIDA','RSVOLTA','VT','DATA',
  'CHEFE','FUNCAO','DEPARTAMENTO'
];

// ── INIT ────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  aplicarMascaras();
  iniciarTooltips();
  carregarLocalStorage();
  preencherDataHoje();
  configurarAutoSave();
  configurarProgresso();
  configurarCollapses();
  configurarPills();

  // Botão tooltip toggle
  document.querySelectorAll('.btn-tooltip-toggle').forEach(b =>
    b.addEventListener('click', toggleTooltips)
  );

  // Formulário submit
  const form = document.getElementById('form-diarias');
  if (form) form.addEventListener('submit', e => { e.preventDefault(); gerarDocumento(); });

  // Botão limpar
  const btnLimpar = document.getElementById('btn-limpar');
  if (btnLimpar) btnLimpar.addEventListener('click', limparFormulario);

  // Service Worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
});

// ── LOCALSTORAGE ────────────────────────────────────
function carregarLocalStorage() {
  const salvo = localStorage.getItem(LS_KEY);
  if (!salvo) return;
  try {
    const dados = JSON.parse(salvo);
    CAMPOS.forEach(c => {
      const el = document.getElementById('f-' + c);
      if (el && dados[c] !== undefined) el.value = dados[c];
    });
    // Beneficiário
    if (dados._benef) selecionarPill('benef', dados._benef);
    // Transporte
    if (dados._transp) selecionarPill('transp', dados._transp);
    mostrarToast('📂 Dados anteriores carregados', 'info');
  } catch(e) { /* silencioso */ }
}

function salvarLocalStorage() {
  const dados = {};
  CAMPOS.forEach(c => {
    const el = document.getElementById('f-' + c);
    if (el) dados[c] = el.value;
  });
  dados._benef  = pillSelecionada('benef');
  dados._transp = pillSelecionada('transp');
  localStorage.setItem(LS_KEY, JSON.stringify(dados));
}

function limparFormulario() {
  if (!confirm('Limpar todos os dados preenchidos?')) return;
  localStorage.removeItem(LS_KEY);
  CAMPOS.forEach(c => {
    const el = document.getElementById('f-' + c);
    if (el) el.value = '';
  });
  document.querySelectorAll('.pill.selected, .mf-pill.selected').forEach(p => p.classList.remove('selected'));
  preencherDataHoje();
  document.getElementById('resultado-box')?.classList.remove('visible');
  mostrarToast('🗑️ Formulário limpo', 'aviso');
}

function configurarAutoSave() {
  // Salva no localStorage a cada mudança (debounced)
  let timer;
  document.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(salvarLocalStorage, 800);
  });
  document.addEventListener('change', () => salvarLocalStorage());
}

// ── PROGRESSO ────────────────────────────────────────
function configurarProgresso() {
  const bar = document.getElementById('progress-bar');
  if (!bar) return;
  document.addEventListener('input', () => atualizarProgresso(bar));
  document.addEventListener('change', () => atualizarProgresso(bar));
}

function atualizarProgresso(bar) {
  const total     = CAMPOS.length + 2; // +2 para benef e transp
  let preenchidos = 0;
  CAMPOS.forEach(c => {
    const el = document.getElementById('f-' + c);
    if (el && el.value.trim()) preenchidos++;
  });
  if (pillSelecionada('benef'))  preenchidos++;
  if (pillSelecionada('transp')) preenchidos++;
  bar.style.width = Math.round((preenchidos / total) * 100) + '%';
}

// ── COLLAPSE DAS SEÇÕES ───────────────────────────────
function configurarCollapses() {
  document.querySelectorAll('.section-header').forEach(header => {
    header.addEventListener('click', () => {
      const body = header.nextElementSibling;
      const collapsed = body.classList.toggle('collapsed');
      header.classList.toggle('collapsed', collapsed);
    });
  });
}

// ── PILLS ─────────────────────────────────────────────
function configurarPills() {
  document.querySelectorAll('.pill, .mf-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      const name = pill.querySelector('input')?.name;
      if (!name) return;
      document.querySelectorAll(`[name="${name}"]`).forEach(input => {
        input.closest('.pill, .mf-pill')?.classList.remove('selected');
      });
      pill.classList.add('selected');
      salvarLocalStorage();
    });
  });
}

function pillSelecionada(grupo) {
  const sel = document.querySelector(`.pill.selected input[name="${grupo}"], .mf-pill.selected input[name="${grupo}"]`);
  return sel ? sel.value : '';
}

function selecionarPill(grupo, valor) {
  document.querySelectorAll(`input[name="${grupo}"]`).forEach(input => {
    const pill = input.closest('.pill, .mf-pill');
    if (pill) pill.classList.toggle('selected', input.value === valor);
  });
}

// ── DATA HOJE ──────────────────────────────────────────
function preencherDataHoje() {
  const el = document.getElementById('f-DATA');
  if (el && !el.value) {
    const hoje = new Date();
    const dd = String(hoje.getDate()).padStart(2,'0');
    const mm = String(hoje.getMonth()+1).padStart(2,'0');
    el.value = `${dd}/${mm}/${hoje.getFullYear()}`;
  }
}

// ── COLETAR DADOS ──────────────────────────────────────
function coletarDados() {
  const dados = {};
  CAMPOS.forEach(c => {
    const el = document.getElementById('f-' + c);
    dados[c] = el ? el.value.trim() : '';
  });
  // Beneficiário → X no campo correto
  const benef = pillSelecionada('benef');
  dados.B1 = benef === 'B1' ? 'X' : '';
  dados.B2 = benef === 'B2' ? 'X' : '';
  dados.B3 = benef === 'B3' ? 'X' : '';
  // Transporte → X no campo correto
  const transp = pillSelecionada('transp');
  dados.M1 = transp === 'M1' ? 'X' : '';
  dados.M2 = transp === 'M2' ? 'X' : '';
  dados.M3 = transp === 'M3' ? 'X' : '';
  dados.M4 = transp === 'M4' ? 'X' : '';
  return dados;
}

// ── GERAR DOCUMENTO ────────────────────────────────────
async function gerarDocumento() {
  const formato = document.querySelector('input[name="formato"]:checked')?.value || 'pdf';
  const dados   = coletarDados();

  mostrarLoading(true);

  try {
    const resp = await fetch(GAS_URL, {
      method: 'POST',
      // GAS não aceita Content-Type application/json diretamente com CORS
      // usamos text/plain como workaround padrão
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ action: 'gerarDiarias', dados, formato })
    });

    const resultado = await resp.json();

    if (resultado.erro) throw new Error(resultado.erro);

    mostrarLoading(false);
    mostrarResultado(resultado);
    salvarLocalStorage();

  } catch(err) {
    mostrarLoading(false);
    mostrarToast('❌ Erro: ' + err.message, 'erro');
    console.error(err);
  }
}

// ── UI ─────────────────────────────────────────────────
function mostrarLoading(show) {
  const overlay = document.getElementById('overlay-loading');
  if (overlay) overlay.classList.toggle('visible', show);
  const btnGerar = document.getElementById('btn-gerar');
  if (btnGerar) btnGerar.disabled = show;
}

function mostrarResultado(res) {
  const box = document.getElementById('resultado-box');
  if (!box) return;
  box.classList.add('visible');
  box.scrollIntoView({ behavior: 'smooth', block: 'center' });

  const linkEl = document.getElementById('resultado-link');
  if (linkEl) { linkEl.href = res.url; linkEl.textContent = 'Abrir documento no Drive'; }

  const nomeEl = document.getElementById('resultado-nome');
  if (nomeEl) nomeEl.textContent = res.nome || 'Documento gerado';

  // Botão download direto (PDF via fetch → blob)
  const btnDown = document.getElementById('btn-download');
  if (btnDown && res.url) {
    btnDown.onclick = () => window.open(res.url, '_blank');
  }
}

function mostrarToast(msg, tipo = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const t = document.createElement('div');
  t.className = `toast ${tipo}`;
  t.textContent = msg;
  container.appendChild(t);
  setTimeout(() => t.remove(), 3500);
}

// Expõe para uso global (chamado via onclick no HTML)
window.toggleTooltips = toggleTooltips;
window.limparFormulario = limparFormulario;
