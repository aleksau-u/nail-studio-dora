import { motion } from 'framer-motion';
import {
  Calendar,
  Clock,
  ExternalLink,
  Instagram,
  Lock,
  MapPin,
  MessageCircle,
  Phone,
  Sparkles,
} from 'lucide-react';
import { SALON_CONFIG } from '../data/salonData';

interface LocationFooterProps {
  pendingCount: number;
  onOpenAdmin: () => void;
  onBookClick: () => void;
  onNavigate: (selector: string) => void;
}

export function LocationFooter({
  pendingCount,
  onOpenAdmin,
  onBookClick,
  onNavigate,
}: LocationFooterProps) {
  return (
    <>
      {/* Location Section */}
      <section
        id="lokacija"
        className="relative scroll-mt-24 py-20 sm:py-28 bg-[#FAF7F2]"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7 }}
            className="mx-auto max-w-2xl text-center"
          >
            <span className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.28em] text-[#B76E79]">
              <Sparkles className="h-3.5 w-3.5 text-[#C59B76]" />
              Lokacija &amp; Kontakt
            </span>
            <h2 className="mt-3 font-serif text-4xl sm:text-5xl font-normal text-[#1F1D1B] leading-[1.08]">
              Posjetite nas u{' '}
              <span className="italic text-[#C59B76]">Trebinju</span>
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[#665C52] font-light">
              <strong className="font-medium text-[#1F1D1B]">
                {SALON_CONFIG.motto}
              </strong>{' '}
              — nalazimo se na adresi {SALON_CONFIG.address}, u mirnom ambijentu
              posvećenom vašoj njezi.
            </p>
          </motion.div>

          <div className="mt-12 grid gap-6 lg:grid-cols-12 items-stretch">
            {/* Salon Details Card */}
            <motion.div
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.65 }}
              className="lg:col-span-5 flex flex-col justify-between rounded-[28px] border border-[#C59B76]/28 bg-[#FFFDF9] p-6 sm:p-8 shadow-[0_18px_45px_rgba(31,29,27,0.05)]"
            >
              <div className="space-y-6">
                {/* Address */}
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#C59B76]/30 bg-[#EFE6DD]/80 text-[#9B724E]">
                    <MapPin className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8E6A49]">
                      Adresa studija
                    </p>
                    <p className="mt-1 font-serif text-2xl text-[#1F1D1B]">
                      {SALON_CONFIG.address}
                    </p>
                    <p className="mt-0.5 text-xs text-[#73675C]">
                      89101 Trebinje, Bosna i Hercegovina
                    </p>
                    <a
                      href={SALON_CONFIG.googleMapsDirectUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#B76E79] hover:text-[#1F1D1B] transition-colors"
                    >
                      <span>Otvori u Google Mapama</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>

                {/* Phone & WhatsApp */}
                <div className="flex items-start gap-4 border-t border-[#C59B76]/18 pt-6">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#C59B76]/30 bg-[#EFE6DD]/80 text-[#9B724E]">
                    <Phone className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8E6A49]">
                      Telefon &amp; WhatsApp
                    </p>
                    <a
                      href={SALON_CONFIG.phoneHref}
                      className="mt-1 block font-serif text-2xl text-[#1F1D1B] hover:text-[#B76E79] transition-colors"
                    >
                      {SALON_CONFIG.phoneDisplay}
                    </a>
                    <p className="mt-0.5 text-xs text-[#73675C]">
                      Vlasnica: {SALON_CONFIG.ownerName}
                    </p>
                  </div>
                </div>

                {/* Working Hours */}
                <div className="flex items-start gap-4 border-t border-[#C59B76]/18 pt-6">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#C59B76]/30 bg-[#EFE6DD]/80 text-[#9B724E]">
                    <Clock className="h-5 w-5" />
                  </div>
                  <div className="w-full">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8E6A49]">
                      Radno vrijeme
                    </p>
                    <ul className="mt-2.5 space-y-2 text-sm">
                      {SALON_CONFIG.workingHours.map((row) => (
                        <li
                          key={row.days}
                          className="flex items-center justify-between gap-3"
                        >
                          <span className="text-[#5E544B]">{row.days}</span>
                          <span
                            className={`font-medium ${
                              row.hours === 'Neradni dan'
                                ? 'text-[#B76E79]'
                                : 'text-[#1F1D1B]'
                            }`}
                          >
                            {row.hours}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2.5 text-[11px] text-[#827568]">
                      * Rad isključivo po prethodnom zakazivanju termina.
                    </p>
                  </div>
                </div>
              </div>

              {/* Exclusively Instagram + WhatsApp Quick Action Buttons */}
              <div className="mt-7 pt-5 border-t border-[#C59B76]/18 flex flex-col sm:flex-row gap-2.5">
                <a
                  href={SALON_CONFIG.instagramProfileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#1F1D1B] px-5 py-3 text-xs font-medium uppercase tracking-[0.12em] text-[#FAF7F2] transition-colors hover:bg-[#312C27]"
                >
                  <Instagram className="h-4 w-4 text-[#DFC3A6]" />
                  <span>Instagram</span>
                </a>
                <a
                  href={SALON_CONFIG.whatsappBaseUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-full border border-[#C59B76]/45 bg-[#FAF7F2] px-5 py-3 text-xs font-medium uppercase tracking-[0.12em] text-[#1F1D1B] transition-colors hover:bg-[#EFE6DD]"
                >
                  <MessageCircle className="h-4 w-4 text-[#3F7A54]" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </motion.div>

            {/* Stylized Embedded Google Map */}
            <motion.div
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.65, delay: 0.08 }}
              className="lg:col-span-7 relative overflow-hidden rounded-[28px] border border-[#C59B76]/30 bg-[#EFE6DD] shadow-[0_18px_45px_rgba(31,29,27,0.07)] min-h-[380px] lg:min-h-full"
            >
              <iframe
                title="Google Mapa — Nail Studio Dora, Dobrovoljačka 6, Trebinje"
                src={SALON_CONFIG.googleMapsEmbedUrl}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="h-full w-full min-h-[380px] border-0 grayscale-[18%] contrast-[1.03] sepia-[10%]"
              />

              <div className="pointer-events-none absolute bottom-4 left-4 rounded-2xl border border-[#C59B76]/35 bg-[#FAF7F2]/94 px-4 py-2.5 backdrop-blur-md shadow-md">
                <p className="text-xs font-semibold text-[#1F1D1B]">
                  {SALON_CONFIG.studioName}
                </p>
                <p className="text-[11px] text-[#6B6056]">
                  {SALON_CONFIG.address}
                </p>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Luxury Obsidian Editorial Footer */}
      <footer className="relative bg-[#141210] text-[#FAF7F2] border-t border-[#C59B76]/25">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-6 pb-10 border-b border-white/10">
            {/* Typographic Monogram Medallion (keeping /images/logo.jpg exclusively in Preloader & Navbar) */}
            <div className="flex items-center gap-4 shrink-0">
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#C59B76]/55 bg-[#0A0A0A]">
                <span className="font-serif text-xl font-light tracking-[0.16em] text-[#FAF7F2]">
                  TU
                </span>
              </div>
              <div>
                <p className="font-serif text-2xl font-normal tracking-[0.04em] text-[#FAF7F2] whitespace-nowrap">
                  {SALON_CONFIG.studioName}
                </p>
                <p className="mt-0.5 text-[10px] uppercase tracking-[0.28em] text-[#C59B76] whitespace-nowrap">
                  {SALON_CONFIG.motto} • {SALON_CONFIG.city}
                </p>
              </div>
            </div>

            <nav
              className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs uppercase tracking-[0.16em] text-[#C9BEB2] shrink-0"
              aria-label="Navigacija u podnožju"
            >
              <a
                href="#cjenovnik"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('#cjenovnik');
                }}
                className="hover:text-[#DFC3A6] transition-colors"
              >
                Cjenovnik
              </a>
              <a
                href="#informacije"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('#informacije');
                }}
                className="hover:text-[#DFC3A6] transition-colors"
              >
                Informacije
              </a>
              <a
                href="#zakazivanje"
                onClick={(e) => {
                  e.preventDefault();
                  onBookClick();
                }}
                className="hover:text-[#DFC3A6] transition-colors"
              >
                Zakazivanje
              </a>
              <a
                href="#lokacija"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('#lokacija');
                }}
                className="hover:text-[#DFC3A6] transition-colors"
              >
                Lokacija
              </a>
            </nav>

            {/* Quick Links: Zakaži termin + Instagram + WhatsApp */}
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onBookClick}
                className="inline-flex items-center gap-2 rounded-full bg-[#C59B76] px-4 py-2 text-xs font-semibold text-[#141210] transition-colors hover:bg-[#D5AE8A] cursor-pointer"
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>Zakaži termin</span>
              </button>
              <a
                href={SALON_CONFIG.instagramProfileUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-[#C59B76]/35 bg-white/5 px-4 py-2 text-xs text-[#EFE6DD] transition-colors hover:border-[#C59B76] hover:bg-white/10"
              >
                <Instagram className="h-4 w-4 text-[#C59B76]" />
                <span>{SALON_CONFIG.instagramHandle}</span>
              </a>
              <a
                href={SALON_CONFIG.whatsappBaseUrl}
                target="_blank"
                rel="noreferrer"
                aria-label="WhatsApp poruka"
                className="inline-flex items-center gap-2 rounded-full border border-[#C59B76]/35 bg-white/5 px-4 py-2 text-xs text-[#EFE6DD] transition-colors hover:border-[#C59B76] hover:bg-white/10"
              >
                <MessageCircle className="h-4 w-4 text-[#8BC39E]" />
                <span>{SALON_CONFIG.phoneDisplay}</span>
              </a>
            </div>
          </div>

          {/* Bottom Copyright + Discreet Lock Button (PIN 1234) */}
          <div className="mt-7 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#9C9084]">
            <p className="text-center sm:text-left">
              © {new Date().getFullYear()} {SALON_CONFIG.studioName} —{' '}
              {SALON_CONFIG.ownerName} • {SALON_CONFIG.address}
            </p>

            <div className="flex items-center gap-3">
              <span className="text-xs italic font-serif text-[#DFC3A6]">
                {SALON_CONFIG.motto}
              </span>
              <button
                type="button"
                onClick={onOpenAdmin}
                title="Pregled zahtjeva"
                aria-label="Pregled zahtjeva"
                className="relative inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/12 bg-white/5 text-[#A5988B] transition-all hover:border-[#C59B76]/55 hover:text-[#DFC3A6] cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5" />
                {pendingCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#C59B76] ring-2 ring-[#141210]" />
                )}
              </button>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
