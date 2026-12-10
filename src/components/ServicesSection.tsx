import { motion } from 'framer-motion';
import { ArrowRight, Check, Clock, Sparkles } from 'lucide-react';
import { SERVICES } from '../data/salonData';
import { formatDuration } from '../utils/bookings';

interface ServicesSectionProps {
  selectedServiceIds: string[];
  onSelectService: (serviceId: string) => void;
}

export function ServicesSection({
  selectedServiceIds,
  onSelectService,
}: ServicesSectionProps) {
  return (
    <section
      id="cjenovnik"
      className="relative scroll-mt-24 py-20 sm:py-28 bg-[#FAF7F2] border-t border-[#C59B76]/18"
    >
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto max-w-2xl text-center"
        >
          <span className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.28em] text-[#B76E79]">
            <Sparkles className="h-3.5 w-3.5 text-[#C59B76]" />
            Cjenovnik usluga
          </span>
          <h2 className="mt-3 font-serif text-4xl sm:text-5xl font-normal text-[#1F1D1B] leading-[1.08]">
            Tretmani i <span className="italic text-[#C59B76]">cijene</span>
          </h2>
          <p className="mt-4 text-sm sm:text-base text-[#665C52] font-light">
            Jednostavan i pregledan izbor od 5 tretmana. Kliknite na „Odaberi“ i
            tretman se odmah prenosi u kalendar zakazivanja.
          </p>
        </motion.div>

        {/* Editorial Luxury Digital Menu Frame */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.12 }}
          transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
          className="mt-12 rounded-[30px] border border-[#C59B76]/30 bg-[#FFFDF9]/92 p-3 sm:p-5 shadow-[0_24px_64px_rgba(31,29,27,0.06)]"
        >
          <div className="divide-y divide-[#C59B76]/18">
            {SERVICES.map((service, idx) => {
              const isSelected = selectedServiceIds.includes(service.id);

              return (
                <motion.article
                  key={service.id}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{
                    delay: idx * 0.06,
                    duration: 0.5,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className={`group flex flex-col sm:flex-row sm:items-center justify-between gap-5 rounded-[22px] p-5 sm:p-6 transition-all duration-300 ${
                    isSelected
                      ? 'bg-gradient-to-r from-[#F9F2EA] to-[#F2E7DA]/90'
                      : 'hover:bg-[#FAF7F2]/90'
                  }`}
                >
                  {/* Left: Number + Title + Description + Duration */}
                  <div className="flex items-start gap-4 sm:gap-5 min-w-0">
                    <span className="mt-1 font-serif text-xl sm:text-2xl font-light text-[#C59B76] shrink-0">
                      0{idx + 1}
                    </span>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="font-serif text-2xl sm:text-[1.8rem] font-medium text-[#1F1D1B] leading-tight">
                          {service.name}
                        </h3>
                        {service.tag && (
                          <span className="inline-flex items-center rounded-full bg-[#B76E79]/12 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#9E525E]">
                            {service.tag}
                          </span>
                        )}
                      </div>

                      <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#645A50] font-light">
                        {service.description}
                      </p>

                      <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#EFE6DD]/85 px-3 py-1 text-xs font-medium text-[#5E544A]">
                        <Clock className="h-3.5 w-3.5 text-[#C59B76]" />
                        <span>Okvirno trajanje: {formatDuration(service.durationMinutes)}</span>
                      </span>
                    </div>
                  </div>

                  {/* Right: Price + Select CTA */}
                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-3 sm:gap-3.5 shrink-0 pl-9 sm:pl-4 pt-1 sm:pt-0">
                    <p className="font-serif text-3xl sm:text-[2.25rem] font-medium text-[#1F1D1B] leading-none whitespace-nowrap">
                      {service.priceKm}
                      <span className="ml-1.5 font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[#9A7452]">
                        KM
                      </span>
                    </p>

                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      type="button"
                      onClick={() => onSelectService(service.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-medium uppercase tracking-[0.14em] transition-all cursor-pointer whitespace-nowrap ${
                        isSelected
                          ? 'bg-[#C59B76] text-[#1F1D1B] shadow-sm hover:bg-[#B88C65]'
                          : 'bg-[#1F1D1B] text-[#FAF7F2] hover:bg-[#322C27]'
                      }`}
                    >
                      {isSelected ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Odabrano • Zakaži</span>
                        </>
                      ) : (
                        <>
                          <span>Odaberi</span>
                          <ArrowRight className="h-3.5 w-3.5 text-[#DFC3A6] transition-transform group-hover:translate-x-0.5" />
                        </>
                      )}
                    </motion.button>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </motion.div>

        <p className="mt-6 text-center text-xs text-[#7D7267]">
          * Željeni dizajn, frenč ili napomenu o skidanju prethodnog materijala možete
          slobodno navesti pri slanju zahtjeva za termin.
        </p>
      </div>
    </section>
  );
}
