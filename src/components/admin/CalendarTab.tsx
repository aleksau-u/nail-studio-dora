import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar,
  CalendarClock,
  CalendarOff,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  MessageCircle,
  Phone,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { SALON_CONFIG, SERVICES } from '../../data/salonData';
import type { CalendarEventItem, StudioSettings } from '../../types/salon';
import {
  formatDateReadable,
  formatDuration,
  formatMonthYear,
  getCalendarGrid,
  getTodayIso,
  isSlotOverlappingBusy,
  normalizePhoneForWhatsApp,
} from '../../utils/bookings';

const WEEKDAYS_SHORT = ['Pon', 'Uto', 'Sri', 'Čet', 'Pet', 'Sub', 'Ned'];

const ALL_TIME_OPTIONS = [
  '08:00',
  '08:30',
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
  '13:00',
  '13:30',
  '14:00',
  '14:30',
  '15:00',
  '15:30',
  '16:00',
  '16:30',
  '17:00',
  '17:30',
  '18:00',
  '18:30',
  '19:00',
  '19:30',
  '20:00',
  '20:30',
  '21:00',
] as const;

function addMinutesToTime(hhmm: string, minutes: number): string {
  const [h, m] = hhmm.split(':').map(Number);
  const total = Math.min((h || 0) * 60 + (m || 0) + minutes, 21 * 60);
  const rounded = Math.ceil(total / 30) * 30;
  const clamped = Math.min(rounded, 21 * 60);
  return `${String(Math.floor(clamped / 60)).padStart(2, '0')}:${String(clamped % 60).padStart(2, '0')}`;
}

export interface PrefillNewBooking {
  name?: string;
  phone?: string;
  email?: string;
  date?: string;
  time?: string;
  nonce: number;
}

interface CalendarTabProps {
  calendarEvents: CalendarEventItem[] | null;
  studioSettings: StudioSettings;
  isLoading: boolean;
  busyEventId: string | null;
  prefillNewBooking: PrefillNewBooking | null;
  onCreateManualBooking: (params: {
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
  }) => Promise<boolean>;
  onBlockCalendar: (params: {
    date: string;
    allDay: boolean;
    start?: string;
    end?: string;
    title?: string;
  }) => Promise<boolean>;
  onRequestDeleteEvent: (ev: CalendarEventItem) => void;
  onRequestRescheduleEvent: (ev: CalendarEventItem) => void;
}

export function CalendarTab({
  calendarEvents,
  studioSettings,
  isLoading,
  busyEventId,
  prefillNewBooking,
  onCreateManualBooking,
  onBlockCalendar,
  onRequestDeleteEvent,
  onRequestRescheduleEvent,
}: CalendarTabProps) {
  const todayIso = getTodayIso();
  const [selectedDate, setSelectedDate] = useState(todayIso);

  const [viewYear, setViewYear] = useState(() => Number(todayIso.slice(0, 4)));
  const [viewMonth, setViewMonth] = useState(
    () => Number(todayIso.slice(5, 7)) - 1
  );

  // Active drawer: new booking OR block
  const [activeSheet, setActiveSheet] = useState<'none' | 'new' | 'block'>('none');

  // New Booking form state
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([
    SERVICES[0].id,
  ]);
  const [newDate, setNewDate] = useState(todayIso);
  const [newTime, setNewTime] = useState<string>(
    studioSettings.timeSlots[0] || '09:00'
  );
  const [newNote, setNewNote] = useState('');
  const [sendEmailConfirm, setSendEmailConfirm] = useState(false);
  const [isSavingNew, setIsSavingNew] = useState(false);

  // Block form state
  const [blockDate, setBlockDate] = useState(todayIso);
  const [blockAllDay, setBlockAllDay] = useState(false);
  const [blockStart, setBlockStart] = useState<string>('12:00');
  const [blockEnd, setBlockEnd] = useState<string>('13:30');
  const [blockTitle, setBlockTitle] = useState('');
  const [isBlocking, setIsBlocking] = useState(false);

  // Open prefilled + Novi termin sheet (e.g. from ClientsTab "+ Zakaži")
  useEffect(() => {
    if (!prefillNewBooking) return;
    if (prefillNewBooking.name !== undefined) setClientName(prefillNewBooking.name);
    if (prefillNewBooking.phone !== undefined) setClientPhone(prefillNewBooking.phone);
    if (prefillNewBooking.email !== undefined) setClientEmail(prefillNewBooking.email);
    setNewDate(prefillNewBooking.date || selectedDate);
    setNewTime(prefillNewBooking.time || studioSettings.timeSlots[0] || '10:30');
    setActiveSheet('new');
  }, [prefillNewBooking, selectedDate, studioSettings.timeSlots]);

  const calendarCells = useMemo(
    () => getCalendarGrid(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEventItem[]>();
    (calendarEvents || []).forEach((ev) => {
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    });
    map.forEach((list) =>
      list.sort((a, b) => (a.start || '00:00').localeCompare(b.start || '00:00'))
    );
    return map;
  }, [calendarEvents]);

  const selectedDayEvents = useMemo(
    () => eventsByDate.get(selectedDate) ?? [],
    [eventsByDate, selectedDate]
  );

  const selectedDayOfWeek = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    return new Date(y, m - 1, d).getDay();
  }, [selectedDate]);

  const isSelectedDayWorking = studioSettings.workingDays.includes(
    selectedDayOfWeek
  );

  const isSelectedDayAllDayBlocked = selectedDayEvents.some((ev) => ev.allDay);

  const freeSlotsForSelectedDay = useMemo(() => {
    if (isSelectedDayAllDayBlocked) return [];
    const busyIntervals = selectedDayEvents.map((ev) => ({
      start: ev.allDay ? '00:00' : ev.start || '00:00',
      end: ev.allDay ? '23:59' : ev.end || '23:59',
      allDay: ev.allDay,
    }));
    return studioSettings.timeSlots.filter(
      (slot) => !isSlotOverlappingBusy(slot, 60, busyIntervals)
    );
  }, [selectedDayEvents, studioSettings.timeSlots, isSelectedDayAllDayBlocked]);

  const selectedServices = useMemo(
    () => SERVICES.filter((s) => selectedServiceIds.includes(s.id)),
    [selectedServiceIds]
  );

  const computedTotalPrice = useMemo(
    () => selectedServices.reduce((sum, s) => sum + s.priceKm, 0),
    [selectedServices]
  );

  const computedTotalDuration = useMemo(
    () => selectedServices.reduce((sum, s) => sum + s.durationMinutes, 0) || 60,
    [selectedServices]
  );

  const openNewForSlot = (dateIso: string, slot?: string) => {
    setNewDate(dateIso);
    setNewTime(slot || studioSettings.timeSlots[0] || '10:30');
    setActiveSheet('new');
  };

  const openBlockForDay = (dateIso: string) => {
    setBlockDate(dateIso);
    setActiveSheet('block');
  };

  const handleJumpToday = () => {
    setSelectedDate(todayIso);
    setViewYear(Number(todayIso.slice(0, 4)));
    setViewMonth(Number(todayIso.slice(5, 7)) - 1);
  };

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const toggleService = (id: string) => {
    setSelectedServiceIds((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((x) => x !== id)
          : prev
        : [...prev, id]
    );
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !newDate) return;
    setIsSavingNew(true);
    const ok = await onCreateManualBooking({
      name: clientName.trim(),
      phone: clientPhone.trim(),
      email: clientEmail.trim(),
      services:
        selectedServices.map((s) => s.name).join(', ') || SERVICES[0].name,
      priceKm: computedTotalPrice,
      durationMin: computedTotalDuration,
      date: newDate,
      time: newTime,
      note: newNote.trim(),
      sendEmail: sendEmailConfirm && clientEmail.includes('@'),
    });
    setIsSavingNew(false);
    if (ok) {
      setSelectedDate(newDate);
      setClientName('');
      setClientPhone('');
      setClientEmail('');
      setNewNote('');
      setSendEmailConfirm(false);
      setActiveSheet('none');
    }
  };

  const handleBlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockDate) return;
    setIsBlocking(true);
    const ok = await onBlockCalendar({
      date: blockDate,
      allDay: blockAllDay,
      start: blockStart,
      end: blockEnd,
      title: blockTitle.trim() || (blockAllDay ? 'Slobodan dan' : 'Pauza / Zauzeto'),
    });
    setIsBlocking(false);
    if (ok) {
      setSelectedDate(blockDate);
      setBlockTitle('');
      setActiveSheet('none');
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Quick Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openNewForSlot(selectedDate)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#1F1D1B] px-4 py-2 text-xs font-medium text-[#FAF7F2] hover:bg-[#312C28] shadow-xs cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-[#DFC3A6]" />
            <span>Novi termin</span>
          </button>

          <button
            type="button"
            onClick={() => openBlockForDay(selectedDate)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#C59B76]/45 bg-[#FFFDF9] px-3.5 py-2 text-xs font-medium text-[#1F1D1B] hover:bg-[#EFE6DD] cursor-pointer"
          >
            <CalendarOff className="h-3.5 w-3.5 text-[#B76E79]" />
            <span>Blokiraj dan / Pauzu</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleJumpToday}
          className="rounded-full border border-[#C59B76]/35 bg-[#FAF7F2] px-3.5 py-1.5 text-xs font-medium text-[#6B5F54] hover:bg-[#EFE6DD] cursor-pointer"
        >
          Danas
        </button>
      </div>

      {/* Collapsible Sheet: + Novi termin OR Blokiraj dan / Pauzu */}
      <AnimatePresence mode="wait">
        {activeSheet === 'new' && (
          <motion.form
            key="new-booking-sheet"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            onSubmit={handleCreateSubmit}
            className="rounded-2xl border border-[#C59B76]/45 bg-[#FFFDF9] p-4 sm:p-5 shadow-md space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-serif text-xl font-medium text-[#1F1D1B]">
                  Zakaži novi termin (ručni unos)
                </h4>
                <p className="text-[11px] text-[#7A6D60]">
                  Automatski upisuje u Google Kalendar, zaključava satnicu na sajtu i dodaje klijentkinju u bazu.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSheet('none')}
                aria-label="Zatvori formu"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#C59B76]/30 text-[#5E544B] hover:bg-[#EFE6DD] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-[10px] uppercase tracking-[0.14em] text-[#7A6D60] mb-1">
                  Ime klijentkinje *
                </label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="npr. Ana Petrović"
                  className="w-full rounded-xl border border-[#C59B76]/35 bg-[#FAF7F2] px-3 py-2 text-xs text-[#1F1D1B] focus:border-[#C59B76] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] uppercase tracking-[0.14em] text-[#7A6D60] mb-1">
                  Telefon (opciono)
                </label>
                <input
                  type="tel"
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  placeholder="066 123 456"
                  className="w-full rounded-xl border border-[#C59B76]/35 bg-[#FAF7F2] px-3 py-2 text-xs text-[#1F1D1B] focus:border-[#C59B76] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] uppercase tracking-[0.14em] text-[#7A6D60] mb-1">
                  Email (opciono)
                </label>
                <input
                  type="email"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="ana@gmail.com"
                  className="w-full rounded-xl border border-[#C59B76]/35 bg-[#FAF7F2] px-3 py-2 text-xs text-[#1F1D1B] focus:border-[#C59B76] focus:outline-none"
                />
              </div>
            </div>

            {/* Service Selection Pills (Exact 5 Salon Services) */}
            <div>
              <label className="block text-[10px] uppercase tracking-[0.14em] text-[#7A6D60] mb-1.5">
                Odaberi tretman ({computedTotalPrice} KM •{' '}
                {formatDuration(computedTotalDuration)})
              </label>
              <div className="flex flex-wrap gap-1.5">
                {SERVICES.map((svc) => {
                  const active = selectedServiceIds.includes(svc.id);
                  return (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() => toggleService(svc.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1F1D1B] text-[#FAF7F2]'
                          : 'border border-[#C59B76]/35 bg-[#FAF7F2] text-[#5E544B] hover:border-[#C59B76]'
                      }`}
                    >
                      {active && <Check className="h-3 w-3 text-[#DFC3A6]" />}
                      <span>
                        {svc.name} ({svc.priceKm} KM)
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] uppercase tracking-[0.14em] text-[#7A6D60] mb-1">
                  Datum
                </label>
                <input
                  type="date"
                  required
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="w-full rounded-xl border border-[#C59B76]/35 bg-[#FAF7F2] px-3 py-2 text-xs text-[#1F1D1B]"
                />
              </div>

              <div>
                <label className="block text-[10px] uppercase tracking-[0.14em] text-[#7A6D60] mb-1">
                  Satnica
                </label>
                <select
                  value={newTime}
                  onChange={(e) => setNewTime(e.target.value)}
                  className="w-full rounded-xl border border-[#C59B76]/35 bg-[#FAF7F2] px-3 py-2 text-xs text-[#1F1D1B]"
                >
                  {ALL_TIME_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-span-2 sm:col-span-1">
                <label className="block text-[10px] uppercase tracking-[0.14em] text-[#7A6D60] mb-1">
                  Napomena (opciono)
                </label>
                <input
                  type="text"
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="npr. Instagram, mliječni gel"
                  className="w-full rounded-xl border border-[#C59B76]/35 bg-[#FAF7F2] px-3 py-2 text-xs text-[#1F1D1B]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-[#5E544B] cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!clientEmail.includes('@')}
                  checked={sendEmailConfirm && clientEmail.includes('@')}
                  onChange={(e) => setSendEmailConfirm(e.target.checked)}
                  className="rounded accent-[#1F1D1B]"
                />
                <span className={!clientEmail.includes('@') ? 'opacity-50' : ''}>
                  Pošalji klijentkinji email potvrdu
                </span>
              </label>

              <button
                type="submit"
                disabled={isSavingNew}
                className="inline-flex items-center gap-2 rounded-full bg-[#2E5E40] px-5 py-2.5 text-xs font-medium text-[#FAF7F2] hover:bg-[#254D34] disabled:opacity-50 cursor-pointer"
              >
                {isSavingNew && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Sačuvaj i zaključaj termin</span>
              </button>
            </div>
          </motion.form>
        )}

        {activeSheet === 'block' && (
          <motion.form
            key="block-sheet"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            onSubmit={handleBlockSubmit}
            className="rounded-2xl border border-[#C59B76]/45 bg-[#FFFDF9] p-4 sm:p-5 shadow-md space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h4 className="font-serif text-xl font-medium text-[#1F1D1B]">
                Zatvori cijeli dan ili pauzu
              </h4>
              <button
                type="button"
                onClick={() => setActiveSheet('none')}
                aria-label="Zatvori formu"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#C59B76]/30 text-[#5E544B] hover:bg-[#EFE6DD] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div>
                <label className="block text-[10px] uppercase tracking-[0.14em] text-[#7A6D60] mb-1">
                  Datum
                </label>
                <input
                  type="date"
                  required
                  value={blockDate}
                  onChange={(e) => setBlockDate(e.target.value)}
                  className="w-full rounded-xl border border-[#C59B76]/35 bg-[#FAF7F2] px-3 py-2 text-xs text-[#1F1D1B]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[10px] uppercase tracking-[0.14em] text-[#7A6D60] mb-1">
                  Razlog / Naziv
                </label>
                <input
                  type="text"
                  value={blockTitle}
                  onChange={(e) => setBlockTitle(e.target.value)}
                  placeholder={
                    blockAllDay ? 'npr. Slobodan dan / Odmor' : 'npr. Pauza'
                  }
                  className="w-full rounded-xl border border-[#C59B76]/35 bg-[#FAF7F2] px-3 py-2 text-xs text-[#1F1D1B]"
                />
              </div>

              <div className="flex items-end">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1F1D1B] py-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={blockAllDay}
                    onChange={(e) => setBlockAllDay(e.target.checked)}
                    className="rounded accent-[#1F1D1B]"
                  />
                  <span>Cijeli dan</span>
                </label>
              </div>

              {!blockAllDay && (
                <div className="grid grid-cols-2 gap-3 sm:col-span-2">
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.14em] text-[#7A6D60] mb-1">
                      Od
                    </label>
                    <select
                      value={blockStart}
                      onChange={(e) => {
                        const next = e.target.value;
                        setBlockStart(next);
                        setBlockEnd(addMinutesToTime(next, 90));
                      }}
                      className="w-full rounded-xl border border-[#C59B76]/35 bg-[#FAF7F2] px-3 py-2 text-xs text-[#1F1D1B]"
                    >
                      {ALL_TIME_OPTIONS.slice(0, -1).map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.14em] text-[#7A6D60] mb-1">
                      Do
                    </label>
                    <select
                      value={blockEnd}
                      onChange={(e) => setBlockEnd(e.target.value)}
                      className="w-full rounded-xl border border-[#C59B76]/35 bg-[#FAF7F2] px-3 py-2 text-xs text-[#1F1D1B]"
                    >
                      {ALL_TIME_OPTIONS.slice(1).map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="sm:col-span-2 flex items-end justify-end">
                <button
                  type="submit"
                  disabled={isBlocking}
                  className="inline-flex items-center gap-2 rounded-full bg-[#8C3D49] px-5 py-2 text-xs font-medium text-[#FAF7F2] hover:bg-[#75313B] disabled:opacity-50 cursor-pointer"
                >
                  {isBlocking && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>Zaključaj u kalendaru</span>
                </button>
              </div>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Main Split: Monthly Calendar Grid + Selected Day Timeline */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Monthly Calendar */}
        <div className="lg:col-span-5 rounded-2xl border border-[#C59B76]/28 bg-[#FFFDF9] p-4 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="Prethodni mjesec"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#C59B76]/30 text-[#1F1D1B] hover:bg-[#EFE6DD] cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <h4 className="font-serif text-lg font-medium text-[#1F1D1B]">
              {formatMonthYear(viewYear, viewMonth)}
            </h4>
            <button
              type="button"
              onClick={goNextMonth}
              aria-label="Sljedeći mjesec"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#C59B76]/30 text-[#1F1D1B] hover:bg-[#EFE6DD] cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-medium uppercase tracking-[0.1em] text-[#8E7E70] mb-1.5">
            {WEEKDAYS_SHORT.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cell, idx) => {
              if (!cell) return <div key={`empty-${idx}`} />;
              const dayEvents = eventsByDate.get(cell.iso) ?? [];
              const hasAllDay = dayEvents.some((ev) => ev.allDay);
              const hasBooking = dayEvents.some((ev) => !ev.allDay);
              const isSelected = cell.iso === selectedDate;
              const isToday = cell.iso === todayIso;
              const isWorking = studioSettings.workingDays.includes(
                cell.dayOfWeek
              );

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDate(cell.iso)}
                  className={`relative flex flex-col items-center justify-center h-10 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#1F1D1B] text-[#FAF7F2] shadow-xs'
                      : isToday
                        ? 'border border-[#C59B76] bg-[#C59B76]/12 text-[#1F1D1B]'
                        : !isWorking
                          ? 'text-[#B5A99D] bg-[#FAF7F2]/60 hover:bg-[#EFE6DD]/60'
                          : 'text-[#1F1D1B] hover:bg-[#EFE6DD]'
                  }`}
                >
                  <span>{cell.day}</span>
                  {(hasBooking || hasAllDay) && (
                    <span className="mt-0.5 flex items-center gap-0.5">
                      {hasBooking && (
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isSelected ? 'bg-[#DFC3A6]' : 'bg-[#2E5E40]'
                          }`}
                        />
                      )}
                      {hasAllDay && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#B76E79]" />
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-3 border-t border-[#C59B76]/15 pt-2.5 text-[10px] text-[#7A6D60]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#2E5E40]" /> Zakazani termini
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#B76E79]" /> Zatvoren dan
            </span>
          </div>
        </div>

        {/* Selected Day Schedule Timeline */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#C59B76]/28 bg-[#FFFDF9] px-4 py-3">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#C59B76]" />
              <h4 className="font-serif text-lg sm:text-xl font-medium text-[#1F1D1B]">
                {formatDateReadable(selectedDate)}
              </h4>
            </div>
            <div className="flex items-center gap-2">
              {!isSelectedDayWorking && (
                <span className="rounded-full border border-[#B76E79]/40 bg-[#B76E79]/12 px-2.5 py-0.5 text-[10px] font-semibold text-[#8C3D49]">
                  Neradni dan
                </span>
              )}
              <span className="rounded-full bg-[#EFE6DD] px-2.5 py-0.5 text-[11px] font-medium text-[#4E453D]">
                {selectedDayEvents.length}{' '}
                {selectedDayEvents.length === 1 ? 'unos' : 'unosa'}
              </span>
            </div>
          </div>

          {isLoading && calendarEvents === null ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-[#7B6E62]">
              <Loader2 className="h-4 w-4 animate-spin text-[#C59B76]" />
              <span>Učitavanje rasporeda...</span>
            </div>
          ) : calendarEvents === null ? (
            <div className="rounded-2xl border border-dashed border-[#C59B76]/40 bg-[#FFFDF9] p-6 text-center text-xs text-[#7B6E62]">
              Objavite novu verziju Google skripte (Code.gs) pa kliknite „Osvježi“ da se prikaže raspored iz Google Kalendara.
            </div>
          ) : (
            <>
              {/* Scheduled Events for Selected Day */}
              {selectedDayEvents.length > 0 ? (
                <div className="space-y-2.5">
                  {selectedDayEvents.map((ev) => {
                    const isEvBusy = busyEventId === ev.id;
                    const waPhone = normalizePhoneForWhatsApp(ev.phone || '');

                    return (
                      <div
                        key={ev.id}
                        className="rounded-2xl border border-[#C59B76]/28 bg-[#FFFDF9] p-4 shadow-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              {ev.allDay ? (
                                <span className="inline-flex items-center rounded-full border border-[#B76E79]/40 bg-[#B76E79]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#8C3D49]">
                                  Cijeli dan
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full border border-[#C59B76]/35 bg-[#FAF7F2] px-2.5 py-0.5 text-xs font-semibold text-[#1F1D1B]">
                                  <Clock className="h-3 w-3 text-[#C59B76]" />
                                  {ev.start} – {ev.end}
                                </span>
                              )}
                              {ev.price && (
                                <span className="rounded-full bg-[#4E8360]/12 px-2 py-0.5 text-[11px] font-semibold text-[#2F6241]">
                                  {ev.price}
                                </span>
                              )}
                            </div>

                            <p className="mt-1.5 text-sm font-semibold text-[#1F1D1B] break-words">
                              {ev.title}
                            </p>

                            {ev.phone && (
                              <p className="mt-1 text-xs text-[#6B6056]">
                                <a
                                  href={`tel:${ev.phone}`}
                                  className="inline-flex items-center gap-1 hover:text-[#1F1D1B]"
                                >
                                  <Phone className="h-3 w-3 text-[#C59B76]" />
                                  {ev.phone}
                                </a>
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#C59B76]/15 pt-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {!ev.allDay && (
                              <button
                                type="button"
                                disabled={isEvBusy}
                                onClick={() => onRequestRescheduleEvent(ev)}
                                className="inline-flex items-center gap-1 rounded-full border border-[#C59B76]/45 bg-[#FAF7F2] px-3 py-1.5 text-[11px] font-medium text-[#1F1D1B] hover:bg-[#EFE6DD] cursor-pointer"
                              >
                                <CalendarClock className="h-3.5 w-3.5 text-[#9B724E]" />
                                <span>Pomjeri</span>
                              </button>
                            )}

                            {waPhone && (
                              <a
                                href={`https://wa.me/${waPhone}?text=${encodeURIComponent(
                                  `Zdravo ${(ev.clientName || '').split(' ')[0]}, javljam se iz ${SALON_CONFIG.studioName} povodom termina ${formatDateReadable(ev.date)} u ${ev.start}.`
                                )}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 rounded-full border border-[#3F7A54]/35 bg-[#F2F8F4] px-3 py-1.5 text-[11px] font-medium text-[#2A593B] hover:bg-[#E4F1E8]"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                                <span>WhatsApp</span>
                              </a>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={isEvBusy}
                            onClick={() => onRequestDeleteEvent(ev)}
                            className="inline-flex items-center gap-1 rounded-full border border-[#B76E79]/40 bg-[#B76E79]/10 px-3 py-1.5 text-[11px] font-medium text-[#8C3D49] hover:bg-[#B76E79]/20 disabled:opacity-40 cursor-pointer"
                          >
                            {isEvBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                            <span>Oslobodi / Obriši</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-[#C59B76]/35 bg-[#FFFDF9] py-6 text-center text-xs text-[#7B6E62]">
                  Nema zakazanih termina za ovaj dan.
                </div>
              )}

              {/* Free Time Slots (1-Tap to Book!) */}
              {!isSelectedDayAllDayBlocked && (
                <div className="rounded-2xl border border-[#C59B76]/25 bg-[#FAF7F2] p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7A6D60] mb-2.5">
                    Slobodne satnice (klikni da odmah zakažeš)
                  </p>
                  {freeSlotsForSelectedDay.length === 0 ? (
                    <p className="text-xs text-[#8C7E70]">
                      Sve standardne satnice za ovaj dan su popunjene.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {freeSlotsForSelectedDay.map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => openNewForSlot(selectedDate, slot)}
                          className="inline-flex items-center gap-1 rounded-full border border-[#C59B76]/40 bg-[#FFFDF9] px-3.5 py-1.5 text-xs font-medium text-[#1F1D1B] hover:border-[#1F1D1B] hover:bg-[#1F1D1B] hover:text-[#FAF7F2] transition-colors cursor-pointer"
                        >
                          <Plus className="h-3 w-3 text-[#C59B76]" />
                          <span>{slot}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
