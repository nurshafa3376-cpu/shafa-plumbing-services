/**
 * Shafa Plumbing Services — website booking endpoint
 * ==================================================
 * Receives booking requests (JSON) from https://www.shafaplumbing.ca/book/
 * and for each one:
 *   1. Creates a 1-hour event on the owner's primary Google Calendar,
 *      titled "<Service> — <First name> <Last name>".
 *   2. Saves any attached photo to the Drive folder "Shafa Bookings".
 *   3. Appends a row to the spreadsheet log "Shafa Website Bookings".
 *   4. Emails the full booking details to nurshafa3376@gmail.com.
 *
 * SETUP (one time, in the owner's Google account — nurshafa3376@gmail.com):
 *   1. Go to https://script.google.com and create a new project.
 *   2. Delete the sample code and paste in ALL of this file.
 *   3. Project Settings (gear icon): set the time zone to
 *      "America/Toronto" so calendar times match Toronto.
 *   4. Click Deploy → New deployment → type "Web app".
 *        - Execute as: Me
 *        - Who has access: Anyone
 *      Click Deploy and approve the permissions (Calendar, Drive,
 *      Sheets, Gmail) when Google asks.
 *   5. Copy the Web app URL it gives you (ends in /exec) and paste it
 *      into book/index.html in the site files, replacing
 *      REPLACE_WITH_APPS_SCRIPT_URL in the BOOKING_ENDPOINT line.
 *   6. Re-publish the website. Done — bookings now land in the
 *      calendar, Drive, the sheet log, and email automatically.
 *
 * NOTE: If you ever edit this script, deploy a NEW version
 * (Deploy → Manage deployments → edit → New version) or the live
 * endpoint keeps running the old code.
 */

var OWNER_EMAIL = "nurshafa3376@gmail.com";
var PHOTO_FOLDER_NAME = "Shafa Bookings";
var LOG_SHEET_NAME = "Shafa Website Bookings";
var EVENT_MINUTES = 60;

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);

    var firstName = String(data.firstName || "").trim();
    var lastName  = String(data.lastName || "").trim();
    var phone     = String(data.phone || "").trim();
    var address   = String(data.address || "").trim();
    var service   = String(data.service || "Other plumbing").trim();
    var dateStr   = String(data.date || "").trim();   // "YYYY-MM-DD"
    var timeStr   = String(data.time || "").trim();   // "HH:MM" (24h)
    var urgency   = String(data.urgency || "").trim();
    var problem   = String(data.problem || "").trim();

    if (!firstName || !lastName || !phone || !address || !dateStr || !timeStr) {
      return jsonResponse({ ok: false, error: "Missing required booking fields." });
    }

    // --- 1. Save the photo (if any) to Drive -------------------------
    var photoUrl = "";
    if (data.photo && data.photo.base64) {
      var folder = getOrCreateFolder(PHOTO_FOLDER_NAME);
      var bytes = Utilities.base64Decode(data.photo.base64);
      var blob = Utilities.newBlob(bytes, data.photo.type || "image/jpeg",
                                   data.photo.name || "booking-photo.jpg");
      var file = folder.createFile(blob);
      photoUrl = file.getUrl();
    }

    // --- 2. Create the calendar event --------------------------------
    var start = parseLocalDateTime(dateStr, timeStr);
    var end = new Date(start.getTime() + EVENT_MINUTES * 60 * 1000);
    var title = service + " — " + firstName + " " + lastName;
    var descriptionLines = [
      "Booked from the Shafa Plumbing website.",
      "",
      "Customer: " + firstName + " " + lastName,
      "Phone: " + phone,
      "Urgency: " + (urgency || "—"),
      "Problem: " + (problem || "—")
    ];
    if (photoUrl) descriptionLines.push("Photo: " + photoUrl);

    var event = CalendarApp.getDefaultCalendar().createEvent(title, start, end, {
      location: address,
      description: descriptionLines.join("\n")
    });

    // --- 3. Log the booking in the spreadsheet -----------------------
    var sheet = getOrCreateLogSheet();
    sheet.appendRow([
      new Date(),
      firstName,
      lastName,
      phone,
      address,
      service,
      dateStr,
      timeStr,
      urgency,
      problem,
      photoUrl,
      event.getId()
    ]);

    // --- 4. Email the owner ------------------------------------------
    var whenText = Utilities.formatDate(start, "America/Toronto", "EEEE, MMM d, yyyy 'at' h:mm a");
    var body = [
      "New booking from shafaplumbing.ca/book/",
      "",
      "Job: " + service,
      "When: " + whenText + " (1 hour)",
      "Where: " + address,
      "Customer: " + firstName + " " + lastName,
      "Phone: " + phone,
      "Urgency: " + (urgency || "—"),
      "Problem: " + (problem || "—"),
      photoUrl ? "Photo: " + photoUrl : "Photo: none",
      "",
      "The job is already on your Google Calendar. Text the customer to confirm the time."
    ].join("\n");
    MailApp.sendEmail(OWNER_EMAIL, "New website booking: " + title, body);

    return jsonResponse({ ok: true, eventId: event.getId() });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

/** Simple health check so the endpoint URL can be tested in a browser. */
function doGet() {
  return jsonResponse({ ok: true, message: "Shafa bookings endpoint is running." });
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Build a Date from "YYYY-MM-DD" + "HH:MM" in the script's time zone. */
function parseLocalDateTime(dateStr, timeStr) {
  var d = dateStr.split("-");
  var t = timeStr.split(":");
  return new Date(
    Number(d[0]), Number(d[1]) - 1, Number(d[2]),
    Number(t[0]), Number(t[1]), 0, 0
  );
}

function getOrCreateFolder(name) {
  var folders = DriveApp.getFoldersByName(name);
  return folders.hasNext() ? folders.next() : DriveApp.createFolder(name);
}

function getOrCreateLogSheet() {
  var files = DriveApp.getFilesByName(LOG_SHEET_NAME);
  var ss = null;
  while (files.hasNext()) {
    var f = files.next();
    // Skip any non-spreadsheet file with the same name (e.g. this script
    // project itself, which is also called "Shafa Website Bookings").
    if (f.getMimeType() === MimeType.GOOGLE_SHEETS) {
      ss = SpreadsheetApp.openById(f.getId());
      break;
    }
  }
  if (!ss) {
    ss = SpreadsheetApp.create(LOG_SHEET_NAME);
  }
  var sheet = ss.getSheets()[0];
  if (sheet.getLastRow() === 0) {
    sheet.appendRow([
      "Received at", "First name", "Last name", "Phone", "Address",
      "Service", "Day", "Time", "Urgency", "Problem", "Photo URL", "Calendar event ID"
    ]);
  }
  return sheet;
}
