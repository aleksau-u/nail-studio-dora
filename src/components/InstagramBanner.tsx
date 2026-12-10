import { motion } from 'framer-motion';
import { ArrowUpRight, Instagram, Sparkles } from 'lucide-react';
import { SALON_CONFIG } from '../data/salonData';

export function InstagramBanner() {
  return (
    <section className="relative py-12 sm:py-16 bg-[#FAF7F2]">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-[30px] border border-[#C59B76]/38 bg-gradient-to-br from-[#F7EFE6] via-[#EFE6DD] to-[#F5E9E4] px-6 py-10 sm:px-12 sm:py-14 text-center shadow-[0_22px_54px_rgba(197,155,118,0.14)]"
        >
          {/* Decorative inner hairline border */}
          <div className="pointer-events-none absolute inset-3 sm:inset-4 rounded-[22px] border border-[#C59B76]/28" />

          {/* Ambient warm silk circles */}
          <div className="pointer-events-none absolute -top-16 -right-12 h-48 w-48 rounded-full bg-[#C59B76]/18 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-16 -left-12 h-48 w-48 rounded-full bg-[#B76E79]/14 blur-3xl" />

          <div className="relative z-10 flex flex-col items-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#C59B76]/40 bg-[#FAF7F2]/85 text-[#B76E79] shadow-xs backdrop-blur-sm">
              <Instagram className="h-5 w-5" strokeWidth={1.75} />
            </div>

            <span className="mt-5 inline-flex items-center gap-1.5 text-[10.5px] font-medium uppercase tracking-[0.26em] text-[#8E6A49]">
              <Sparkles className="h-3 w-3 text-[#C59B76]" />
              Inspiracija i radovi uživo
            </span>

            <h2 className="mt-3 max-w-2xl font-serif text-3xl sm:text-4xl lg:text-[2.65rem] font-normal text-[#1F1D1B] leading-[1.12]">
              Želiš da vidiš najnovije radove i ideje za{' '}
              <span className="italic text-[#B76E79]">dizajn</span>?
            </h2>

            <p className="mt-3.5 max-w-lg text-sm sm:text-[15px] leading-relaxed text-[#62584E] font-light">
              Sve najnovije fotografije naših radova, nijansi i inspiracija za naredni
              termin redovno objavljujemo na Instagramu.
            </p>

            <motion.a
              whileHover={{ scale: 1.02, y: -1 }}
              whileTap={{ scale: 0.98 }}
              href={SALON_CONFIG.instagramProfileUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-7 inline-flex items-center justify-center gap-2.5 rounded-full bg-[#1F1D1B] px-7 py-4 text-xs sm:text-[13px] font-medium tracking-[0.06em] text-[#FAF7F2] shadow-[0_14px_30px_rgba(31,29,27,0.18)] transition-colors hover:bg-[#312C28]"
            >
              <Instagram className="h-4 w-4 text-[#DFC3A6]" />
              <span>Otvori Instagram profil ({SALON_CONFIG.instagramHandle})</span>
              <ArrowUpRight className="h-4 w-4 text-[#DFC3A6]" />
            </motion.a>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
