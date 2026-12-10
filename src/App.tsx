import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2 } from 'lucide-react';
import { AdminModal } from './components/AdminModal';
import { BookingSection } from './components/BookingSection';
import { Hero } from './components/Hero';
import { InstagramBanner } from './components/InstagramBanner';
import { LocationFooter } from './components/LocationFooter';
import { Navbar } from './components/Navbar';
import { Preloader } from './components/Preloader';
import { ServicesSection } from './components/ServicesSection';
import { StudioInfoSection } from './components/StudioInfoSection';
import { SERVICES } from './data/salonData';
import type {
  BookingRequest,
  BookingStatus,
  StudioSettings,
} from './types/salon';
import {
  DEFAULT_STUDIO_SETTINGS,
  fetchStudioConfig,
  loadBookings,
  saveBookings,
} from './utils/bookings';

export interface BookingNavSignal {
  nonce: number;
  mode: 'reset-if-completed' | 'jump-to-step2';
}

export function App() {
  const isAdminHashOnLoad =
    typeof window !== 'undefined' && window.location.hash === '#admin';

  const [showPreloader, setShowPreloader] = useState(!isAdminHashOnLoad);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [bookingStep, setBookingStep] = useState<1 | 2 | 3 | 4>(1);
  const [bookingNavSignal, setBookingNavSignal] = useState<BookingNavSignal>({
    nonce: 0,
    mode: 'reset-if-completed',
  });
  const [bookings, setBookings] = useState<BookingRequest[]>(() =>
    loadBookings()
  );
  const [studioSettings, setStudioSettings] = useState<StudioSettings>(
    DEFAULT_STUDIO_SETTINGS
  );
  const [adminOpen, setAdminOpen] = useState(isAdminHashOnLoad);
  const [calendarRefreshNonce, setCalendarRefreshNonce] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    saveBookings(bookings);
  }, [bookings]);

  useEffect(() => {
    let active = true;
    fetchStudioConfig().then((cfg) => {
      if (active) setStudioSettings(cfg);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      if (window.location.hash === '#admin') {
        setShowPreloader(false);
        setAdminOpen(true);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handlePreloaderComplete = useCallback(() => {
    setShowPreloader(false);
  }, []);

  const showToast = useCallback((message: string, durationMs = 3800) => {
    setToastMessage(message);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
    }, durationMs);
  }, []);

  const scrollToSection = useCallback((selector: string) => {
    const el = document.querySelector(selector);
    if (!el) return;
    const elementTop = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({
      top: Math.max(0, elementTop - 88),
      behavior: 'smooth',
    });
  }, []);

  const scrollToBooking = useCallback(
    (mode: 'reset-if-completed' | 'jump-to-step2' = 'reset-if-completed') => {
      if (mode === 'reset-if-completed' && bookingStep === 4) {
        setSelectedServiceIds([]);
      }

      // BookingSection handles step transition + smooth scroll directly to bookingCardRef (-90px)
      setBookingNavSignal((prev) => ({
        nonce: prev.nonce + 1,
        mode,
      }));
    },
    [bookingStep]
  );

  const handleSelectFromMenu = useCallback(
    (serviceId: string) => {
      setSelectedServiceIds((prev) => {
        if (bookingStep === 4) return [serviceId];
        return prev.includes(serviceId) ? prev : [...prev, serviceId];
      });
      const service = SERVICES.find((s) => s.id === serviceId);
      if (service) {
        showToast(`"${service.name}" odabran — izaberite datum i satnicu.`);
      }
      scrollToBooking('jump-to-step2');
    },
    [bookingStep, scrollToBooking, showToast]
  );

  const handleToggleService = useCallback((serviceId: string) => {
    setSelectedServiceIds((prev) =>
      prev.includes(serviceId)
        ? prev.filter((id) => id !== serviceId)
        : [...prev, serviceId]
    );
  }, []);

  const handleClearServices = useCallback(() => {
    setSelectedServiceIds([]);
  }, []);

  const handleSubmitBooking = useCallback((booking: BookingRequest) => {
    setBookings((prev) => [booking, ...prev]);
  }, []);

  const handleUpdateBookingStatus = useCallback(
    (id: string, status: BookingStatus) => {
      setBookings((prev) =>
        prev.map((b) => (b.id === id ? { ...b, status } : b))
      );
    },
    []
  );

  const handleDeleteBooking = useCallback((id: string) => {
    setBookings((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const pendingCount = bookings.filter((b) => b.status === 'pending').length;

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1F1D1B]">
      {/* Luxury Full-Screen Dark Preloader */}
      <AnimatePresence>
        {showPreloader && <Preloader onComplete={handlePreloaderComplete} />}
      </AnimatePresence>

      {/* Glassmorphic Navigation */}
      <Navbar
        selectedServiceCount={selectedServiceIds.length}
        onBookClick={() => scrollToBooking('reset-if-completed')}
        onNavigate={scrollToSection}
      />

      {/* Pure Editorial Typographic Digital Booking & Menu Experience */}
      <main>
        <Hero
          onBookClick={() => scrollToBooking('reset-if-completed')}
          onMenuClick={() => scrollToSection('#cjenovnik')}
        />

        <ServicesSection
          selectedServiceIds={selectedServiceIds}
          onSelectService={handleSelectFromMenu}
        />

        <InstagramBanner />

        <StudioInfoSection />

        <BookingSection
          selectedServiceIds={selectedServiceIds}
          navSignal={bookingNavSignal}
          calendarRefreshNonce={calendarRefreshNonce}
          studioSettings={studioSettings}
          onStepChange={setBookingStep}
          onToggleService={handleToggleService}
          onClearServices={handleClearServices}
          existingBookings={bookings}
          onSubmitBooking={handleSubmitBooking}
        />
      </main>

      {/* Location + Obsidian Footer */}
      <LocationFooter
        pendingCount={pendingCount}
        onOpenAdmin={() => setAdminOpen(true)}
        onBookClick={() => scrollToBooking('reset-if-completed')}
        onNavigate={scrollToSection}
      />

      {/* Full Studio Panel Dashboard (BookingPulse style) */}
      <AdminModal
        open={adminOpen}
        onClose={() => {
          setAdminOpen(false);
          if (window.location.hash === '#admin') {
            window.history.replaceState(null, '', window.location.pathname);
          }
        }}
        bookings={bookings}
        studioSettings={studioSettings}
        onStudioSettingsUpdated={setStudioSettings}
        onUpdateStatus={handleUpdateBookingStatus}
        onDeleteBooking={handleDeleteBooking}
        onCalendarMutated={() => setCalendarRefreshNonce((n) => n + 1)}
      />

      {/* Subtle Floating Toast Feedback */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.25 }}
            className="fixed bottom-5 left-4 right-4 sm:left-auto sm:right-5 z-[80] sm:max-w-md rounded-2xl border border-[#C59B76]/50 bg-[#1F1D1B]/95 px-4 py-3.5 text-xs sm:text-[13px] font-medium text-[#FAF7F2] shadow-2xl backdrop-blur-md"
            role="status"
            aria-live="polite"
          >
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#DFC3A6]" />
              <span className="leading-snug">{toastMessage}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;
