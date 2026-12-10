import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CalendarClock,
  CalendarDays,
  Cloud,
  LayoutDashboard,
  Loader2,
  Lock,
  RefreshCw,
  Settings,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import { SALON_CONFIG } from '../data/salonData';
import type {
  BookingRequest,
  BookingStatus,
  CalendarEventItem,
  ClientProfile,
  StudioSettings,
} from '../types/salon';
import {
  blockRemoteCalendar,
  createManualBooking,
  deleteCalendarEvent,
  deleteRemoteBooking,
  fetchCalendarEvents,
  fetchClients,
  fetchRemoteBookings,
  formatDateReadable,
  rescheduleAppointment,
  saveClientNote,
  saveStudioSettings,
  updateRemoteBookingStatus,
  verifyRemotePin,
} from '../utils/bookings';
import { OverviewTab } from './admin/OverviewTab';
import { CalendarTab, type PrefillNewBooking } from './admin/CalendarTab';
import { ClientsTab } from './admin/ClientsTab';
import { SettingsTab } from './admin/SettingsTab';

const RESCHEDULE_TIME_OPTIONS = [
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
] as const;

type DashboardTab = 'overview' | 'calendar' | 'clients' | 'settings';

interface AdminModalProps {
  open: boolean;
  onClose: () => void;
  bookings: BookingRequest[];
  studioSettings: StudioSettings;
  onStudioSettingsUpdated: (next: StudioSettings) => void;
  onUpdateStatus: (id: string, status: BookingStatus) => void;
  onDeleteBooking: (id: string) => void;
  onCalendarMutated: () => void;
}

export function AdminModal({
  open,
  onClose,
  bookings: localBookings,
  studioSettings,
  onStudioSettingsUpdated,
  onUpdateStatus,
  onDeleteBooking,
  onCalendarMutated,
}: AdminModalProps) {
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [activePin, setActivePin] = useState('');
  const [pinError, setPinError] = useState(false);
  const [isVerifyingPin, setIsVerifyingPin] = useState(false);

  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [prefillNewBooking, setPrefillNewBooking] =
    useState<PrefillNewBooking | null>(null);

  // Live server data
  const [remoteBookings, setRemoteBookings] = useState<BookingRequest[] | null>(
    null
  );
  const [calendarEvents, setCalendarEvents] = useState<
    CalendarEventItem[] | null
  >(null);
  const [clients, setClients] = useState<ClientProfile[] | null>(null);
  const [isLoadingRemote, setIsLoadingRemote] = useState(false);
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [busyEventId, setBusyEventId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  // Overlays: Photo Lightbox, Safe Delete Confirmation, Reschedule Dialog
  const [zoomedPhoto, setZoomedPhoto] = useState<{
    src: string;
    clientName: string;
    referenceCode: string;
  } | null>(null);

  const [confirmDialog, setConfirmDialog] = useState<
    | { type: 'booking'; booking: BookingRequest }
    | { type: 'calendarEvent'; event: CalendarEventItem }
    | null
  >(null);

  const [rescheduleTarget, setRescheduleTarget] = useState<{
    bookingId?: string;
    eventId?: string;
    title: string;
    currentDate: string;
    currentTime: string;
    email?: string;
  } | null>(null);
  const [reschedDate, setReschedDate] = useState('');
  const [reschedTime, setReschedTime] = useState('10:00');
  const [reschedNotify, setReschedNotify] = useState(true);
  const [isRescheduling, setIsRescheduling] = useState(false);

  const showFeedback = useCallback((msg: string) => {
    setActionFeedback(msg);
    window.setTimeout(() => {
      setActionFeedback((prev) => (prev === msg ? null : prev));
    }, 4500);
  }, []);

  const syncAllFromServer = useCallback(async (pinToUse: string) => {
    setIsLoadingRemote(true);
    const [list, events, clientList] = await Promise.all([
      fetchRemoteBookings(pinToUse),
      fetchCalendarEvents(pinToUse),
      fetchClients(pinToUse),
    ]);
    if (list !== null) setRemoteBookings(list);
    setCalendarEvents(events);
    setClients(clientList);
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
        } else if (rescheduleTarget) {
          setRescheduleTarget(null);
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
  }, [open, onClose, zoomedPhoto, confirmDialog, rescheduleTarget]);

  useEffect(() => {
    if (open && unlocked && activePin) {
      void syncAllFromServer(activePin);
    }
  }, [open, unlocked, activePin, syncAllFromServer]);

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const entered = pinInput.trim();
    if (!entered) return;
    setIsVerifyingPin(true);
    const res = await verifyRemotePin(entered);
    setIsVerifyingPin(false);

    if (res.ok) {
      setActivePin(entered);
      setUnlocked(true);
      setPinError(false);
      setPinInput('');
    } else {
      setPinError(true);
      setPinInput('');
    }
  };

  // Merge remote server bookings with local same-device inspiration photos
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

  const pendingCount = useMemo(
    () => mergedBookings.filter((b) => b.status === 'pending').length,
    [mergedBookings]
  );

  // Handlers
  const handleConfirmBooking = async (booking: BookingRequest) => {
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
        void syncAllFromServer(activePin);
        showFeedback(
          `Termin za ${booking.clientName} je potvrđen, zaključan u kalendaru i poslat je email.`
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

  const handleRejectBooking = async (booking: BookingRequest) => {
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
          void syncAllFromServer(activePin);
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
      void syncAllFromServer(activePin);
      showFeedback(
        booking.status === 'confirmed'
          ? 'Termin je otkazan i satnica je ponovo slobodna u kalendaru.'
          : 'Zahtjev je obrisan.'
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
      void syncAllFromServer(activePin);
      showFeedback(
        `Termin „${event.title}“ (${formatDateReadable(event.date)}) je uklonjen i satnica je slobodna.`
      );
    } else {
      showFeedback('Brisanje iz Google Kalendara nije uspjelo.');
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

  const handleCreateManualBooking = async (params: {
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
  }) => {
    const res = await createManualBooking({
      pin: activePin,
      ...params,
    });
    if (res.ok) {
      onCalendarMutated();
      void syncAllFromServer(activePin);
      showFeedback(
        `Termin za ${params.name} (${formatDateReadable(params.date)} u ${params.time}) je upisan i zaključan.`
      );
      return true;
    }
    showFeedback(
      res.message || 'Nije uspjelo zakazivanje termina. Provjerite verziju Google skripte.'
    );
    return false;
  };

  const handleBlockCalendar = async (params: {
    date: string;
    allDay: boolean;
    start?: string;
    end?: string;
    title?: string;
  }) => {
    const ok = await blockRemoteCalendar({
      pin: activePin,
      ...params,
    });
    if (ok) {
      onCalendarMutated();
      void syncAllFromServer(activePin);
      showFeedback(
        params.allDay
          ? `Datum ${formatDateReadable(params.date)} je zatvoren.`
          : `Period ${params.start}–${params.end} (${formatDateReadable(params.date)}) je blokiran.`
      );
      return true;
    }
    showFeedback('Zaključavanje u kalendaru nije uspjelo.');
    return false;
  };

  const openRescheduleForBooking = (b: BookingRequest) => {
    setRescheduleTarget({
      bookingId: b.id,
      title: `${b.clientName} — ${b.serviceNames.join(', ')}`,
      currentDate: b.date,
      currentTime: b.time,
      email: b.email,
    });
    setReschedDate(b.date);
    setReschedTime(b.time);
    setReschedNotify(Boolean(b.email));
  };

  const openRescheduleForEvent = (ev: CalendarEventItem) => {
    setRescheduleTarget({
      bookingId: ev.bookingId || undefined,
      eventId: ev.id,
      title: ev.title,
      currentDate: ev.date,
      currentTime: ev.start || '10:00',
      email: ev.email,
    });
    setReschedDate(ev.date);
    setReschedTime(ev.start || '10:00');
    setReschedNotify(Boolean(ev.email));
  };

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget || !reschedDate || !reschedTime) return;
    setIsRescheduling(true);
    const res = await rescheduleAppointment({
      pin: activePin,
      bookingId: rescheduleTarget.bookingId,
      eventId: rescheduleTarget.eventId,
      newDate: reschedDate,
      newTime: reschedTime,
      notify: reschedNotify && Boolean(rescheduleTarget.email),
    });
    setIsRescheduling(false);
    if (res.ok) {
      const targetTitle = rescheduleTarget.title;
      setRescheduleTarget(null);
      onCalendarMutated();
      void syncAllFromServer(activePin);
      showFeedback(
        `Termin „${targetTitle}“ je pomjeren na ${formatDateReadable(reschedDate)} u ${reschedTime}.`
      );
    } else {
      showFeedback(res.message || 'Pomjeranje termina nije uspjelo.');
    }
  };

  const handleSaveClientNote = async (key: string, note: string) => {
    const ok = await saveClientNote(activePin, key, note);
    if (ok) {
      setClients((prev) =>
        prev ? prev.map((c) => (c.key === key ? { ...c, note } : c)) : prev
      );
    }
    return ok;
  };

  const handleSaveSettings = async (params: {
    workingDays: number[];
    timeSlots: string[];
    newPin?: string;
  }) => {
    const res = await saveStudioSettings({
      pin: activePin,
      workingDays: params.workingDays,
      timeSlots: params.timeSlots,
      newPin: params.newPin,
    });
    if (res.ok) {
      onStudioSettingsUpdated({
        workingDays: params.workingDays,
        timeSlots: params.timeSlots,
      });
      if (res.pinChanged && params.newPin) {
        setActivePin(params.newPin);
      }
      showFeedback(
        res.pinChanged
          ? 'Podešavanja i novi PIN kod su sačuvani.'
          : 'Radno vrijeme i satnice su sačuvani i aktivni na sajtu.'
      );
    } else {
      showFeedback(
        res.message || 'Čuvanje podešavanja nije uspjelo. Provjerite verziju Google skripte.'
      );
    }
    return { ok: res.ok, pinChanged: res.pinChanged };
  };

  const navItems: {
    id: DashboardTab;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }[] = [
    {
      id: 'overview',
      label: 'Pregled',
      icon: LayoutDashboard,
      badge: pendingCount > 0 ? pendingCount : undefined,
    },
    {
      id: 'calendar',
      label: 'Kalendar',
      icon: CalendarDays,
      badge:
        calendarEvents !== null && calendarEvents.length > 0
          ? calendarEvents.length
          : undefined,
    },
    {
      id: 'clients',
      label: 'Klijentkinje',
      icon: Users,
    },
    {
      id: 'settings',
      label: 'Podešavanja',
      icon: Settings,
    },
  ];

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={unlocked ? undefined : onClose}
            className={`fixed inset-0 z-[90] flex items-center justify-center bg-[#0A0A0A]/80 backdrop-blur-lg ${
              unlocked ? 'p-0 sm:p-4' : 'p-3 sm:p-6'
            }`}
            role="dialog"
            aria-modal="true"
            aria-label="Studio Panel"
          >
            <motion.div
              initial={{ opacity: 0, scale: unlocked ? 0.98 : 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className={`relative w-full overflow-hidden border border-[#C59B76]/35 bg-[#FAF7F2] shadow-2xl ${
                unlocked
                  ? 'h-[100dvh] sm:h-[92vh] sm:max-w-5xl rounded-none sm:rounded-[28px] flex flex-col'
                  : 'max-w-md rounded-[28px]'
              }`}
            >
              {/* Top App Header */}
              <div className="shrink-0 flex items-center justify-between border-b border-[#C59B76]/22 bg-[#FFFDF9] px-4 sm:px-6 py-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1F1D1B] text-[#DFC3A6]">
                    {unlocked ? (
                      <Unlock className="h-4 w-4" />
                    ) : (
                      <Lock className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-serif text-lg sm:text-xl font-medium text-[#1F1D1B] leading-tight truncate">
                      {unlocked ? 'Studio Panel' : 'Pregled zahtjeva'}
                    </h3>
                    <p className="text-[11px] text-[#7D7064] truncate">
                      {SALON_CONFIG.studioName} • {SALON_CONFIG.ownerName}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2">
                  {unlocked && (
                    <>
                      <span className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-[#3F7A54]/25 bg-[#F2F8F4] px-2.5 py-1 text-[11px] font-medium text-[#2A593B]">
                        <Cloud className="h-3 w-3" />
                        {remoteBookings !== null
                          ? 'Sinhronizovano'
                          : 'Lokalno'}
                      </span>

                      <button
                        type="button"
                        onClick={() => void syncAllFromServer(activePin)}
                        disabled={isLoadingRemote}
                        title="Osvježi podatke"
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#C59B76]/35 px-2.5 sm:px-3 py-1.5 text-[11px] font-medium text-[#5A4F44] hover:bg-[#EFE6DD] disabled:opacity-50 cursor-pointer"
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
                        className="rounded-full border border-[#C59B76]/35 px-2.5 sm:px-3 py-1.5 text-[11px] font-medium text-[#6B5F54] hover:bg-[#EFE6DD] cursor-pointer"
                      >
                        Zaključaj
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Zatvori panel"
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
                    Pristup za upravljanje terminima, rasporedom i klijentkinjama.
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
                    disabled={isVerifyingPin}
                    className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#1F1D1B] py-3.5 text-xs font-medium uppercase tracking-[0.16em] text-[#FAF7F2] transition-colors hover:bg-[#312C28] disabled:opacity-60 cursor-pointer"
                  >
                    {isVerifyingPin && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    <span>Otključaj Studio Panel</span>
                  </button>
                </form>
              ) : (
                <>
                  {/* Desktop Horizontal Tab Navigation */}
                  <div className="hidden sm:flex shrink-0 items-center justify-between border-b border-[#C59B76]/18 bg-[#EFE6DD]/45 px-6 py-2.5">
                    <div className="flex items-center gap-1.5">
                      {navItems.map((item) => {
                        const Icon = item.icon;
                        const active = activeTab === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setActiveTab(item.id)}
                            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#1F1D1B] text-[#FAF7F2] shadow-xs'
                                : 'text-[#5E544B] hover:bg-[#FAF7F2] hover:text-[#1F1D1B]'
                            }`}
                          >
                            <Icon
                              className={`h-3.5 w-3.5 ${active ? 'text-[#DFC3A6]' : 'text-[#9B724E]'}`}
                            />
                            <span>{item.label}</span>
                            {item.badge !== undefined && (
                              <span
                                className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                                  active
                                    ? 'bg-[#C59B76] text-[#141210]'
                                    : 'bg-[#C59B76]/25 text-[#7A5635]'
                                }`}
                              >
                                {item.badge}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Feedback Toast Banner */}
                  <AnimatePresence>
                    {actionFeedback && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="shrink-0 overflow-hidden bg-[#F2F8F4] border-b border-[#3F7A54]/25 px-4 sm:px-6"
                      >
                        <p className="py-2.5 text-xs font-medium text-[#2A593B]">
                          {actionFeedback}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Scrollable Main Content */}
                  <div className="flex-1 overflow-y-auto p-4 sm:p-6">
                    {activeTab === 'overview' && (
                      <OverviewTab
                        bookings={mergedBookings}
                        calendarEvents={calendarEvents}
                        isLoading={isLoadingRemote}
                        busyBookingId={busyBookingId}
                        onConfirm={(b) => void handleConfirmBooking(b)}
                        onReject={(b) => void handleRejectBooking(b)}
                        onRequestDelete={(b) =>
                          setConfirmDialog({ type: 'booking', booking: b })
                        }
                        onRequestReschedule={openRescheduleForBooking}
                        onZoomPhoto={setZoomedPhoto}
                        onGoToCalendarToday={() => setActiveTab('calendar')}
                      />
                    )}

                    {activeTab === 'calendar' && (
                      <CalendarTab
                        calendarEvents={calendarEvents}
                        studioSettings={studioSettings}
                        isLoading={isLoadingRemote}
                        busyEventId={busyEventId}
                        prefillNewBooking={prefillNewBooking}
                        onCreateManualBooking={handleCreateManualBooking}
                        onBlockCalendar={handleBlockCalendar}
                        onRequestDeleteEvent={(ev) =>
                          setConfirmDialog({
                            type: 'calendarEvent',
                            event: ev,
                          })
                        }
                        onRequestRescheduleEvent={openRescheduleForEvent}
                      />
                    )}

                    {activeTab === 'clients' && (
                      <ClientsTab
                        clients={clients}
                        isLoading={isLoadingRemote}
                        onSaveNote={handleSaveClientNote}
                        onQuickBookClient={(c) => {
                          setPrefillNewBooking({
                            name: c.name,
                            phone: c.phone,
                            email: c.email,
                            nonce: Date.now(),
                          });
                          setActiveTab('calendar');
                        }}
                      />
                    )}

                    {activeTab === 'settings' && (
                      <SettingsTab
                        studioSettings={studioSettings}
                        onSaveSettings={handleSaveSettings}
                      />
                    )}
                  </div>

                  {/* Mobile Native-Style Bottom Tab Navigation */}
                  <nav
                    aria-label="Navigacija Studio Panela"
                    className="sm:hidden shrink-0 grid grid-cols-4 border-t border-[#C59B76]/25 bg-[#FFFDF9] px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
                  >
                    {navItems.map((item) => {
                      const Icon = item.icon;
                      const active = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setActiveTab(item.id)}
                          className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium transition-colors cursor-pointer ${
                            active ? 'text-[#1F1D1B]' : 'text-[#8C7F72]'
                          }`}
                        >
                          <div
                            className={`relative flex h-7 w-10 items-center justify-center rounded-full ${
                              active ? 'bg-[#1F1D1B] text-[#DFC3A6]' : ''
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                            {item.badge !== undefined && (
                              <span className="absolute -top-1 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#B76E79] px-1 text-[9px] font-bold text-white">
                                {item.badge}
                              </span>
                            )}
                          </div>
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </nav>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Reschedule Appointment Dialog */}
      <AnimatePresence>
        {rescheduleTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setRescheduleTarget(null)}
            className="fixed inset-0 z-[108] flex items-center justify-center bg-[#0A0A0A]/75 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label="Pomjeranje termina"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.94, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 6 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleRescheduleSubmit}
              className="w-full max-w-sm rounded-[24px] border border-[#C59B76]/40 bg-[#FAF7F2] p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EFE6DD] text-[#8E6A49]">
                  <CalendarClock className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h4 className="font-serif text-xl font-medium text-[#1F1D1B] leading-tight">
                    Pomjeri termin
                  </h4>
                  <p className="text-xs text-[#7A6D60] truncate">
                    {rescheduleTarget.title}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.14em] text-[#7A6D60] mb-1">
                    Novi datum
                  </label>
                  <input
                    type="date"
                    required
                    value={reschedDate}
                    onChange={(e) => setReschedDate(e.target.value)}
                    className="w-full rounded-xl border border-[#C59B76]/35 bg-[#FFFDF9] px-3 py-2 text-xs text-[#1F1D1B]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] uppercase tracking-[0.14em] text-[#7A6D60] mb-1">
                    Nova satnica
                  </label>
                  <select
                    value={reschedTime}
                    onChange={(e) => setReschedTime(e.target.value)}
                    className="w-full rounded-xl border border-[#C59B76]/35 bg-[#FFFDF9] px-3 py-2 text-xs text-[#1F1D1B]"
                  >
                    {RESCHEDULE_TIME_OPTIONS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {rescheduleTarget.email && (
                <label className="flex items-center gap-2 text-xs text-[#5E544B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reschedNotify}
                    onChange={(e) => setReschedNotify(e.target.checked)}
                    className="rounded accent-[#1F1D1B]"
                  />
                  <span>Pošalji klijentkinji email obavještenje</span>
                </label>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRescheduleTarget(null)}
                  className="rounded-full border border-[#C59B76]/35 bg-[#FFFDF9] px-4 py-2 text-xs font-medium text-[#5E544B] hover:bg-[#EFE6DD] cursor-pointer"
                >
                  Odustani
                </button>
                <button
                  type="submit"
                  disabled={isRescheduling}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#1F1D1B] px-4 py-2 text-xs font-medium text-[#FAF7F2] hover:bg-[#312C28] disabled:opacity-50 cursor-pointer"
                >
                  {isRescheduling && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>Sačuvaj novo vrijeme</span>
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Safe Delete / Cancellation Confirmation Dialog */}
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
            className="fixed inset-0 z-[115] flex flex-col items-center justify-center bg-[#0A0A0A]/94 p-4 sm:p-8 backdrop-blur-xl"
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
