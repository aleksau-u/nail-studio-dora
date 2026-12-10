import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar,
  CalendarPlus,
  Check,
  Clock,
  Copy,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Trash2,
  Unlock,
  X,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import { SALON_CONFIG } from '../data/salonData';
import type { BookingRequest, BookingStatus } from '../types/salon';
import {
  buildGoogleCalendarUrl,
  formatDateReadable,
  formatDuration,
} from '../utils/bookings';

interface AdminModalProps {
  open: boolean;
  onClose: () => void;
  bookings: BookingRequest[];
  onUpdateStatus: (id: string, status: BookingStatus) => void;
  onDeleteBooking: (id: string) => void;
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

export function AdminModal({
  open,
  onClose,
  bookings,
  onUpdateStatus,
  onDeleteBooking,
}: AdminModalProps) {
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | BookingStatus>('all');
  const [copiedReplyId, setCopiedReplyId] = useState<string | null>(null);
  const [zoomedPhoto, setZoomedPhoto] = useState<{
    src: string;
    clientName: string;
    referenceCode: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (zoomedPhoto) {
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
  }, [open, onClose, zoomedPhoto]);

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === SALON_CONFIG.adminPin) {
      setUnlocked(true);
      setPinError(false);
      setPinInput('');
    } else {
      setPinError(true);
      setPinInput('');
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
    all: bookings.length,
    pending: bookings.filter((b) => b.status === 'pending').length,
    confirmed: bookings.filter((b) => b.status === 'confirmed').length,
    rejected: bookings.filter((b) => b.status === 'rejected').length,
  };

  const filteredBookings =
    statusFilter === 'all'
      ? bookings
      : bookings.filter((b) => b.status === statusFilter);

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
            className="fixed inset-0 z-[90] flex items-center justify-center bg-[#0A0A0A]/80 p-4 sm:p-6 backdrop-blur-lg"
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
                unlocked ? 'max-w-4xl max-h-[88vh] flex flex-col' : 'max-w-md'
              }`}
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-[#C59B76]/22 bg-[#FFFDF9] px-6 py-4">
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
                    <button
                      type="button"
                      onClick={() => setUnlocked(false)}
                      className="rounded-full border border-[#C59B76]/35 px-3 py-1.5 text-[11px] font-medium text-[#6B5F54] hover:bg-[#EFE6DD] cursor-pointer"
                    >
                      Zaključaj
                    </button>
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
                    Pristup za upravljanje zahtjevima za termine (PIN: 1234).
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
                <div className="flex flex-col overflow-hidden">
                  {/* Stats & Filter Bar */}
                  <div className="border-b border-[#C59B76]/18 bg-[#EFE6DD]/45 px-6 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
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

                      <span className="inline-flex items-center gap-1.5 text-[11px] text-[#7A6D60]">
                        <ShieldCheck className="h-3.5 w-3.5 text-[#C59B76]" />
                        Sačuvano na ovom uređaju
                      </span>
                    </div>
                  </div>

                  {/* Bookings List */}
                  <div className="overflow-y-auto p-5 sm:p-6 space-y-4">
                    {filteredBookings.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-[#C59B76]/35 bg-[#FFFDF9] py-12 text-center text-sm text-[#7B6E62]">
                        Trenutno nema zahtjeva u ovoj kategoriji.
                      </div>
                    ) : (
                      filteredBookings.map((booking) => {
                        const badge = STATUS_BADGE[booking.status];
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
                                  onClick={() =>
                                    onUpdateStatus(booking.id, 'confirmed')
                                  }
                                  disabled={booking.status === 'confirmed'}
                                  className="inline-flex items-center gap-1.5 rounded-full bg-[#2E5E40] px-4 py-2 text-xs font-medium text-[#FAF7F2] transition-opacity hover:bg-[#254D34] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  <span>Potvrdi termin</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateStatus(booking.id, 'rejected')
                                  }
                                  disabled={booking.status === 'rejected'}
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
                                  <span>Dodaj u Google Kalendar</span>
                                </a>
                              </div>

                              <button
                                type="button"
                                onClick={() => onDeleteBooking(booking.id)}
                                aria-label="Obriši zahtjev"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#9D8E80] transition-colors hover:bg-[#B76E79]/15 hover:text-[#8C3D49] cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </article>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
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
