import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Calendar, Instagram, MapPin, Menu, X } from 'lucide-react';
import { SALON_CONFIG } from '../data/salonData';

interface NavbarProps {
  selectedServiceCount: number;
  onBookClick: () => void;
  onNavigate: (selector: string) => void;
}

const NAV_LINKS = [
  { href: '#cjenovnik', label: 'Cjenovnik' },
  { href: '#informacije', label: 'Informacije' },
  { href: '#zakazivanje', label: 'Zakazivanje' },
  { href: '#lokacija', label: 'Lokacija' },
];

export function Navbar({
  selectedServiceCount,
  onBookClick,
  onNavigate,
}: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleLinkClick = (href: string) => {
    setMobileOpen(false);
    if (href === '#zakazivanje') {
      onBookClick();
      return;
    }
    onNavigate(href);
  };

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-500 ${
        scrolled
          ? 'py-2.5 sm:py-3 bg-[#FAF7F2]/82 backdrop-blur-xl border-b border-[#C59B76]/22 shadow-[0_8px_32px_rgba(31,29,27,0.06)]'
          : 'py-4 sm:py-5 bg-[#FAF7F2]/55 backdrop-blur-md border-b border-transparent'
      }`}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand Logo */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setMobileOpen(false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="group flex items-center gap-2 sm:gap-3 focus:outline-none min-w-0"
        >
          <div className="relative h-9 w-9 sm:h-11 sm:w-11 shrink-0 overflow-hidden rounded-full ring-1 ring-[#C59B76]/60 shadow-sm transition-transform duration-300 group-hover:scale-105 bg-[#0A0A0A]">
            <img
              src="/images/logo.jpg"
              alt={SALON_CONFIG.studioName}
              className="h-full w-full object-cover scale-[1.06]"
            />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-serif text-[1.05rem] sm:text-2xl font-medium tracking-[0.02em] sm:tracking-[0.03em] text-[#1F1D1B] leading-none whitespace-nowrap">
              {SALON_CONFIG.studioName}
            </span>
            <span className="mt-1 text-[9.5px] uppercase tracking-[0.26em] text-[#7D6E60] hidden sm:block">
              {SALON_CONFIG.ownerName} • {SALON_CONFIG.city}
            </span>
          </div>
        </a>

        {/* Desktop Links */}
        <nav className="hidden lg:flex items-center gap-8" aria-label="Glavna navigacija">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick(item.href);
              }}
              className="group relative py-1 text-[13px] font-medium uppercase tracking-[0.16em] text-[#463F39] transition-colors hover:text-[#1F1D1B]"
            >
              {item.label}
              <span className="absolute bottom-0 left-0 h-[1.5px] w-0 bg-gradient-to-r from-[#C59B76] to-[#B76E79] transition-all duration-300 group-hover:w-full" />
            </a>
          ))}
        </nav>

        {/* Desktop CTA + Mobile Actions */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onBookClick();
            }}
            className="relative inline-flex items-center gap-1.5 sm:gap-2 whitespace-nowrap rounded-full bg-[#1F1D1B] px-3 sm:px-5 py-2 sm:py-2.5 text-xs sm:text-[13px] font-medium tracking-[0.04em] sm:tracking-[0.08em] text-[#FAF7F2] shadow-[0_10px_24px_rgba(31,29,27,0.16)] transition-all hover:bg-[#2F2A26] cursor-pointer"
          >
            <Calendar className="h-3.5 w-3.5 shrink-0 text-[#DFC3A6]" />
            <span>
              Zakaži<span className="hidden sm:inline"> termin</span>
            </span>
            {selectedServiceCount > 0 && (
              <span className="ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#C59B76] px-1.5 text-[10px] font-semibold text-[#1F1D1B]">
                {selectedServiceCount}
              </span>
            )}
          </motion.button>

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Zatvori meni' : 'Otvori meni'}
            className="inline-flex lg:hidden h-10 w-10 items-center justify-center rounded-full border border-[#C59B76]/35 bg-[#FAF7F2]/80 text-[#1F1D1B] backdrop-blur-md transition-colors hover:bg-[#EFE6DD] cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Modern Mobile Slide-Down Menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
            className="lg:hidden overflow-hidden border-t border-[#C59B76]/20 bg-[#FAF7F2]/95 backdrop-blur-xl shadow-[0_24px_48px_rgba(31,29,27,0.1)]"
          >
            <div className="mx-auto max-w-7xl px-5 py-6">
              <nav className="flex flex-col divide-y divide-[#C59B76]/15" aria-label="Mobilna navigacija">
                {NAV_LINKS.map((item, idx) => (
                  <motion.a
                    key={item.href}
                    href={item.href}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.05, duration: 0.28 }}
                    onClick={(e) => {
                      e.preventDefault();
                      handleLinkClick(item.href);
                    }}
                    className="flex items-center justify-between py-3.5 font-serif text-2xl font-normal text-[#1F1D1B] transition-colors hover:text-[#B76E79]"
                  >
                    <span>{item.label}</span>
                    <span className="text-xs font-sans uppercase tracking-[0.2em] text-[#C59B76]">
                      0{idx + 1}
                    </span>
                  </motion.a>
                ))}
              </nav>

              <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-[#C59B76]/22 bg-[#EFE6DD]/55 p-4">
                <div className="flex items-center justify-between text-xs text-[#5E554D]">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#C59B76]" />
                    {SALON_CONFIG.address}
                  </span>
                  <a
                    href={SALON_CONFIG.instagramProfileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#1F1D1B] hover:text-[#B76E79]"
                  >
                    <Instagram className="h-3.5 w-3.5 text-[#B76E79]" />
                    {SALON_CONFIG.instagramHandle}
                  </a>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onBookClick();
                  }}
                  className="w-full rounded-full bg-[#1F1D1B] py-3 text-center text-xs font-medium uppercase tracking-[0.18em] text-[#FAF7F2] transition-colors hover:bg-[#312C28] cursor-pointer"
                >
                  Zakaži svoj termin
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
