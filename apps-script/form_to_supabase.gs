/** Set FORM_WEBHOOK_URL and FORM_WEBHOOK_SECRET in Apps Script > Project Settings > Script Properties. */
function onFormSubmit(e) {
  if (!e || !e.namedValues) throw new Error('Use the installable spreadsheet form-submit trigger.');
  postResponse_(e.namedValues);
}

/** One-time helper: send every existing response row (headers are the exact form question titles). */
function sendAllExistingResponses() {
  const sheet = SpreadsheetApp.getActiveSheet();
  const values = sheet.getDataRange().getDisplayValues();
  if (values.length < 2) return;
  const headers = values[0];
  for (let i = 1; i < values.length; i++) {
    const response = {};
    headers.forEach((title, col) => { response[title] = values[i][col] || ''; });
    if (response['Gmail (sama seperti yang didaftarkan untuk Screener / Portal)']) postResponse_(response);
    Utilities.sleep(250);
  }
}

function postResponse_(payload) {
  const props = PropertiesService.getScriptProperties();
  const url = props.getProperty('FORM_WEBHOOK_URL');
  const secret = props.getProperty('FORM_WEBHOOK_SECRET');
  if (!url || !secret) throw new Error('Set FORM_WEBHOOK_URL and FORM_WEBHOOK_SECRET in Script Properties first.');
  const response = UrlFetchApp.fetch(url, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify(payload),
    headers: { 'x-form-secret': secret }, muteHttpExceptions: true
  });
  if (response.getResponseCode() < 200 || response.getResponseCode() >= 300) {
    // Deliberately omit the response body because it may contain submitted personal data.
    throw new Error('UID intake returned HTTP ' + response.getResponseCode());
  }
}
