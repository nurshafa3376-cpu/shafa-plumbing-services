/**
 * Shafa Plumbing Services: invoice and estimate email sender
 * ==========================================================
 * Used by the "Send by Email" button in the invoice app.
 * It sends ONLY when the request carries a live sign-in for the owner's
 * account. There is no shared secret, so there is nothing to copy.
 *
 * TO INSTALL (replaces the old script, keeps the same web address):
 *   1. script.google.com: open your invoice email project.
 *   2. Select all the old code, delete it, and paste ALL of this file. Save.
 *   3. Choose "authorizeMe" in the function list and press Run.
 *      Approve the permissions Google asks for.
 *   4. Deploy > Manage deployments > pencil icon > Version: New version > Deploy.
 *      Keep "Execute as: Me" and "Who has access: Anyone".
 *   5. In the invoice app, email one invoice to yourself as a test.
 */

var OWNER_EMAIL = "nurshafa3376@gmail.com";
var REPLY_TO = "info@shafaplumbing.ca";
var BUSINESS = "Shafa Plumbing Services";
// Public identifier of the Firebase project. It is not a password.
var FIREBASE_WEB_KEY = "AIzaSyCzz9ZA7ZLDPf_5tdmaqfFqX4qK3lxcpdE";
var VIEW_PREFIX = "https://www.shafaplumbing.ca/invoice/view.html?v=";
var DAILY_LIMIT = 60;

/** Run once by hand so Google asks for the permissions this script needs. */
function authorizeMe() {
  UrlFetchApp.fetch("https://www.shafaplumbing.ca/assets/logo.png", { muteHttpExceptions: true });
  Logger.log("Ready. Emails left today: " + MailApp.getRemainingDailyQuota());
}

function doGet() { return reply({ ok: true, message: "Invoice email sender is running." }); }

function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents);
    if (!isOwner(d.idToken)) return reply({ ok: false, error: "not_signed_in" });
    var to = String(d.to || "").trim();
    if (to.length > 254 || !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(to)) return reply({ ok: false, error: "bad_recipient" });
    if (!countSend()) return reply({ ok: false, error: "daily_limit" });

    var kind = d.docType === "estimate" ? "Estimate" : "Invoice";
    var number = oneLine(d.number, 40);
    var link = String(d.viewLink || "");
    if (link.indexOf(VIEW_PREFIX) !== 0 || !/^[a-z0-9]{16,32}$/.test(link.slice(VIEW_PREFIX.length))) link = "";
    var name = oneLine(d.clientName, 120);
    var amount = kind === "Invoice" ? "Balance due: " + money(d.balance) : "Estimate total: " + money(d.total);

    var pdf = Utilities.newBlob(documentHtml(d, kind, number), "text/html", "document.html")
      .getAs("application/pdf").setName((kind + " " + number).replace(/[^\w .-]/g, "") + ".pdf");
    var text = "Hi " + (name || "there") + ",\n\nYour " + kind.toLowerCase() + " " + number + " is attached.\n" + amount + "\n"
      + (link ? "\nView it online: " + link + "\n" : "") + "\nQuestions? Call or text 647-710-3376.\n\nThank you,\n" + BUSINESS;
    var html = "<p>Hi " + esc(name || "there") + ",</p><p>Your " + kind.toLowerCase() + " " + esc(number) + " is attached.<br><b>" + esc(amount) + "</b></p>"
      + (link ? '<p><a href="' + esc(link) + '">View it online</a></p>' : "") + "<p>Questions? Call or text 647-710-3376.</p><p>Thank you,<br>" + BUSINESS + "</p>";
    MailApp.sendEmail({ to: to, subject: BUSINESS + " — " + kind + " " + number, body: text, htmlBody: html, name: BUSINESS, replyTo: REPLY_TO, attachments: [pdf] });
    return reply({ ok: true });
  } catch (err) {
    console.error(err);
    return reply({ ok: false, error: "send_failed" });
  }
}

/** Ask Google whether this sign-in is real, current, and the owner's. */
function isOwner(idToken) {
  if (typeof idToken !== "string" || idToken.length < 100 || idToken.length > 5000) return false;
  var r = UrlFetchApp.fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + FIREBASE_WEB_KEY, {
    method: "post", contentType: "application/json", payload: JSON.stringify({ idToken: idToken }), muteHttpExceptions: true
  });
  if (r.getResponseCode() !== 200) return false;
  var users = JSON.parse(r.getContentText()).users || [];
  return users.length === 1 && users[0].disabled !== true && String(users[0].email || "").toLowerCase() === OWNER_EMAIL;
}

function countSend() {
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var p = PropertiesService.getScriptProperties(), day = Utilities.formatDate(new Date(), "America/Toronto", "yyyy-MM-dd");
    var saved = (p.getProperty("sent") || "").split(":"), n = saved[0] === day ? Number(saved[1]) || 0 : 0;
    if (n >= DAILY_LIMIT) return false;
    p.setProperty("sent", day + ":" + (n + 1)); return true;
  } finally { lock.releaseLock(); }
}

function documentHtml(d, kind, number) {
  var logo = "";
  try { logo = '<img width="70" src="data:image/png;base64,' + Utilities.base64Encode(UrlFetchApp.fetch("https://www.shafaplumbing.ca/assets/logo.png").getBlob().getBytes()) + '">'; } catch (e) { /* the document is fine without it */ }
  var rows = (Array.isArray(d.items) ? d.items : []).slice(0, 200).map(function (i) {
    return "<tr><td>" + multi(i.desc) + '</td><td align="right">' + esc(i.qty) + '</td><td align="right">' + money(i.rate) + '</td><td align="right">' + money(i.amount) + "</td></tr>";
  }).join("");
  function line(label, value, bold) { return '<tr><td align="right">' + (bold ? "<b>" : "") + esc(label) + (bold ? "</b>" : "") + '</td><td align="right" width="110">' + (bold ? "<b>" : "") + value + (bold ? "</b>" : "") + "</td></tr>"; }
  var due = kind === "Invoice" ? "Due: " : "Valid until: ";
  var terms = kind === "Estimate" ? "" : d.terms === "receipt" ? "Payment due on receipt." : !d.terms || d.terms === "48h" ? "Payment due within 48 hours." : "Payment due within " + oneLine(d.terms, 10) + " days.";
  return '<html><head><meta charset="utf-8"><style>body{font-family:Arial,sans-serif;font-size:12px;color:#1e3a50}h1{font-size:22px;color:#01375B;margin:0}table{width:100%;border-collapse:collapse}.i th{background:#01375B;color:#fff;padding:7px;text-align:left}.i td{padding:7px;border-bottom:1px solid #d7e0e7;vertical-align:top}.t td{padding:4px 7px}.s{font-size:10px;color:#3a5069}</style></head><body>'
    + '<table><tr><td width="80" valign="top">' + logo + '</td><td valign="top"><b>' + esc(d.bizName || BUSINESS) + "</b><br>" + [d.bizAddr, d.bizPhone, d.bizEmail, d.bizWeb, d.bizLicence].filter(Boolean).map(esc).join("<br>")
    + '</td><td align="right" valign="top"><h1>' + kind + "</h1>" + esc(number) + "<br>" + esc(d.date) + (d.dueDate ? "<br>" + due + esc(d.dueDate) : "") + "</td></tr></table>"
    + "<p><b>Bill to</b><br>" + [d.clientName, d.clientAddr, d.clientPhone, d.clientEmail].filter(Boolean).map(multi).join("<br>") + "</p>"
    + '<table class="i"><tr><th>Description</th><th style="text-align:right">Qty</th><th style="text-align:right">Rate</th><th style="text-align:right">Amount</th></tr>' + rows + "</table><br>"
    + '<table class="t">' + line("Subtotal", money(d.subtotal)) + (Number(d.discount) > 0 ? line("Discount", "-" + money(d.discount)) : "") + line("HST (" + (Number(d.taxRate) || 0) + "%)", money(d.tax)) + line("Total", money(d.total), true)
    + (Number(d.paid) > 0 ? line("Paid", money(d.paid)) : "") + (kind === "Invoice" ? line("Balance due", money(d.balance), true) : "") + (Number(d.deposit) > 0 ? line("Deposit requested", money(d.deposit), true) : "") + "</table>"
    + "<p><b>" + esc(terms) + "</b> " + esc(d.payLine) + "</p>" + (d.notes ? "<p><b>Notes:</b> " + multi(d.notes) + "</p>" : "") + (d.guarantee ? '<p class="s"><b>Guarantee:</b> ' + multi(d.guarantee) + "</p>" : "") + "</body></html>";
}

function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function multi(s) { return esc(s).replace(/\r?\n/g, "<br>"); }
function oneLine(s, max) { return String(s == null ? "" : s).replace(/[\r\n\t]+/g, " ").trim().slice(0, max); }
function money(n) { return "$" + (Math.round((Number(n) || 0) * 100) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
function reply(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
