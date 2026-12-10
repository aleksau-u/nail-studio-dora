import type { BookingRequest } from '../types/salon';
import { SALON_CONFIG } from '../data/salonData';

const STORAGE_KEY = 'nail_studio_dora_bookings_v5';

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

export function buildWhatsAppBookingUrl(message: string): string {
  return `https://wa.me/${SALON_CONFIG.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

function getNextWorkingDayIso(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  if (d.getDay() === 0) {
    d.setDate(d.getDate() + 1);
  }
  return toIsoDate(d.getFullYear(), d.getMonth(), d.getDate());
}

function createInitialDemoBookings(): BookingRequest[] {
  return [
    {
      id: 'demo-1',
      referenceCode: 'DORA-2041',
      serviceIds: ['trajni-lak'],
      serviceNames: ['Trajni lak'],
      totalDurationMinutes: 60,
      totalPriceKm: 35,
      date: getNextWorkingDayIso(2),
      time: '12:00',
      clientName: 'Milica Kovačević',
      phone: '+387 65 412 890',
      email: 'milica.kovacevic@gmail.com',
      note: 'Mliječna baza i tanki bijeli frenč ako je moguće.',
      status: 'pending',
      createdAt: new Date(Date.now() - 1000 * 60 * 48).toISOString(),
    },
    {
      id: 'demo-2',
      referenceCode: 'DORA-1988',
      serviceIds: ['korekcije'],
      serviceNames: ['Korekcije'],
      totalDurationMinutes: 75,
      totalPriceKm: 40,
      date: getNextWorkingDayIso(4),
      time: '15:30',
      clientName: 'Anja Petrović',
      phone: '+387 66 780 321',
      email: 'anja.petrovic@gmail.com',
      note: 'Badem oblik, topla bež nijansa.',
      status: 'confirmed',
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    },
  ];
}

export function loadBookings(): BookingRequest[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createInitialDemoBookings();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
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
