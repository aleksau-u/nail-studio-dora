/**
 * NAIL STUDIO DORA — Google Apps Script Backend (BookingPulse Studio Engine)
 * ==========================================================================
 * Funkcionalnosti:
 * 1. doPost(e): Prima zahtjev za termin sa sajta, čuva ga u bazi, šalje Teodori
 *    HTML mejl sa slikom inspiracije u prilogu i 1-click dugmadima, i šalje klijentkinji
 *    potvrdu prijema.
 * 2. doGet(e):
 *    - ?action=config                         -> Javna podešavanja (radni dani, satnice)
 *    - ?action=busy&date=YYYY-MM-DD           -> Zauzeti intervali iz Google Kalendara
 *    - ?action=verifyPin&pin=...              -> Provjera PIN koda
 *    - ?action=list&pin=...                   -> Svi zahtjevi za termine
 *    - ?action=events&pin=...                 -> Svi budući događaji iz Google Kalendara (90 dana)
 *    - ?action=confirm&id=...&token=...       -> Potvrda + zaključavanje u Kalendaru + email klijentkinji
 *    - ?action=reject&id=...&token=...        -> Odbijanje + oslobađanje ako je potvrđen + email
 *    - ?action=delete&id=...&token=...&pin=.. -> Brisanje zahtjeva + uklanjanje iz Kalendara
 *    - ?action=deleteEvent&eventId=...&pin=.. -> Brisanje bilo kog događaja iz Kalendara
 *    - ?action=createBooking&pin=...          -> Ručno zakazivanje termina (Instagram / telefon) direktno iz dashboarda
 *    - ?action=reschedule&pin=...             -> Pomjeranje termina na novi datum/satnicu + opcioni email
 *    - ?action=block&pin=...                  -> Zatvaranje cijelog dana ili pauze u Kalendaru
 *    - ?action=clients&pin=...                -> Baza klijentkinja (posjete, potrošnja, bilješke)
 *    - ?action=saveClientNote&pin=...         -> Čuvanje lične bilješke o klijentkinji
 *    - ?action=saveSettings&pin=...           -> Čuvanje radnih dana, satnica i PIN koda
 *
 * UPUTSTVO ZA OBJAVLJIVANJE:
 * 1. Zalijepite ovaj kod u Google Apps Script (Code.gs) i sačuvajte (Ctrl+S).
 * 2. Kliknite: Deploy -> Manage deployments -> ikonica olovke (Edit)
 *    -> Version: "New version" -> Deploy (URL ostaje ISTI!).
 */

var SALON_EMAIL = 'nailstudiodora.tb@gmail.com';
var SALON_NAME = 'Nail Studio Dora';
var OWNER_NAME = 'Teodora';
var SALON_ADDRESS = 'Dobrovoljačka 6, Trebinje';
var SALON_PHONE = '+387 66 257 621';
var SALON_WHATSAPP = '38766257621';
var TIMEZONE = 'Europe/Sarajevo';
var DEFAULT_ADMIN_PIN = '1234';

var DEFAULT_WORKING_DAYS = [1, 2, 3, 4, 5, 6]; // Pon–Sub (0 = Nedjelja)
var DEFAULT_TIME_SLOTS = ['09:00', '10:30', '12:00', '14:00', '15:30', '17:00', '18:30'];

/* ==================== SETTINGS & PIN ==================== */

function getStudioSettings_() {
  var props = PropertiesService.getScriptProperties();
  var raw = props.getProperty('studio_settings');
  var defaults = {
    workingDays: DEFAULT_WORKING_DAYS.slice(),
    timeSlots: DEFAULT_TIME_SLOTS.slice(),
    adminPin: DEFAULT_ADMIN_PIN
  };
  if (!raw) return defaults;
  try {
    var parsed = JSON.parse(raw);
    return {
      workingDays: Array.isArray(parsed.workingDays) && parsed.workingDays.length > 0
        ? parsed.workingDays.map(Number)
        : defaults.workingDays,
      timeSlots: Array.isArray(parsed.timeSlots) && parsed.timeSlots.length > 0
        ? parsed.timeSlots.map(String)
        : defaults.timeSlots,
      adminPin: parsed.adminPin && /^\d{4}$/.test(String(parsed.adminPin))
        ? String(parsed.adminPin)
        : defaults.adminPin
    };
  } catch (ignore) {
    return defaults;
  }
}

function isPinValid_(pin) {
  var settings = getStudioSettings_();
  return String(pin || '').trim() === settings.adminPin;
}

/* ==================== POST: NOVI ZAHTJEV SA SAJTA ==================== */

function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var data = JSON.parse(raw);

    var bookingId = 'req_' + Date.now() + '_' + Math.floor(1000 + Math.random() * 9000);
    var token = Utilities.getUuid().replace(/-/g, '');

    var record = {
      id: bookingId,
      token: token,
      status: 'pending',
      source: 'web',
      sifra: data.sifra || ('DORA-' + Math.floor(1000 + Math.random() * 9000)),
      ime: String(data.ime || '').trim(),
      telefon: String(data.telefon || '').trim(),
      email: String(data.email || '').trim(),
      usluge: String(data.usluge || '').trim(),
      cijena: String(data.cijena || '').trim(),
      datum: String(data.datum || '').trim(),
      isoDatum: String(data.isoDatum || '').trim(),
      satnica: String(data.satnica || '').trim(),
      trajanjeMin: Number(data.trajanjeMin || 60),
      napomena: String(data.napomena || '').trim(),
      gcalDates: String(data.gcalDates || '').trim(),
      createdAt: new Date().toISOString()
    };

    var props = PropertiesService.getScriptProperties();
    props.setProperty(bookingId, JSON.stringify(record));
    cleanupOldProperties_(props);

    var scriptUrl = ScriptApp.getService().getUrl();
    var confirmUrl = scriptUrl + '?action=confirm&id=' + encodeURIComponent(bookingId) + '&token=' + encodeURIComponent(token);
    var rejectUrl = scriptUrl + '?action=reject&id=' + encodeURIComponent(bookingId) + '&token=' + encodeURIComponent(token);

    var attachments = [];
    if (data.slikaBase64 && String(data.slikaBase64).length > 50) {
      try {
        var base64Str = String(data.slikaBase64);
        var mimeType = 'image/jpeg';
        if (base64Str.indexOf(',') !== -1) {
          var header = base64Str.split(',')[0];
          var mimeMatch = header.match(/data:(.*?);base64/);
          if (mimeMatch && mimeMatch[1]) mimeType = mimeMatch[1];
          base64Str = base64Str.split(',')[1];
        }
        var decoded = Utilities.base64Decode(base64Str);
        var blob = Utilities.newBlob(decoded, mimeType, 'inspiracija-' + record.sifra + '.jpg');
        attachments.push(blob);
      } catch (imgErr) {
        Logger.log('Greška pri dekodiranju slike: ' + imgErr);
      }
    }

    // 1. Pošalji mejl Teodori
    var ownerHtml = buildOwnerEmailHtml_(record, confirmUrl, rejectUrl, attachments.length > 0);
    MailApp.sendEmail({
      to: SALON_EMAIL,
      subject: 'Novi zahtjev za termin: ' + record.ime + ' (' + record.datum + ' u ' + record.satnica + ')',
      htmlBody: ownerHtml,
      attachments: attachments,
      name: SALON_NAME
    });

    // 2. Pošalji mejl klijentkinji da je zahtjev primljen
    if (record.email && record.email.indexOf('@') !== -1) {
      var clientPendingHtml = buildClientPendingEmailHtml_(record);
      MailApp.sendEmail({
        to: record.email,
        subject: 'Zahtjev za termin primljen — ' + SALON_NAME + ' (#' + record.sifra + ')',
        htmlBody: clientPendingHtml,
        name: SALON_NAME,
        replyTo: SALON_EMAIL
      });
    }

    return jsonResponse_({ status: 'ok', id: bookingId });
  } catch (err) {
    Logger.log('doPost greška: ' + err);
    return jsonResponse_({ status: 'error', message: String(err) });
  }
}

/* ==================== GET ROUTER ==================== */

function doGet(e) {
  var params = (e && e.parameter) ? e.parameter : {};
  var action = params.action || '';

  if (action === 'config') {
    var cfg = getStudioSettings_();
    return jsonResponse_({
      status: 'ok',
      workingDays: cfg.workingDays,
      timeSlots: cfg.timeSlots
    });
  }

  if (action === 'verifyPin') {
    var valid = isPinValid_(params.pin || '');
    return jsonResponse_({ status: valid ? 'ok' : 'error', valid: valid });
  }

  if (action === 'busy') {
    return handleGetBusy_(params.date || '');
  }

  if (action === 'list') {
    return handleListBookings_(params.pin || '');
  }

  if (action === 'events') {
    return handleListCalendarEvents_(params.pin || '');
  }

  if (action === 'confirm') {
    return handleConfirmBooking_(params.id || '', params.token || '', params.format || '');
  }

  if (action === 'reject') {
    return handleRejectBooking_(params.id || '', params.token || '', params.format || '');
  }

  if (action === 'delete') {
    return handleDeleteBooking_(params.id || '', params.token || '', params.pin || '');
  }

  if (action === 'deleteEvent') {
    return handleDeleteCalendarEvent_(params.eventId || '', params.pin || '');
  }

  if (action === 'createBooking') {
    return handleCreateManualBooking_(params);
  }

  if (action === 'reschedule') {
    return handleReschedule_(params);
  }

  if (action === 'block') {
    return handleBlockCalendar_(params);
  }

  if (action === 'clients') {
    return handleListClients_(params.pin || '');
  }

  if (action === 'saveClientNote') {
    return handleSaveClientNote_(params);
  }

  if (action === 'saveSettings') {
    return handleSaveSettings_(params);
  }

  return jsonResponse_({ status: 'ok', service: SALON_NAME });
}

/* ==================== PUBLIC BUSY SLOTS ==================== */

function handleGetBusy_(isoDate) {
  try {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
      return jsonResponse_({ status: 'error', busy: [] });
    }

    var parts = isoDate.split('-').map(Number);
    var dayStart = new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0);
    var dayEnd = new Date(parts[0], parts[1] - 1, parts[2], 23, 59, 59);

    var calendar = CalendarApp.getDefaultCalendar();
    var events = calendar.getEvents(dayStart, dayEnd);
    var busy = [];

    for (var i = 0; i < events.length; i++) {
      var ev = events[i];
      if (ev.isAllDayEvent()) {
        busy.push({ start: '00:00', end: '23:59', allDay: true });
      } else {
        var s = ev.getStartTime();
        var en = ev.getEndTime();
        busy.push({
          start: Utilities.formatDate(s, TIMEZONE, 'HH:mm'),
          end: Utilities.formatDate(en, TIMEZONE, 'HH:mm'),
          allDay: false
        });
      }
    }

    return jsonResponse_({ status: 'ok', date: isoDate, busy: busy });
  } catch (err) {
    Logger.log('handleGetBusy_ greška: ' + err);
    return jsonResponse_({ status: 'error', busy: [], message: String(err) });
  }
}

/* ==================== ADMIN: ZAHTJEVI ==================== */

function handleListBookings_(pin) {
  if (!isPinValid_(pin)) {
    return jsonResponse_({ status: 'error', message: 'Neispravan PIN.' });
  }

  try {
    var items = readAllBookingRecords_();
    items.sort(function(a, b) {
      var ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      var tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return tb - ta;
    });
    return jsonResponse_({ status: 'ok', bookings: items });
  } catch (err) {
    return jsonResponse_({ status: 'error', bookings: [], message: String(err) });
  }
}

function handleConfirmBooking_(bookingId, token, format) {
  var isJson = format === 'json';
  var props = PropertiesService.getScriptProperties();
  var raw = bookingId ? props.getProperty(bookingId) : null;

  if (!raw) {
    return isJson
      ? jsonResponse_({ status: 'error', message: 'Zahtjev nije pronađen.' })
      : htmlPage_('Zahtjev nije pronađen', 'Ovaj zahtjev za termin više nije aktivan ili je link istekao.', '#B76E79');
  }

  var record = JSON.parse(raw);
  if (record.token !== token) {
    return isJson
      ? jsonResponse_({ status: 'error', message: 'Neispravan sigurnosni ključ.' })
      : htmlPage_('Neispravan link', 'Sigurnosni ključ se ne poklapa.', '#B76E79');
  }

  if (record.status === 'confirmed') {
    return isJson
      ? jsonResponse_({ status: 'ok', booking: record, alreadyConfirmed: true })
      : htmlPage_(
          'Termin je već potvrđen ✓',
          'Termin za <strong>' + escapeHtml_(record.ime) + '</strong> (' + escapeHtml_(record.datum) + ' u ' + escapeHtml_(record.satnica) + ') je već upisan u Google Kalendar i klijentkinja je obaviještena.',
          '#2F6A44'
        );
  }

  var startEnd = parseStartEnd_(record);
  var calendar = CalendarApp.getDefaultCalendar();
  var createdEvent = createSalonCalendarEvent_(calendar, record, startEnd.start, startEnd.end);

  record.status = 'confirmed';
  record.calendarEventId = createdEvent.getId();
  props.setProperty(bookingId, JSON.stringify(record));

  if (record.email && record.email.indexOf('@') !== -1) {
    var gcalLink = buildGcalRenderLink_(record);
    var confirmedHtml = buildClientConfirmedEmailHtml_(record, gcalLink);
    MailApp.sendEmail({
      to: record.email,
      subject: 'Termin potvrđen! ✨ — ' + SALON_NAME + ' (' + record.datum + ' u ' + record.satnica + ')',
      htmlBody: confirmedHtml,
      name: SALON_NAME,
      replyTo: SALON_EMAIL
    });
  }

  if (isJson) {
    return jsonResponse_({ status: 'ok', booking: record });
  }

  return htmlPage_(
    'Termin je potvrđen i zaključan! ✓',
    'Događaj za <strong>' + escapeHtml_(record.ime) + '</strong> (' + escapeHtml_(record.datum) + ' u ' + escapeHtml_(record.satnica) + ' — ' + escapeHtml_(record.usluge) + ') je upisan u tvoj Google Kalendar.<br><br>Satnica je sada <strong>automatski zaključana na sajtu</strong>, a klijentkinji je poslat potvrdni email na <strong>' + escapeHtml_(record.email) + '</strong>.',
    '#2F6A44'
  );
}

function handleRejectBooking_(bookingId, token, format) {
  var isJson = format === 'json';
  var props = PropertiesService.getScriptProperties();
  var raw = bookingId ? props.getProperty(bookingId) : null;

  if (!raw) {
    return isJson
      ? jsonResponse_({ status: 'error', message: 'Zahtjev nije pronađen.' })
      : htmlPage_('Zahtjev nije pronađen', 'Ovaj zahtjev više nije aktivan ili je link istekao.', '#B76E79');
  }

  var record = JSON.parse(raw);
  if (record.token !== token) {
    return isJson
      ? jsonResponse_({ status: 'error', message: 'Neispravan sigurnosni ključ.' })
      : htmlPage_('Neispravan link', 'Sigurnosni ključ se ne poklapa.', '#B76E79');
  }

  if (record.status === 'rejected') {
    return isJson
      ? jsonResponse_({ status: 'ok', booking: record, alreadyRejected: true })
      : htmlPage_('Zahtjev je već odbijen', 'Klijentkinja je već obaviještena.', '#8E6A49');
  }

  if (record.status === 'confirmed') {
    removeMatchingCalendarEvent_(record);
    record.calendarEventId = '';
  }

  record.status = 'rejected';
  props.setProperty(bookingId, JSON.stringify(record));

  if (record.email && record.email.indexOf('@') !== -1) {
    var rejectedHtml = buildClientRejectedEmailHtml_(record);
    MailApp.sendEmail({
      to: record.email,
      subject: 'Informacija o traženom terminu — ' + SALON_NAME,
      htmlBody: rejectedHtml,
      name: SALON_NAME,
      replyTo: SALON_EMAIL
    });
  }

  if (isJson) {
    return jsonResponse_({ status: 'ok', booking: record });
  }

  var cleanPhone = normalizeWhatsAppPhone_(record.telefon);
  var waReply = cleanPhone
    ? '<br><br><a href="https://wa.me/' + cleanPhone + '?text=' + encodeURIComponent('Zdravo ' + record.ime.split(' ')[0] + ', nažalost termin ' + record.datum + ' u ' + record.satnica + ' nije slobodan. Koji drugi dan ili vrijeme ti odgovara? — ' + SALON_NAME) + '" style="display:inline-block;margin-top:12px;padding:12px 22px;background:#1F1D1B;color:#FAF7F2;border-radius:999px;text-decoration:none;font-size:13px;">Predloži drugi termin na WhatsApp</a>'
    : '';

  return htmlPage_(
    'Zahtjev je odbijen',
    'Klijentkinji <strong>' + escapeHtml_(record.ime) + '</strong> je automatski poslat ljubazan email da termin nije dostupan.' + waReply,
    '#9E525E'
  );
}

function handleDeleteBooking_(bookingId, token, pin) {
  if (!isPinValid_(pin)) {
    return jsonResponse_({ status: 'error', message: 'Neispravan PIN.' });
  }

  var props = PropertiesService.getScriptProperties();
  var raw = bookingId ? props.getProperty(bookingId) : null;
  if (!raw) {
    return jsonResponse_({ status: 'ok', deleted: true });
  }

  var record = JSON.parse(raw);
  if (token && record.token !== token) {
    return jsonResponse_({ status: 'error', message: 'Neispravan ključ.' });
  }

  removeMatchingCalendarEvent_(record);
  props.deleteProperty(bookingId);
  return jsonResponse_({ status: 'ok', deleted: true });
}

/* ==================== ADMIN: RUČNO ZAKAZIVANJE (+ NOVI TERMIN) ==================== */

function handleCreateManualBooking_(params) {
  if (!isPinValid_(params.pin || '')) {
    return jsonResponse_({ status: 'error', message: 'Neispravan PIN.' });
  }

  var isoDate = String(params.date || '').trim();
  var startTimeStr = String(params.time || '10:00').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return jsonResponse_({ status: 'error', message: 'Neispravan datum.' });
  }

  var durationMin = Math.max(Number(params.durationMin || 60), 15);
  var priceKm = Number(params.priceKm || 0);
  var clientName = String(params.name || 'Klijentkinja').trim();
  var phone = String(params.phone || '').trim();
  var email = String(params.email || '').trim();
  var services = String(params.services || 'Tretman').trim();
  var note = String(params.note || '').trim();
  var sendEmail = params.sendEmail === '1';

  var dp = isoDate.split('-').map(Number);
  var tp = startTimeStr.split(':').map(Number);
  var startDt = new Date(dp[0], dp[1] - 1, dp[2], tp[0] || 10, tp[1] || 0, 0);
  var endDt = new Date(startDt.getTime() + durationMin * 60 * 1000);

  var bookingId = 'req_' + Date.now() + '_' + Math.floor(1000 + Math.random() * 9000);
  var token = Utilities.getUuid().replace(/-/g, '');
  var sifra = 'DORA-' + Math.floor(1000 + Math.random() * 9000);
  var displayDate = pad2_(dp[2]) + '.' + pad2_(dp[1]) + '.' + dp[0] + '.';
  var gcalDates = formatCompactDate_(startDt) + '/' + formatCompactDate_(endDt);

  var record = {
    id: bookingId,
    token: token,
    status: 'confirmed',
    source: 'manual',
    sifra: sifra,
    ime: clientName,
    telefon: phone,
    email: email,
    usluge: services,
    cijena: priceKm + ' KM',
    datum: displayDate,
    isoDatum: isoDate,
    satnica: startTimeStr,
    trajanjeMin: durationMin,
    napomena: note,
    gcalDates: gcalDates,
    createdAt: new Date().toISOString()
  };

  var calendar = CalendarApp.getDefaultCalendar();
  var createdEvent = createSalonCalendarEvent_(calendar, record, startDt, endDt);
  record.calendarEventId = createdEvent.getId();

  var props = PropertiesService.getScriptProperties();
  props.setProperty(bookingId, JSON.stringify(record));
  cleanupOldProperties_(props);

  if (sendEmail && email && email.indexOf('@') !== -1) {
    try {
      var gcalLink = buildGcalRenderLink_(record);
      MailApp.sendEmail({
        to: email,
        subject: 'Termin zakazan! ✨ — ' + SALON_NAME + ' (' + displayDate + ' u ' + startTimeStr + ')',
        htmlBody: buildClientConfirmedEmailHtml_(record, gcalLink),
        name: SALON_NAME,
        replyTo: SALON_EMAIL
      });
    } catch (ignore) {}
  }

  return jsonResponse_({ status: 'ok', booking: record });
}

/* ==================== ADMIN: POMJERANJE TERMINA (RESCHEDULE) ==================== */

function handleReschedule_(params) {
  if (!isPinValid_(params.pin || '')) {
    return jsonResponse_({ status: 'error', message: 'Neispravan PIN.' });
  }

  var newIsoDate = String(params.newDate || '').trim();
  var newTime = String(params.newTime || '').trim();
  var notifyClient = params.notify === '1';

  if (!/^\d{4}-\d{2}-\d{2}$/.test(newIsoDate) || !/^\d{2}:\d{2}$/.test(newTime)) {
    return jsonResponse_({ status: 'error', message: 'Neispravan novi datum ili satnica.' });
  }

  var dp = newIsoDate.split('-').map(Number);
  var tp = newTime.split(':').map(Number);
  var newStart = new Date(dp[0], dp[1] - 1, dp[2], tp[0], tp[1], 0);
  var newDisplayDate = pad2_(dp[2]) + '.' + pad2_(dp[1]) + '.' + dp[0] + '.';

  var bookingId = String(params.bookingId || '').trim();
  var eventId = String(params.eventId || '').trim();
  var calendar = CalendarApp.getDefaultCalendar();
  var props = PropertiesService.getScriptProperties();

  // Pronađi povezani record ako postoji
  var record = null;
  if (bookingId) {
    var raw = props.getProperty(bookingId);
    if (raw) record = JSON.parse(raw);
  }
  if (!record && eventId) {
    var all = props.getProperties();
    var keys = Object.keys(all);
    for (var i = 0; i < keys.length; i++) {
      if (keys[i].indexOf('req_') !== 0) continue;
      try {
        var r = JSON.parse(all[keys[i]]);
        if (r.calendarEventId === eventId) {
          record = r;
          bookingId = keys[i];
          break;
        }
      } catch (ignore) {}
    }
  }

  if (record) {
    var oldDatum = record.datum;
    var oldSatnica = record.satnica;
    var durationMin = Math.max(Number(record.trajanjeMin || 60), 15);
    var newEnd = new Date(newStart.getTime() + durationMin * 60 * 1000);

    record.isoDatum = newIsoDate;
    record.datum = newDisplayDate;
    record.satnica = newTime;
    record.gcalDates = formatCompactDate_(newStart) + '/' + formatCompactDate_(newEnd);

    // Ažuriraj ili ponovo kreiraj događaj u Google Kalendaru
    var updatedEvent = null;
    if (record.calendarEventId) {
      try {
        var existingEv = calendar.getEventById(record.calendarEventId);
        if (existingEv) {
          existingEv.setTime(newStart, newEnd);
          updatedEvent = existingEv;
        }
      } catch (ignore) {}
    }
    if (!updatedEvent) {
      removeMatchingCalendarEvent_(record);
      updatedEvent = createSalonCalendarEvent_(calendar, record, newStart, newEnd);
      record.calendarEventId = updatedEvent.getId();
    }

    props.setProperty(bookingId, JSON.stringify(record));

    if (notifyClient && record.email && record.email.indexOf('@') !== -1) {
      try {
        var gcalLink = buildGcalRenderLink_(record);
        MailApp.sendEmail({
          to: record.email,
          subject: 'Promjena termina — ' + SALON_NAME + ' (' + newDisplayDate + ' u ' + newTime + ')',
          htmlBody: buildClientRescheduledEmailHtml_(record, oldDatum, oldSatnica, gcalLink),
          name: SALON_NAME,
          replyTo: SALON_EMAIL
        });
      } catch (ignore) {}
    }

    return jsonResponse_({ status: 'ok', booking: record });
  }

  // Ako je čisti Google Calendar događaj bez povezanog req_* zapisa
  if (eventId) {
    try {
      var calEv = calendar.getEventById(eventId);
      if (!calEv) {
        return jsonResponse_({ status: 'error', message: 'Događaj nije pronađen.' });
      }
      var durMs = calEv.isAllDayEvent()
        ? 60 * 60 * 1000
        : Math.max(calEv.getEndTime().getTime() - calEv.getStartTime().getTime(), 30 * 60 * 1000);
      calEv.setTime(newStart, new Date(newStart.getTime() + durMs));
      return jsonResponse_({ status: 'ok', rescheduledEventId: eventId });
    } catch (err) {
      return jsonResponse_({ status: 'error', message: String(err) });
    }
  }

  return jsonResponse_({ status: 'error', message: 'Termin nije pronađen.' });
}

/* ==================== ADMIN: KALENDAR DOGAĐAJI & BLOKIRANJE ==================== */

function handleListCalendarEvents_(pin) {
  if (!isPinValid_(pin)) {
    return jsonResponse_({ status: 'error', message: 'Neispravan PIN.' });
  }

  try {
    var now = new Date();
    var start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    var end = new Date(start.getTime() + 90 * 24 * 60 * 60 * 1000);

    var calendar = CalendarApp.getDefaultCalendar();
    var events = calendar.getEvents(start, end);
    var records = readAllBookingRecords_();
    var byEventId = {};
    var byCode = {};
    for (var j = 0; j < records.length; j++) {
      if (records[j].calendarEventId) byEventId[records[j].calendarEventId] = records[j];
      if (records[j].sifra) byCode[records[j].sifra] = records[j];
    }

    var list = [];
    for (var i = 0; i < events.length; i++) {
      var ev = events[i];
      var isAllDay = ev.isAllDayEvent();
      var startTime = isAllDay ? ev.getAllDayStartDate() : ev.getStartTime();
      var endTime = isAllDay ? ev.getAllDayEndDate() : ev.getEndTime();
      var desc = ev.getDescription() || '';
      var evId = ev.getId();

      var linked = byEventId[evId] || null;
      if (!linked) {
        var codeMatch = desc.match(/#(DORA-\d+)/);
        if (codeMatch && byCode[codeMatch[1]]) linked = byCode[codeMatch[1]];
      }

      list.push({
        id: evId,
        bookingId: linked ? linked.id : '',
        clientName: linked ? linked.ime : '',
        phone: linked ? linked.telefon : '',
        email: linked ? linked.email : '',
        services: linked ? linked.usluge : '',
        price: linked ? linked.cijena : '',
        title: ev.getTitle() || 'Zauzeto',
        date: Utilities.formatDate(startTime, TIMEZONE, 'yyyy-MM-dd'),
        start: isAllDay ? '' : Utilities.formatDate(startTime, TIMEZONE, 'HH:mm'),
        end: isAllDay ? '' : Utilities.formatDate(endTime, TIMEZONE, 'HH:mm'),
        allDay: isAllDay,
        description: desc,
        isSalonBooking: Boolean(linked) || desc.indexOf('Šifra zahtjeva:') !== -1
      });
    }

    return jsonResponse_({ status: 'ok', events: list });
  } catch (err) {
    Logger.log('handleListCalendarEvents_ greška: ' + err);
    return jsonResponse_({ status: 'error', events: [], message: String(err) });
  }
}

function handleDeleteCalendarEvent_(eventId, pin) {
  if (!isPinValid_(pin)) {
    return jsonResponse_({ status: 'error', message: 'Neispravan PIN.' });
  }
  if (!eventId) {
    return jsonResponse_({ status: 'error', message: 'Nedostaje ID događaja.' });
  }

  try {
    var calendar = CalendarApp.getDefaultCalendar();
    var ev = calendar.getEventById(eventId);
    var desc = '';

    if (ev) {
      desc = ev.getDescription() || '';
      ev.deleteEvent();
    }

    var props = PropertiesService.getScriptProperties();
    var all = props.getProperties();
    var keys = Object.keys(all);
    for (var i = 0; i < keys.length; i++) {
      if (keys[i].indexOf('req_') !== 0) continue;
      try {
        var rec = JSON.parse(all[keys[i]]);
        var matchesId = rec.calendarEventId && rec.calendarEventId === eventId;
        var matchesCode = rec.sifra && desc.indexOf('#' + rec.sifra) !== -1;
        if (matchesId || matchesCode) {
          props.deleteProperty(keys[i]);
        }
      } catch (ignore) {}
    }

    return jsonResponse_({ status: 'ok', deleted: true });
  } catch (err) {
    Logger.log('handleDeleteCalendarEvent_ greška: ' + err);
    return jsonResponse_({ status: 'error', message: String(err) });
  }
}

function handleBlockCalendar_(params) {
  if (!isPinValid_(params.pin || '')) {
    return jsonResponse_({ status: 'error', message: 'Neispravan PIN.' });
  }

  var isoDate = String(params.date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return jsonResponse_({ status: 'error', message: 'Neispravan datum.' });
  }

  var parts = isoDate.split('-').map(Number);
  var title = String(params.title || 'Zauzeto').trim();
  var calendar = CalendarApp.getDefaultCalendar();

  if (params.allDay === '1') {
    var dayDate = new Date(parts[0], parts[1] - 1, parts[2]);
    calendar.createAllDayEvent('🚫 ' + title, dayDate);
    return jsonResponse_({ status: 'ok', blocked: 'allDay', date: isoDate });
  }

  var sp = String(params.start || '09:00').split(':').map(Number);
  var ep = String(params.end || '10:30').split(':').map(Number);
  var startDt = new Date(parts[0], parts[1] - 1, parts[2], sp[0], sp[1], 0);
  var endDt = new Date(parts[0], parts[1] - 1, parts[2], ep[0], ep[1], 0);
  if (endDt.getTime() <= startDt.getTime()) {
    endDt = new Date(startDt.getTime() + 90 * 60 * 1000);
  }

  calendar.createEvent('⛔ ' + title, startDt, endDt, { location: SALON_ADDRESS });
  return jsonResponse_({ status: 'ok', blocked: 'slot', date: isoDate });
}

/* ==================== ADMIN: BAZA KLIJENTKINJA (CRM) ==================== */

function handleListClients_(pin) {
  if (!isPinValid_(pin)) {
    return jsonResponse_({ status: 'error', message: 'Neispravan PIN.' });
  }

  try {
    var props = PropertiesService.getScriptProperties();
    var all = props.getProperties();
    var notesByKey = {};
    var keys = Object.keys(all);
    for (var i = 0; i < keys.length; i++) {
      if (keys[i].indexOf('client_note_') === 0) {
        notesByKey[keys[i].replace('client_note_', '')] = all[keys[i]];
      }
    }

    var records = readAllBookingRecords_();
    var map = {};

    for (var j = 0; j < records.length; j++) {
      var r = records[j];
      var cKey = buildClientKey_(r.telefon, r.email, r.ime);
      if (!cKey) continue;

      if (!map[cKey]) {
        map[cKey] = {
          key: cKey,
          name: r.ime || 'Klijentkinja',
          phone: r.telefon || '',
          email: r.email || '',
          note: notesByKey[cKey] || '',
          totalBookings: 0,
          confirmedVisits: 0,
          totalSpentKm: 0,
          lastDate: '',
          lastService: '',
          history: []
        };
      }

      var c = map[cKey];
      if (!c.phone && r.telefon) c.phone = r.telefon;
      if (!c.email && r.email) c.email = r.email;
      c.totalBookings += 1;

      var priceNum = extractPriceKm_(r.cijena);
      if (r.status === 'confirmed') {
        c.confirmedVisits += 1;
        c.totalSpentKm += priceNum;
      }

      var iso = r.isoDatum || displayDateToIso_(r.datum);
      if (!c.lastDate || iso > c.lastDate) {
        c.lastDate = iso;
        c.lastService = r.usluge || '';
      }

      c.history.push({
        id: r.id,
        date: iso,
        time: r.satnica || '',
        services: r.usluge || '',
        priceKm: priceNum,
        status: r.status || 'pending'
      });
    }

    var clients = Object.keys(map).map(function(k) {
      map[k].history.sort(function(a, b) {
        return (b.date + b.time).localeCompare(a.date + a.time);
      });
      return map[k];
    });

    clients.sort(function(a, b) {
      return (b.lastDate || '').localeCompare(a.lastDate || '');
    });

    return jsonResponse_({ status: 'ok', clients: clients });
  } catch (err) {
    return jsonResponse_({ status: 'error', clients: [], message: String(err) });
  }
}

function handleSaveClientNote_(params) {
  if (!isPinValid_(params.pin || '')) {
    return jsonResponse_({ status: 'error', message: 'Neispravan PIN.' });
  }
  var key = String(params.key || '').replace(/[^a-zA-Z0-9_@.-]/g, '').slice(0, 80);
  if (!key) {
    return jsonResponse_({ status: 'error', message: 'Neispravan ključ klijenta.' });
  }
  var note = String(params.note || '').trim().slice(0, 600);
  var props = PropertiesService.getScriptProperties();
  if (note) {
    props.setProperty('client_note_' + key, note);
  } else {
    props.deleteProperty('client_note_' + key);
  }
  return jsonResponse_({ status: 'ok', key: key, note: note });
}

/* ==================== ADMIN: PODEŠAVANJA SALONA ==================== */

function handleSaveSettings_(params) {
  if (!isPinValid_(params.pin || '')) {
    return jsonResponse_({ status: 'error', message: 'Neispravan PIN.' });
  }

  var current = getStudioSettings_();

  if (params.workingDays) {
    var days = String(params.workingDays)
      .split(',')
      .map(Number)
      .filter(function(d) { return !isNaN(d) && d >= 0 && d <= 6; });
    if (days.length > 0) current.workingDays = days;
  }

  if (params.timeSlots) {
    var slots = String(params.timeSlots)
      .split(',')
      .map(function(s) { return s.trim(); })
      .filter(function(s) { return /^\d{2}:\d{2}$/.test(s); });
    if (slots.length > 0) {
      slots.sort();
      current.timeSlots = slots;
    }
  }

  if (params.newPin && /^\d{4}$/.test(String(params.newPin).trim())) {
    current.adminPin = String(params.newPin).trim();
  }

  PropertiesService.getScriptProperties().setProperty('studio_settings', JSON.stringify(current));
  return jsonResponse_({
    status: 'ok',
    workingDays: current.workingDays,
    timeSlots: current.timeSlots,
    pinChanged: Boolean(params.newPin && /^\d{4}$/.test(String(params.newPin).trim()))
  });
}

/* ==================== POMOĆNE FUNKCIJE ==================== */

function readAllBookingRecords_() {
  var props = PropertiesService.getScriptProperties();
  var all = props.getProperties();
  var items = [];
  var keys = Object.keys(all);
  for (var i = 0; i < keys.length; i++) {
    if (keys[i].indexOf('req_') !== 0) continue;
    try {
      items.push(JSON.parse(all[keys[i]]));
    } catch (ignore) {}
  }
  return items;
}

function createSalonCalendarEvent_(calendar, record, startDt, endDt) {
  var eventTitle = '💅 ' + record.ime + ' — ' + record.usluge;
  var eventDesc = [
    'Šifra zahtjeva: #' + record.sifra,
    'Klijent: ' + record.ime,
    record.telefon ? 'Telefon: ' + record.telefon : '',
    record.email ? 'Email: ' + record.email : '',
    'Usluge: ' + record.usluge,
    record.cijena ? 'Cijena: ' + record.cijena : '',
    record.napomena ? 'Napomena: ' + record.napomena : ''
  ].filter(Boolean).join('\n');

  return calendar.createEvent(eventTitle, startDt, endDt, {
    location: SALON_ADDRESS,
    description: eventDesc
  });
}

function removeMatchingCalendarEvent_(record) {
  try {
    var calendar = CalendarApp.getDefaultCalendar();
    if (record.calendarEventId) {
      var ev = calendar.getEventById(record.calendarEventId);
      if (ev) {
        ev.deleteEvent();
        return;
      }
    }

    var startEnd = parseStartEnd_(record);
    var dayStart = new Date(startEnd.start.getFullYear(), startEnd.start.getMonth(), startEnd.start.getDate(), 0, 0, 0);
    var dayEnd = new Date(startEnd.start.getFullYear(), startEnd.start.getMonth(), startEnd.start.getDate(), 23, 59, 59);
    var events = calendar.getEvents(dayStart, dayEnd);
    for (var i = 0; i < events.length; i++) {
      var candidate = events[i];
      var desc = candidate.getDescription() || '';
      if (record.sifra && desc.indexOf('#' + record.sifra) !== -1) {
        candidate.deleteEvent();
        return;
      }
      if (
        record.ime &&
        candidate.getTitle().indexOf(record.ime) !== -1 &&
        Math.abs(candidate.getStartTime().getTime() - startEnd.start.getTime()) < 5 * 60 * 1000
      ) {
        candidate.deleteEvent();
        return;
      }
    }
  } catch (ignore) {}
}

function buildClientKey_(phone, email, name) {
  var normPhone = normalizeWhatsAppPhone_(phone);
  if (normPhone && normPhone.length >= 6) return 'p_' + normPhone;
  var normEmail = String(email || '').trim().toLowerCase();
  if (normEmail && normEmail.indexOf('@') !== -1) return 'e_' + normEmail;
  var normName = String(name || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  return normName ? 'n_' + normName : '';
}

function extractPriceKm_(cijenaStr) {
  var m = String(cijenaStr || '').match(/\d+/);
  return m ? Number(m[0]) : 0;
}

function displayDateToIso_(datum) {
  var m = String(datum || '').match(/(\d{2})\.(\d{2})\.(\d{4})/);
  if (!m) return '';
  return m[3] + '-' + m[2] + '-' + m[1];
}

function pad2_(n) {
  return (n < 10 ? '0' : '') + n;
}

function formatCompactDate_(dt) {
  return dt.getFullYear()
    + pad2_(dt.getMonth() + 1)
    + pad2_(dt.getDate())
    + 'T'
    + pad2_(dt.getHours())
    + pad2_(dt.getMinutes())
    + '00';
}

function parseStartEnd_(record) {
  if (record.gcalDates && record.gcalDates.indexOf('/') !== -1) {
    var pair = record.gcalDates.split('/');
    var s = parseCompactIso_(pair[0]);
    var e = parseCompactIso_(pair[1]);
    if (s && e) return { start: s, end: e };
  }

  var year, month, day;
  if (record.isoDatum && /^\d{4}-\d{2}-\d{2}$/.test(record.isoDatum)) {
    var p = record.isoDatum.split('-').map(Number);
    year = p[0]; month = p[1]; day = p[2];
  } else {
    var dp = record.datum.replace(/\.$/, '').split('.').map(Number);
    day = dp[0]; month = dp[1]; year = dp[2];
  }
  var tp = (record.satnica || '10:00').split(':').map(Number);
  var start = new Date(year, month - 1, day, tp[0], tp[1], 0);
  var end = new Date(start.getTime() + Math.max(Number(record.trajanjeMin || 60), 15) * 60 * 1000);
  return { start: start, end: end };
}

function parseCompactIso_(str) {
  var m = String(str || '').match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})$/);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6]));
}

function buildGcalRenderLink_(record) {
  var details = 'Tretman: ' + record.usluge + '\nCijena: ' + record.cijena + '\nAdresa: ' + SALON_ADDRESS + '\nTelefon: ' + SALON_PHONE;
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE'
    + '&text=' + encodeURIComponent(SALON_NAME + ' — ' + record.usluge)
    + '&dates=' + encodeURIComponent(record.gcalDates)
    + '&location=' + encodeURIComponent(SALON_ADDRESS)
    + '&details=' + encodeURIComponent(details)
    + '&ctz=' + encodeURIComponent(TIMEZONE);
}

function cleanupOldProperties_(props) {
  try {
    var all = props.getProperties();
    var keys = Object.keys(all).filter(function(k) { return k.indexOf('req_') === 0; });
    if (keys.length <= 350) return;
    var cutoff = Date.now() - 1000 * 60 * 60 * 24 * 180; // čuva istoriju 6 mjeseci
    for (var i = 0; i < keys.length; i++) {
      try {
        var item = JSON.parse(all[keys[i]]);
        if (item.createdAt && new Date(item.createdAt).getTime() < cutoff) {
          props.deleteProperty(keys[i]);
        }
      } catch (ignore) {}
    }
  } catch (ignore) {}
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function normalizeWhatsAppPhone_(raw) {
  var digits = String(raw || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.indexOf('00') === 0) digits = digits.slice(2);
  if (digits.indexOf('0') === 0 && digits.length >= 8 && digits.length <= 10) {
    digits = '387' + digits.slice(1);
  }
  return digits;
}

function escapeHtml_(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function htmlPage_(title, messageHtml, accentColor) {
  var html = '<!doctype html><html lang="sr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<title>' + escapeHtml_(title) + ' — ' + SALON_NAME + '</title></head>'
    + '<body style="margin:0;padding:24px;background:#FAF7F2;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;color:#1F1D1B;display:flex;align-items:center;justify-content:center;min-height:100vh;box-sizing:border-box;">'
    + '<div style="max-width:480px;width:100%;background:#FFFDF9;border:1px solid rgba(197,155,118,0.38);border-radius:24px;padding:34px 28px;text-align:center;box-shadow:0 20px 50px rgba(31,29,27,0.08);">'
    + '<p style="margin:0;font-size:11px;letter-spacing:0.24em;text-transform:uppercase;color:#C59B76;">' + SALON_NAME + ' • Trebinje</p>'
    + '<h1 style="margin:14px 0 0;font-size:26px;font-weight:600;color:' + accentColor + ';">' + escapeHtml_(title) + '</h1>'
    + '<p style="margin:16px 0 0;font-size:15px;line-height:1.6;color:#5A5047;">' + messageHtml + '</p>'
    + '</div></body></html>';
  return HtmlService.createHtmlOutput(html).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/* ==================== HTML EMAIL ŠABLONI ==================== */

function buildOwnerEmailHtml_(r, confirmUrl, rejectUrl, hasPhoto) {
  return '<div style="background:#FAF7F2;padding:24px;font-family:Arial,sans-serif;color:#1F1D1B;">'
    + '<div style="max-width:560px;margin:0 auto;background:#FFFDF9;border:1px solid #E3D4C3;border-radius:20px;padding:28px;">'
    + '<p style="margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#C59B76;">' + SALON_NAME + ' • Novi zahtjev</p>'
    + '<h2 style="margin:10px 0 18px;font-size:24px;color:#1F1D1B;">Zahtjev za termin #' + escapeHtml_(r.sifra) + '</h2>'
    + '<table style="width:100%;border-collapse:collapse;font-size:14px;">'
    + '<tr><td style="padding:8px 0;color:#786D62;">Klijentkinja:</td><td style="padding:8px 0;font-weight:600;text-align:right;">' + escapeHtml_(r.ime) + '</td></tr>'
    + '<tr><td style="padding:8px 0;color:#786D62;">Telefon:</td><td style="padding:8px 0;font-weight:600;text-align:right;">' + escapeHtml_(r.telefon) + '</td></tr>'
    + '<tr><td style="padding:8px 0;color:#786D62;">Email:</td><td style="padding:8px 0;font-weight:600;text-align:right;">' + escapeHtml_(r.email) + '</td></tr>'
    + '<tr><td style="padding:8px 0;color:#786D62;">Usluge:</td><td style="padding:8px 0;font-weight:600;text-align:right;">' + escapeHtml_(r.usluge) + '</td></tr>'
    + '<tr><td style="padding:8px 0;color:#786D62;">Datum i satnica:</td><td style="padding:8px 0;font-weight:600;text-align:right;">' + escapeHtml_(r.datum) + ' u ' + escapeHtml_(r.satnica) + '</td></tr>'
    + '<tr><td style="padding:8px 0;color:#786D62;">Cijena:</td><td style="padding:8px 0;font-weight:700;text-align:right;color:#8E6A49;">' + escapeHtml_(r.cijena) + '</td></tr>'
    + (r.napomena ? '<tr><td style="padding:8px 0;color:#786D62;">Napomena:</td><td style="padding:8px 0;text-align:right;">' + escapeHtml_(r.napomena) + '</td></tr>' : '')
    + '</table>'
    + (hasPhoto ? '<p style="margin:14px 0 0;padding:10px 14px;background:#EFE6DD;border-radius:10px;font-size:12px;color:#5A4E43;">📎 Slika željenog dizajna je priložena uz ovaj email.</p>' : '')
    + '<div style="margin-top:24px;text-align:center;">'
    + '<a href="' + confirmUrl + '" style="display:inline-block;padding:14px 26px;background:#2E5E40;color:#FAF7F2;text-decoration:none;border-radius:999px;font-size:14px;font-weight:600;margin:6px;">✓ POTVRDI TERMIN I ZAKLJUČAJ</a>'
    + '<a href="' + rejectUrl + '" style="display:inline-block;padding:13px 22px;background:#FAF7F2;color:#8C3D49;border:1px solid #B76E79;text-decoration:none;border-radius:999px;font-size:13px;font-weight:600;margin:6px;">✕ ODBIJ TERMIN</a>'
    + '</div>'
    + '<p style="margin:18px 0 0;font-size:12px;color:#7A6F64;text-align:center;">Klikom na „Potvrdi“ termin se automatski upisuje u Google Kalendar, zaključava na sajtu i klijentkinji stiže potvrdni email.</p>'
    + '</div></div>';
}

function buildClientPendingEmailHtml_(r) {
  return '<div style="background:#FAF7F2;padding:24px;font-family:Arial,sans-serif;color:#1F1D1B;">'
    + '<div style="max-width:540px;margin:0 auto;background:#FFFDF9;border:1px solid #E3D4C3;border-radius:20px;padding:28px;">'
    + '<p style="margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#C59B76;">' + SALON_NAME + ' • Ljepota u detaljima</p>'
    + '<h2 style="margin:10px 0 12px;font-size:22px;">Hvala, ' + escapeHtml_(r.ime.split(' ')[0]) + '!</h2>'
    + '<p style="font-size:14px;line-height:1.6;color:#5A5047;">Primili smo tvoj zahtjev za termin (<strong>#' + escapeHtml_(r.sifra) + '</strong>). Čim ' + OWNER_NAME + ' pregleda raspored, dobićeš email potvrdu.</p>'
    + '<div style="margin:18px 0;padding:16px;background:#FAF7F2;border-radius:14px;font-size:14px;line-height:1.7;">'
    + '<strong>Tretman:</strong> ' + escapeHtml_(r.usluge) + '<br>'
    + '<strong>Datum:</strong> ' + escapeHtml_(r.datum) + '<br>'
    + '<strong>Satnica:</strong> ' + escapeHtml_(r.satnica) + '<br>'
    + '<strong>Cijena:</strong> ' + escapeHtml_(r.cijena)
    + '</div>'
    + '<p style="font-size:12px;color:#7D7064;">Adresa: ' + SALON_ADDRESS + ' • Telefon: ' + SALON_PHONE + '</p>'
    + '</div></div>';
}

function buildClientConfirmedEmailHtml_(r, gcalLink) {
  return '<div style="background:#FAF7F2;padding:24px;font-family:Arial,sans-serif;color:#1F1D1B;">'
    + '<div style="max-width:540px;margin:0 auto;background:#FFFDF9;border:1px solid #C59B76;border-radius:20px;padding:28px;">'
    + '<p style="margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#2E5E40;font-weight:700;">✓ TERMIN POTVRĐEN</p>'
    + '<h2 style="margin:10px 0 12px;font-size:24px;">Vidimo se u ' + SALON_NAME + '!</h2>'
    + '<p style="font-size:14px;line-height:1.6;color:#5A5047;">Draga ' + escapeHtml_(r.ime.split(' ')[0]) + ', tvoj termin je <strong>potvrđen i rezervisan</strong>:</p>'
    + '<div style="margin:18px 0;padding:16px;background:#EFE6DD;border-radius:14px;font-size:14px;line-height:1.7;">'
    + '<strong>Tretman:</strong> ' + escapeHtml_(r.usluge) + '<br>'
    + '<strong>Datum:</strong> ' + escapeHtml_(r.datum) + '<br>'
    + '<strong>Satnica:</strong> ' + escapeHtml_(r.satnica) + '<br>'
    + '<strong>Cijena:</strong> ' + escapeHtml_(r.cijena) + '<br>'
    + '<strong>Adresa:</strong> ' + SALON_ADDRESS
    + '</div>'
    + '<div style="text-align:center;margin:22px 0;">'
    + '<a href="' + gcalLink + '" style="display:inline-block;padding:13px 24px;background:#1F1D1B;color:#FAF7F2;text-decoration:none;border-radius:999px;font-size:13px;font-weight:600;">Dodaj u svoj Google Kalendar</a>'
    + '</div>'
    + '<p style="font-size:12px;color:#7D7064;text-align:center;">U slučaju potrebe za pomjeranjem termina, javi nam se na vrijeme na ' + SALON_PHONE + '.</p>'
    + '</div></div>';
}

function buildClientRescheduledEmailHtml_(r, oldDatum, oldSatnica, gcalLink) {
  return '<div style="background:#FAF7F2;padding:24px;font-family:Arial,sans-serif;color:#1F1D1B;">'
    + '<div style="max-width:540px;margin:0 auto;background:#FFFDF9;border:1px solid #C59B76;border-radius:20px;padding:28px;">'
    + '<p style="margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#C59B76;font-weight:700;">NOVI TERMIN</p>'
    + '<h2 style="margin:10px 0 12px;font-size:23px;">Termin je pomjeren — ' + SALON_NAME + '</h2>'
    + '<p style="font-size:14px;line-height:1.6;color:#5A5047;">Draga ' + escapeHtml_(r.ime.split(' ')[0]) + ', tvoj termin (ranije ' + escapeHtml_(oldDatum) + ' u ' + escapeHtml_(oldSatnica) + ') je pomjeren na novo vrijeme:</p>'
    + '<div style="margin:18px 0;padding:16px;background:#EFE6DD;border-radius:14px;font-size:14px;line-height:1.7;">'
    + '<strong>Tretman:</strong> ' + escapeHtml_(r.usluge) + '<br>'
    + '<strong>Novi datum:</strong> ' + escapeHtml_(r.datum) + '<br>'
    + '<strong>Nova satnica:</strong> ' + escapeHtml_(r.satnica) + '<br>'
    + '<strong>Adresa:</strong> ' + SALON_ADDRESS
    + '</div>'
    + '<div style="text-align:center;margin:22px 0;">'
    + '<a href="' + gcalLink + '" style="display:inline-block;padding:13px 24px;background:#1F1D1B;color:#FAF7F2;text-decoration:none;border-radius:999px;font-size:13px;font-weight:600;">Sačuvaj novi termin u Kalendaru</a>'
    + '</div>'
    + '<p style="font-size:12px;color:#7D7064;text-align:center;">Za sva pitanja javi nam se na ' + SALON_PHONE + '.</p>'
    + '</div></div>';
}

function buildClientRejectedEmailHtml_(r) {
  return '<div style="background:#FAF7F2;padding:24px;font-family:Arial,sans-serif;color:#1F1D1B;">'
    + '<div style="max-width:540px;margin:0 auto;background:#FFFDF9;border:1px solid #E3D4C3;border-radius:20px;padding:28px;">'
    + '<p style="margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#C59B76;">' + SALON_NAME + '</p>'
    + '<h2 style="margin:10px 0 12px;font-size:22px;">Zdravo ' + escapeHtml_(r.ime.split(' ')[0]) + ',</h2>'
    + '<p style="font-size:14px;line-height:1.6;color:#5A5047;">Nažalost, traženi termin <strong>' + escapeHtml_(r.datum) + ' u ' + escapeHtml_(r.satnica) + '</strong> trenutno nije slobodan.</p>'
    + '<p style="font-size:14px;line-height:1.6;color:#5A5047;">Slobodno izaberi drugi slobodan termin na našem sajtu ili nam se javi na WhatsApp da zajedno pronađemo idealno vrijeme:</p>'
    + '<div style="text-align:center;margin:20px 0;">'
    + '<a href="https://wa.me/' + SALON_WHATSAPP + '" style="display:inline-block;padding:12px 24px;background:#1F1D1B;color:#FAF7F2;text-decoration:none;border-radius:999px;font-size:13px;font-weight:600;">Javi se na WhatsApp (' + SALON_PHONE + ')</a>'
    + '</div>'
    + '</div></div>';
}

/**
 * Jednokratna funkcija za odobravanje pristupa Google Kalendaru iz editora
 */
function odobriKalendar() {
  Logger.log('Kalendar odobren: ' + CalendarApp.getDefaultCalendar().getName());
}
