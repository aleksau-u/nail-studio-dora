import { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarClock,
  CalendarPlus,
  Check,
  Clock,
  Copy,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  Search,
  Sparkles,
  Trash2,
  TrendingUp,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import { SALON_CONFIG } from '../../data/salonData';
import type {
  BookingRequest,
  BookingStatus,
  CalendarEventItem,
} from '../../types/salon';
import {
  buildGoogleCalendarUrl,
  formatDateReadable,
  formatDuration,
  getTodayIso,
  normalizePhoneForWhatsApp,
} from '../../utils/bookings';

interface OverviewTabProps {
  bookings: BookingRequest[];
  calendarEvents: CalendarEventItem[] | null;
  isLoading: boolean;
  busyBookingId: string | null;
  onConfirm: (booking: BookingRequest) => void;
  onReject: (booking: BookingRequest) => void;
  onRequestDelete: (booking: BookingRequest) => void;
  onRequestReschedule: (booking: BookingRequest) => void;
  onZoomPhoto: (photo: {
    src: string;
    clientName: string;
    referenceCode: string;
  }) => void;
  onGoToCalendarToday: () => void;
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

export function OverviewTab({
  bookings,
  calendarEvents,
  isLoading,
  busyBookingId,
  onConfirm,
  onReject,
  onRequestDelete,
  onRequestReschedule,
  onZoomPhoto,
  onGoToCalendarToday,
}: OverviewTabProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | BookingStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedReplyId, setCopiedReplyId] = useState<string | null>(null);

  const todayIso = getTodayIso();
  const currentMonthPrefix = todayIso.slice(0, 7); // YYYY-MM

  const stats = useMemo(() => {
    const pendingCount = bookings.filter((b) => b.status === 'pending').length;
    const confirmedBookings = bookings.filter((b) => b.status === 'confirmed');
    const monthBookings = confirmedBookings.filter((b) =>
      b.date.startsWith(currentMonthPrefix)
    );
    const monthRevenueKm = monthBookings.reduce(
      (sum, b) => sum + (b.totalPriceKm || 0),
      0
    );

    const todayEventsCount = calendarEvents
      ? calendarEvents.filter((ev) => ev.date === todayIso && !ev.allDay).length
      : confirmedBookings.filter((b) => b.date === todayIso).length;

    return {
      todayEventsCount,
      pendingCount,
      monthRevenueKm,
      monthCount: monthBookings.length,
    };
  }, [bookings, calendarEvents, todayIso, currentMonthPrefix]);

  const counts = useMemo(
    () => ({
      all: bookings.length,
      pending: bookings.filter((b) => b.status === 'pending').length,
      confirmed: bookings.filter((b) => b.status === 'confirmed').length,
      rejected: bookings.filter((b) => b.status === 'rejected').length,
    }),
    [bookings]
  );

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        b.clientName.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q) ||
        b.email.toLowerCase().includes(q) ||
        b.referenceCode.toLowerCase().includes(q) ||
        b.serviceNames.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [bookings, statusFilter, searchQuery]);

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

  return (
    <div className="space-y-5">
      {/* KPI Dashboard Cards */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <button
          type="button"
          onClick={onGoToCalendarToday}
          className="rounded-2xl border border-[#C59B76]/30 bg-[#FFFDF9] p-3.5 sm:p-4 text-left transition-colors hover:border-[#C59B76] cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-[#7A6D60]">
              Danas
            </span>
            <Calendar className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#C59B76]" />
          </div>
          <p className="mt-1.5 font-serif text-2xl sm:text-3xl font-medium text-[#1F1D1B]">
            {stats.todayEventsCount}
          </p>
          <p className="mt-0.5 text-[10px] sm:text-xs text-[#7D7064] truncate">
            {stats.todayEventsCount === 1 ? 'zakazan termin' : 'termina danas'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('pending')}
          className={`rounded-2xl border p-3.5 sm:p-4 text-left transition-colors cursor-pointer ${
            stats.pendingCount > 0
              ? 'border-[#C59B76] bg-[#C59B76]/12'
              : 'border-[#C59B76]/30 bg-[#FFFDF9] hover:border-[#C59B76]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-[#7A6D60]">
              Na čekanju
            </span>
            <Sparkles className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#B76E79]" />
          </div>
          <p className="mt-1.5 font-serif text-2xl sm:text-3xl font-medium text-[#1F1D1B]">
            {stats.pendingCount}
          </p>
          <p className="mt-0.5 text-[10px] sm:text-xs text-[#7D7064] truncate">
            {stats.pendingCount > 0 ? 'čeka potvrdu' : 'sve obrađeno'}
          </p>
        </button>

        <div className="rounded-2xl border border-[#C59B76]/30 bg-[#141210] p-3.5 sm:p-4 text-[#FAF7F2]">
          <div className="flex items-center justify-between">
            <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-[#DFC3A6]">
              Ovaj mjesec
            </span>
            <TrendingUp className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#C59B76]" />
          </div>
          <p className="mt-1.5 font-serif text-2xl sm:text-3xl font-medium text-[#FAF7F2]">
            {stats.monthRevenueKm}{' '}
            <span className="text-sm sm:text-base text-[#DFC3A6]">KM</span>
          </p>
          <p className="mt-0.5 text-[10px] sm:text-xs text-[#B9ACA0] truncate">
            {stats.monthCount} potvrđ. tretmana
          </p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: `Sve (${counts.all})` },
              { id: 'pending', label: `Na čekanju (${counts.pending})` },
              { id: 'confirmed', label: `Potvrđeno (${counts.confirmed})` },
              { id: 'rejected', label: `Odbijeno (${counts.rejected})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-[#1F1D1B] text-[#FAF7F2]'
                  : 'border border-[#C59B76]/30 bg-[#FFFDF9] text-[#5F554B] hover:border-[#C59B76]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8C7E70]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Pretraži ime, telefon, šifru..."
            className="w-full rounded-full border border-[#C59B76]/35 bg-[#FFFDF9] pl-8 pr-3.5 py-1.5 text-xs text-[#1F1D1B] placeholder:text-[#9A8D80] focus:border-[#C59B76] focus:outline-none"
          />
        </div>
      </div>

      {/* Bookings Feed */}
      {isLoading && bookings.length === 0 ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-[#7B6E62]">
          <Loader2 className="h-4 w-4 animate-spin text-[#C59B76]" />
          <span>Učitavanje zahtjeva sa servera...</span>
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#C59B76]/35 bg-[#FFFDF9] py-12 text-center text-sm text-[#7B6E62]">
          Trenutno nema zahtjeva u ovoj kategoriji.
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredBookings.map((booking) => {
            const badge = STATUS_BADGE[booking.status];
            const isBusy = busyBookingId === booking.id;
            const waPhone = normalizePhoneForWhatsApp(booking.phone);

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
                      {booking.source === 'manual' && (
                        <span className="inline-flex items-center rounded-full border border-[#C59B76]/30 bg-[#EFE6DD]/70 px-2 py-0.5 text-[10px] font-medium text-[#6B5B4B]">
                          Ručni unos
                        </span>
                      )}
                    </div>
                    <h4 className="mt-1.5 font-serif text-2xl font-medium text-[#1F1D1B]">
                      {booking.clientName}
                    </h4>
                    <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6B6056]">
                      {booking.phone && (
                        <a
                          href={`tel:${booking.phone}`}
                          className="inline-flex items-center gap-1 hover:text-[#1F1D1B]"
                        >
                          <Phone className="h-3.5 w-3.5 text-[#C59B76]" />
                          {booking.phone}
                        </a>
                      )}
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
                      {formatDuration(booking.totalDurationMinutes)} •{' '}
                      <strong className="text-[#1F1D1B]">
                        {booking.totalPriceKm} KM
                      </strong>
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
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
                    <strong className="text-[#1F1D1B]">Napomena:</strong>{' '}
                    {booking.note}
                  </p>
                )}

                {booking.inspirationImage && (
                  <div className="mt-3 flex items-center gap-3.5 rounded-xl border border-[#C59B76]/28 bg-[#FAF7F2] p-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        onZoomPhoto({
                          src: booking.inspirationImage!,
                          clientName: booking.clientName,
                          referenceCode: booking.referenceCode,
                        })
                      }
                      aria-label={`Uvećaj sliku željenog dizajna klijenta ${booking.clientName}`}
                      className="group relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-[#C59B76]/35 cursor-pointer"
                    >
                      <img
                        src={booking.inspirationImage}
                        alt={`Inspiracija — ${booking.clientName}`}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <span className="absolute inset-0 flex items-center justify-center bg-[#0A0A0A]/35 text-[#FAF7F2]">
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
                          onZoomPhoto({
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

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#C59B76]/18 pt-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {booking.status !== 'confirmed' && (
                      <button
                        type="button"
                        onClick={() => onConfirm(booking)}
                        disabled={isBusy}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#2E5E40] px-4 py-2 text-xs font-medium text-[#FAF7F2] hover:bg-[#254D34] disabled:opacity-40 cursor-pointer"
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Check className="h-3.5 w-3.5" />
                        )}
                        <span>Potvrdi i zaključaj</span>
                      </button>
                    )}

                    {booking.status === 'confirmed' && booking.fromServer && (
                      <button
                        type="button"
                        onClick={() => onRequestReschedule(booking)}
                        disabled={isBusy}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#C59B76]/55 bg-[#FAF7F2] px-3.5 py-2 text-xs font-medium text-[#1F1D1B] hover:bg-[#EFE6DD] disabled:opacity-40 cursor-pointer"
                      >
                        <CalendarClock className="h-3.5 w-3.5 text-[#9B724E]" />
                        <span>Pomjeri termin</span>
                      </button>
                    )}

                    {booking.status !== 'rejected' && (
                      <button
                        type="button"
                        onClick={() => onReject(booking)}
                        disabled={isBusy}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#B76E79]/45 bg-[#B76E79]/10 px-3.5 py-2 text-xs font-medium text-[#8C3D49] hover:bg-[#B76E79]/20 disabled:opacity-40 cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Odbij</span>
                      </button>
                    )}

                    {waPhone && (
                      <a
                        href={`https://wa.me/${waPhone}?text=${encodeURIComponent(
                          `Zdravo ${booking.clientName.split(' ')[0]}, javljam se iz ${SALON_CONFIG.studioName} povodom termina ${formatDateReadable(booking.date)} u ${booking.time}.`
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#3F7A54]/35 bg-[#F2F8F4] px-3.5 py-2 text-xs font-medium text-[#2A593B] hover:bg-[#E4F1E8]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>WhatsApp</span>
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleCopyReply(booking)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#C59B76]/35 bg-[#FAF7F2] px-3 py-2 text-xs font-medium text-[#5E544A] hover:bg-[#EFE6DD] cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5 text-[#C59B76]" />
                      <span>
                        {copiedReplyId === booking.id ? 'Kopirano!' : 'Odgovor'}
                      </span>
                    </button>

                    <a
                      href={buildGoogleCalendarUrl(booking)}
                      target="_blank"
                      rel="noreferrer"
                      title="Otvori u Google Kalendaru"
                      className="inline-flex items-center gap-1 rounded-full border border-[#C59B76]/35 bg-[#FFFDF9] px-3 py-2 text-xs font-medium text-[#5E544A] hover:bg-[#EFE6DD]"
                    >
                      <CalendarPlus className="h-3.5 w-3.5 text-[#9B724E]" />
                      <span className="hidden sm:inline">Kalendar</span>
                    </a>
                  </div>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onRequestDelete(booking)}
                    aria-label="Obriši zahtjev"
                    title={
                      booking.status === 'confirmed'
                        ? 'Otkaži i oslobodi termin u kalendaru'
                        : 'Obriši zahtjev'
                    }
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#9D8E80] transition-colors hover:bg-[#B76E79]/15 hover:text-[#8C3D49] disabled:opacity-40 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
