const SHEET_PROPERTY = "RSVP_SPREADSHEET_ID";
const SHEET_NAME = "RSVP";

function doGet(e) {
  const template = HtmlService.createTemplateFromFile("Form");
  template.language = e && e.parameter && e.parameter.lang === "hi" ? "hi" : "en";
  template.submissionId = Utilities.getUuid();
  return template.evaluate()
    .setTitle("RSVP")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function saveRsvp(data) {
  if (!data || typeof data !== "object") throw new Error("Invalid RSVP.");
  const clean = (value, limit) => {
    if (typeof value !== "string") throw new Error("Invalid RSVP.");
    const text = value.trim();
    if (!text || text.length > limit) throw new Error("Invalid RSVP.");
    return text;
  };
  const id = clean(data.id, 36);
  const name = clean(data.name, 200);
  const phone = clean(data.phone, 20);
  const message = clean(data.message, 2000);
  const guests = Number(data.guests);
  const language = data.language === "hi" ? "Hindi" : "English";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ||
      !/^[+0-9 ()-]{8,20}$/.test(phone) ||
      !Number.isSafeInteger(guests) || guests < 1) {
    throw new Error("Invalid RSVP.");
  }

  const spreadsheetId = PropertiesService.getScriptProperties().getProperty(SHEET_PROPERTY);
  if (!spreadsheetId) throw new Error("RSVP spreadsheet is not configured.");

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
    const sheet = spreadsheet.getSheetByName(SHEET_NAME) || spreadsheet.insertSheet(SHEET_NAME);
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(["Submission ID", "Received at (IST)", "Name", "Phone", "Guests", "Message", "Language"]);
    } else {
      sheet.getRange(1, 2).setValue("Received at (IST)");
    }
    sheet.getRange(1, 1, 1, 7).setFontWeight("bold");
    const lastRow = sheet.getLastRow();
    if (lastRow > 1 && sheet.getRange(2, 1, lastRow - 1, 1)
      .createTextFinder(id).matchEntireCell(true).findNext()) return;

    const text = value => /^[\s]*[=+\-@]/.test(value) ? "'" + value : value;
    const row = lastRow + 1;
    // Store IST wall time as a Sheets date serial, independent of the sheet's time zone.
    const receivedIst = Date.now() / 86400000 + 25569 + 330 / 1440;
    sheet.getRange(2, 2, row - 1, 1).setNumberFormat("dd/MM/yyyy hh:mm:ss AM/PM");
    sheet.getRange(row, 4).setNumberFormat("@");
    sheet.getRange(row, 1, 1, 7).setValues([[
      id, receivedIst, text(name), text(phone), guests, text(message), language
    ]]);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}
