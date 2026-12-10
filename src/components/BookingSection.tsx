import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar as CalendarIcon,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  ImagePlus,
  Instagram,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { SALON_CONFIG, SERVICES, TIME_SLOTS } from '../data/salonData';
import type { BookingRequest } from '../types/salon';
import {
  buildBookingMessage,
  buildGoogleCalendarUrl,
  buildWhatsAppBookingUrl,
  formatDateReadable,
  formatDuration,
  formatMonthYear,
  generateReferenceCode,
  getTodayIso,
  sendBookingToWebhook,
  toIsoDate,
  WEEKDAYS_SHORT_MON_FIRST,
} from '../utils/bookings';
import { compressInspirationImage } from '../utils/imageCompression';

import type { BookingNavSignal } from '../App';

interface BookingSectionProps {
  selectedServiceIds: string[];
  navSignal: BookingNavSignal;
  onStepChange: (step: 1 | 2 | 3 | 4) => void;
  onToggleService: (serviceId: string) => void;
  onClearServices: () => void;
  existingBookings: BookingRequest[];
  onSubmitBooking: (booking: BookingRequest) => void;
  onNotify: (message: string, durationMs?: number) => void;
}

const STEPS = [
  { num: 1, label: 'Tretmani' },
  { num: 2, label: 'Datum i satnica' },
  { num: 3, label: 'Vaši podaci' },
  { num: 4, label: 'Slanje zahtjeva' },
] as const;

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below for iOS Safari and restricted contexts
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '0';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    textarea.style.fontSize = '16px';
    document.body.appendChild(textarea);

    const selection = document.getSelection();
    const prevRange =
      selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;

    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);

    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);

    if (prevRange && selection) {
      selection.removeAllRanges();
      selection.addRange(prevRange);
    }
    return ok;
  } catch {
    return false;
  }
}

export function BookingSection({
  selectedServiceIds,
  navSignal,
  onStepChange,
  onToggleService,
  onClearServices,
  existingBookings,
  onSubmitBooking,
  onNotify,
}: BookingSectionProps) {
  const today = useMemo(() => new Date(), []);
  const todayIso = useMemo(() => getTodayIso(), []);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Calendar state
  const [viewYear, setViewYear] = useState<number>(today.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(today.getMonth());
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedTime, setSelectedTime] = useState<string>('');

  // Client form state
  const [clientName, setClientName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');

  // Optional inspiration image state
  const [inspirationImage, setInspirationImage] = useState<string | null>(null);
  const [inspirationMeta, setInspirationMeta] = useState<{
    width: number;
    height: number;
    sizeKb: number;
  } | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [imageError, setImageError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Submitted confirmation state
  const [submittedBooking, setSubmittedBooking] =
    useState<BookingRequest | null>(null);
  const [copiedFeedback, setCopiedFeedback] = useState<string | null>(null);
  const [manualCopied, setManualCopied] = useState(false);

  const lastNavNonceRef = useRef(navSignal.nonce);

  useEffect(() => {
    onStepChange(step);
  }, [step, onStepChange]);

  useEffect(() => {
    if (navSignal.nonce !== lastNavNonceRef.current) {
      lastNavNonceRef.current = navSignal.nonce;

      if (navSignal.mode === 'jump-to-step2') {
        if (step === 4) {
          setSubmittedBooking(null);
          setCopiedFeedback(null);
          setManualCopied(false);
          setSelectedDate('');
          setSelectedTime('');
        }
        setStep(2);
      } else if (navSignal.mode === 'reset-if-completed' && step === 4) {
        setSubmittedBooking(null);
        setCopiedFeedback(null);
        setManualCopied(false);
        setSelectedDate('');
        setSelectedTime('');
        setClientName('');
        setPhone('');
        setEmail('');
        setNote('');
        setInspirationImage(null);
        setInspirationMeta(null);
        setImageError('');
        setFormError('');
        setStep(1);
      }
    }
  }, [navSignal, step]);

  const selectedServices = useMemo(
    () => SERVICES.filter((s) => selectedServiceIds.includes(s.id)),
    [selectedServiceIds]
  );

  const totalDuration = useMemo(
    () => selectedServices.reduce((sum, s) => sum + s.durationMinutes, 0),
    [selectedServices]
  );

  const totalPrice = useMemo(
    () => selectedServices.reduce((sum, s) => sum + s.priceKm, 0),
    [selectedServices]
  );

  // Calendar month cells (Monday first)
  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7;

    const cells: Array<{
      iso: string | null;
      dayNumber: number | null;
      isPast: boolean;
      isSunday: boolean;
      isToday: boolean;
    }> = [];

    for (let i = 0; i < startOffset; i += 1) {
      cells.push({
        iso: null,
        dayNumber: null,
        isPast: false,
        isSunday: false,
        isToday: false,
      });
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const iso = toIsoDate(viewYear, viewMonth, day);
      const d = new Date(viewYear, viewMonth, day);
      const isSunday = d.getDay() === 0;
      const isPast = iso < todayIso;
      const isToday = iso === todayIso;
      cells.push({
        iso,
        dayNumber: day,
        isPast,
        isSunday,
        isToday,
      });
    }

    return cells;
  }, [viewYear, viewMonth, todayIso]);

  const canGoPrevMonth =
    viewYear > today.getFullYear() ||
    (viewYear === today.getFullYear() && viewMonth > today.getMonth());

  const maxDate = new Date(today.getFullYear(), today.getMonth() + 3, 1);
  const canGoNextMonth =
    viewYear < maxDate.getFullYear() ||
    (viewYear === maxDate.getFullYear() && viewMonth < maxDate.getMonth());

  const goPrevMonth = () => {
    if (!canGoPrevMonth) return;
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (!canGoNextMonth) return;
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const confirmedSlotsForDate = useMemo(() => {
    if (!selectedDate) return new Set<string>();
    return new Set(
      existingBookings
        .filter((b) => b.date === selectedDate && b.status === 'confirmed')
        .map((b) => b.time)
    );
  }, [existingBookings, selectedDate]);

  const isSlotPassedToday = (slot: string): boolean => {
    if (selectedDate !== todayIso) return false;
    const [h, m] = slot.split(':').map(Number);
    const now = new Date();
    const slotMinutes = h * 60 + m;
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    return slotMinutes <= nowMinutes + 15;
  };

  const processInspirationFile = async (file: File) => {
    setImageError('');
    setIsCompressing(true);
    try {
      const compressed = await compressInspirationImage(file, 800, 0.7);
      setInspirationImage(compressed.dataUrl);
      setInspirationMeta({
        width: compressed.width,
        height: compressed.height,
        sizeKb: compressed.sizeKb,
      });
    } catch (err) {
      setImageError(
        err instanceof Error
          ? err.message
          : 'Nije moguće učitati odabranu sliku.'
      );
    } finally {
      setIsCompressing(false);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processInspirationFile(file);
    }
    // Reset value so the same file can be re-selected if removed
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processInspirationFile(file);
    }
  };

  const handleRemoveImage = () => {
    setInspirationImage(null);
    setInspirationMeta(null);
    setImageError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleConfirmSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (clientName.trim().length < 2) {
      setFormError('Molimo unesite vaše ime i prezime.');
      return;
    }
    if (phone.trim().length < 6) {
      setFormError('Molimo unesite ispravan broj telefona.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError('Molimo unesite ispravnu email adresu.');
      return;
    }

    const newBooking: BookingRequest = {
      id: `req-${Date.now()}`,
      referenceCode: generateReferenceCode(),
      serviceIds: selectedServices.map((s) => s.id),
      serviceNames: selectedServices.map((s) => s.name),
      totalDurationMinutes: totalDuration,
      totalPriceKm: totalPrice,
      date: selectedDate,
      time: selectedTime,
      clientName: clientName.trim(),
      phone: phone.trim(),
      email: email.trim(),
      note: note.trim(),
      inspirationImage: inspirationImage ?? undefined,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    onSubmitBooking(newBooking);
    setSubmittedBooking(newBooking);
    setStep(4);

    // Fire-and-forget background POST to Google Apps Script webhook (never blocks UI or Instagram/WhatsApp)
    void sendBookingToWebhook(newBooking);
  };

  const formattedMessage = useMemo(
    () => (submittedBooking ? buildBookingMessage(submittedBooking) : ''),
    [submittedBooking]
  );

  const whatsappUrl = useMemo(
    () => (formattedMessage ? buildWhatsAppBookingUrl(formattedMessage) : SALON_CONFIG.whatsappBaseUrl),
    [formattedMessage]
  );

  const googleCalendarUrl = useMemo(
    () => (submittedBooking ? buildGoogleCalendarUrl(submittedBooking) : ''),
    [submittedBooking]
  );

  const handleSendViaInstagram = async () => {
    if (!formattedMessage) return;
    await copyTextToClipboard(formattedMessage);
    const feedbackText =
      'Tekst zahtjeva je kopiran! Sada u Instagram poruci samo pritisni Zalijepi (Paste) i pošalji.';
    setCopiedFeedback(feedbackText);
    onNotify(feedbackText, 5000);
    window.setTimeout(() => {
      setCopiedFeedback((prev) => (prev === feedbackText ? null : prev));
    }, 6000);
    window.setTimeout(() => {
      window.open(SALON_CONFIG.instagramDmUrl, '_blank', 'noopener,noreferrer');
    }, 600);
  };

  const handleManualCopyInstagram = async () => {
    if (!formattedMessage) return;
    await copyTextToClipboard(formattedMessage);
    setManualCopied(true);
    const feedbackText =
      'Tekst zahtjeva je kopiran! Sada u Instagram poruci samo pritisni Zalijepi (Paste) i pošalji.';
    setCopiedFeedback(feedbackText);
    onNotify(feedbackText, 4000);
    window.setTimeout(() => {
      setManualCopied(false);
    }, 3000);
  };

  const handleResetFlow = () => {
    onClearServices();
    setSelectedDate('');
    setSelectedTime('');
    setClientName('');
    setPhone('');
    setEmail('');
    setNote('');
    setInspirationImage(null);
    setInspirationMeta(null);
    setImageError('');
    setFormError('');
    setSubmittedBooking(null);
    setCopiedFeedback(null);
    setManualCopied(false);
    setStep(1);
  };

  const progressPercent = ((step - 1) / (STEPS.length - 1)) * 100;

  return (
    <section
      id="zakazivanje"
      className="relative scroll-mt-24 py-20 sm:py-28 bg-[#EFE6DD]/50 border-y border-[#C59B76]/20"
    >
      {/* Subtle decorative glow */}
      <div className="pointer-events-none absolute top-16 right-0 h-80 w-80 rounded-full bg-[#C59B76]/12 blur-3xl" />
      <div className="pointer-events-none absolute bottom-12 left-0 h-72 w-72 rounded-full bg-[#B76E79]/10 blur-3xl" />

      <div className="relative mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        {/* Section Title */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.7 }}
          className="mx-auto max-w-2xl text-center"
        >
          <span className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.28em] text-[#B76E79]">
            <Sparkles className="h-3.5 w-3.5 text-[#C59B76]" />
            Zakazivanje termina
          </span>
          <h2 className="mt-3 font-serif text-4xl sm:text-5xl font-normal text-[#1F1D1B] leading-[1.08]">
            Zakažite svoj <span className="italic text-[#C59B76]">termin</span>
          </h2>
          <p className="mt-4 text-sm sm:text-base text-[#635950] font-light">
            Odaberite tretmane, datum i željenu satnicu u nekoliko jednostavnih
            koraka. Svaki zahtjev lično potvrđuje {SALON_CONFIG.ownerName}.
          </p>
        </motion.div>

        {/* Booking Shell Card */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
          className="mt-10 overflow-hidden rounded-[30px] border border-[#C59B76]/32 bg-[#FAF7F2]/92 shadow-[0_28px_70px_rgba(31,29,27,0.09)] backdrop-blur-xl"
        >
          {/* Progress Header */}
          <div className="border-b border-[#C59B76]/20 bg-[#FFFDF9]/90 px-5 py-6 sm:px-8">
            <div className="relative">
              {/* Background Track */}
              <div className="absolute top-4 left-6 right-6 h-[2px] bg-[#E8DDD1] hidden sm:block" />
              <motion.div
                initial={false}
                animate={{ width: `${progressPercent}%` }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="absolute top-4 left-6 h-[2px] bg-gradient-to-r from-[#C59B76] to-[#B76E79] hidden sm:block max-w-[calc(100%-3rem)]"
              />

              <ol className="relative z-10 grid grid-cols-4 gap-2">
                {STEPS.map((item) => {
                  const isCompleted = step > item.num;
                  const isCurrent = step === item.num;
                  const canJumpBack =
                    step < 4 && item.num < step && !submittedBooking;

                  return (
                    <li
                      key={item.num}
                      className="flex flex-col items-center text-center"
                    >
                      <button
                        type="button"
                        disabled={!canJumpBack}
                        onClick={() => {
                          if (canJumpBack) setStep(item.num);
                        }}
                        className={`flex h-8 w-8 items-center justify-center rounded-full border text-xs font-semibold transition-all ${
                          isCompleted
                            ? 'border-[#C59B76] bg-[#C59B76] text-[#1F1D1B] cursor-pointer hover:bg-[#B88B63]'
                            : isCurrent
                              ? 'border-[#1F1D1B] bg-[#1F1D1B] text-[#FAF7F2] shadow-[0_6px_16px_rgba(31,29,27,0.22)]'
                              : 'border-[#D7C8B8] bg-[#FAF7F2] text-[#9A8E82]'
                        }`}
                      >
                        {isCompleted ? (
                          <Check className="h-4 w-4" />
                        ) : (
                          item.num
                        )}
                      </button>
                      <span
                        className={`mt-2 text-[10.5px] sm:text-xs font-medium tracking-[0.04em] ${
                          isCurrent
                            ? 'text-[#1F1D1B]'
                            : isCompleted
                              ? 'text-[#8F6B4B]'
                              : 'text-[#968A7E]'
                        }`}
                      >
                        {item.label}
                      </span>
                    </li>
                  );
                })}
              </ol>

              {/* Mobile slim progress bar */}
              <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[#EAE0D5] sm:hidden">
                <motion.div
                  initial={false}
                  animate={{ width: `${(step / STEPS.length) * 100}%` }}
                  transition={{ duration: 0.4 }}
                  className="h-full rounded-full bg-gradient-to-r from-[#C59B76] to-[#B76E79]"
                />
              </div>
            </div>
          </div>

          {/* Step Body */}
          <div className="p-5 sm:p-8 lg:p-10">
            <AnimatePresence mode="wait">
              {/* STEP 1: TREATMENT SELECTION */}
              {step === 1 && (
                <motion.div
                  key="step-1"
                  initial={{ opacity: 0, x: 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -14 }}
                  transition={{ duration: 0.3 }}
                >
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#B76E79]">
                        Korak 1 od 4
                      </p>
                      <h3 className="mt-1 font-serif text-2xl sm:text-3xl font-medium text-[#1F1D1B]">
                        Izaberite jedan ili više tretmana
                      </h3>
                    </div>

                    {selectedServices.length > 0 && (
                      <button
                        type="button"
                        onClick={onClearServices}
                        className="self-start sm:self-auto text-xs font-medium text-[#8F6847] underline underline-offset-4 hover:text-[#1F1D1B] cursor-pointer"
                      >
                        Poništi izbor ({selectedServices.length})
                      </button>
                    )}
                  </div>

                  {/* Selectable 5 Exact Services List */}
                  <div className="mt-6 grid gap-3 sm:grid-cols-2">
                    {SERVICES.map((service, idx) => {
                      const checked = selectedServiceIds.includes(service.id);
                      const spanFull =
                        idx === SERVICES.length - 1 ? 'sm:col-span-2' : '';
                      return (
                        <button
                          key={service.id}
                          type="button"
                          onClick={() => onToggleService(service.id)}
                          className={`group flex items-start justify-between gap-3 rounded-2xl border p-4 sm:p-4.5 text-left transition-all cursor-pointer ${spanFull} ${
                            checked
                              ? 'border-[#C59B76] bg-gradient-to-br from-[#FFFDF9] to-[#F3E8DC] shadow-sm'
                              : 'border-[#C59B76]/22 bg-[#FFFDF9]/90 hover:border-[#C59B76]/60'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <span
                              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                                checked
                                  ? 'border-[#1F1D1B] bg-[#1F1D1B] text-[#DFC3A6]'
                                  : 'border-[#C59B76]/50 bg-[#FAF7F2]'
                              }`}
                            >
                              {checked && <Check className="h-3.5 w-3.5" />}
                            </span>
                            <div>
                              <p className="text-sm font-semibold text-[#1F1D1B] leading-snug">
                                {service.name}
                              </p>
                              <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#7A6F64]">
                                <Clock className="h-3 w-3 text-[#C59B76]" />
                                ~{formatDuration(service.durationMinutes)}
                              </p>
                            </div>
                          </div>

                          <span className="shrink-0 font-serif text-xl font-medium text-[#1F1D1B] whitespace-nowrap">
                            {service.priceKm} KM
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Live Selection Summary Bar */}
                  <div className="mt-6 rounded-2xl border border-[#C59B76]/30 bg-[#EFE6DD]/70 p-4 sm:p-5">
                    {selectedServices.length === 0 ? (
                      <p className="text-xs sm:text-sm text-[#6E6358] text-center sm:text-left">
                        Izaberite najmanje jedan tretman iznad da biste nastavili na
                        kalendar.
                      </p>
                    ) : (
                      <div className="flex flex-col gap-4">
                        <div className="flex flex-wrap gap-1.5">
                          {selectedServices.map((s) => (
                            <span
                              key={s.id}
                              className="inline-flex items-center gap-1.5 rounded-full border border-[#C59B76]/35 bg-[#FAF7F2] px-3 py-1 text-xs font-medium text-[#1F1D1B]"
                            >
                              {s.name}
                              <button
                                type="button"
                                aria-label={`Ukloni ${s.name}`}
                                onClick={() => onToggleService(s.id)}
                                className="text-[#8E7F72] hover:text-[#B76E79] cursor-pointer"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[#C59B76]/20 pt-3.5">
                          <div className="flex flex-wrap items-center gap-6">
                            <div>
                              <p className="text-[10px] uppercase tracking-[0.18em] text-[#7A6E62]">
                                Ukupno trajanje
                              </p>
                              <p className="mt-0.5 text-sm sm:text-base font-semibold text-[#1F1D1B]">
                                {formatDuration(totalDuration)}
                              </p>
                            </div>
                            <div>
                              <p className="text-[10px] uppercase tracking-[0.18em] text-[#7A6E62]">
                                Okvirna cijena
                              </p>
                              <p className="mt-0.5 font-serif text-2xl font-medium text-[#1F1D1B] leading-none">
                                {totalPrice}{' '}
                                <span className="font-sans text-xs font-semibold text-[#96704D]">
                                  KM
                                </span>
                              </p>
                            </div>
                          </div>

                          <motion.button
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            type="button"
                            onClick={() => setStep(2)}
                            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1F1D1B] px-6 py-3.5 text-xs font-medium uppercase tracking-[0.14em] text-[#FAF7F2] shadow-md transition-colors hover:bg-[#312C27] cursor-pointer"
                          >
                            <span>Izaberi datum</span>
                            <ArrowRight className="h-4 w-4 text-[#DFC3A6]" />
                          </motion.button>
                        </div>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}

              {/* STEP 2: INTERACTIVE MONTHLY CALENDAR & TIME SLOTS */}
              {step === 2 && (
                <motion.div
                  key="step-2"
                  initial={{ opacity: 0, x: 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -14 }}
                  transition={{ duration: 0.3 }}
                >
                  <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#B76E79]">
                    Korak 2 od 4
                  </p>
                  <h3 className="mt-1 font-serif text-2xl sm:text-3xl font-medium text-[#1F1D1B]">
                    Odaberite datum i slobodnu satnicu
                  </h3>

                  <div className="mt-6 grid gap-6 lg:grid-cols-12">
                    {/* Monthly Calendar */}
                    <div className="lg:col-span-7 rounded-2xl border border-[#C59B76]/25 bg-[#FFFDF9] p-4 sm:p-6">
                      <div className="flex items-center justify-between mb-5">
                        <button
                          type="button"
                          onClick={goPrevMonth}
                          disabled={!canGoPrevMonth}
                          aria-label="Prethodni mjesec"
                          className="flex h-9 w-9 items-center justify-center rounded-full border border-[#C59B76]/30 text-[#1F1D1B] transition-colors hover:bg-[#EFE6DD] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>

                        <h4 className="font-serif text-2xl font-medium text-[#1F1D1B]">
                          {formatMonthYear(viewYear, viewMonth)}
                        </h4>

                        <button
                          type="button"
                          onClick={goNextMonth}
                          disabled={!canGoNextMonth}
                          aria-label="Sljedeći mjesec"
                          className="flex h-9 w-9 items-center justify-center rounded-full border border-[#C59B76]/30 text-[#1F1D1B] transition-colors hover:bg-[#EFE6DD] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>

                      {/* Weekday labels */}
                      <div className="grid grid-cols-7 gap-1 text-center mb-2">
                        {WEEKDAYS_SHORT_MON_FIRST.map((day, idx) => (
                          <div
                            key={day}
                            className={`py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] ${
                              idx === 6 ? 'text-[#B76E79]/75' : 'text-[#84786C]'
                            }`}
                          >
                            {day}
                          </div>
                        ))}
                      </div>

                      {/* Days grid */}
                      <div className="grid grid-cols-7 gap-1.5">
                        {calendarCells.map((cell, idx) => {
                          if (!cell.iso || cell.dayNumber === null) {
                            return (
                              <div key={`empty-${idx}`} className="h-10 sm:h-11" />
                            );
                          }

                          const isDisabled = cell.isPast || cell.isSunday;
                          const isSelected = selectedDate === cell.iso;

                          return (
                            <button
                              key={cell.iso}
                              type="button"
                              disabled={isDisabled}
                              title={
                                cell.isSunday
                                  ? 'Nedjelja — neradni dan'
                                  : cell.isPast
                                    ? 'Prošli datum'
                                    : formatDateReadable(cell.iso)
                              }
                              onClick={() => {
                                setSelectedDate(cell.iso!);
                                setSelectedTime('');
                              }}
                              className={`relative flex h-10 sm:h-11 flex-col items-center justify-center rounded-xl text-xs sm:text-sm font-medium transition-all ${
                                isSelected
                                  ? 'bg-[#1F1D1B] text-[#FAF7F2] shadow-[0_8px_18px_rgba(31,29,27,0.2)] scale-[1.03] cursor-pointer'
                                  : cell.isSunday
                                    ? 'bg-[#F5ECE8]/70 text-[#B76E79]/45 line-through decoration-[#B76E79]/40 cursor-not-allowed'
                                    : cell.isPast
                                      ? 'text-[#C6BCB1] cursor-not-allowed'
                                      : 'bg-[#FAF7F2] text-[#1F1D1B] hover:bg-[#EFE6DD] hover:border-[#C59B76] border border-transparent cursor-pointer'
                              }`}
                            >
                              <span>{cell.dayNumber}</span>
                              {cell.isToday && !isSelected && (
                                <span className="absolute bottom-1 h-1 w-1 rounded-full bg-[#C59B76]" />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* Calendar Legend */}
                      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#C59B76]/18 pt-4 text-[11px] text-[#786C60]">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 rounded-full bg-[#1F1D1B]" />
                          Odabrani dan
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 rounded-full bg-[#F2DFE2] border border-[#B76E79]/40" />
                          Nedjelja (neradni dan)
                        </span>
                      </div>
                    </div>

                    {/* Time Slots Panel */}
                    <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-[#C59B76]/25 bg-[#FFFDF9] p-4 sm:p-6">
                      <div>
                        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-[#8E6A49]">
                          <Clock className="h-4 w-4 text-[#C59B76]" />
                          <span>Slobodne satnice</span>
                        </div>

                        {selectedDate ? (
                          <>
                            <p className="mt-2 font-serif text-xl text-[#1F1D1B]">
                              {formatDateReadable(selectedDate)}
                            </p>
                            <div className="mt-4 grid grid-cols-2 gap-2.5">
                              {TIME_SLOTS.map((slot) => {
                                const isBooked = confirmedSlotsForDate.has(slot);
                                const isPassed = isSlotPassedToday(slot);
                                const disabled = isBooked || isPassed;
                                const isChosen = selectedTime === slot;

                                return (
                                  <button
                                    key={slot}
                                    type="button"
                                    disabled={disabled}
                                    onClick={() => setSelectedTime(slot)}
                                    className={`flex flex-col items-center justify-center rounded-xl border py-3 px-3 text-sm font-medium transition-all ${
                                      isChosen
                                        ? 'border-[#1F1D1B] bg-[#1F1D1B] text-[#FAF7F2] shadow-md cursor-pointer'
                                        : disabled
                                          ? 'border-[#E6DDD4] bg-[#F5F0EA] text-[#B3A79C] cursor-not-allowed'
                                          : 'border-[#C59B76]/30 bg-[#FAF7F2] text-[#1F1D1B] hover:border-[#C59B76] hover:bg-[#EFE6DD]/80 cursor-pointer'
                                    }`}
                                  >
                                    <span>{slot}</span>
                                    {isBooked && (
                                      <span className="text-[10px] uppercase tracking-[0.12em] text-[#B76E79]">
                                        Zauzeto
                                      </span>
                                    )}
                                    {!isBooked && isPassed && (
                                      <span className="text-[10px] uppercase tracking-[0.12em] text-[#A29589]">
                                        Prošlo
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </>
                        ) : (
                          <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#C59B76]/35 bg-[#FAF7F2] px-4 py-10 text-center">
                            <CalendarIcon className="h-7 w-7 text-[#C59B76]" />
                            <p className="mt-3 text-sm font-medium text-[#1F1D1B]">
                              Prvo odaberite datum
                            </p>
                            <p className="mt-1 text-xs text-[#786D62]">
                              Kliknite na slobodan radni dan u kalendaru (pon–sub) za
                              prikaz termina.
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="mt-6 rounded-xl bg-[#EFE6DD]/65 p-3.5 text-xs text-[#645A50]">
                        Odabrani tretmani ({selectedServices.length}):{' '}
                        <strong className="text-[#1F1D1B]">
                          {formatDuration(totalDuration)} • {totalPrice} KM
                        </strong>
                      </div>
                    </div>
                  </div>

                  {/* Step 2 Actions */}
                  <div className="mt-6 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="inline-flex items-center gap-2 rounded-full border border-[#C59B76]/45 bg-[#FFFDF9] px-5 py-3 text-xs font-medium uppercase tracking-[0.14em] text-[#1F1D1B] transition-colors hover:bg-[#EFE6DD] cursor-pointer"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      <span>Nazad</span>
                    </button>

                    <motion.button
                      whileHover={
                        selectedDate && selectedTime ? { scale: 1.02 } : undefined
                      }
                      whileTap={
                        selectedDate && selectedTime ? { scale: 0.98 } : undefined
                      }
                      type="button"
                      disabled={!selectedDate || !selectedTime}
                      onClick={() => setStep(3)}
                      className="inline-flex items-center gap-2 rounded-full bg-[#1F1D1B] px-6 py-3.5 text-xs font-medium uppercase tracking-[0.14em] text-[#FAF7F2] shadow-md transition-all hover:bg-[#312C27] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <span>Nastavi na podatke</span>
                      <ArrowRight className="h-4 w-4 text-[#DFC3A6]" />
                    </motion.button>
                  </div>
                </motion.div>
              )}

              {/* STEP 3: CLIENT DETAILS + INSPIRATION IMAGE UPLOAD */}
              {step === 3 && (
                <motion.div
                  key="step-3"
                  initial={{ opacity: 0, x: 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -14 }}
                  transition={{ duration: 0.3 }}
                >
                  <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#B76E79]">
                    Korak 3 od 4
                  </p>
                  <h3 className="mt-1 font-serif text-2xl sm:text-3xl font-medium text-[#1F1D1B]">
                    Unesite vaše podatke i inspiraciju
                  </h3>

                  <form
                    onSubmit={handleConfirmSubmit}
                    className="mt-6 grid gap-6 lg:grid-cols-12"
                  >
                    <div className="lg:col-span-7 space-y-4">
                      <div>
                        <label
                          htmlFor="booking-name"
                          className="block text-xs font-medium uppercase tracking-[0.14em] text-[#63594F] mb-1.5"
                        >
                          Ime i prezime *
                        </label>
                        <div className="relative">
                          <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#C59B76]" />
                          <input
                            id="booking-name"
                            type="text"
                            required
                            value={clientName}
                            onChange={(e) => setClientName(e.target.value)}
                            placeholder="npr. Jelena Marković"
                            className="w-full rounded-xl border border-[#C59B76]/35 bg-[#FFFDF9] py-3 pl-10 pr-4 text-sm text-[#1F1D1B] placeholder:text-[#A89C90] focus:border-[#C59B76] focus:outline-none focus:ring-2 focus:ring-[#C59B76]/25"
                          />
                        </div>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="booking-phone"
                            className="block text-xs font-medium uppercase tracking-[0.14em] text-[#63594F] mb-1.5"
                          >
                            Broj telefona *
                          </label>
                          <div className="relative">
                            <Phone className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#C59B76]" />
                            <input
                              id="booking-phone"
                              type="tel"
                              required
                              value={phone}
                              onChange={(e) => setPhone(e.target.value)}
                              placeholder="+387 66 ..."
                              className="w-full rounded-xl border border-[#C59B76]/35 bg-[#FFFDF9] py-3 pl-10 pr-4 text-sm text-[#1F1D1B] placeholder:text-[#A89C90] focus:border-[#C59B76] focus:outline-none focus:ring-2 focus:ring-[#C59B76]/25"
                            />
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="booking-email"
                            className="block text-xs font-medium uppercase tracking-[0.14em] text-[#63594F] mb-1.5"
                          >
                            Email adresa *
                          </label>
                          <div className="relative">
                            <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#B76E79]" />
                            <input
                              id="booking-email"
                              type="email"
                              required
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              placeholder="tvoj.email@gmail.com"
                              className="w-full rounded-xl border border-[#C59B76]/35 bg-[#FFFDF9] py-3 pl-10 pr-4 text-sm text-[#1F1D1B] placeholder:text-[#A89C90] focus:border-[#C59B76] focus:outline-none focus:ring-2 focus:ring-[#C59B76]/25"
                            />
                          </div>
                          <p className="mt-1.5 text-[11px] leading-snug text-[#7D7064]">
                            Na ovu adresu će ti automatski stići pregled tvog
                            zahtjeva za termin.
                          </p>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="booking-note"
                          className="block text-xs font-medium uppercase tracking-[0.14em] text-[#63594F] mb-1.5"
                        >
                          Napomena (opciono)
                        </label>
                        <textarea
                          id="booking-note"
                          rows={2}
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          placeholder="npr. skidanje starog materijala, frenč, željeni oblik..."
                          className="w-full rounded-xl border border-[#C59B76]/35 bg-[#FFFDF9] p-3.5 text-sm text-[#1F1D1B] placeholder:text-[#A89C90] focus:border-[#C59B76] focus:outline-none focus:ring-2 focus:ring-[#C59B76]/25 resize-none"
                        />
                      </div>

                      {/* Optional Inspiration Photo Upload with Canvas Compression */}
                      <div>
                        <span className="block text-xs font-medium uppercase tracking-[0.14em] text-[#63594F] mb-1.5">
                          Slika željenog dizajna / inspiracije (opciono)
                        </span>

                        <input
                          ref={fileInputRef}
                          id="booking-inspiration-upload"
                          type="file"
                          accept="image/*"
                          onChange={handleFileInputChange}
                          className="sr-only"
                        />

                        {!inspirationImage ? (
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => fileInputRef.current?.click()}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                fileInputRef.current?.click();
                              }
                            }}
                            onDragOver={(e) => {
                              e.preventDefault();
                              setIsDraggingFile(true);
                            }}
                            onDragLeave={() => setIsDraggingFile(false)}
                            onDrop={handleDrop}
                            className={`flex flex-col items-center justify-center rounded-2xl border border-dashed px-4 py-6 text-center transition-all cursor-pointer ${
                              isDraggingFile
                                ? 'border-[#C59B76] bg-[#F5EBE0]/90 scale-[1.01]'
                                : 'border-[#C59B76]/45 bg-[#FFFDF9] hover:border-[#C59B76] hover:bg-[#FAF4EC]'
                            }`}
                          >
                            {isCompressing ? (
                              <>
                                <Loader2 className="h-6 w-6 animate-spin text-[#C59B76]" />
                                <p className="mt-2.5 text-xs font-medium text-[#5F554B]">
                                  Prilagođavanje fotografije...
                                </p>
                              </>
                            ) : (
                              <>
                                <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#C59B76]/35 bg-[#EFE6DD]/80 text-[#9B724E]">
                                  <ImagePlus className="h-4 w-4" />
                                </div>
                                <p className="mt-2.5 text-xs sm:text-[13px] font-medium text-[#1F1D1B]">
                                  Dodaj fotografiju željenog dizajna
                                </p>
                                <p className="mt-1 text-[11px] text-[#7D7064]">
                                  Klikni da izabereš sa uređaja ili prevuci sliku
                                  ovdje
                                </p>
                              </>
                            )}
                          </div>
                        ) : (
                          <div className="flex items-center gap-4 rounded-2xl border border-[#C59B76]/40 bg-[#FFFDF9] p-3.5 shadow-xs">
                            <img
                              src={inspirationImage}
                              alt="Pregled priložene slike željenog dizajna"
                              className="h-20 w-20 shrink-0 rounded-xl object-cover border border-[#C59B76]/30"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs sm:text-sm font-semibold text-[#1F1D1B]">
                                Slika inspiracije priložena
                              </p>
                              {inspirationMeta && (
                                <p className="mt-0.5 text-[11px] text-[#7D7064]">
                                  Optimizovano ({inspirationMeta.width}×
                                  {inspirationMeta.height}px •{' '}
                                  {inspirationMeta.sizeKb} KB)
                                </p>
                              )}
                              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => fileInputRef.current?.click()}
                                  className="rounded-full border border-[#C59B76]/40 bg-[#FAF7F2] px-3 py-1 text-[11px] font-medium text-[#5A4E43] hover:bg-[#EFE6DD] cursor-pointer"
                                >
                                  Zamijeni
                                </button>
                                <button
                                  type="button"
                                  onClick={handleRemoveImage}
                                  className="inline-flex items-center gap-1 rounded-full border border-[#B76E79]/35 bg-[#B76E79]/10 px-3 py-1 text-[11px] font-medium text-[#8C3B48] hover:bg-[#B76E79]/20 cursor-pointer"
                                >
                                  <Trash2 className="h-3 w-3" />
                                  <span>Ukloni sliku</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        )}

                        {imageError && (
                          <p className="mt-1.5 text-xs font-medium text-[#8C3B48]">
                            {imageError}
                          </p>
                        )}
                      </div>

                      {formError && (
                        <div className="flex items-center gap-2 rounded-xl border border-[#B76E79]/40 bg-[#B76E79]/10 px-4 py-3 text-xs font-medium text-[#8C3B48]">
                          <AlertCircle className="h-4 w-4 shrink-0" />
                          <span>{formError}</span>
                        </div>
                      )}
                    </div>

                    {/* Booking Recap Card */}
                    <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-[#C59B76]/30 bg-[#EFE6DD]/65 p-5">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8E6947]">
                          Pregled vašeg zahtjeva
                        </p>

                        <div className="mt-4 space-y-3 border-b border-[#C59B76]/20 pb-4 text-sm">
                          <div className="flex justify-between gap-2">
                            <span className="text-[#6F6459]">Datum</span>
                            <span className="font-medium text-[#1F1D1B] text-right">
                              {formatDateReadable(selectedDate)}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-[#6F6459]">Željena satnica</span>
                            <span className="font-medium text-[#1F1D1B]">
                              {selectedTime}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-[#6F6459]">Trajanje</span>
                            <span className="font-medium text-[#1F1D1B]">
                              {formatDuration(totalDuration)}
                            </span>
                          </div>
                        </div>

                        <div className="mt-4">
                          <p className="text-[11px] uppercase tracking-[0.16em] text-[#7D7063]">
                            Odabrani tretmani
                          </p>
                          <ul className="mt-2 space-y-1.5">
                            {selectedServices.map((s) => (
                              <li
                                key={s.id}
                                className="flex items-center justify-between gap-2 text-xs sm:text-[13px] text-[#1F1D1B]"
                              >
                                <span className="truncate">{s.name}</span>
                                <span className="shrink-0 font-medium text-[#7D5B3D]">
                                  {s.priceKm} KM
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="mt-4 flex items-baseline justify-between border-t border-[#C59B76]/20 pt-3.5">
                          <span className="text-xs uppercase tracking-[0.16em] text-[#6F6459]">
                            Okvirno ukupno
                          </span>
                          <span className="font-serif text-3xl font-medium text-[#1F1D1B]">
                            {totalPrice}{' '}
                            <span className="font-sans text-xs font-semibold text-[#96704D]">
                              KM
                            </span>
                          </span>
                        </div>
                      </div>

                      <p className="mt-4 rounded-xl bg-[#FAF7F2]/80 px-3.5 py-2.5 text-[11px] leading-relaxed text-[#6E6257]">
                        Napomena: Slanjem zahtjeva termin nije automatski zaključan
                        dok ne dobijete potvrdu salona.
                      </p>
                    </div>

                    {/* Step 3 Footer Buttons */}
                    <div className="lg:col-span-12 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setStep(2)}
                        className="inline-flex items-center justify-center gap-2 rounded-full border border-[#C59B76]/45 bg-[#FFFDF9] px-5 py-3.5 text-xs font-medium uppercase tracking-[0.14em] text-[#1F1D1B] transition-colors hover:bg-[#EFE6DD] cursor-pointer"
                      >
                        <ArrowLeft className="h-4 w-4" />
                        <span>Nazad na kalendar</span>
                      </button>

                      <motion.button
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        type="submit"
                        disabled={isCompressing}
                        className="inline-flex items-center justify-center gap-2 rounded-full bg-[#1F1D1B] px-7 py-4 text-xs font-medium uppercase tracking-[0.15em] text-[#FAF7F2] shadow-[0_14px_30px_rgba(31,29,27,0.18)] transition-colors hover:bg-[#312C27] disabled:opacity-50 cursor-pointer"
                      >
                        <Send className="h-3.5 w-3.5 text-[#DFC3A6]" />
                        <span>Pripremi zahtjev za termin</span>
                      </motion.button>
                    </div>
                  </form>
                </motion.div>
              )}

              {/* STEP 4: PENDING CONFIRMATION & 2-BUTTON HANDOFF (INSTAGRAM + WHATSAPP ONLY) */}
              {step === 4 && submittedBooking && (
                <motion.div
                  key="step-4"
                  initial={{ opacity: 0, scale: 0.98, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.35 }}
                >
                  {/* Pending Status Hero Banner */}
                  <div className="flex flex-col items-center text-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#C59B76]/50 bg-gradient-to-br from-[#F7E9D7] to-[#EFE6DD] text-[#9A6F47] shadow-sm">
                      <Clock className="h-6 w-6" />
                    </div>

                    <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#C59B76]/55 bg-[#C59B76]/15 px-4 py-1.5 text-xs font-semibold text-[#7A5432]">
                      <span className="h-2 w-2 rounded-full bg-[#C59B76] animate-pulse" />
                      <span>Zahtjev spreman – čeka potvrdu salona</span>
                    </div>

                    <h3 className="mt-4 font-serif text-3xl sm:text-4xl font-normal text-[#1F1D1B]">
                      Hvala, {submittedBooking.clientName.split(' ')[0]}!
                    </h3>
                    <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#5F554B] font-light">
                      Vaš zahtjev je zabilježen pod oznakom{' '}
                      <strong className="font-mono font-semibold text-[#1F1D1B]">
                        #{submittedBooking.referenceCode}
                      </strong>
                      . <strong>Termin nije automatski zaključan</strong> — izaberite
                      jedan od načina ispod da jednim klikom pošaljete zahtjev{' '}
                      {SALON_CONFIG.ownerName === 'Teodora'
                        ? 'Teodori'
                        : SALON_CONFIG.ownerName}{' '}
                      radi konačne potvrde.
                    </p>
                  </div>

                  {/* Summary Card + 2-Button Action Panel */}
                  <div className="mt-8 grid gap-6 lg:grid-cols-12">
                    {/* Summary Details Card */}
                    <div className="lg:col-span-6 rounded-2xl border border-[#C59B76]/32 bg-[#FFFDF9] p-5 sm:p-6 shadow-xs">
                      <div className="flex items-center justify-between border-b border-[#C59B76]/18 pb-3.5">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8E6A49]">
                          Detalji zahtjeva
                        </span>
                        <span className="font-mono text-xs font-semibold text-[#1F1D1B]">
                          #{submittedBooking.referenceCode}
                        </span>
                      </div>

                      <dl className="mt-4 space-y-3 text-sm">
                        <div className="flex justify-between gap-3">
                          <dt className="text-[#776B5F]">Status</dt>
                          <dd className="font-medium text-[#9A6A3E]">
                            Čeka potvrdu salona
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-[#776B5F]">Datum</dt>
                          <dd className="font-medium text-[#1F1D1B] text-right">
                            {formatDateReadable(submittedBooking.date)}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-[#776B5F]">Satnica</dt>
                          <dd className="font-medium text-[#1F1D1B]">
                            {submittedBooking.time}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-[#776B5F]">Tretmani</dt>
                          <dd className="font-medium text-[#1F1D1B] text-right">
                            {submittedBooking.serviceNames.join(', ')}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-[#776B5F]">Trajanje / Cijena</dt>
                          <dd className="font-medium text-[#1F1D1B]">
                            {formatDuration(submittedBooking.totalDurationMinutes)} •{' '}
                            {submittedBooking.totalPriceKm} KM
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-[#776B5F]">Klijent</dt>
                          <dd className="font-medium text-[#1F1D1B] text-right">
                            {submittedBooking.clientName} ({submittedBooking.phone})
                          </dd>
                        </div>
                        {submittedBooking.email && (
                          <div className="flex justify-between gap-3">
                            <dt className="text-[#776B5F]">Email</dt>
                            <dd className="font-medium text-[#B76E79] break-all text-right">
                              {submittedBooking.email}
                            </dd>
                          </div>
                        )}
                        {submittedBooking.note && (
                          <div className="rounded-xl bg-[#FAF7F2] p-3 text-xs text-[#5E544A]">
                            <span className="font-semibold text-[#1F1D1B]">
                              Napomena:{' '}
                            </span>
                            {submittedBooking.note}
                          </div>
                        )}
                        {submittedBooking.inspirationImage && (
                          <div className="flex items-center gap-3.5 rounded-xl border border-[#C59B76]/28 bg-[#FAF7F2] p-3">
                            <img
                              src={submittedBooking.inspirationImage}
                              alt="Priložena slika željenog dizajna"
                              className="h-16 w-16 shrink-0 rounded-lg object-cover border border-[#C59B76]/30"
                            />
                            <div>
                              <p className="text-xs font-semibold text-[#1F1D1B]">
                                Slika željenog dizajna
                              </p>
                              <p className="mt-0.5 text-[11px] text-[#75695D]">
                                Priložena uz vaš zahtjev za termin.
                              </p>
                            </div>
                          </div>
                        )}
                      </dl>

                      {/* Add to Google Calendar button */}
                      {googleCalendarUrl && (
                        <div className="mt-5 border-t border-[#C59B76]/18 pt-4">
                          <a
                            href={googleCalendarUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-[#C59B76]/45 bg-[#FAF7F2] px-4 py-2.5 text-xs font-medium tracking-[0.05em] text-[#1F1D1B] transition-colors hover:bg-[#EFE6DD] hover:border-[#C59B76]"
                          >
                            <CalendarPlus className="h-4 w-4 text-[#9B724E]" />
                            <span>Dodaj u Google Kalendar</span>
                          </a>
                        </div>
                      )}
                    </div>

                    {/* Exclusively 2 1-Click Send Buttons: Instagram + WhatsApp */}
                    <div className="lg:col-span-6 flex flex-col justify-between rounded-2xl border border-[#C59B76]/30 bg-[#EFE6DD]/65 p-5 sm:p-6">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8E6A49]">
                          Pošaljite zahtjev na potvrdu
                        </p>

                        <div className="mt-4 flex flex-col gap-2.5">
                          {/* Button 1: Send to Instagram (copy + 600ms delay + open ig.me) */}
                          <motion.button
                            whileHover={{ scale: 1.015 }}
                            whileTap={{ scale: 0.985 }}
                            type="button"
                            onClick={handleSendViaInstagram}
                            className="w-full inline-flex items-center justify-center gap-2.5 rounded-full bg-[#1F1D1B] px-5 py-4 text-xs sm:text-[13px] font-medium tracking-[0.06em] text-[#FAF7F2] shadow-[0_14px_28px_rgba(31,29,27,0.18)] transition-colors hover:bg-[#312C28] cursor-pointer"
                          >
                            <Instagram className="h-4 w-4 text-[#DFC3A6]" />
                            <span>Pošalji na Instagram</span>
                          </motion.button>

                          {/* Manual Copy Button for Instagram */}
                          <motion.button
                            whileHover={{ scale: 1.01 }}
                            whileTap={{ scale: 0.985 }}
                            type="button"
                            onClick={handleManualCopyInstagram}
                            className={`w-full inline-flex items-center justify-center gap-2 rounded-full border px-5 py-3 text-xs font-medium tracking-[0.05em] transition-all cursor-pointer ${
                              manualCopied
                                ? 'border-[#3F7A54]/50 bg-[#EBF4EE] text-[#285A3A]'
                                : 'border-[#C59B76]/50 bg-[#FFFDF9] text-[#4E433A] hover:bg-[#FAF7F2] hover:border-[#C59B76]'
                            }`}
                          >
                            {manualCopied ? (
                              <>
                                <Check className="h-4 w-4 text-[#3F7A54]" />
                                <span>Kopirano ✓</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5 text-[#9B724E]" />
                                <span>Kopiraj poruku za Instagram</span>
                              </>
                            )}
                          </motion.button>

                          {/* Button 2: WhatsApp */}
                          <motion.a
                            whileHover={{ scale: 1.015 }}
                            whileTap={{ scale: 0.985 }}
                            href={whatsappUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="w-full inline-flex items-center justify-center gap-2.5 rounded-full border border-[#C59B76]/55 bg-[#FAF7F2] px-5 py-4 text-xs sm:text-[13px] font-medium tracking-[0.06em] text-[#1F1D1B] shadow-xs transition-colors hover:bg-[#FFFDF9] hover:border-[#C59B76]"
                          >
                            <MessageCircle className="h-4 w-4 text-[#3F7A54]" />
                            <span>Pošalji putem WhatsApp-a</span>
                          </motion.a>
                        </div>

                        {/* Copy Feedback Banner */}
                        <AnimatePresence>
                          {copiedFeedback && (
                            <motion.div
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -6 }}
                              role="status"
                              className="mt-3 flex items-start gap-2 rounded-xl border border-[#3F7A54]/35 bg-[#F2F8F4] px-3.5 py-2.5 text-xs font-medium text-[#2A593B]"
                            >
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#3F7A54]" />
                              <span className="leading-snug">{copiedFeedback}</span>
                            </motion.div>
                          )}
                        </AnimatePresence>

                        {/* Explanatory Note for Instagram Paste Behavior */}
                        <p className="mt-3.5 text-[11.5px] leading-relaxed text-[#6E6257]">
                          Instagram ne podržava automatski unos teksta — klikom na
                          dugme poruka se automatski kopira, samo je nalijepi u chat.
                        </p>

                        {submittedBooking.inspirationImage && (
                          <p className="mt-1.5 text-[11px] leading-relaxed text-[#7D7064]">
                            Ako si priložila sliku željenog dizajna, pošalji je
                            direktno u chat nakon što se otvori Instagram ili
                            WhatsApp.
                          </p>
                        )}

                        {/* Formatted Message Preview */}
                        <div className="mt-4 rounded-xl border border-[#C59B76]/22 bg-[#FAF7F2]/85 p-3.5">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8A7D70] mb-1.5">
                            Pregled pripremljene poruke
                          </p>
                          <pre className="whitespace-pre-wrap font-sans text-[11.5px] leading-relaxed text-[#544B42] max-h-36 overflow-y-auto">
                            {formattedMessage}
                          </pre>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleResetFlow}
                        className="mt-5 inline-flex items-center justify-center gap-2 rounded-full border border-[#1F1D1B]/20 px-4 py-2.5 text-xs font-medium text-[#5A5047] transition-colors hover:border-[#1F1D1B]/45 hover:text-[#1F1D1B] cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Pošalji novi zahtjev</span>
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
