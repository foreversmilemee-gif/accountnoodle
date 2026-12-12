const SHEET_NAME = 'AccountingState';

function getStoreSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.getRange('A1:C1').setValues([['key', 'updatedAt', 'payload']]);
  }
  return sheet;
}

function readLatestPayload_() {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = getStoreSheet_();
    const lastRow = sheet.getLastRow();
    if (lastRow < 2) return null;
    const cells = sheet.getRange(2, 3, lastRow - 1, 1).getValues();
    const raw = cells.map(function (r) { return r[0]; }).join('');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.data ? parsed.data : parsed;
  } finally {
    lock.releaseLock();
  }
}

// Google Sheets เก็บได้เซลล์ละไม่เกิน 50,000 ตัวอักษร จึงแบ่งข้อมูลเป็นหลายแถว
const CHUNK_SIZE = 40000;

function writeLatestPayload_(rawBody) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = getStoreSheet_();
    const nowIso = new Date().toISOString();
    const rows = [];
    for (let i = 0, n = 1; i < rawBody.length; i += CHUNK_SIZE, n++) {
      rows.push(['LATEST_STATE_' + n, nowIso, rawBody.substring(i, i + CHUNK_SIZE)]);
    }
    if (!rows.length) rows.push(['LATEST_STATE_1', nowIso, '']);
    const lastRow = sheet.getLastRow();
    if (lastRow > 1) sheet.getRange(2, 1, lastRow - 1, 3).clearContent();
    sheet.getRange(2, 3, rows.length, 1).setNumberFormat('@');
    sheet.getRange(2, 1, rows.length, 3).setValues(rows);
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  try {
    const data = readLatestPayload_();
    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, data: data }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    writeLatestPayload_(raw);
    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, syncedAt: new Date().toISOString() }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
