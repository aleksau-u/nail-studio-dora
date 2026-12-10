import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Calendar,
  CalendarDays,
  CalendarOff,
  CalendarPlus,
  Check,
  Clock,
  Cloud,
  Copy,
  Loader2,
  Lock,
  Mail,
  MessageCircle,
  Phone,
  RefreshCw,
  Trash2,
  Unlock,
  X,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import { SALON_CONFIG, TIME_SLOTS } from '../data/salonData';
import type { BookingRequest, BookingStatus } from '../types/salon';
import {
  blockRemoteCalendar,
  buildGoogleCalendarUrl,
  deleteCalendarEvent,
  deleteRemoteBooking,
  fetchCalendarEvents,
  fetchRemoteBookings,
  formatDateReadable,
  formatDuration,
  getTodayIso,
  updateRemoteBookingStatus,
  type CalendarEventItem,
} from '../utils/bookings';

interface AdminModalProps {
  open: boolean;
  onClose: () => void;
  bookings: BookingRequest[];
  onUpdateStatus: (id: string, status: BookingStatus) => void;
  onDeleteBooking: (id: string) => void;
  onCalendarMutated: () => void;
}

const STATUS_BADGE: Record<
  BookingStatus,
  { label: string; className: string }
> = {
  pending: {
    label: 'Čeka potvrdu',
    className: 'bg-[#C59B76]/18 text-[#845C36] border-[#C59B76]/40',
  },
  confirmed: {
    label: 'Potvrđeno',
    className: 'bg-[#4E8360]/14 text-[#2F6241] border-[#4E8360]/35',
  },
  rejected: {
    label: 'Odbijeno',
    className: 'bg-[#B76E79]/16 text-[#8B3E4A] border-[#B76E79]/40',
  },
};

const END_TIME_OPTIONS = [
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

function normalizePhoneForWhatsApp(raw: string): string {
  let digits = raw.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0') && digits.length >= 8 && digits.length <= 10) {
    digits = `387${digits.slice(1)}`;
  }
  return digits;
}

function addMinutesToTime(hhmm: string, minutes: number): string {
  const [h, m] = hhmm.split(':').map(Number);
  const total = Math.min((h || 0) * 60 + (m || 0) + minutes, 23 * 60 + 45);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function AdminModal({
  open,
  onClose,
  bookings: localBookings,
  onUpdateStatus,
  onDeleteBooking,
  onCalendarMutated,
}: AdminModalProps) {
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [activePin, setActivePin] = useState('');
  const [pinError, setPinError] = useState(false);
  const [activeView, setActiveView] = useState<'requests' | 'schedule'>('requests');
  const [statusFilter, setStatusFilter] = useState<'all' | BookingStatus>('all');
  const [copiedReplyId, setCopiedReplyId] = useState<string | null>(null);
  const [zoomedPhoto, setZoomedPhoto] = useState<{
    src: string;
    clientName: string;
    referenceCode: string;
  } | null>(null);

  // Live server sync state
  const [remoteBookings, setRemoteBookings] = useState<BookingRequest[] | null>(null);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventItem[] | null>(null);
  const [isLoadingRemote, setIsLoadingRemote] = useState(false);
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [busyEventId, setBusyEventId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  // Confirmation modal state to prevent accidental deletion on mobile
  const [confirmDialog, setConfirmDialog] = useState<
    | { type: 'booking'; booking: BookingRequest }
    | { type: 'calendarEvent'; event: CalendarEventItem }
    | null
  >(null);

  // Manual calendar block form state
  const [showBlockForm, setShowBlockForm] = useState(false);
  const [blockDate, setBlockDate] = useState(() => getTodayIso());
  const [blockAllDay, setBlockAllDay] = useState(false);
  const [blockStart, setBlockStart] = useState<string>('12:00');
  const [blockEnd, setBlockEnd] = useState<string>('13:30');
  const [blockTitle, setBlockTitle] = useState('');
  const [isBlocking, setIsBlocking] = useState(false);

  const showFeedback = useCallback((msg: string) => {
    setActionFeedback(msg);
    window.setTimeout(() => {
      setActionFeedback((prev) => (prev === msg ? null : prev));
    }, 4500);
  }, []);

  const syncFromServer = useCallback(async (pinToUse: string) => {
    setIsLoadingRemote(true);
    const [list, events] = await Promise.all([
      fetchRemoteBookings(pinToUse),
      fetchCalendarEvents(pinToUse),
    ]);
    if (list !== null) {
      setRemoteBookings(list);
    }
    setCalendarEvents(events);
    setIsLoadingRemote(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmDialog) {
          setConfirmDialog(null);
        } else if (zoomedPhoto) {
          setZoomedPhoto(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose, zoomedPhoto, confirmDialog]);

  useEffect(() => {
    if (open && unlocked && activePin) {
      void syncFromServer(activePin);
    }
  }, [open, unlocked, activePin, syncFromServer]);

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const entered = pinInput.trim();
    if (entered === SALON_CONFIG.adminPin) {
      setActivePin(entered);
      setUnlocked(true);
      setPinError(false);
      setPinInput('');
    } else {
      setPinError(true);
      setPinInput('');
    }
  };

  // Merge remote server bookings with any local-only attachments (e.g. inspirationImage on same device)
  const mergedBookings = useMemo(() => {
    if (remoteBookings === null) {
      return localBookings;
    }

    const localByRef = new Map<string, BookingRequest>();
    localBookings.forEach((b) => localByRef.set(b.referenceCode, b));

    const combined = remoteBookings.map((rb) => {
      const localMatch = localByRef.get(rb.referenceCode);
      return localMatch?.inspirationImage
        ? { ...rb, inspirationImage: localMatch.inspirationImage }
        : rb;
    });

    const remoteRefs = new Set(remoteBookings.map((r) => r.referenceCode));
    localBookings.forEach((lb) => {
      if (!remoteRefs.has(lb.referenceCode)) {
        combined.push(lb);
      }
    });

    return combined;
  }, [remoteBookings, localBookings]);

  const handleConfirm = async (booking: BookingRequest) => {
    setBusyBookingId(booking.id);
    if (booking.fromServer && booking.token) {
      const res = await updateRemoteBookingStatus(
        booking.id,
        booking.token,
        'confirm'
      );
      if (res.ok) {
        setRemoteBookings((prev) =>
          prev
            ? prev.map((b) =>
                b.id === booking.id ? { ...b, status: 'confirmed' } : b
              )
            : prev
        );
        onCalendarMutated();
        void syncFromServer(activePin);
        showFeedback(
          `Termin za ${booking.clientName} je potvrđen, upisan u Google Kalendar i klijentkinji je poslat email.`
        );
      } else {
        showFeedback(res.message || 'Greška pri potvrdi termina.');
      }
    } else {
      onUpdateStatus(booking.id, 'confirmed');
      showFeedback(`Termin za ${booking.clientName} je označen kao potvrđen.`);
    }
    setBusyBookingId(null);
  };

  const handleReject = async (booking: BookingRequest) => {
    setBusyBookingId(booking.id);
    if (booking.fromServer && booking.token) {
      const res = await updateRemoteBookingStatus(
        booking.id,
        booking.token,
        'reject'
      );
      if (res.ok) {
        setRemoteBookings((prev) =>
          prev
            ? prev.map((b) =>
                b.id === booking.id ? { ...b, status: 'rejected' } : b
              )
            : prev
        );
        if (booking.status === 'confirmed') {
          onCalendarMutated();
          void syncFromServer(activePin);
        }
        showFeedback(
          `Zahtjev za ${booking.clientName} je odbijen i klijentkinji je poslat email.`
        );
      } else {
        showFeedback(res.message || 'Greška pri odbijanju zahtjeva.');
      }
    } else {
      onUpdateStatus(booking.id, 'rejected');
    }
    setBusyBookingId(null);
  };

  const executeDeleteBooking = async (booking: BookingRequest) => {
    setBusyBookingId(booking.id);
    if (booking.fromServer) {
      await deleteRemoteBooking(booking.id, booking.token, activePin);
      setRemoteBookings((prev) =>
        prev ? prev.filter((b) => b.id !== booking.id) : prev
      );
      onCalendarMutated();
      void syncFromServer(activePin);
      showFeedback(
        booking.status === 'confirmed'
          ? 'Termin je otkazan i satnica je ponovo slobodna u Google Kalendaru.'
          : 'Zahtjev je trajno obrisan.'
      );
    } else {
      onDeleteBooking(booking.id);
      showFeedback('Zahtjev je obrisan.');
    }
    setBusyBookingId(null);
  };

  const executeDeleteCalendarEvent = async (event: CalendarEventItem) => {
    setBusyEventId(event.id);
    const ok = await deleteCalendarEvent(event.id, activePin);
    if (ok) {
      setCalendarEvents((prev) =>
        prev ? prev.filter((ev) => ev.id !== event.id) : prev
      );
      onCalendarMutated();
      void syncFromServer(activePin);
      showFeedback(
        `Termin „${event.title}“ (${formatDateReadable(event.date)}) je uklonjen iz Google Kalendara i satnica je slobodna.`
      );
    } else {
      showFeedback('Brisanje iz Google Kalendara nije uspjelo. Pokušajte ponovo.');
    }
    setBusyEventId(null);
  };

  const handleConfirmDeleteAction = async () => {
    if (!confirmDialog) return;
    const current = confirmDialog;
    setConfirmDialog(null);
    if (current.type === 'booking') {
      await executeDeleteBooking(current.booking);
    } else {
      await executeDeleteCalendarEvent(current.event);
    }
  };

  const handleManualBlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockDate) return;
    if (!blockAllDay && blockEnd <= blockStart) {
      showFeedback('Vrijeme završetka mora biti poslije vremena početka.');
      return;
    }
    setIsBlocking(true);
    const ok = await blockRemoteCalendar({
      pin: activePin,
      date: blockDate,
      allDay: blockAllDay,
      start: blockStart,
      end: blockEnd,
      title: blockTitle.trim() || (blockAllDay ? 'Slobodan dan' : 'Instagram termin'),
    });
    setIsBlocking(false);
    if (ok) {
      setShowBlockForm(false);
      setBlockTitle('');
      onCalendarMutated();
      void syncFromServer(activePin);
      showFeedback(
        blockAllDay
          ? `Datum ${formatDateReadable(blockDate)} je zatvoren u Google Kalendaru.`
          : `Termin ${blockStart}–${blockEnd} (${formatDateReadable(blockDate)}) je zaključan u Google Kalendaru.`
      );
    } else {
      showFeedback('Nije uspjelo zaključavanje u Google Kalendaru. Provjerite internet vezu.');
    }
  };

  const handleCopyReply = async (booking: BookingRequest) => {
    const replyText =
      booking.status === 'rejected'
        ? `Zdravo ${booking.clientName.split(' ')[0]}, nažalost termin ${formatDateReadable(booking.date)} u ${booking.time} nije dostupan. Javite mi koji drugi dan vam odgovara pa ćemo pronaći savršen termin! — ${SALON_CONFIG.studioName}`
        : `Zdravo ${booking.clientName.split(' ')[0]}! Vaš termin u ${SALON_CONFIG.studioName} (${SALON_CONFIG.address}) je POTVRĐEN za ${formatDateReadable(booking.date)} u ${booking.time} (${booking.serviceNames.join(', ')}). Vidimo se! ✨`;

    try {
      await navigator.clipboard.writeText(replyText);
    } catch {
      // Ignore if clipboard blocked
    }
    setCopiedReplyId(booking.id);
    window.setTimeout(() => setCopiedReplyId(null), 2500);
  };

  const counts = {
    all: mergedBookings.length,
    pending: mergedBookings.filter((b) => b.status === 'pending').length,
    confirmed: mergedBookings.filter((b) => b.status === 'confirmed').length,
    rejected: mergedBookings.filter((b) => b.status === 'rejected').length,
  };

  const filteredBookings =
    statusFilter === 'all'
      ? mergedBookings
      : mergedBookings.filter((b) => b.status === statusFilter);

  const groupedCalendarEvents = useMemo(() => {
    if (!calendarEvents) return [];
    const map = new Map<string, CalendarEventItem[]>();
    calendarEvents.forEach((ev) => {
      const existing = map.get(ev.date) ?? [];
      existing.push(ev);
      map.set(ev.date, existing);
    });
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [calendarEvents]);

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
            className="fixed inset-0 z-[90] flex items-center justify-center bg-[#0A0A0A]/80 p-3 sm:p-6 backdrop-blur-lg"
            role="dialog"
            aria-modal="true"
            aria-label="Pregled zahtjeva"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className={`relative w-full overflow-hidden rounded-[28px] border border-[#C59B76]/35 bg-[#FAF7F2] shadow-2xl ${
                unlocked ? 'max-w-4xl max-h-[90vh] flex flex-col' : 'max-w-md'
              }`}
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-[#C59B76]/22 bg-[#FFFDF9] px-5 sm:px-6 py-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1F1D1B] text-[#DFC3A6]">
                    {unlocked ? (
                      <Unlock className="h-4 w-4" />
                    ) : (
                      <Lock className="h-4 w-4" />
                    )}
                  </div>
                  <div>
                    <h3 className="font-serif text-xl font-medium text-[#1F1D1B] leading-tight">
                      Pregled zahtjeva
                    </h3>
                    <p className="text-[11px] text-[#7D7064]">
                      {SALON_CONFIG.studioName} • {SALON_CONFIG.ownerName}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {unlocked && (
                    <>
                      <button
                        type="button"
                        onClick={() => void syncFromServer(activePin)}
                        disabled={isLoadingRemote}
                        title="Osvježi zahtjeve"
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#C59B76]/35 px-3 py-1.5 text-[11px] font-medium text-[#5A4F44] hover:bg-[#EFE6DD] disabled:opacity-50 cursor-pointer"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${isLoadingRemote ? 'animate-spin' : ''}`}
                        />
                        <span className="hidden sm:inline">Osvježi</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setUnlocked(false);
                          setActivePin('');
                        }}
                        className="rounded-full border border-[#C59B76]/35 px-3 py-1.5 text-[11px] font-medium text-[#6B5F54] hover:bg-[#EFE6DD] cursor-pointer"
                      >
                        Zaključaj
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Zatvori pregled zahtjeva"
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-[#C59B76]/30 text-[#1F1D1B] hover:bg-[#EFE6DD] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Body */}
              {!unlocked ? (
                <form
                  onSubmit={handlePinSubmit}
                  className="p-6 sm:p-8 text-center"
                >
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#C59B76]/55 bg-[#141210] shadow-md">
                    <span className="font-serif text-2xl font-light tracking-[0.16em] text-[#FAF7F2]">
                      TU
                    </span>
                  </div>
                  <h4 className="mt-4 font-serif text-2xl text-[#1F1D1B]">
                    Unesite pristupni PIN
                  </h4>
                  <p className="mt-1 text-xs text-[#776B5F]">
                    Pristup za upravljanje zahtjevima i kalendarom salona.
                  </p>

                  <motion.div
                    animate={pinError ? { x: [-6, 6, -4, 4, 0] } : undefined}
                    transition={{ duration: 0.35 }}
                    className="mt-5"
                  >
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      autoFocus
                      value={pinInput}
                      onChange={(e) => {
                        setPinError(false);
                        setPinInput(e.target.value.replace(/\D/g, ''));
                      }}
                      placeholder="••••"
                      aria-label="PIN kod"
                      className="w-44 rounded-2xl border border-[#C59B76]/45 bg-[#FFFDF9] px-4 py-3 text-center font-mono text-2xl tracking-[0.55em] text-[#1F1D1B] focus:border-[#C59B76] focus:outline-none focus:ring-2 focus:ring-[#C59B76]/25"
                    />
                  </motion.div>

                  {pinError && (
                    <p className="mt-2.5 text-xs font-medium text-[#9B3F4C]">
                      Pogrešan PIN kod. Pokušajte ponovo.
                    </p>
                  )}

                  <button
                    type="submit"
                    className="mt-6 w-full rounded-full bg-[#1F1D1B] py-3.5 text-xs font-medium uppercase tracking-[0.16em] text-[#FAF7F2] transition-colors hover:bg-[#312C28] cursor-pointer"
                  >
                    Otključaj pregled
                  </button>
                </form>
              ) : (
                <div className="flex-1 overflow-y-auto">
                  {/* Stats, Mode Switcher & Quick Block Bar */}
                  <div className="border-b border-[#C59B76]/18 bg-[#EFE6DD]/45 px-5 sm:px-6 py-4 space-y-3.5">
                    {/* Primary View Switcher: Zahtjevi vs Raspored (Kalendar) */}
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div className="inline-flex rounded-full border border-[#C59B76]/35 bg-[#FAF7F2] p-1">
                        <button
                          type="button"
                          onClick={() => setActiveView('requests')}
                          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                            activeView === 'requests'
                              ? 'bg-[#1F1D1B] text-[#FAF7F2]'
                              : 'text-[#5F554B] hover:text-[#1F1D1B]'
                          }`}
                        >
                          <span>Zahtjevi</span>
                          {counts.pending > 0 && (
                            <span
                              className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                                activeView === 'requests'
                                  ? 'bg-[#C59B76] text-[#141210]'
                                  : 'bg-[#C59B76]/25 text-[#7A5635]'
                              }`}
                            >
                              {counts.pending}
                            </span>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveView('schedule')}
                          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                            activeView === 'schedule'
                              ? 'bg-[#1F1D1B] text-[#FAF7F2]'
                              : 'text-[#5F554B] hover:text-[#1F1D1B]'
                          }`}
                        >
                          <CalendarDays className="h-3.5 w-3.5 text-[#C59B76]" />
                          <span>
                            Raspored
                            {calendarEvents !== null
                              ? ` (${calendarEvents.length})`
                              : ''}
                          </span>
                        </button>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex items-center gap-1.5 text-[11px] text-[#7A6D60]">
                          <Cloud className="h-3.5 w-3.5 text-[#3F7A54]" />
                          {remoteBookings !== null
                            ? 'Sinhronizovano sa kalendarom'
                            : 'Lokalni prikaz'}
                        </span>

                        <button
                          type="button"
                          onClick={() => setShowBlockForm((v) => !v)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#1F1D1B] px-3.5 py-1.5 text-[11px] font-medium text-[#FAF7F2] hover:bg-[#312C28] cursor-pointer"
                        >
                          <CalendarOff className="h-3.5 w-3.5 text-[#DFC3A6]" />
                          <span>
                            {showBlockForm ? 'Zatvori' : 'Blokiraj termin / dan'}
                          </span>
                        </button>
                      </div>
                    </div>

                    {/* Sub-filters for Zahtjevi view */}
                    {activeView === 'requests' && (
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            { id: 'all', label: `Sve (${counts.all})` },
                            {
                              id: 'pending',
                              label: `Na čekanju (${counts.pending})`,
                            },
                            {
                              id: 'confirmed',
                              label: `Potvrđeno (${counts.confirmed})`,
                            },
                            {
                              id: 'rejected',
                              label: `Odbijeno (${counts.rejected})`,
                            },
                          ] as const
                        ).map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setStatusFilter(tab.id)}
                            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                              statusFilter === tab.id
                                ? 'bg-[#1F1D1B] text-[#FAF7F2]'
                                : 'border border-[#C59B76]/30 bg-[#FAF7F2] text-[#5F554B] hover:border-[#C59B76]'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Manual Calendar Block Form */}
                    <AnimatePresence>
                      {showBlockForm && (
                        <motion.form
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          onSubmit={handleManualBlockSubmit}
                          className="overflow-hidden rounded-2xl border border-[#C59B76]/35 bg-[#FFFDF9] p-4"
                        >
                          <p className="text-xs font-semibold text-[#1F1D1B] mb-3">
                            Ručno zaključaj satnicu ili cijeli dan u Google Kalendaru
                          </p>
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
                                Naziv / Napomena
                              </label>
                              <input
                                type="text"
                                value={blockTitle}
                                onChange={(e) => setBlockTitle(e.target.value)}
                                placeholder={
                                  blockAllDay
                                    ? 'npr. Slobodan dan'
                                    : 'npr. Instagram klijentkinja — Ana'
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
                                      const nextStart = e.target.value;
                                      setBlockStart(nextStart);
                                      const candidate = addMinutesToTime(nextStart, 90);
                                      setBlockEnd(
                                        (END_TIME_OPTIONS as readonly string[]).includes(candidate)
                                          ? candidate
                                          : '20:00'
                                      );
                                    }}
                                    className="w-full rounded-xl border border-[#C59B76]/35 bg-[#FAF7F2] px-3 py-2 text-xs text-[#1F1D1B]"
                                  >
                                    {TIME_SLOTS.map((s) => (
                                      <option key={s} value={s}>
                                        {s}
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
                                    {END_TIME_OPTIONS.map((t) => (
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
                                className="inline-flex items-center gap-2 rounded-full bg-[#2E5E40] px-5 py-2 text-xs font-medium text-[#FAF7F2] hover:bg-[#254D34] disabled:opacity-50 cursor-pointer"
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

                    {actionFeedback && (
                      <div className="rounded-xl border border-[#3F7A54]/35 bg-[#F2F8F4] px-3.5 py-2 text-xs font-medium text-[#2A593B]">
                        {actionFeedback}
                      </div>
                    )}
                  </div>

                  {/* Content: Zahtjevi OR Raspored (Kalendar) */}
                  {activeView === 'schedule' ? (
                    <div className="p-5 sm:p-6 space-y-5">
                      {isLoadingRemote && calendarEvents === null ? (
                        <div className="flex items-center justify-center gap-2 py-12 text-sm text-[#7B6E62]">
                          <Loader2 className="h-4 w-4 animate-spin text-[#C59B76]" />
                          <span>Učitavanje rasporeda iz Google Kalendara...</span>
                        </div>
                      ) : calendarEvents === null ? (
                        <div className="rounded-2xl border border-dashed border-[#C59B76]/40 bg-[#FFFDF9] p-8 text-center">
                          <CalendarDays className="mx-auto h-7 w-7 text-[#C59B76]" />
                          <p className="mt-3 text-sm font-medium text-[#1F1D1B]">
                            Raspored iz Google Kalendara trenutno nije sinhronizovan
                          </p>
                          <p className="mt-1 text-xs text-[#7B6E62] max-w-md mx-auto">
                            Kliknite „Osvježi“ u gornjem uglu. Ako ste upravo ažurirali sajt, objavite novu verziju Google skripte (Code.gs).
                          </p>
                        </div>
                      ) : groupedCalendarEvents.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-[#C59B76]/35 bg-[#FFFDF9] py-12 text-center text-sm text-[#7B6E62]">
                          Trenutno nema zakazanih niti blokiranih termina u narednih 60 dana.
                        </div>
                      ) : (
                        groupedCalendarEvents.map(([dateIso, eventsForDay]) => (
                          <div key={dateIso} className="space-y-2.5">
                            <div className="flex items-center gap-2">
                              <Calendar className="h-4 w-4 text-[#C59B76]" />
                              <h4 className="font-serif text-lg font-medium text-[#1F1D1B]">
                                {formatDateReadable(dateIso)}
                              </h4>
                            </div>

                            <div className="space-y-2.5">
                              {eventsForDay.map((ev) => {
                                const isEvBusy = busyEventId === ev.id;
                                return (
                                  <div
                                    key={ev.id}
                                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#C59B76]/25 bg-[#FFFDF9] p-4 shadow-xs"
                                  >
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
                                        <span
                                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                                            ev.isSalonBooking
                                              ? 'border-[#4E8360]/30 bg-[#4E8360]/10 text-[#2F6241]'
                                              : 'border-[#C59B76]/30 bg-[#EFE6DD]/70 text-[#6B5B4B]'
                                          }`}
                                        >
                                          {ev.isSalonBooking
                                            ? 'Termin sa sajta'
                                            : 'Ručni unos / Kalendar'}
                                        </span>
                                      </div>

                                      <p className="mt-1.5 text-sm font-semibold text-[#1F1D1B] break-words">
                                        {ev.title}
                                      </p>

                                      {ev.description && (
                                        <p className="mt-1 text-xs text-[#6B6056] whitespace-pre-line line-clamp-3">
                                          {ev.description}
                                        </p>
                                      )}
                                    </div>

                                    <button
                                      type="button"
                                      disabled={isEvBusy}
                                      onClick={() =>
                                        setConfirmDialog({
                                          type: 'calendarEvent',
                                          event: ev,
                                        })
                                      }
                                      className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-full border border-[#B76E79]/45 bg-[#B76E79]/10 px-3.5 py-2 text-xs font-medium text-[#8C3D49] transition-colors hover:bg-[#B76E79]/20 disabled:opacity-40 cursor-pointer"
                                    >
                                      {isEvBusy ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                      ) : (
                                        <Trash2 className="h-3.5 w-3.5" />
                                      )}
                                      <span>Oslobodi / Obriši</span>
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  ) : (
                  <div className="p-5 sm:p-6 space-y-4">
                    {isLoadingRemote && mergedBookings.length === 0 ? (
                      <div className="flex items-center justify-center gap-2 py-12 text-sm text-[#7B6E62]">
                        <Loader2 className="h-4 w-4 animate-spin text-[#C59B76]" />
                        <span>Učitavanje zahtjeva sa servera...</span>
                      </div>
                    ) : filteredBookings.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-[#C59B76]/35 bg-[#FFFDF9] py-12 text-center text-sm text-[#7B6E62]">
                        Trenutno nema zahtjeva u ovoj kategoriji.
                      </div>
                    ) : (
                      filteredBookings.map((booking) => {
                        const badge = STATUS_BADGE[booking.status];
                        const isBusy = busyBookingId === booking.id;

                        return (
                          <article
                            key={booking.id}
                            className="rounded-2xl border border-[#C59B76]/25 bg-[#FFFDF9] p-4 sm:p-5 shadow-xs"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-xs font-semibold text-[#8C6A4A]">
                                    #{booking.referenceCode}
                                  </span>
                                  <span
                                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
                                  >
                                    {badge.label}
                                  </span>
                                </div>
                                <h4 className="mt-1.5 font-serif text-2xl font-medium text-[#1F1D1B]">
                                  {booking.clientName}
                                </h4>
                                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6B6056]">
                                  <span className="inline-flex items-center gap-1">
                                    <Phone className="h-3.5 w-3.5 text-[#C59B76]" />
                                    {booking.phone}
                                  </span>
                                  {booking.email && (
                                    <span className="inline-flex items-center gap-1 text-[#B76E79]">
                                      <Mail className="h-3.5 w-3.5" />
                                      {booking.email}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="text-left sm:text-right">
                                <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1F1D1B]">
                                  <Calendar className="h-4 w-4 text-[#C59B76]" />
                                  {formatDateReadable(booking.date)}
                                </p>
                                <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-[#6E6257] sm:justify-end w-full">
                                  <Clock className="h-3.5 w-3.5 text-[#B76E79]" />
                                  {booking.time} •{' '}
                                  {formatDuration(booking.totalDurationMinutes)}{' '}
                                  •{' '}
                                  <strong className="text-[#1F1D1B]">
                                    {booking.totalPriceKm} KM
                                  </strong>
                                </p>
                              </div>
                            </div>

                            <div className="mt-3.5 flex flex-wrap gap-1.5">
                              {booking.serviceNames.map((name) => (
                                <span
                                  key={name}
                                  className="rounded-full bg-[#EFE6DD]/80 px-2.5 py-1 text-[11px] font-medium text-[#4E453D]"
                                >
                                  {name}
                                </span>
                              ))}
                            </div>

                            {booking.note && (
                              <p className="mt-3 rounded-xl bg-[#FAF7F2] px-3 py-2 text-xs text-[#5E544B]">
                                <strong className="text-[#1F1D1B]">
                                  Napomena:
                                </strong>{' '}
                                {booking.note}
                              </p>
                            )}

                            {/* Attached Inspiration Photo Thumbnail (Click for Full-Screen Lightbox) */}
                            {booking.inspirationImage && (
                              <div className="mt-3 flex items-center gap-3.5 rounded-xl border border-[#C59B76]/28 bg-[#FAF7F2] p-2.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setZoomedPhoto({
                                      src: booking.inspirationImage!,
                                      clientName: booking.clientName,
                                      referenceCode: booking.referenceCode,
                                    })
                                  }
                                  aria-label={`Uvećaj sliku željenog dizajna klijenta ${booking.clientName}`}
                                  className="group relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-[#C59B76]/35 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C59B76]"
                                >
                                  <img
                                    src={booking.inspirationImage}
                                    alt={`Inspiracija — ${booking.clientName}`}
                                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                  />
                                  <span className="absolute inset-0 flex items-center justify-center bg-[#0A0A0A]/35 text-[#FAF7F2] opacity-80 sm:opacity-0 transition-opacity group-hover:opacity-100">
                                    <ZoomIn className="h-4 w-4" />
                                  </span>
                                </button>
                                <div>
                                  <p className="text-xs font-semibold text-[#1F1D1B]">
                                    Priložena slika inspiracije
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setZoomedPhoto({
                                        src: booking.inspirationImage!,
                                        clientName: booking.clientName,
                                        referenceCode: booking.referenceCode,
                                      })
                                    }
                                    className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#8E6A49] underline underline-offset-4 hover:text-[#1F1D1B] cursor-pointer"
                                  >
                                    <ZoomIn className="h-3 w-3" />
                                    <span>Otvori uvećanu sliku</span>
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Action Buttons */}
                            <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#C59B76]/18 pt-3.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => void handleConfirm(booking)}
                                  disabled={
                                    booking.status === 'confirmed' || isBusy
                                  }
                                  className="inline-flex items-center gap-1.5 rounded-full bg-[#2E5E40] px-4 py-2 text-xs font-medium text-[#FAF7F2] transition-opacity hover:bg-[#254D34] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                >
                                  {isBusy ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Check className="h-3.5 w-3.5" />
                                  )}
                                  <span>
                                    {booking.fromServer
                                      ? 'Potvrdi i zaključaj'
                                      : 'Potvrdi termin'}
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => void handleReject(booking)}
                                  disabled={
                                    booking.status === 'rejected' || isBusy
                                  }
                                  className="inline-flex items-center gap-1.5 rounded-full border border-[#B76E79]/45 bg-[#B76E79]/10 px-4 py-2 text-xs font-medium text-[#8C3D49] transition-colors hover:bg-[#B76E79]/20 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  <span>Odbij</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleCopyReply(booking)}
                                  className="inline-flex items-center gap-1.5 rounded-full border border-[#C59B76]/35 bg-[#FAF7F2] px-3.5 py-2 text-xs font-medium text-[#5E544A] hover:bg-[#EFE6DD] cursor-pointer"
                                >
                                  <Copy className="h-3.5 w-3.5 text-[#C59B76]" />
                                  <span>
                                    {copiedReplyId === booking.id
                                      ? 'Odgovor kopiran!'
                                      : 'Kopiraj odgovor'}
                                  </span>
                                </button>

                                <a
                                  href={buildGoogleCalendarUrl(booking)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1.5 rounded-full border border-[#C59B76]/45 bg-[#FFFDF9] px-3.5 py-2 text-xs font-medium text-[#1F1D1B] transition-colors hover:bg-[#EFE6DD]"
                                >
                                  <CalendarPlus className="h-3.5 w-3.5 text-[#9B724E]" />
                                  <span>Google Kalendar</span>
                                </a>

                                {normalizePhoneForWhatsApp(booking.phone) && (
                                  <a
                                    href={`https://wa.me/${normalizePhoneForWhatsApp(booking.phone)}?text=${encodeURIComponent(
                                      `Zdravo ${booking.clientName.split(' ')[0]}, javljam se iz ${SALON_CONFIG.studioName} povodom termina ${formatDateReadable(booking.date)} u ${booking.time}.`
                                    )}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 rounded-full border border-[#3F7A54]/35 bg-[#F2F8F4] px-3.5 py-2 text-xs font-medium text-[#2A593B] transition-colors hover:bg-[#E4F1E8]"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5" />
                                    <span>WhatsApp</span>
                                  </a>
                                )}
                              </div>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  setConfirmDialog({
                                    type: 'booking',
                                    booking,
                                  })
                                }
                                aria-label="Obriši zahtjev"
                                title={
                                  booking.status === 'confirmed' && booking.fromServer
                                    ? 'Otkaži zahtjev i oslobodi termin u kalendaru'
                                    : 'Obriši zahtjev'
                                }
                                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#9D8E80] transition-colors hover:bg-[#B76E79]/15 hover:text-[#8C3D49] disabled:opacity-40 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </article>
                        );
                      })
                    )}
                  </div>
                  )}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* In-App Confirmation Dialog for Safe Deletion / Cancellation */}
      <AnimatePresence>
        {confirmDialog && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setConfirmDialog(null)}
            className="fixed inset-0 z-[110] flex items-center justify-center bg-[#0A0A0A]/75 p-4 backdrop-blur-sm"
            role="alertdialog"
            aria-modal="true"
            aria-label="Potvrda brisanja"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 6 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-[24px] border border-[#C59B76]/40 bg-[#FAF7F2] p-6 shadow-2xl"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#B76E79]/16 text-[#8C3D49]">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <h4 className="font-serif text-xl font-medium text-[#1F1D1B] leading-snug">
                  {confirmDialog.type === 'calendarEvent'
                    ? 'Oslobodi termin u kalendaru?'
                    : confirmDialog.booking.status === 'confirmed'
                      ? 'Otkaži i oslobodi termin?'
                      : 'Obriši zahtjev?'}
                </h4>
              </div>

              <p className="mt-3.5 text-xs leading-relaxed text-[#5E544B]">
                {confirmDialog.type === 'calendarEvent' ? (
                  <>
                    Događaj{' '}
                    <strong className="text-[#1F1D1B]">
                      „{confirmDialog.event.title}“
                    </strong>{' '}
                    ({formatDateReadable(confirmDialog.event.date)}
                    {confirmDialog.event.allDay
                      ? ', cijeli dan'
                      : `, ${confirmDialog.event.start}–${confirmDialog.event.end}`}
                    ) biće uklonjen iz Google Kalendara i taj period će odmah
                    ponovo biti slobodan za zakazivanje.
                  </>
                ) : confirmDialog.booking.status === 'confirmed' ? (
                  <>
                    Termin za{' '}
                    <strong className="text-[#1F1D1B]">
                      {confirmDialog.booking.clientName}
                    </strong>{' '}
                    ({formatDateReadable(confirmDialog.booking.date)} u{' '}
                    {confirmDialog.booking.time}) biće uklonjen iz evidencije i
                    Google Kalendara, pa će satnica odmah ponovo biti slobodna
                    na sajtu.
                  </>
                ) : (
                  <>
                    Zahtjev za{' '}
                    <strong className="text-[#1F1D1B]">
                      {confirmDialog.booking.clientName}
                    </strong>{' '}
                    (#{confirmDialog.booking.referenceCode}) biće trajno uklonjen
                    sa liste.
                  </>
                )}
              </p>

              <div className="mt-5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDialog(null)}
                  className="rounded-full border border-[#C59B76]/35 bg-[#FFFDF9] px-4 py-2 text-xs font-medium text-[#5E544B] hover:bg-[#EFE6DD] cursor-pointer"
                >
                  Odustani
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmDeleteAction()}
                  className="rounded-full bg-[#8C3D49] px-4 py-2 text-xs font-medium text-[#FAF7F2] hover:bg-[#75313B] cursor-pointer"
                >
                  {confirmDialog.type === 'calendarEvent' ||
                  confirmDialog.booking.status === 'confirmed'
                    ? 'Da, oslobodi termin'
                    : 'Da, obriši'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full-Screen Zoomed Inspiration Photo Lightbox */}
      <AnimatePresence>
        {zoomedPhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={() => setZoomedPhoto(null)}
            className="fixed inset-0 z-[105] flex flex-col items-center justify-center bg-[#0A0A0A]/94 p-4 sm:p-8 backdrop-blur-xl"
            role="dialog"
            aria-modal="true"
            aria-label={`Uvećana slika inspiracije — ${zoomedPhoto.clientName}`}
          >
            <button
              type="button"
              onClick={() => setZoomedPhoto(null)}
              aria-label="Zatvori uvećanu sliku"
              className="absolute top-4 right-4 sm:top-6 sm:right-6 flex h-11 w-11 items-center justify-center rounded-full border border-white/18 bg-white/10 text-[#FAF7F2] hover:bg-white/20 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.25 }}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[85vh] max-w-3xl flex-col items-center"
            >
              <img
                src={zoomedPhoto.src}
                alt={`Slika željenog dizajna — ${zoomedPhoto.clientName}`}
                className="max-h-[76vh] w-auto max-w-full rounded-2xl border border-[#C59B76]/35 object-contain shadow-2xl"
              />
              <p className="mt-4 text-center text-xs tracking-[0.14em] uppercase text-[#DFC3A6]">
                #{zoomedPhoto.referenceCode} • {zoomedPhoto.clientName}
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
