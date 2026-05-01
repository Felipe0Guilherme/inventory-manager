/**
 * ============================================================
 *  INVENTORY MANAGER — Google Apps Script Webhook
 *  Versão: 1.0.0
 *
 *  COMO INSTALAR:
 *  1. Abra sua Planilha Google
 *  2. Menu: Extensões → Apps Script
 *  3. Cole todo este código e salve (Ctrl+S)
 *  4. Clique em "Implantar" → "Nova implantação"
 *  5. Tipo: "Aplicativo da Web"
 *     - Executar como: "Eu"
 *     - Quem tem acesso: "Qualquer pessoa"
 *  6. Clique em "Implantar" e copie a URL gerada
 *  7. Cole essa URL no App.js em WEBHOOK_URL
 * ============================================================
 */

// Nome da aba que receberá os dados
const SHEET_NAME = 'Produtos';

// Cabeçalhos das colunas (ordem importa para o Power BI)
const HEADERS = [
  'ID',
  'Data Cadastro',
  'Nome do Produto',
  'Categoria',
  'Preço de Custo',
  'Preço de Venda',
  'Quantidade em Estoque',
  'Margem de Lucro (%)',
  'Valor Total em Estoque',
  'Link da Imagem',
];

/**
 * Recebe o POST do app React Native
 */
function doPost(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(SHEET_NAME);

    // Cria a aba se não existir e formata o cabeçalho
    if (!sheet) {
      sheet = ss.insertSheet(SHEET_NAME);
      setupHeaders(sheet);
    } else if (sheet.getLastRow() === 0) {
      setupHeaders(sheet);
    }

    // Parse do JSON enviado pelo app
    const payload = JSON.parse(e.postData.contents);

    // Gera um ID único sequencial
    const lastRow = sheet.getLastRow();
    const newId = lastRow <= 1 ? 1 : lastRow; // considera linha 1 = cabeçalho

    // Formata a data de cadastro (YYYY-MM-DD HH:MM:SS para o Power BI)
    const dataCadastro = payload.dataCadastro
      ? formatDate(new Date(payload.dataCadastro))
      : formatDate(new Date());

    // Monta a linha de dados na mesma ordem dos HEADERS
    const newRow = [
      newId,                                       // ID            → Número inteiro
      dataCadastro,                                // Data Cadastro → Texto ISO (Power BI converte)
      String(payload.nomeProduto || ''),           // Nome          → Texto
      String(payload.categoria || ''),             // Categoria     → Texto
      parseFloat(payload.precoCusto) || 0,         // Preço Custo   → Número decimal
      parseFloat(payload.precoVenda) || 0,         // Preço Venda   → Número decimal
      parseInt(payload.quantidadeEstoque) || 0,    // Quantidade    → Número inteiro
      parseFloat(payload.margemLucro) || 0,        // Margem %      → Número decimal
      parseFloat(payload.valorTotalEstoque) || 0,  // Valor Total   → Número decimal
      String(payload.linkImagem || ''),            // Link Imagem   → Texto (URL)
    ];

    // Insere na próxima linha disponível
    sheet.appendRow(newRow);

    // Aplica formatação de moeda nas colunas relevantes
    formatCurrencyColumns(sheet, sheet.getLastRow());

    return ContentService
      .createTextOutput(JSON.stringify({ status: 'success', id: newId }))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (error) {
    console.error('Erro no doPost:', error.toString());
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'error', message: error.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * Permite testar via GET no browser (retorna os produtos)
 */
function doGet(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) {
      return ContentService
        .createTextOutput(JSON.stringify({ status: 'ok', data: [], message: 'Aba ainda não criada.' }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    const data = sheet.getDataRange().getValues();
    const headers = data[0];
    const rows = data.slice(1).map(row => {
      const obj = {};
      headers.forEach((h, i) => { obj[h] = row[i]; });
      return obj;
    });

    return ContentService
      .createTextOutput(JSON.stringify({ status: 'ok', total: rows.length, data: rows }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'error', message: error.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// ─── Funções auxiliares ────────────────────────────────────────

/**
 * Cria e estiliza o cabeçalho da planilha
 */
function setupHeaders(sheet) {
  sheet.appendRow(HEADERS);

  const headerRange = sheet.getRange(1, 1, 1, HEADERS.length);

  // Estilo do cabeçalho
  headerRange.setBackground('#1A1A2E');
  headerRange.setFontColor('#FFFFFF');
  headerRange.setFontWeight('bold');
  headerRange.setFontSize(11);
  headerRange.setHorizontalAlignment('center');
  headerRange.setBorder(true, true, true, true, true, true, '#3D7BFF', SpreadsheetApp.BorderStyle.SOLID);

  // Congela a linha do cabeçalho
  sheet.setFrozenRows(1);

  // Define largura das colunas para melhor visualização
  sheet.setColumnWidth(1, 60);   // ID
  sheet.setColumnWidth(2, 160);  // Data
  sheet.setColumnWidth(3, 220);  // Nome
  sheet.setColumnWidth(4, 140);  // Categoria
  sheet.setColumnWidth(5, 130);  // Preço Custo
  sheet.setColumnWidth(6, 130);  // Preço Venda
  sheet.setColumnWidth(7, 130);  // Quantidade
  sheet.setColumnWidth(8, 140);  // Margem %
  sheet.setColumnWidth(9, 160);  // Valor Total
  sheet.setColumnWidth(10, 280); // Link Imagem
}

/**
 * Aplica formatação de moeda e porcentagem nas linhas de dados
 */
function formatCurrencyColumns(sheet, row) {
  // Colunas E e F (índice 5 e 6) = moeda BRL
  sheet.getRange(row, 5).setNumberFormat('R$ #,##0.00');
  sheet.getRange(row, 6).setNumberFormat('R$ #,##0.00');
  // Coluna H (índice 8) = margem percentual
  sheet.getRange(row, 8).setNumberFormat('#,##0.00"%"');
  // Coluna I (índice 9) = valor total em moeda
  sheet.getRange(row, 9).setNumberFormat('R$ #,##0.00');
}

/**
 * Formata data para YYYY-MM-DD HH:MM:SS (compatível com Power BI)
 */
function formatDate(date) {
  const pad = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())} `
       + `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}
