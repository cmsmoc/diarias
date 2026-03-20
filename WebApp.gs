// ═══════════════════════════════════════════════════
// WEBAPP.GS — Backend do PWA CMS Diárias
// Adicione este arquivo ao seu projeto Apps Script
// junto ao Code.gs já existente
// ═══════════════════════════════════════════════════

const PWA_TEMPLATE_ID = '1qvUfsyMF5M3GuOl2uxUe4aEbi8q-ZM_fGko5kTwuWFI';

// ── ENTRY POINTS ─────────────────────────────────

/**
 * GET — Retorna a planilha de configuração do PWA (tags + dicas)
 */
function doGet(e) {
  return responderJSON({ status: 'ok', versao: '1.0', app: 'CMS Diárias PWA' });
}

/**
 * POST — Processa requisições do PWA
 * Body: { action, dados, formato }
 */
function doPost(e) {
  try {
    const body   = JSON.parse(e.postData.contents);
    const action = body.action || '';

    if (action === 'gerarDiarias') {
      return gerarDiariasEndpoint(body.dados, body.formato || 'pdf');
    }

    return responderJSON({ erro: 'Ação desconhecida: ' + action });

  } catch(err) {
    return responderJSON({ erro: 'Erro interno: ' + err.message });
  }
}

// ── GERAÇÃO DO DOCUMENTO ─────────────────────────

function gerarDiariasEndpoint(dados, formato) {
  try {
    // 1. Busca pasta de destino da configuração
    const pastaId = obterConfigPWA('PASTA_ID');
    if (!pastaId) throw new Error('Pasta de destino não configurada. Acesse a planilha e configure a aba "_Config_PWA".');

    // 2. Copia o template
    const templateFile = DriveApp.getFileById(PWA_TEMPLATE_ID);
    const pasta        = DriveApp.getFolderById(pastaId);
    const nomeArquivo  = 'Diárias - ' + (dados.NOME || 'Servidor') + ' - ' + (dados.DATAIDA || '');
    const copia        = templateFile.makeCopy(nomeArquivo, pasta);
    const doc          = DocumentApp.openById(copia.getId());
    const body         = doc.getBody();

    // 3. Substitui todas as tags
    // Tags sem valor → string vazia (nunca deixa {{TAG}} no documento)
    const todasAsTags = [
      'B1','B2','B3','VERBA','NOME','NASCIMENTO','TEL','ENDERECO','RG','EMAIL',
      'CARGO','CPF','BANCO','AG','CONTA','SECRETARIA','REG','MOTIVO',
      'DATAIDA','DATAVOLTA','QTD','LOCAL','FAIXA','OBJETIVO',
      'M1','M2','M3','M4','IDA','VOLTA','RSIDA','RSVOLTA','VT',
      'DATA','CHEFE','FUNCAO','DEPARTAMENTO'
    ];
    todasAsTags.forEach(tag => {
      const val = (dados[tag] !== undefined && dados[tag] !== null && dados[tag] !== '')
        ? String(dados[tag])
        : '';
      body.replaceText('{{' + tag + '}}', val);
    });

    doc.saveAndClose();

    // 4. Gera PDF se solicitado (usa o renderizador fiel do Drive)
    let urlFinal = copia.getUrl();
    let nomeFinal = nomeArquivo;

    if (formato === 'pdf') {
      const pdfUrl  = 'https://docs.google.com/document/d/' + copia.getId() + '/export?format=pdf';
      const pdfBlob = UrlFetchApp.fetch(pdfUrl, {
        headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }
      }).getBlob().setName(nomeArquivo + '.pdf');
      const pdfFile = pasta.createFile(pdfBlob);
      urlFinal  = pdfFile.getUrl();
      nomeFinal = nomeArquivo + '.pdf';
      // Apaga a cópia .doc intermediária
      copia.setTrashed(true);
    }

    // 5. Registra no histórico da planilha
    _registrarHistoricoPWA(dados, urlFinal, formato);

    return responderJSON({ url: urlFinal, nome: nomeFinal });

  } catch(err) {
    return responderJSON({ erro: err.message });
  }
}

// ── CONFIGURAÇÃO DA PASTA ─────────────────────────

/**
 * Lê configuração da aba _Config_PWA
 */
function obterConfigPWA(chave) {
  try {
    const ss    = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('_Config_PWA');
    if (!sheet) {
      criarAbaConfigPWA();
      return null;
    }
    const data = sheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      if (data[i][0] && data[i][0].toString().trim() === chave) {
        return data[i][1] ? data[i][1].toString().trim() : null;
      }
    }
    return null;
  } catch(e) {
    return null;
  }
}

/**
 * Cria a aba _Config_PWA com estrutura inicial
 */
function criarAbaConfigPWA() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss.getSheetByName('_Config_PWA')) return;

  const sheet = ss.insertSheet('_Config_PWA');
  sheet.hideSheet();

  // Cabeçalhos
  sheet.getRange('A1:C1').setValues([['Chave', 'Valor', 'Descrição']]);
  sheet.getRange('A1:C1').setBackground('#1a73e8').setFontColor('#ffffff').setFontWeight('bold');

  // Configurações básicas
  const config = [
    ['PASTA_ID',      '',                                      'ID da pasta do Drive onde os documentos serão salvos'],
    ['GAS_URL',       'https://script.google.com/macros/s/AKfycbwY5zlWPiUsAgfhXAblSkzBW6kW5foenyFmCtPrW0KJeT_28AmCD6O-xVgOqqEc87nePw/exec', 'URL do Web App publicado'],
    ['TEMPLATE_ID',   '1qvUfsyMF5M3GuOl2uxUe4aEbi8q-ZM_fGko5kTwuWFI', 'ID do documento template no Drive'],
    ['VERSAO',        '1.0',                                   'Versão atual do sistema'],
    ['NOME_APP',      'CMS Diárias — Montes Claros',           'Nome exibido no PWA'],
  ];

  sheet.getRange(2, 1, config.length, 3).setValues(config);
  sheet.autoResizeColumns(1, 3);

  // Cria aba de tags com dicas
  criarAbaTagsDicas();
}

/**
 * Cria a aba Tags + Dicas para fácil edição pelo setor
 */
function criarAbaTagsDicas() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss.getSheetByName('Tags e Dicas')) return;

  const sheet = ss.insertSheet('Tags e Dicas');

  // Cabeçalho
  sheet.getRange('A1:D1').setValues([['Tag', 'Campo no Formulário', 'Dica / Explicação', 'Obrigatório?']]);
  sheet.getRange('A1:D1').setBackground('#1a73e8').setFontColor('#ffffff').setFontWeight('bold');

  const tags = [
    // Tag             | Nome do Campo                      | Dica                                                                              | Obrig
    ['B1',             'Tipo: Agente Público',               'Marque se o servidor pertence ao quadro efetivo ou comissionado do Município.',      'Sim'],
    ['B2',             'Tipo: Colaborador Eventual',         'Marque se não tem vínculo permanente com o Município.',                              'Sim'],
    ['B3',             'Tipo: Agente Público Externo',       'Marque se é de outra entidade pública lotado na Prefeitura.',                        ''],
    ['VERBA',          'Código da Verba',                    'Código orçamentário. Normalmente 3390.33 para diárias.',                             ''],
    ['NOME',           'Nome Completo',                      'Nome completo conforme documento de identidade.',                                    'Sim'],
    ['NASCIMENTO',     'Data de Nascimento',                 'Formato DD/MM/AAAA.',                                                               ''],
    ['TEL',            'Telefone',                           'Com DDD. Preferencialmente celular.',                                               ''],
    ['ENDERECO',       'Endereço',                           'Rua, número, bairro, cidade.',                                                      ''],
    ['RG',             'RG',                                 'Número do Registro Geral. Informe órgão expedidor se disponível.',                   ''],
    ['EMAIL',          'E-mail Institucional',               'E-mail para contato e envio de documentos.',                                        ''],
    ['CARGO',          'Cargo / Função',                     'Cargo exercido na data da viagem.',                                                 'Sim'],
    ['CPF',            'CPF',                                'Formato 000.000.000-00. Validado automaticamente.',                                 'Sim'],
    ['BANCO',          'Banco',                              'Nome do banco para depósito das diárias.',                                          ''],
    ['AG',             'Agência',                            'Número da agência com dígito verificador.',                                         ''],
    ['CONTA',          'Conta',                              'Número da conta corrente com dígito verificador.',                                  ''],
    ['SECRETARIA',     'Secretaria',                         'Secretaria Municipal à qual o servidor está vinculado.',                            ''],
    ['REG',            'Registro Funcional',                 'Número do Registro Funcional do servidor.',                                         ''],
    ['MOTIVO',         'Motivo da Viagem',                   'Título resumido. Ex: Participar do Congresso Nacional de Saúde.',                   'Sim'],
    ['DATAIDA',        'Data de Ida',                        'Data de partida. Formato DD/MM/AAAA.',                                              'Sim'],
    ['DATAVOLTA',      'Data de Volta',                      'Data de retorno. Formato DD/MM/AAAA.',                                              'Sim'],
    ['QTD',            'Qtd. de Diárias',                    '6h a 12h de afastamento = 0,5 diária. Acima de 12h = 1 diária.',                    'Sim'],
    ['LOCAL',          'Destino',                            'Cidade e estado. Ex: Belo Horizonte/MG.',                                          'Sim'],
    ['FAIXA',          'Enquadramento de Faixa',             'Conforme Decreto 2.620/2009: I, II, III ou IV.',                                   ''],
    ['OBJETIVO',       'Objetivo / Evento',                  'Descrição detalhada do objetivo e nome do evento.',                                'Sim'],
    ['M1',             'Transporte: Aéreo',                  'Marque se o transporte for avião.',                                                 ''],
    ['M2',             'Transporte: Rodoviário',             'Marque se for ônibus, van ou carro.',                                               ''],
    ['M3',             'Transporte: Veículo Oficial',        'Marque se for veículo da Prefeitura.',                                              ''],
    ['M4',             'Transporte: Veículo Próprio',        'Marque se for veículo do próprio servidor. Exige autorização especial.',            ''],
    ['IDA',            'Horário de Saída',                   'Data e hora exata de embarque. Ex: 08/06/2025 às 22:00.',                           ''],
    ['VOLTA',          'Horário de Retorno',                 'Data e hora exata de desembarque. Ex: 13/06/2025 às 03:00.',                        ''],
    ['RSIDA',          'Passagem Ida (R$)',                  'Valor da passagem de ida em reais.',                                                ''],
    ['RSVOLTA',        'Passagem Volta (R$)',                'Valor da passagem de volta em reais.',                                              ''],
    ['VT',             'Valor Total (R$)',                   'Soma de todas as passagens + diárias.',                                            'Sim'],
    ['DATA',           'Data do Formulário',                 'Data de preenchimento. Aparece também no Termo de Responsabilidade.',               'Sim'],
    ['CHEFE',          'Nome do Chefe',                      'Nome completo do chefe imediato que autorizará.',                                   'Sim'],
    ['FUNCAO',         'Cargo do Chefe',                     'Cargo do chefe autorizador.',                                                      ''],
    ['DEPARTAMENTO',   'Departamento',                       'Setor do chefe autorizador.',                                                      ''],
  ];

  sheet.getRange(2, 1, tags.length, 4).setValues(tags);

  // Formatação
  sheet.getRange('A2:A' + (tags.length+1)).setFontFamily('Courier New').setBackground('#f8f9fa');
  sheet.getRange('C2:C' + (tags.length+1)).setWrap(true);
  sheet.setColumnWidth(1, 120);
  sheet.setColumnWidth(2, 180);
  sheet.setColumnWidth(3, 400);
  sheet.setColumnWidth(4, 100);

  // Destaca linhas obrigatórias
  tags.forEach((row, i) => {
    if (row[3] === 'Sim') {
      sheet.getRange(i + 2, 4).setBackground('#e6f4ea').setFontColor('#1e8e3e').setFontWeight('bold');
    }
  });
}

// ── HISTÓRICO ─────────────────────────────────────

function _registrarHistoricoPWA(dados, url, formato) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName('Histórico Diárias');
    if (!sheet) {
      sheet = ss.insertSheet('Histórico Diárias');
      sheet.appendRow(['Data Geração', 'Servidor', 'Destino', 'Data Ida', 'Data Volta', 'Qtd. Diárias', 'Valor Total', 'Formato', 'Link', 'Origem']);
      sheet.getRange(1, 1, 1, 10).setBackground('#1a73e8').setFontColor('#ffffff').setFontWeight('bold');
    }
    const agora = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm');
    sheet.appendRow([agora, dados.NOME||'', dados.LOCAL||'', dados.DATAIDA||'', dados.DATAVOLTA||'',
                     dados.QTD||'', dados.VT||'', formato.toUpperCase(), url, 'PWA']);
  } catch(e) { /* histórico é secundário, não interrompe */ }
}

// ── UTILITÁRIO ────────────────────────────────────

function responderJSON(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// ── SETUP INICIAL ─────────────────────────────────
// Execute esta função uma vez após instalar o script

function setupInicial() {
  criarAbaConfigPWA();
  SpreadsheetApp.getUi().alert(
    '✅ Setup concluído!\n\n' +
    'Duas abas foram criadas:\n' +
    '• _Config_PWA: configure a PASTA_ID onde os docs serão salvos\n' +
    '• Tags e Dicas: preencha as dicas de cada campo para orientar os usuários\n\n' +
    'Depois publique o Web App em: Implantar → Novo Implante → Web App'
  );
}
