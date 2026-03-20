// ═══════════════════════════════════════════════════
// SISTEMA DE TOOLTIPS — CMS Diárias PWA
// Tooltip flutuante que acompanha o mouse
// com botão de on/off global
// ═══════════════════════════════════════════════════

// Dicas por tag — preenchidas com base no decreto 2.620/2009
// Colunas em branco serão preenchidas pelo setor de processamento
export const DICAS = {
  B1:           "Marque se o solicitante é um Agente Público do quadro efetivo ou comissionado do Município.",
  B2:           "Marque se o solicitante é um Colaborador Eventual (não tem vínculo permanente).",
  B3:           "Marque se o solicitante é um Agente Público de outra entidade pública lotado na Prefeitura.",
  VERBA:        "Código orçamentário da verba utilizada para cobrir as despesas. Ex: 3390.33 (Diárias).",
  NOME:         "Nome completo do servidor ou colaborador solicitante, conforme documento de identidade.",
  NASCIMENTO:   "Data de nascimento no formato DD/MM/AAAA.",
  TEL:          "Telefone de contato com DDD. Preferencialmente celular.",
  ENDERECO:     "Endereço residencial completo: rua, número, bairro, cidade.",
  RG:           "Número do Registro Geral (identidade). Informe o órgão expedidor se disponível.",
  EMAIL:        "E-mail institucional para contato e possível envio de documentos.",
  CARGO:        "Cargo ou função exercida pelo servidor na data da viagem.",
  CPF:          "CPF no formato 000.000.000-00. Será validado automaticamente.",
  BANCO:        "Nome do banco para depósito das diárias. Ex: Bradesco, Caixa, BB.",
  AG:           "Número da agência bancária com dígito verificador. Ex: 1234-5.",
  CONTA:        "Número da conta corrente com dígito verificador.",
  SECRETARIA:   "Secretaria Municipal à qual o servidor está vinculado.",
  REG:          "Número do Registro Funcional do servidor.",
  MOTIVO:       "Título resumido do motivo da viagem. Ex: Participar do 5º Congresso Nacional de Saúde.",
  DATAIDA:      "Data de partida no formato DD/MM/AAAA (conforme embarque).",
  DATAVOLTA:    "Data de retorno no formato DD/MM/AAAA (conforme desembarque).",
  QTD:          "Quantidade de diárias. Para afastamentos entre 6h e 12h = 0,5 diária. Acima de 12h = 1 diária.",
  LOCAL:        "Cidade e estado de destino. Ex: Belo Horizonte/MG.",
  FAIXA:        "Faixa salarial conforme Decreto 2.620/2009: I=Técnico Médio, II=Técnico Superior, III=Secretário, IV=Prefeito.",
  OBJETIVO:     "Descrição detalhada do objetivo da viagem e do evento. Informe o nome completo do evento.",
  M1:           "Marque se o meio de transporte for AÉREO (avião).",
  M2:           "Marque se o meio de transporte for RODOVIÁRIO (ônibus, van, carro).",
  M3:           "Marque se o meio de transporte for VEÍCULO OFICIAL da Prefeitura.",
  M4:           "Marque se o servidor utilizará VEÍCULO PRÓPRIO. Exige autorização expressa da Secretaria de Administração.",
  IDA:          "Data e horário exato da partida. Ex: 08/06/2025 às 22:00. Use o horário de embarque.",
  VOLTA:        "Data e horário exato do retorno. Ex: 13/06/2025 às 03:00. Use o horário de desembarque.",
  RSIDA:        "Valor da passagem de ida em reais. Use vírgula para decimais. Ex: 360,00",
  RSVOLTA:      "Valor da passagem de volta em reais. Use vírgula para decimais. Ex: 360,00",
  VT:           "Valor total da solicitação: soma das passagens + diárias.",
  DATA:         "Data de preenchimento do formulário. Esta mesma data aparecerá no Termo de Responsabilidade.",
  CHEFE:        "Nome completo do chefe imediato que autorizará a solicitação.",
  FUNCAO:       "Cargo/função do chefe autorizador. Ex: Presidente do Conselho Municipal de Saúde.",
  DEPARTAMENTO: "Departamento ou setor do chefe autorizador.",
};

let tooltipsAtivos = true;
let bubble = null;

export function iniciarTooltips() {
  // Cria o balão único
  bubble = document.createElement('div');
  bubble.className = 'tooltip-bubble';
  document.body.appendChild(bubble);

  // Carrega preferência salva
  tooltipsAtivos = localStorage.getItem('cms_tooltips') !== 'off';
  atualizarBotaoTooltip();

  // Delegação de eventos nos botões de dica
  document.addEventListener('mousemove', e => {
    if (!tooltipsAtivos || !bubble.classList.contains('visible')) return;
    posicionarBubble(e.clientX, e.clientY);
  });

  document.addEventListener('mouseover', e => {
    if (!tooltipsAtivos) return;
    const btn = e.target.closest('[data-tip]');
    if (!btn) return;
    const tag = btn.dataset.tip;
    const texto = DICAS[tag];
    if (!texto) return;
    bubble.textContent = texto;
    bubble.classList.add('visible');
    posicionarBubble(e.clientX, e.clientY);
  });

  document.addEventListener('mouseout', e => {
    const btn = e.target.closest('[data-tip]');
    if (btn) bubble.classList.remove('visible');
  });
}

function posicionarBubble(x, y) {
  const offset = 14;
  let top  = y - bubble.offsetHeight - offset;
  let left = x + offset;
  // Evita sair da tela
  if (top < 8) top = y + offset;
  if (left + bubble.offsetWidth > window.innerWidth - 8)
    left = x - bubble.offsetWidth - offset;
  bubble.style.top  = top  + 'px';
  bubble.style.left = left + 'px';
}

export function toggleTooltips() {
  tooltipsAtivos = !tooltipsAtivos;
  localStorage.setItem('cms_tooltips', tooltipsAtivos ? 'on' : 'off');
  if (!tooltipsAtivos && bubble) bubble.classList.remove('visible');
  atualizarBotaoTooltip();
}

function atualizarBotaoTooltip() {
  const btns = document.querySelectorAll('.btn-tooltip-toggle, .mf-tooltip-toggle');
  btns.forEach(b => {
    b.classList.toggle('ativo', tooltipsAtivos);
    b.textContent = tooltipsAtivos ? '💡 Dicas: ON' : '💡 Dicas: OFF';
  });
  // Mostra/esconde botões de dica individuais
  document.querySelectorAll('.tip-btn').forEach(b => {
    b.classList.toggle('hidden', !tooltipsAtivos);
  });
}
