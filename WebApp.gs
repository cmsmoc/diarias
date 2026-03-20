// ═══════════════════════════════════════════════════
// WEBAPP.GS — CMS Diárias PWA v2
// Backend Google Apps Script
// Adicione ao projeto Apps Script junto ao Code.gs
// ═══════════════════════════════════════════════════

const PWA_TEMPLATE_ID   = '1qvUfsyMF5M3GuOl2uxUe4aEbi8q-ZM_fGko5kTwuWFI';
const ABA_CONFIG        = '_Config_PWA';
const ABA_PERFIS        = '_Perfis';
const ABA_HISTORICO     = 'Histórico Diárias';

// ── ENTRY POINTS ──────────────────────────────────

function doGet(e) {
  return responderJSON({ status: 'ok', app: 'CMS Diárias PWA v2', versao: '2.0' });
}

function doPost(e) {
  try {
    const body   = JSON.parse(e.postData.contents);
    const action = body.action || '';

    switch (action) {
      case 'gerarDiarias':   return gerarDiariasEndpoint(body.dados, body.formato || 'pdf');
      case 'salvarPerfil':   return salvarPerfilEndpoint(body.cpf, body.pin, body.perfil);
      case 'verificarPIN':   return verificarPINEndpoint(body.cpf);
      case 'carregarPerfil': return carregarPerfilEndpoint(body.cpf, body.pin);
      default:               return responderJSON({ erro: 'Ação desconhecida: ' + action });
    }
  } catch(err) {
    return responderJSON({ erro: 'Erro interno: ' + err.message });
  }
}

// ── GERAÇÃO DO DOCUMENTO ──────────────────────────

function gerarDiariasEndpoint(dados, formato) {
  try {
    const pastaId = obterConfig('PASTA_ID');
    if (!pastaId) throw new Error('Pasta de destino não configurada. Acesse a planilha e configure a aba "_Config_PWA".');

    const templateFile = DriveApp.getFileById(PWA_TEMPLATE_ID);
    const pasta        = DriveApp.getFolderById(pastaId);
    const nomeArquivo  = 'Diárias - ' + (dados.NOME || 'Servidor') + ' - ' + (dados.DATAIDA || '');
    const copia        = templateFile.makeCopy(nomeArquivo, pasta);
    const doc          = DocumentApp.openById(copia.getId());
    const body         = doc.getBody();

    // Substitui todas as tags (vazias → string vazia, nunca deixa {{TAG}})
    const TODAS_TAGS = [
      'B1','B2','B3','VERBA','NOME','NASCIMENTO','TEL','ENDERECO','RG','EMAIL',
      'CARGO','CPF','BANCO','AG','CONTA','SECRETARIA','REG','MOTIVO',
      'DATAIDA','DATAVOLTA','QTD','LOCAL','FAIXA','OBJETIVO',
      'M1','M2','M3','M4','IDA','VOLTA','RSIDA','RSVOLTA','VT',
      'DATA','CHEFE','FUNCAO','DEPARTAMENTO'
    ];

    TODAS_TAGS.forEach(tag => {
      const val = (dados[tag] !== undefined && dados[tag] !== null && dados[tag] !== '')
        ? String(dados[tag]) : '';
      body.replaceText('{{' + tag + '}}', val);
    });

    doc.saveAndClose();

    let urlFinal = copia.getUrl();
    let nomeFinal = nomeArquivo;

    if (formato === 'pdf') {
      // Usa o renderizador fiel do Drive (preserva fundos e elementos visuais)
      const pdfUrl  = 'https://docs.google.com/document/d/' + copia.getId() + '/export?format=pdf';
      const pdfBlob = UrlFetchApp.fetch(pdfUrl, {
        headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }
      }).getBlob().setName(nomeArquivo + '.pdf');
      const pdfFile = pasta.createFile(pdfBlob);
      urlFinal  = pdfFile.getUrl();
      nomeFinal = nomeArquivo + '.pdf';
      copia.setTrashed(true);
    }

    _registrarHistorico(dados, urlFinal, formato);
    return responderJSON({ url: urlFinal, nome: nomeFinal });

  } catch(err) {
    return responderJSON({ erro: err.message });
  }
}

// ── SISTEMA DE PERFIS ─────────────────────────────

/**
 * Salva perfil do servidor.
 * PIN é opcional: se vazio, perfil é acessível só com CPF.
 * PIN é hasheado com um salt simples (não armazena em texto plano).
 *
 * NOTA DE SEGURANÇA:
 * Os dados de diárias não são sensíveis (são documentos públicos).
 * O PIN de 4 dígitos oferece proteção razoável para esse contexto.
 * Para dados mais sensíveis (senha, documentos sigilosos), use OAuth + autenticação Google.
 */
function salvarPerfilEndpoint(cpf, pin, perfil) {
  try {
    cpf = (cpf || '').replace(/\D/g,'');
    if (cpf.length !== 11) return responderJSON({ erro: 'CPF inválido.' });

    const ss    = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = garantirAbaPerfis(ss);
    const data  = sheet.getDataRange().getValues();

    // Hash simples do PIN (não guardamos o PIN em texto plano)
    const pinHash = pin ? _hashPIN(cpf, pin) : '';

    const linha = [
      cpf,
      pinHash,
      JSON.stringify(perfil),
      new Date().toISOString(),
    ];

    // Atualiza se já existe, senão insere
    for (let i = 1; i < data.length; i++) {
      if (data[i][0] && data[i][0].toString().trim() === cpf) {
        sheet.getRange(i + 1, 1, 1, linha.length).setValues([linha]);
        return responderJSON({ ok: true, novo: false });
      }
    }
    sheet.appendRow(linha);
    return responderJSON({ ok: true, novo: true });

  } catch(err) {
    return responderJSON({ erro: err.message });
  }
}

/**
 * Verifica se o perfil do CPF tem PIN definido.
 * Retorna { temPIN: bool } — não retorna os dados.
 */
function verificarPINEndpoint(cpf) {
  try {
    cpf = (cpf || '').replace(/\D/g,'');
    const sheet = garantirAbaPerfis(SpreadsheetApp.getActiveSpreadsheet());
    const data  = sheet.getDataRange().getValues();

    for (let i = 1; i < data.length; i++) {
      if (data[i][0] && data[i][0].toString().trim() === cpf) {
        const temPIN = data[i][1] && data[i][1].toString().trim() !== '';
        return responderJSON({ temPIN, encontrado: true });
      }
    }
    return responderJSON({ temPIN: false, encontrado: false, erro: 'Perfil não encontrado para este CPF.' });

  } catch(err) {
    return responderJSON({ erro: err.message });
  }
}

/**
 * Carrega o perfil do servidor.
 * Se tem PIN, verifica antes de retornar.
 */
function carregarPerfilEndpoint(cpf, pin) {
  try {
    cpf = (cpf || '').replace(/\D/g,'');
    const sheet = garantirAbaPerfis(SpreadsheetApp.getActiveSpreadsheet());
    const data  = sheet.getDataRange().getValues();

    for (let i = 1; i < data.length; i++) {
      if (data[i][0] && data[i][0].toString().trim() === cpf) {
        const pinHashSalvo = data[i][1] ? data[i][1].toString().trim() : '';

        // Verifica PIN se houver
        if (pinHashSalvo !== '') {
          const pinInformado = (pin || '').replace(/\D/g,'');
          if (!pinInformado) return responderJSON({ erro: 'PIN necessário para este perfil.' });
          const hashInformado = _hashPIN(cpf, pinInformado);
          if (hashInformado !== pinHashSalvo) return responderJSON({ erro: 'PIN incorreto.' });
        }

        let perfil = {};
        try { perfil = JSON.parse(data[i][2] || '{}'); } catch(e) {}
        return responderJSON({ ok: true, perfil });
      }
    }
    return responderJSON({ erro: 'Nenhum perfil encontrado para este CPF. Salve seu perfil primeiro.' });

  } catch(err) {
    return responderJSON({ erro: err.message });
  }
}

// ── HASH DO PIN ────────────────────────────────────
/**
 * Hash simples: combina CPF + PIN + salt fixo.
 * Usa Utilities.computeDigest do GAS (SHA-256).
 * Adequado para o contexto de dados de formulário público.
 */
function _hashPIN(cpf, pin) {
  const SALT   = 'CMS_DIARIAS_MG_2025';
  const input  = cpf + ':' + pin + ':' + SALT;
  const bytes  = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, input);
  return bytes.map(b => ('0' + (b & 0xFF).toString(16)).slice(-2)).join('').slice(0, 32);
}

// ── HELPERS ───────────────────────────────────────

function garantirAbaPerfis(ss) {
  let sheet = ss.getSheetByName(ABA_PERFIS);
  if (!sheet) {
    sheet = ss.insertSheet(ABA_PERFIS);
    sheet.hideSheet();
    sheet.appendRow(['CPF', 'PIN_Hash', 'Dados_JSON', 'Atualizado_Em']);
    sheet.getRange('A1:D1').setBackground('#0D2E5A').setFontColor('#ffffff').setFontWeight('bold');
    sheet.setColumnWidth(1, 120);
    sheet.setColumnWidth(2, 200);
    sheet.setColumnWidth(3, 400);
    sheet.setColumnWidth(4, 160);
  }
  return sheet;
}

function obterConfig(chave) {
  try {
    const ss    = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(ABA_CONFIG);
    if (!sheet) { criarAbaConfig(); return null; }
    const data = sheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      if (data[i][0] && data[i][0].toString().trim() === chave)
        return data[i][1] ? data[i][1].toString().trim() : null;
    }
    return null;
  } catch(e) { return null; }
}

function criarAbaConfig() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss.getSheetByName(ABA_CONFIG)) return;

  const sheet = ss.insertSheet(ABA_CONFIG);
  sheet.hideSheet();
  sheet.getRange('A1:C1').setValues([['Chave', 'Valor', 'Descrição']]);
  sheet.getRange('A1:C1').setBackground('#0D2E5A').setFontColor('#ffffff').setFontWeight('bold');

  const config = [
    ['PASTA_ID',    '',                                       'ID da pasta do Drive onde os documentos serão salvos (obrigatório)'],
    ['GAS_URL',     'https://script.google.com/macros/s/AKfycbwY5zlWPiUsAgfhXAblSkzBW6kW5foenyFmCtPrW0KJeT_28AmCD6O-xVgOqqEc87nePw/exec', 'URL do Web App publicado'],
    ['TEMPLATE_ID', '1qvUfsyMF5M3GuOl2uxUe4aEbi8q-ZM_fGko5kTwuWFI', 'ID do template de diárias'],
    ['VERSAO',      '2.0',                                    'Versão do sistema'],
    ['APP_NOME',    'CMS Diárias — Montes Claros',            'Nome do app'],
  ];
  sheet.getRange(2, 1, config.length, 3).setValues(config);
  sheet.autoResizeColumns(1, 3);
  _criarAbaTagsDicas(ss);
}

function _criarAbaTagsDicas(ss) {
  if (ss.getSheetByName('Tags e Dicas')) return;
  const sheet = ss.insertSheet('Tags e Dicas');
  sheet.getRange('A1:D1').setValues([['Tag', 'Campo no Formulário', 'Dica / Explicação', 'Obrigatório?']]);
  sheet.getRange('A1:D1').setBackground('#1B6CB5').setFontColor('#ffffff').setFontWeight('bold');
  const tags = [
    ['B1','Tipo: Agente Público','Marque se servidor do quadro efetivo ou comissionado do Município.','Sim'],
    ['B2','Tipo: Colaborador Eventual','Marque se não tem vínculo permanente com o Município.','Sim'],
    ['B3','Tipo: Agente Público Externo','Marque se for de outra entidade pública lotado na Prefeitura.',''],
    ['VERBA','Código da Verba','Código orçamentário. Normalmente 3390.33 para diárias.',''],
    ['NOME','Nome Completo','Nome completo conforme documento de identidade.','Sim'],
    ['NASCIMENTO','Data de Nascimento','Formato DD/MM/AAAA.',''],
    ['TEL','Telefone','Com DDD. Preferencialmente celular.',''],
    ['ENDERECO','Endereço','Rua, número, bairro, cidade.',''],
    ['RG','RG','Número do Registro Geral.',''],
    ['EMAIL','E-mail Institucional','E-mail para contato e envio de documentos.',''],
    ['CARGO','Cargo / Função','Cargo exercido na data da viagem.','Sim'],
    ['CPF','CPF','Formato 000.000.000-00.','Sim'],
    ['BANCO','Banco','Nome do banco para depósito das diárias.',''],
    ['AG','Agência','Número da agência com dígito.',''],
    ['CONTA','Conta','Número da conta corrente com dígito.',''],
    ['SECRETARIA','Secretaria','Secretaria Municipal à qual o servidor está vinculado.',''],
    ['REG','Registro Funcional','Número do Registro Funcional.',''],
    ['MOTIVO','Motivo da Viagem','Título resumido. Ex: Participar do Congresso Nacional de Saúde.','Sim'],
    ['DATAIDA','Data de Ida','Formato DD/MM/AAAA.','Sim'],
    ['DATAVOLTA','Data de Volta','Formato DD/MM/AAAA.','Sim'],
    ['QTD','Qtd. de Diárias','6h–12h = 0,5 diária. Acima de 12h = 1 diária.','Sim'],
    ['LOCAL','Destino','Cidade e estado. Ex: Belo Horizonte/MG.','Sim'],
    ['FAIXA','Enquadramento de Faixa','Conforme Decreto 2.620/2009: I, II, III ou IV.',''],
    ['OBJETIVO','Objetivo / Evento','Descrição detalhada do objetivo e nome do evento.','Sim'],
    ['M1','Transporte: Aéreo','Marque se o transporte for avião.',''],
    ['M2','Transporte: Rodoviário','Marque se for ônibus, van ou carro.',''],
    ['M3','Transporte: Veículo Oficial','Marque se for veículo da Prefeitura.',''],
    ['M4','Transporte: Veículo Próprio','Marque se for veículo do próprio servidor.',''],
    ['IDA','Horário de Saída','Data e hora exata de embarque. Ex: 08/06/2025 às 22:00.',''],
    ['VOLTA','Horário de Retorno','Data e hora exata de desembarque. Ex: 13/06/2025 às 03:00.',''],
    ['RSIDA','Passagem Ida (R$)','Valor da passagem de ida em reais.',''],
    ['RSVOLTA','Passagem Volta (R$)','Valor da passagem de volta em reais.',''],
    ['VT','Valor Total (R$)','Soma de todas as passagens + diárias.','Sim'],
    ['DATA','Data do Formulário','Data de preenchimento. Aparece no Termo de Responsabilidade.','Sim'],
    ['CHEFE','Nome do Chefe','Nome completo do chefe imediato que autorizará.','Sim'],
    ['FUNCAO','Cargo do Chefe','Cargo do chefe autorizador.',''],
    ['DEPARTAMENTO','Departamento','Setor do chefe autorizador.',''],
  ];
  sheet.getRange(2, 1, tags.length, 4).setValues(tags);
  sheet.getRange('A2:A' + (tags.length+1)).setFontFamily('Courier New').setBackground('#f7f8fa');
  sheet.getRange('C2:C' + (tags.length+1)).setWrap(true);
  sheet.setColumnWidths(1, 4, [120, 180, 400, 100]);
  tags.forEach((row, i) => {
    if (row[3] === 'Sim') sheet.getRange(i+2,4).setBackground('#f0fdf4').setFontColor('#1E8A4A').setFontWeight('bold');
  });
}

function _registrarHistorico(dados, url, formato) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(ABA_HISTORICO);
    if (!sheet) {
      sheet = ss.insertSheet(ABA_HISTORICO);
      sheet.appendRow(['Data Geração','Servidor','Destino','Data Ida','Data Volta','Qtd. Diárias','Valor Total','Formato','Link','Origem']);
      sheet.getRange(1,1,1,10).setBackground('#0D2E5A').setFontColor('#ffffff').setFontWeight('bold');
    }
    const agora = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm');
    sheet.appendRow([agora, dados.NOME||'', dados.LOCAL||'', dados.DATAIDA||'',
                     dados.DATAVOLTA||'', dados.QTD||'', dados.VT||'',
                     formato.toUpperCase(), url, 'PWA']);
  } catch(e) { /* histórico não interrompe o fluxo */ }
}

function responderJSON(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// ── SETUP INICIAL ─────────────────────────────────
// Execute uma vez após instalar o script
function setupInicial() {
  criarAbaConfig();
  SpreadsheetApp.getUi().alert(
    '✅ Setup concluído!\n\n' +
    'Abas criadas:\n' +
    '• _Config_PWA: preencha PASTA_ID com o ID da pasta do Drive\n' +
    '• _Perfis: armazena perfis dos servidores (oculta)\n' +
    '• Tags e Dicas: preencha as explicações de cada campo\n\n' +
    'Depois: Implantar → Novo Implante → Web App → Qualquer pessoa'
  );
}
