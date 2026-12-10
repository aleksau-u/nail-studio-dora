import type {
  BookingRequest,
  BookingStatus,
  CalendarEventItem,
  ClientProfile,
  StudioSettings,
} from '../types/salon';
import { SALON_CONFIG, TIME_SLOTS } from '../data/salonData';

const STORAGE_KEY = 'nail_studio_dora_bookings_v6';

const MONTHS_BS = [
  'januar',
  'februar',
  'mart',
  'april',
  'maj',
  'jun',
  'jul',
  'avgust',
  'septembar',
  'oktobar',
  'novembar',
  'decembar',
];

const MONTHS_GENITIVE_BS = [
  'januara',
  'februara',
  'marta',
  'aprila',
  'maja',
  'juna',
  'jula',
  'avgusta',
  'septembra',
  'oktobra',
  'novembra',
  'decembra',
];

const WEEKDAYS_FULL_BS = [
  'Nedjelja',
  'Ponedjeljak',
  'Utorak',
  'Srijeda',
  'Četvrtak',
  'Petak',
  'Subota',
];

export const WEEKDAYS_SHORT_MON_FIRST = [
  'Pon',
  'Uto',
  'Sri',
  'Čet',
  'Pet',
  'Sub',
  'Ned',
];

export function formatMonthYear(year: number, monthIndex: number): string {
  const m = MONTHS_BS[monthIndex] ?? '';
  return `${m.charAt(0).toUpperCase()}${m.slice(1)} ${year}`;
}

export function toIsoDate(year: number, monthIndex: number, day: number): string {
  const mm = String(monthIndex + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function getTodayIso(): string {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

export interface CalendarGridCell {
  iso: string;
  day: number;
  dayOfWeek: number; // 0=Sun ... 6=Sat
}

export function getCalendarGrid(
  year: number,
  monthIndex: number
): (CalendarGridCell | null)[] {
  const firstDay = new Date(year, monthIndex, 1);
  const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: (CalendarGridCell | null)[] = [];

  for (let i = 0; i < startOffset; i += 1) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const d = new Date(year, monthIndex, day);
    cells.push({
      iso: toIsoDate(year, monthIndex, day),
      day,
      dayOfWeek: d.getDay(),
    });
  }
  return cells;
}

export function formatDateReadable(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const [year, month, day] = parts;
  const dateObj = new Date(year, month - 1, day);
  const weekday = WEEKDAYS_FULL_BS[dateObj.getDay()] ?? '';
  const monthName = MONTHS_GENITIVE_BS[month - 1] ?? '';
  return `${weekday}, ${day}. ${monthName} ${year}.`;
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const rem = minutes % 60;
  const hourWord = h === 1 ? 'sat' : h >= 2 && h <= 4 ? 'sata' : 'sati';
  return rem === 0 ? `${h} ${hourWord}` : `${h} ${hourWord} ${rem} min`;
}

export function generateReferenceCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `DORA-${num}`;
}

export function buildBookingMessage(booking: BookingRequest): string {
  const lines = [
    `Zdravo ${SALON_CONFIG.ownerName}! Šaljem zahtjev za termin u ${SALON_CONFIG.studioName} (#${booking.referenceCode}):`,
    '',
    `• Tretman: ${booking.serviceNames.join(', ')}`,
    `• Datum: ${formatDateReadable(booking.date)}`,
    `• Željena satnica: ${booking.time}`,
    `• Okvirno trajanje: ${formatDuration(booking.totalDurationMinutes)}`,
    `• Cijena: ${booking.totalPriceKm} KM`,
    '',
    `• Ime i prezime: ${booking.clientName}`,
    `• Telefon: ${booking.phone}`,
    ...(booking.email.trim() ? [`• Email: ${booking.email.trim()}`] : []),
  ];

  if (booking.note.trim()) {
    lines.push(`• Napomena: ${booking.note.trim()}`);
  }

  if (booking.inspirationImage) {
    lines.push(
      '• Slika inspiracije: Priložena (šaljem fotografiju željenog dizajna odmah u poruci)'
    );
  }

  lines.push('', 'Čekam vašu potvrdu termina. Hvala!');
  return lines.join('\n');
}

export function formatDateNumeric(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const [year, month, day] = parts;
  return `${String(day).padStart(2, '0')}.${String(month).padStart(2, '0')}.${year}.`;
}

export function buildGoogleCalendarDates(
  isoDate: string,
  time: string,
  durationMinutes: number
): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const [hours, minutes] = time.split(':').map(Number);
  if (
    [year, month, day, hours, minutes].some((n) => Number.isNaN(n))
  ) {
    return '';
  }

  const start = new Date(year, month - 1, day, hours, minutes, 0);
  const end = new Date(
    start.getTime() + Math.max(durationMinutes, 15) * 60 * 1000
  );

  const fmt = (d: Date) => {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return `${yyyy}${mm}${dd}T${hh}${min}${ss}`;
  };

  return `${fmt(start)}/${fmt(end)}`;
}

export function buildGoogleCalendarUrl(booking: BookingRequest): string {
  const dates = buildGoogleCalendarDates(
    booking.date,
    booking.time,
    booking.totalDurationMinutes
  );

  const detailsLines = [
    `Zahtjev: #${booking.referenceCode}`,
    `Klijent: ${booking.clientName}`,
    `Telefon: ${booking.phone}`,
    ...(booking.email.trim() ? [`Email: ${booking.email.trim()}`] : []),
    `Usluge: ${booking.serviceNames.join(', ')}`,
    `Trajanje: ${formatDuration(booking.totalDurationMinutes)}`,
    `Cijena: ${booking.totalPriceKm} KM`,
    ...(booking.note.trim() ? [`Napomena: ${booking.note.trim()}`] : []),
  ];

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${booking.clientName} — ${booking.serviceNames.join(', ')} (${SALON_CONFIG.studioName})`,
    dates,
    location: SALON_CONFIG.address,
    details: detailsLines.join('\n'),
    ctz: 'Europe/Sarajevo',
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export interface BusyInterval {
  start: string; // HH:mm
  end: string; // HH:mm
  allDay?: boolean;
}

const busyCache = new Map<string, { ts: number; intervals: BusyInterval[] }>();
const BUSY_CACHE_TTL_MS = 60 * 1000;

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return -1;
  return h * 60 + m;
}

export function formatEndTime(startTime: string, durationMinutes: number): string {
  const startMin = timeToMinutes(startTime);
  if (startMin < 0) return '';
  const endMin = startMin + durationMinutes;
  const hh = String(Math.floor(endMin / 60) % 24).padStart(2, '0');
  const mm = String(endMin % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function isSlotOverlappingBusy(
  slotStart: string,
  durationMinutes: number,
  busyIntervals: BusyInterval[]
): boolean {
  const s = timeToMinutes(slotStart);
  if (s < 0) return false;
  const e = s + Math.max(durationMinutes, 30);

  return busyIntervals.some((b) => {
    if (b.allDay) return true;
    const bs = timeToMinutes(b.start);
    const be = timeToMinutes(b.end);
    if (bs < 0 || be < 0) return false;
    return s < be && e > bs;
  });
}

export async function fetchBusyIntervalsForDate(
  isoDate: string
): Promise<BusyInterval[]> {
  if (!SALON_CONFIG.webhookUrl || !isoDate) return [];

  const cached = busyCache.get(isoDate);
  if (cached && Date.now() - cached.ts < BUSY_CACHE_TTL_MS) {
    return cached.intervals;
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 6500);

  try {
    const url = `${SALON_CONFIG.webhookUrl}?action=busy&date=${encodeURIComponent(isoDate)}`;
    const res = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      status?: string;
      busy?: BusyInterval[];
    };
    const intervals = Array.isArray(data.busy) ? data.busy : [];
    busyCache.set(isoDate, { ts: Date.now(), intervals });
    return intervals;
  } catch {
    return [];
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export async function sendBookingToWebhook(
  booking: BookingRequest
): Promise<void> {
  if (!SALON_CONFIG.webhookUrl) return;

  const payload = {
    sifra: booking.referenceCode,
    ime: booking.clientName,
    telefon: booking.phone,
    email: booking.email.trim(),
    usluge: booking.serviceNames.join(', '),
    cijena: `${booking.totalPriceKm} KM`,
    datum: formatDateNumeric(booking.date),
    isoDatum: booking.date,
    satnica: booking.time,
    trajanjeMin: booking.totalDurationMinutes,
    napomena: booking.note.trim(),
    slikaBase64: booking.inspirationImage ?? '',
    gcalDates: buildGoogleCalendarDates(
      booking.date,
      booking.time,
      booking.totalDurationMinutes
    ),
  };

  // Invalidate busy cache for that date so re-checking reflects updates promptly
  busyCache.delete(booking.date);

  console.log('Webhook poslat:', payload);

  try {
    await fetch(SALON_CONFIG.webhookUrl, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    console.error('Webhook greška:', err);
  }
}

export interface RemoteBookingRecord {
  id: string;
  token: string;
  status: BookingStatus;
  sifra: string;
  ime: string;
  telefon: string;
  email: string;
  usluge: string;
  cijena: string;
  datum: string;
  isoDatum?: string;
  satnica: string;
  trajanjeMin?: number;
  napomena?: string;
  source?: 'web' | 'manual';
  createdAt?: string;
}

function parseDisplayDateToIso(datum: string): string {
  const m = String(datum || '').match(/(\d{2})\.(\d{2})\.(\d{4})/);
  if (!m) return getTodayIso();
  return `${m[3]}-${m[2]}-${m[1]}`;
}

export async function fetchRemoteBookings(
  pin: string
): Promise<BookingRequest[] | null> {
  if (!SALON_CONFIG.webhookUrl) return null;
  try {
    const url = `${SALON_CONFIG.webhookUrl}?action=list&pin=${encodeURIComponent(pin)}`;
    const res = await fetch(url, { method: 'GET' });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      status?: string;
      bookings?: RemoteBookingRecord[];
    };
    if (data.status !== 'ok' || !Array.isArray(data.bookings)) return null;

    return data.bookings.map((r) => {
      const priceMatch = String(r.cijena || '').match(/\d+/);
      const priceKm = priceMatch ? Number(priceMatch[0]) : 0;
      const serviceNames = String(r.usluge || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      return {
        id: r.id,
        token: r.token,
        referenceCode: r.sifra || 'DORA',
        serviceIds: [],
        serviceNames: serviceNames.length > 0 ? serviceNames : ['Tretman'],
        totalDurationMinutes: Number(r.trajanjeMin || 60),
        totalPriceKm: priceKm,
        date:
          r.isoDatum && /^\d{4}-\d{2}-\d{2}$/.test(r.isoDatum)
            ? r.isoDatum
            : parseDisplayDateToIso(r.datum),
        time: r.satnica || '10:00',
        clientName: r.ime || 'Klijentkinja',
        phone: r.telefon || '',
        email: r.email || '',
        note: r.napomena || '',
        status: r.status || 'pending',
        createdAt: r.createdAt || new Date().toISOString(),
        fromServer: true,
        source: r.source === 'manual' ? 'manual' : 'web',
      };
    });
  } catch {
    return null;
  }
}

export async function updateRemoteBookingStatus(
  id: string,
  token: string,
  action: 'confirm' | 'reject'
): Promise<{ ok: boolean; message?: string }> {
  if (!SALON_CONFIG.webhookUrl || !token) return { ok: false };
  try {
    const url = `${SALON_CONFIG.webhookUrl}?action=${action}&id=${encodeURIComponent(id)}&token=${encodeURIComponent(token)}&format=json`;
    const res = await fetch(url, { method: 'GET' });
    const data = (await res.json()) as { status?: string; message?: string };
    busyCache.clear();
    return { ok: data.status === 'ok', message: data.message };
  } catch {
    return { ok: false, message: 'Greška u komunikaciji sa serverom.' };
  }
}

export async function deleteRemoteBooking(
  id: string,
  token: string | undefined,
  pin: string
): Promise<boolean> {
  if (!SALON_CONFIG.webhookUrl) return false;
  try {
    const url = `${SALON_CONFIG.webhookUrl}?action=delete&id=${encodeURIComponent(id)}&token=${encodeURIComponent(token || '')}&pin=${encodeURIComponent(pin)}`;
    const res = await fetch(url, { method: 'GET' });
    const data = (await res.json()) as { status?: string };
    busyCache.clear();
    return data.status === 'ok';
  } catch {
    return false;
  }
}

export const DEFAULT_STUDIO_SETTINGS: StudioSettings = {
  workingDays: [1, 2, 3, 4, 5, 6],
  timeSlots: [...TIME_SLOTS],
};

export function normalizePhoneForWhatsApp(raw: string): string {
  let digits = String(raw || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0') && digits.length >= 8 && digits.length <= 10) {
    digits = `387${digits.slice(1)}`;
  }
  return digits;
}

export async function fetchStudioConfig(): Promise<StudioSettings> {
  if (!SALON_CONFIG.webhookUrl) return DEFAULT_STUDIO_SETTINGS;
  try {
    const res = await fetch(`${SALON_CONFIG.webhookUrl}?action=config`, {
      method: 'GET',
    });
    if (!res.ok) return DEFAULT_STUDIO_SETTINGS;
    const data = (await res.json()) as {
      status?: string;
      workingDays?: number[];
      timeSlots?: string[];
    };
    if (
      data.status === 'ok' &&
      Array.isArray(data.workingDays) &&
      data.workingDays.length > 0 &&
      Array.isArray(data.timeSlots) &&
      data.timeSlots.length > 0
    ) {
      return {
        workingDays: data.workingDays.map(Number),
        timeSlots: data.timeSlots.map(String),
      };
    }
    return DEFAULT_STUDIO_SETTINGS;
  } catch {
    return DEFAULT_STUDIO_SETTINGS;
  }
}

export async function verifyRemotePin(
  pin: string
): Promise<{ ok: boolean; offlineFallback?: boolean }> {
  const clean = pin.trim();
  if (!clean) return { ok: false };
  if (!SALON_CONFIG.webhookUrl) {
    return { ok: clean === SALON_CONFIG.adminPin, offlineFallback: true };
  }
  try {
    const res = await fetch(
      `${SALON_CONFIG.webhookUrl}?action=verifyPin&pin=${encodeURIComponent(clean)}`,
      { method: 'GET' }
    );
    if (!res.ok) {
      return { ok: clean === SALON_CONFIG.adminPin, offlineFallback: true };
    }
    const data = (await res.json()) as { status?: string; valid?: boolean };
    // Older script versions without action=verifyPin return { status: 'ok', service: ... } without `valid`
    if (typeof data.valid === 'boolean') {
      return { ok: data.valid };
    }
    return { ok: clean === SALON_CONFIG.adminPin, offlineFallback: true };
  } catch {
    return { ok: clean === SALON_CONFIG.adminPin, offlineFallback: true };
  }
}

export async function fetchCalendarEvents(
  pin: string
): Promise<CalendarEventItem[] | null> {
  if (!SALON_CONFIG.webhookUrl) return null;
  try {
    const url = `${SALON_CONFIG.webhookUrl}?action=events&pin=${encodeURIComponent(pin)}`;
    const res = await fetch(url, { method: 'GET' });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      status?: string;
      events?: CalendarEventItem[];
    };
    if (data.status !== 'ok' || !Array.isArray(data.events)) return null;
    return data.events;
  } catch {
    return null;
  }
}

export async function deleteCalendarEvent(
  eventId: string,
  pin: string
): Promise<boolean> {
  if (!SALON_CONFIG.webhookUrl || !eventId) return false;
  try {
    const url = `${SALON_CONFIG.webhookUrl}?action=deleteEvent&eventId=${encodeURIComponent(eventId)}&pin=${encodeURIComponent(pin)}`;
    const res = await fetch(url, { method: 'GET' });
    const data = (await res.json()) as { status?: string };
    busyCache.clear();
    return data.status === 'ok';
  } catch {
    return false;
  }
}

export async function createManualBooking(params: {
  pin: string;
  name: string;
  phone: string;
  email?: string;
  services: string;
  priceKm: number;
  durationMin: number;
  date: string;
  time: string;
  note?: string;
  sendEmail?: boolean;
}): Promise<{ ok: boolean; message?: string }> {
  if (!SALON_CONFIG.webhookUrl) return { ok: false };
  try {
    const qs = new URLSearchParams({
      action: 'createBooking',
      pin: params.pin,
      name: params.name,
      phone: params.phone,
      email: params.email || '',
      services: params.services,
      priceKm: String(params.priceKm),
      durationMin: String(params.durationMin),
      date: params.date,
      time: params.time,
      note: params.note || '',
      sendEmail: params.sendEmail ? '1' : '0',
    });
    const res = await fetch(`${SALON_CONFIG.webhookUrl}?${qs.toString()}`, {
      method: 'GET',
    });
    const data = (await res.json()) as { status?: string; message?: string };
    busyCache.delete(params.date);
    return { ok: data.status === 'ok', message: data.message };
  } catch {
    return { ok: false, message: 'Greška u komunikaciji sa serverom.' };
  }
}

export async function rescheduleAppointment(params: {
  pin: string;
  bookingId?: string;
  eventId?: string;
  newDate: string;
  newTime: string;
  notify?: boolean;
}): Promise<{ ok: boolean; message?: string }> {
  if (!SALON_CONFIG.webhookUrl) return { ok: false };
  try {
    const qs = new URLSearchParams({
      action: 'reschedule',
      pin: params.pin,
      bookingId: params.bookingId || '',
      eventId: params.eventId || '',
      newDate: params.newDate,
      newTime: params.newTime,
      notify: params.notify ? '1' : '0',
    });
    const res = await fetch(`${SALON_CONFIG.webhookUrl}?${qs.toString()}`, {
      method: 'GET',
    });
    const data = (await res.json()) as { status?: string; message?: string };
    busyCache.clear();
    return { ok: data.status === 'ok', message: data.message };
  } catch {
    return { ok: false, message: 'Greška pri pomjeranju termina.' };
  }
}

export async function fetchClients(pin: string): Promise<ClientProfile[] | null> {
  if (!SALON_CONFIG.webhookUrl) return null;
  try {
    const url = `${SALON_CONFIG.webhookUrl}?action=clients&pin=${encodeURIComponent(pin)}`;
    const res = await fetch(url, { method: 'GET' });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      status?: string;
      clients?: ClientProfile[];
    };
    if (data.status !== 'ok' || !Array.isArray(data.clients)) return null;
    return data.clients;
  } catch {
    return null;
  }
}

export async function saveClientNote(
  pin: string,
  key: string,
  note: string
): Promise<boolean> {
  if (!SALON_CONFIG.webhookUrl) return false;
  try {
    const qs = new URLSearchParams({
      action: 'saveClientNote',
      pin,
      key,
      note,
    });
    const res = await fetch(`${SALON_CONFIG.webhookUrl}?${qs.toString()}`, {
      method: 'GET',
    });
    const data = (await res.json()) as { status?: string };
    return data.status === 'ok';
  } catch {
    return false;
  }
}

export async function saveStudioSettings(params: {
  pin: string;
  workingDays: number[];
  timeSlots: string[];
  newPin?: string;
}): Promise<{ ok: boolean; pinChanged?: boolean; message?: string }> {
  if (!SALON_CONFIG.webhookUrl) return { ok: false };
  try {
    const qs = new URLSearchParams({
      action: 'saveSettings',
      pin: params.pin,
      workingDays: params.workingDays.join(','),
      timeSlots: params.timeSlots.join(','),
      newPin: params.newPin || '',
    });
    const res = await fetch(`${SALON_CONFIG.webhookUrl}?${qs.toString()}`, {
      method: 'GET',
    });
    const data = (await res.json()) as {
      status?: string;
      pinChanged?: boolean;
      message?: string;
    };
    return {
      ok: data.status === 'ok',
      pinChanged: Boolean(data.pinChanged),
      message: data.message,
    };
  } catch {
    return { ok: false, message: 'Greška pri čuvanju podešavanja.' };
  }
}

export async function blockRemoteCalendar(params: {
  pin: string;
  date: string;
  allDay: boolean;
  start?: string;
  end?: string;
  title?: string;
}): Promise<boolean> {
  if (!SALON_CONFIG.webhookUrl) return false;
  try {
    const qs = new URLSearchParams({
      action: 'block',
      pin: params.pin,
      date: params.date,
      allDay: params.allDay ? '1' : '0',
      start: params.start || '09:00',
      end: params.end || '10:30',
      title: params.title || 'Zauzeto',
    });
    const res = await fetch(`${SALON_CONFIG.webhookUrl}?${qs.toString()}`, {
      method: 'GET',
    });
    const data = (await res.json()) as { status?: string };
    busyCache.delete(params.date);
    return data.status === 'ok';
  } catch {
    return false;
  }
}

export function buildWhatsAppBookingUrl(message: string): string {
  return `https://wa.me/${SALON_CONFIG.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export function loadBookings(): BookingRequest[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BookingRequest[]) : [];
  } catch {
    return [];
  }
}

export function saveBookings(bookings: BookingRequest[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
  } catch {
    // If quota is tight with many older images, try pruning inspiration images on oldest rejected entries
    try {
      const trimmed = bookings.map((b, idx) =>
        idx > 10 ? { ...b, inspirationImage: undefined } : b
      );
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore storage errors in restricted environments
    }
  }
}
