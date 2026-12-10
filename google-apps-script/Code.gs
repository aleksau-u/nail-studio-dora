/**
 * NAIL STUDIO DORA — Google Apps Script Backend
 * ==============================================
 * Funkcionalnosti:
 * 1. doPost(e): Prima zahtjev za termin sa sajta, čuva ga privremeno,
 *    šalje Teodori HTML mejl sa slikom inspiracije u prilogu i 1-click dugmadima
 *    "POTVRDI TERMIN I ZAKLJUČAJ" / "ODBIJ", i šalje klijentkinji potvrdu prijema.
 * 2. doGet(e):
 *    - ?action=busy&date=YYYY-MM-DD  -> Vraća JSON sa zauzetim terminima iz Google Kalendara za taj dan.
 *    - ?action=confirm&id=...&token=... -> Automatski upisuje termin u Google Kalendar (zaključava ga)
 *                                          i šalje klijentkinji email sa potvrdom termina.
 *    - ?action=reject&id=...&token=...  -> Odbija zahtjev i šalje klijentkinji ljubazan email.
 *
 * UPUTSTVO ZA OBJAVLJIVANJE:
 * 1. Zalijepite ovaj kod u Google Apps Script (Code.gs) i sačuvajte (Ctrl+S).
 * 2. Kliknite: Deploy -> Manage deployments -> ikonica olovke (Edit)
 *    -> Version: "New version" -> Deploy (tako URL ostaje ISTI!).
 * 3. Provjerite da je Execute as: "Me" i Who has access: "Anyone".
 * 4. Pri prvom pokretanju odobrite dozvole za Gmail i Google Calendar.
 */

var SALON_EMAIL = 'nailstudiodora.tb@gmail.com';
var SALON_NAME = 'Nail Studio Dora';
var OWNER_NAME = 'Teodora';
var SALON_ADDRESS = 'Dobrovoljačka 6, Trebinje';
var SALON_PHONE = '+387 66 257 621';
var SALON_WHATSAPP = '38766257621';
var TIMEZONE = 'Europe/Sarajevo';
var ADMIN_PIN = '1234';

/**
 * Prima POST zahtjev sa sajta (novi zahtjev za termin)
 */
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

    // Sačuvaj zahtjev bez slike u ScriptProperties (slika ide direktno kao prilog u mejlu)
    var props = PropertiesService.getScriptProperties();
    props.setProperty(bookingId, JSON.stringify(record));
    cleanupOldProperties_(props);

    var scriptUrl = ScriptApp.getService().getUrl();
    var confirmUrl = scriptUrl + '?action=confirm&id=' + encodeURIComponent(bookingId) + '&token=' + encodeURIComponent(token);
    var rejectUrl = scriptUrl + '?action=reject&id=' + encodeURIComponent(bookingId) + '&token=' + encodeURIComponent(token);

    // Pripremi prilog ako je klijentkinja dodala sliku inspiracije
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

    // 1. Pošalji mejl Teodori sa dugmadima POTVRDI / ODBIJ
    var ownerHtml = buildOwnerEmailHtml_(record, confirmUrl, rejectUrl, attachments.length > 0);
    MailApp.sendEmail({
      to: SALON_EMAIL,
      subject: 'Novi zahtjev za termin: ' + record.ime + ' (' + record.datum + ' u ' + record.satnica + ')',
      htmlBody: ownerHtml,
      attachments: attachments,
      name: SALON_NAME
    });

    // 2. Pošalji mejl klijentkinji da je zahtjev primljen (čeka potvrdu)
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

/**
 * GET zahtjevi:
 * - ?action=busy&date=YYYY-MM-DD       -> Zauzeti termini iz Google Kalendara
 * - ?action=confirm&id=...&token=...   -> Potvrda + zaključavanje u Google Kalendaru + email klijentkinji
 * - ?action=reject&id=...&token=...    -> Odbijanje + email klijentkinji
 */
function doGet(e) {
  var params = (e && e.parameter) ? e.parameter : {};
  var action = params.action || '';

  if (action === 'busy') {
    return handleGetBusy_(params.date || '');
  }

  if (action === 'list') {
    return handleListBookings_(params.pin || '');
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

  if (action === 'block') {
    return handleBlockCalendar_(params);
  }

  if (action === 'events') {
    return handleListCalendarEvents_(params.pin || '');
  }

  if (action === 'deleteEvent') {
    return handleDeleteCalendarEvent_(params.eventId || '', params.pin || '');
  }

  return jsonResponse_({ status: 'ok', service: SALON_NAME });
}

/**
 * Čita zauzete događaje iz Teodorinog Google Kalendara za traženi dan (YYYY-MM-DD)
 */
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

/**
 * Vraća sve sačuvane zahtjeve za Admin panel unutar aplikacije
 */
function handleListBookings_(pin) {
  if (String(pin) !== ADMIN_PIN) {
    return jsonResponse_({ status: 'error', message: 'Neispravan PIN.' });
  }

  try {
    var props = PropertiesService.getScriptProperties();
    var all = props.getProperties();
    var items = [];

    var keys = Object.keys(all);
    for (var i = 0; i < keys.length; i++) {
      if (keys[i].indexOf('req_') !== 0) continue;
      try {
        var parsed = JSON.parse(all[keys[i]]);
        items.push(parsed);
      } catch (ignore) {}
    }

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

/**
 * Potvrđuje zahtjev, upisuje događaj u Google Kalendar (čime se satnica zaključava na sajtu)
 * i šalje automatski potvrdni email klijentkinji.
 */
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

  // Izračunaj tačan početak i kraj termina
  var startEnd = parseStartEnd_(record);
  var calendar = CalendarApp.getDefaultCalendar();

  // Kreiraj događaj u Google Kalendaru (automatski zaključava termin na sajtu!)
  var eventTitle = '💅 ' + record.ime + ' — ' + record.usluge;
  var eventDesc = [
    'Šifra zahtjeva: #' + record.sifra,
    'Klijent: ' + record.ime,
    'Telefon: ' + record.telefon,
    'Email: ' + record.email,
    'Usluge: ' + record.usluge,
    'Cijena: ' + record.cijena,
    record.napomena ? 'Napomena: ' + record.napomena : ''
  ].filter(Boolean).join('\n');

  var createdEvent = calendar.createEvent(eventTitle, startEnd.start, startEnd.end, {
    location: SALON_ADDRESS,
    description: eventDesc
  });

  // Ažuriraj status i sačuvaj ID događaja radi eventualnog brisanja
  record.status = 'confirmed';
  record.calendarEventId = createdEvent.getId();
  props.setProperty(bookingId, JSON.stringify(record));

  // Automatski pošalji klijentkinji email sa potvrdom termina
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

/**
 * Odbija zahtjev i automatski šalje klijentkinji ljubazan email
 */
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

/**
 * Briše zahtjev iz arhive (i uklanja događaj iz Google Kalendara ako je bio potvrđen)
 */
function handleDeleteBooking_(bookingId, token, pin) {
  if (String(pin) !== ADMIN_PIN) {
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

/**
 * Vraća sve buduće događaje iz Google Kalendara (narednih 60 dana) za tab "Raspored"
 */
function handleListCalendarEvents_(pin) {
  if (String(pin) !== ADMIN_PIN) {
    return jsonResponse_({ status: 'error', message: 'Neispravan PIN.' });
  }

  try {
    var now = new Date();
    var start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    var end = new Date(start.getTime() + 60 * 24 * 60 * 60 * 1000);

    var calendar = CalendarApp.getDefaultCalendar();
    var events = calendar.getEvents(start, end);
    var list = [];

    for (var i = 0; i < events.length; i++) {
      var ev = events[i];
      var isAllDay = ev.isAllDayEvent();
      var startTime = isAllDay ? ev.getAllDayStartDate() : ev.getStartTime();
      var endTime = isAllDay ? ev.getAllDayEndDate() : ev.getEndTime();
      var desc = ev.getDescription() || '';

      list.push({
        id: ev.getId(),
        title: ev.getTitle() || 'Zauzeto',
        date: Utilities.formatDate(startTime, TIMEZONE, 'yyyy-MM-dd'),
        start: isAllDay ? '' : Utilities.formatDate(startTime, TIMEZONE, 'HH:mm'),
        end: isAllDay ? '' : Utilities.formatDate(endTime, TIMEZONE, 'HH:mm'),
        allDay: isAllDay,
        description: desc,
        isSalonBooking: desc.indexOf('Šifra zahtjeva:') !== -1
      });
    }

    return jsonResponse_({ status: 'ok', events: list });
  } catch (err) {
    Logger.log('handleListCalendarEvents_ greška: ' + err);
    return jsonResponse_({ status: 'error', events: [], message: String(err) });
  }
}

/**
 * Briše konkretan događaj iz Google Kalendara (oslobađa termin na sajtu)
 * i uklanja povezani zahtjev iz evidencije ako postoji.
 */
function handleDeleteCalendarEvent_(eventId, pin) {
  if (String(pin) !== ADMIN_PIN) {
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

    // Uskladi i sačuvane zahtjeve u ScriptProperties da ne ostanu kao "Potvrđeno"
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

/**
 * Briše događaj iz Google Kalendara za dati zahtjev (preko ID-a ili fallback pretragom po šifri/terminu)
 */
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

    // Fallback za starije potvrđene termine bez sačuvanog calendarEventId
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

/**
 * Ručno zaključava satnicu ili cijeli dan u Google Kalendaru direktno iz Admin panela
 */
function handleBlockCalendar_(params) {
  if (String(params.pin || '') !== ADMIN_PIN) {
    return jsonResponse_({ status: 'error', message: 'Neispravan PIN.' });
  }

  var isoDate = String(params.date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return jsonResponse_({ status: 'error', message: 'Neispravan datum.' });
  }

  var parts = isoDate.split('-').map(Number);
  var title = String(params.title || 'Zauzeto (ručni unos)').trim();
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

  calendar.createEvent('💅 ' + title, startDt, endDt, { location: SALON_ADDRESS });
  return jsonResponse_({ status: 'ok', blocked: 'slot', date: isoDate });
}

/* ==================== POMOĆNE FUNKCIJE ==================== */

function parseStartEnd_(record) {
  // Pokušaj prvo iz gcalDates (YYYYMMDDTHHMMSS/YYYYMMDDTHHMMSS)
  if (record.gcalDates && record.gcalDates.indexOf('/') !== -1) {
    var pair = record.gcalDates.split('/');
    var s = parseCompactIso_(pair[0]);
    var e = parseCompactIso_(pair[1]);
    if (s && e) return { start: s, end: e };
  }

  // Fallback preko isoDatum (YYYY-MM-DD) ili datum (DD.MM.YYYY.) + satnica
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
    var keys = Object.keys(all);
    if (keys.length <= 80) return;
    var cutoff = Date.now() - 1000 * 60 * 60 * 24 * 30; // 30 dana
    for (var i = 0; i < keys.length; i++) {
      if (keys[i].indexOf('req_') !== 0) continue;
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
