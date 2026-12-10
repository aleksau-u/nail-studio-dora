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
import type { BookingRequest, BookingStatus } from './types/salon';
import { loadBookings, saveBookings } from './utils/bookings';

export function App() {
  const [showPreloader, setShowPreloader] = useState(true);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [selectionNonce, setSelectionNonce] = useState(0);
  const [bookings, setBookings] = useState<BookingRequest[]>(() =>
    loadBookings()
  );
  const [adminOpen, setAdminOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    saveBookings(bookings);
  }, [bookings]);

  const handlePreloaderComplete = useCallback(() => {
    setShowPreloader(false);
  }, []);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
    }, 3200);
  }, []);

  const scrollToSection = useCallback((selector: string) => {
    const el = document.querySelector(selector);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleSelectFromMenu = useCallback(
    (serviceId: string) => {
      setSelectedServiceIds((prev) =>
        prev.includes(serviceId) ? prev : [...prev, serviceId]
      );
      setSelectionNonce((n) => n + 1);
      const service = SERVICES.find((s) => s.id === serviceId);
      if (service) {
        showToast(`"${service.name}" dodat u vaš zahtjev za termin.`);
      }
      scrollToSection('#zakazivanje');
    },
    [scrollToSection, showToast]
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
        onBookClick={() => scrollToSection('#zakazivanje')}
      />

      {/* Pure Editorial Typographic Digital Booking & Menu Experience */}
      <main>
        <Hero
          onBookClick={() => scrollToSection('#zakazivanje')}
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
          selectionNonce={selectionNonce}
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
      />

      {/* Discreet Owner Requests Modal (PIN: 1234) */}
      <AdminModal
        open={adminOpen}
        onClose={() => setAdminOpen(false)}
        bookings={bookings}
        onUpdateStatus={handleUpdateBookingStatus}
        onDeleteBooking={handleDeleteBooking}
      />

      {/* Subtle Floating Toast Feedback */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.25 }}
            className="fixed bottom-5 right-5 z-[75] max-w-sm rounded-2xl border border-[#C59B76]/45 bg-[#1F1D1B]/95 px-4 py-3 text-xs font-medium text-[#FAF7F2] shadow-2xl backdrop-blur-md"
            role="status"
          >
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#DFC3A6]" />
              <span>{toastMessage}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;
