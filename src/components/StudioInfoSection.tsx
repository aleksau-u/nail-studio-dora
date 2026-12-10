import { motion } from 'framer-motion';
import { CalendarHeart, Clock, Sparkles } from 'lucide-react';
import { STUDIO_INFO_CARDS } from '../data/salonData';

const INFO_ICONS = {
  calendar: CalendarHeart,
  sparkles: Sparkles,
  clock: Clock,
};

export function StudioInfoSection() {
  return (
    <section
      id="informacije"
      className="relative scroll-mt-24 py-20 sm:py-28 bg-[#FAF7F2] border-t border-[#C59B76]/16"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Heading */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.7 }}
          className="mx-auto max-w-2xl text-center"
        >
          <span className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.28em] text-[#B76E79]">
            <Sparkles className="h-3.5 w-3.5 text-[#C59B76]" />
            Korisne informacije
          </span>
          <h2 className="mt-3 font-serif text-4xl sm:text-5xl font-normal text-[#1F1D1B] leading-[1.08]">
            Prije dolaska u <span className="italic text-[#C59B76]">studio</span>
          </h2>
          <p className="mt-4 text-sm sm:text-base text-[#665C52] font-light">
            Nekoliko korisnih detalja kako bi vaš termin protekao opušteno, prijatno
            i baš onako kako želite.
          </p>
        </motion.div>

        {/* 3 Warm Editorial Info Cards */}
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {STUDIO_INFO_CARDS.map((card, idx) => {
            const Icon = INFO_ICONS[card.icon];

            return (
              <motion.article
                key={card.id}
                initial={{ opacity: 0, y: 22 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{
                  duration: 0.58,
                  delay: idx * 0.09,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="relative flex flex-col justify-between overflow-hidden rounded-[26px] border border-[#C59B76]/26 bg-[#FFFDF9]/92 p-6 sm:p-7 transition-all duration-300 hover:border-[#C59B76]/55 hover:shadow-[0_18px_40px_rgba(31,29,27,0.06)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#C59B76]/30 bg-[#EFE6DD]/80 text-[#9B724E]">
                      <Icon className="h-5 w-5" strokeWidth={1.75} />
                    </div>

                    <span className="font-serif text-3xl font-light text-[#C59B76]/55 leading-none">
                      {card.number}
                    </span>
                  </div>

                  <h3 className="mt-5 font-serif text-2xl sm:text-[1.65rem] font-medium text-[#1F1D1B] leading-snug">
                    {card.title}
                  </h3>
                  <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.16em] text-[#B76E79]">
                    {card.subtitle}
                  </p>
                  <p className="mt-3.5 text-sm leading-relaxed text-[#5E544A] font-light">
                    {card.description}
                  </p>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
