/**
 * AVISO DE SESSOES DE FISIOTERAPIA - Google Sheets + Apps Script + Telegram
 * Use SOMENTE dados ficticios no portfolio.
 */

const CFG = {
  ABA_PACIENTES: 'Pacientes',
  ABA_LOG: 'Log',
  AVISAR_COM: 3,   // 1o aviso quando restarem 3 sessoes ou menos
  ULTIMA: 1        // 2o aviso quando restar 1
};

const CABECALHO = ['ID', 'Nome', 'ChatID', 'Pedido', 'Autorizadas',
                   'Realizadas', 'Consentimento', 'UltimoAviso', 'DataAviso'];

// Cria o menu "Clinica" quando a planilha abre
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Clinica')
    .addItem('1. Preparar planilha', 'prepararPlanilha')
    .addItem('2. Descobrir ChatID', 'descobrirChatId')
    .addItem('3. Simular (nao envia)', 'simular')
    .addItem('4. Enviar avisos agora', 'enviarAvisos')
    .addItem('5. Ativar envio diario', 'ativarAgendamento')
    .addSeparator()
    .addItem('6. Gerar links de cadastro', 'gerarLinks')
    .addItem('7. Verificar cadastros agora', 'verificarCadastros')
    .addItem('8. Ativar cadastro automatico', 'ativarCadastro')
    .addToUi();
}

// Cria as abas e um exemplo. Nao apaga dados existentes.
function prepararPlanilha() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const p = ss.getSheetByName(CFG.ABA_PACIENTES) || ss.insertSheet(CFG.ABA_PACIENTES);
  if (p.getLastRow() === 0) {
    p.appendRow(CABECALHO);
    p.appendRow(['1', 'Maria Teste', '', 'PED-001', 10, 7, 'SIM', '', '']);
    p.appendRow(['2', 'Joao Teste', '', 'PED-002', 10, 2, 'SIM', '', '']);
    p.setFrozenRows(1);
  }
  const l = ss.getSheetByName(CFG.ABA_LOG) || ss.insertSheet(CFG.ABA_LOG);
  if (l.getLastRow() === 0) l.appendRow(['DataHora', 'ID', 'Status', 'Detalhe']);
}

// O token fica em Configuracoes do projeto > Propriedades do script
function getToken_() {
  const t = PropertiesService.getScriptProperties().getProperty('TELEGRAM_TOKEN');
  if (!t) throw new Error('Cadastre a propriedade TELEGRAM_TOKEN.');
  return t.trim();
}

// O paciente envia /start ao bot e depois voce roda esta funcao
function descobrirChatId() {
  const r = UrlFetchApp.fetch(
    'https://api.telegram.org/bot' + getToken_() + '/getUpdates',
    { muteHttpExceptions: true });
  const json = JSON.parse(r.getContentText());
  if (!json.ok) throw new Error('Telegram: ' + json.description);
  const achados = {};
  json.result.forEach(function (u) {
    if (u.message) achados[u.message.chat.id] = u.message.chat.first_name || '';
  });
  const texto = Object.keys(achados)
    .map(function (id) { return achados[id] + ': ' + id; }).join('\n');
  SpreadsheetApp.getUi().alert(texto || 'Nenhuma mensagem. Envie /start ao bot.');
}

// REGRA DE NEGOCIO: decide qual aviso enviar
function definirNivel_(restantes) {
  if (restantes <= 0) return 'FIM';
  if (restantes <= CFG.ULTIMA) return 'ULTIMA';
  if (restantes <= CFG.AVISAR_COM) return 'ACABANDO';
  return '';
}

// SANITIZACAO: impede que dado errado gere mensagem errada
function validar_(d) {
  if (!String(d.Nome).trim()) return 'Nome vazio';
  if (!/^\d+$/.test(String(d.ChatID).trim())) return 'ChatID vazio ou invalido';
  if (!String(d.Pedido).trim()) return 'Pedido vazio';
  const a = String(d.Autorizadas).trim(), r = String(d.Realizadas).trim();
  if (!/^\d+$/.test(a) || Number(a) === 0) return 'Autorizadas invalido';
  if (!/^\d+$/.test(r)) return 'Realizadas invalido';
  if (Number(r) > Number(a)) return 'Realizadas maior que autorizadas';
  return '';
}

function montarMensagem_(nome, restantes, nivel) {
  const primeiro = String(nome).trim().split(/\s+/)[0];
  if (nivel === 'FIM') {
    return 'Olá, ' + primeiro + '! As sessões do seu pedido atual terminaram. ' +
           'Para continuar o tratamento, fale com a recepção sobre um novo pedido.';
  }
  const qtd = restantes === 1 ? 'resta 1 sessão' : 'restam ' + restantes + ' sessões';
  return 'Olá, ' + primeiro + '! No seu pedido atual ' + qtd + '. ' +
         'Se for continuar o tratamento, já providencie o novo pedido.';
}

function enviarTelegram_(chatId, texto) {
  const r = UrlFetchApp.fetch(
    'https://api.telegram.org/bot' + getToken_() + '/sendMessage', {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({ chat_id: chatId, text: texto }),
      muteHttpExceptions: true
    });
  const json = JSON.parse(r.getContentText());
  if (!json.ok) throw new Error(json.description);
}

function simular() { processar_(true); }
function enviarAvisos() { processar_(false); }

function processar_(simulacao) {
  // TRAVA: evita duas execucoes ao mesmo tempo (mensagem duplicada)
  const trava = LockService.getScriptLock();
  if (!trava.tryLock(30000)) return;
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const aba = ss.getSheetByName(CFG.ABA_PACIENTES);
    const log = ss.getSheetByName(CFG.ABA_LOG);
    if (!aba || !log) throw new Error('Rode "Preparar planilha" primeiro.');

    const linhas = aba.getDataRange().getValues();
    const cab = linhas.shift();
    CABECALHO.forEach(function (c) {
      if (cab.indexOf(c) === -1) throw new Error('Coluna ausente: ' + c);
    });

    linhas.forEach(function (linha, i) {
      const d = {};
      cab.forEach(function (c, j) { d[c] = linha[j]; });
      try {
        if (String(d.Consentimento).trim().toUpperCase() !== 'SIM') return;
        const erro = validar_(d);
        if (erro) { log.appendRow([new Date(), d.ID, 'IGNORADO', erro]); return; }

        const restantes = Number(d.Autorizadas) - Number(d.Realizadas);
        const nivel = definirNivel_(restantes);
        if (!nivel) return;

        // ANTI-DUPLICIDADE: um aviso por pedido e por nivel
        const chave = String(d.Pedido).trim() + '|' + nivel;
        if (d.UltimoAviso === chave) return;

        const msg = montarMensagem_(d.Nome, restantes, nivel);
        if (simulacao) { log.appendRow([new Date(), d.ID, 'SIMULADO', msg]); return; }

        enviarTelegram_(String(d.ChatID).trim(), msg);
        aba.getRange(i + 2, cab.indexOf('UltimoAviso') + 1).setValue(chave);
        aba.getRange(i + 2, cab.indexOf('DataAviso') + 1).setValue(new Date());
        SpreadsheetApp.flush();
        log.appendRow([new Date(), d.ID, 'ENVIADO', chave]);
      } catch (e) {
        // Um erro em um paciente nao interrompe os demais
        log.appendRow([new Date(), d.ID, 'ERRO', e.message]);
      }
    });
  } finally {
    trava.releaseLock();
  }
}

function ativarAgendamento() {
  // Remove gatilhos antigos para nao duplicar
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'enviarAvisos') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('enviarAvisos').timeBased().everyDays(1).atHour(9).create();
}

/* ================= CADASTRO POR LINK ================= */

const COLUNAS_CADASTRO = ['Codigo', 'Link', 'DataConsentimento'];

function telegram_(metodo, dados) {
  const r = UrlFetchApp.fetch(
    'https://api.telegram.org/bot' + getToken_() + '/' + metodo, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(dados || {}),
      muteHttpExceptions: true
    });
  const json = JSON.parse(r.getContentText());
  if (!json.ok) throw new Error(json.description);
  return json.result;
}

// Le a aba e cria as colunas novas se faltarem
function lerPacientes_() {
  const aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CFG.ABA_PACIENTES);
  if (!aba) throw new Error('Rode "Preparar planilha" primeiro.');
  const cab = aba.getDataRange().getValues()[0];
  COLUNAS_CADASTRO.forEach(function (c) {
    if (cab.indexOf(c) === -1) {
      cab.push(c);
      aba.getRange(1, cab.length).setValue(c);
    }
  });
  const linhas = aba.getDataRange().getValues().slice(1).map(function (l, i) {
    const d = { _linha: i + 2 };
    cab.forEach(function (c, j) { d[c] = l[j]; });
    return d;
  });
  return {
    linhas: linhas,
    gravar: function (d, coluna, valor) {
      aba.getRange(d._linha, cab.indexOf(coluna) + 1).setValue(valor);
      d[coluna] = valor;
    }
  };
}

// Gera link pessoal para quem tem nome e ainda nao tem ChatID
function gerarLinks() {
  const trava = LockService.getScriptLock();
  if (!trava.tryLock(30000)) return;
  try {
    const bot = telegram_('getMe').username;
    const p = lerPacientes_();
    p.linhas.forEach(function (d) {
      if (!String(d.Nome).trim() || String(d.ChatID).trim()) return;
      let codigo = String(d.Codigo).trim();
      if (!codigo) {
        // codigo aleatorio; o "C" impede o Sheets de tratar como numero
        codigo = 'C' + Utilities.getUuid().replace(/-/g, '').slice(0, 16);
        p.gravar(d, 'Codigo', codigo);
      }
      p.gravar(d, 'Link', 'https://t.me/' + bot + '?start=' + codigo);
    });
  } finally {
    trava.releaseLock();
  }
}

// Le as mensagens novas do bot e atualiza a planilha
function verificarCadastros() {
  const trava = LockService.getScriptLock();
  if (!trava.tryLock(5000)) return;
  try {
    const props = PropertiesService.getScriptProperties();
    const inicio = Number(props.getProperty('TG_OFFSET') || 0);
    const novidades = telegram_('getUpdates', { offset: inicio });
    if (!novidades.length) return;
    const p = lerPacientes_();
    novidades.forEach(function (u) {
      const m = u.message;
      if (m && m.text && m.chat.type === 'private') {
        tratarMensagem_(p, String(m.chat.id), m.text.trim());
      }
      SpreadsheetApp.flush();
      // so avanca depois de gravar na planilha
      props.setProperty('TG_OFFSET', String(u.update_id + 1));
    });
  } finally {
    trava.releaseLock();
  }
}

function tratarMensagem_(p, chatId, texto) {
  const doChat = p.linhas.filter(function (d) {
    return String(d.ChatID).trim() === chatId;
  });
  const comando = texto.toUpperCase();
  const inicio = texto.match(/^\/start\s+(\S+)$/);

  if (inicio) {
    const d = p.linhas.filter(function (x) {
      return String(x.Codigo).trim() === inicio[1];
    })[0];
    if (!d) {
      responder_(chatId, 'Link inválido ou já utilizado. Peça um novo na recepção.');
      return;
    }
    p.gravar(d, 'ChatID', chatId);
    p.gravar(d, 'Consentimento', 'PENDENTE');
    p.gravar(d, 'Codigo', '');  // uso unico
    p.gravar(d, 'Link', '');
    registrar_(d.ID, 'VINCULADO', 'Aguardando consentimento');
    responder_(chatId, 'Cadastro localizado! Deseja receber avisos sobre suas sessões? Responda SIM ou NAO.');
    return;
  }

  if (comando === '/PARAR') {
    doChat.forEach(function (d) { salvarResposta_(p, d, 'NAO'); });
    if (doChat.length) responder_(chatId, 'Pronto, você não receberá mais avisos.');
    return;
  }

  const resposta = comando === 'SIM' ? 'SIM' :
    (comando === 'NAO' || comando === 'NÃO') ? 'NAO' : '';
  const pendentes = doChat.filter(function (d) { return d.Consentimento === 'PENDENTE'; });
  if (!resposta || !pendentes.length) return;
  pendentes.forEach(function (d) { salvarResposta_(p, d, resposta); });
  responder_(chatId, resposta === 'SIM'
    ? 'Combinado! Vamos avisar quando suas sessões estiverem acabando. Para cancelar, envie /parar.'
    : 'Tudo bem, não enviaremos avisos.');
}

function salvarResposta_(p, d, valor) {
  p.gravar(d, 'Consentimento', valor);
  p.gravar(d, 'DataConsentimento', new Date());
  registrar_(d.ID, 'CONSENTIMENTO', valor);
}

function registrar_(id, status, detalhe) {
  SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CFG.ABA_LOG)
    .appendRow([new Date(), id, status, detalhe]);
}

// Falha na resposta (ex.: bot bloqueado) nao trava a fila
function responder_(chatId, texto) {
  try { enviarTelegram_(chatId, texto); }
  catch (e) { registrar_('', 'ERRO', e.message); }
}

function ativarCadastro() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'verificarCadastros') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('verificarCadastros').timeBased().everyMinutes(5).create();
}
