import { motion } from 'framer-motion';
import { ArrowDown, ArrowRight, Calendar, MapPin, Sparkles } from 'lucide-react';
import { SALON_CONFIG } from '../data/salonData';

interface HeroProps {
  onBookClick: () => void;
  onMenuClick: () => void;
}

export function Hero({ onBookClick, onMenuClick }: HeroProps) {
  return (
    <section
      id="top"
      className="relative flex min-h-[82svh] sm:min-h-[84vh] items-center justify-center overflow-hidden bg-editorial-grain pt-28 pb-16 sm:pt-36 sm:pb-24"
    >
      {/* Ambient silk gradient halos */}
      <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-[420px] w-[620px] rounded-full bg-[#C59B76]/12 blur-3xl" />
      <div className="pointer-events-none absolute bottom-[-10%] right-[-6%] h-[340px] w-[340px] rounded-full bg-[#B76E79]/10 blur-3xl" />
      <div className="pointer-events-none absolute bottom-[5%] left-[-8%] h-[320px] w-[320px] rounded-full bg-[#DFC3A6]/22 blur-3xl" />

      {/* Subtle architectural hairline arch ornament */}
      <svg
        viewBox="0 0 800 560"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 m-auto h-[86%] w-[92%] max-w-4xl opacity-45"
        preserveAspectRatio="xMidYMid meet"
      >
        <path
          d="M110 540V270C110 131.929 239.837 20 400 20C560.163 20 690 131.929 690 270V540"
          stroke="#C59B76"
          strokeWidth="0.75"
          strokeOpacity="0.45"
        />
        <path
          d="M148 540V274C148 153.602 260.824 56 400 56C539.176 56 652 153.602 652 274V540"
          stroke="#B76E79"
          strokeWidth="0.6"
          strokeOpacity="0.25"
          strokeDasharray="3 6"
        />
      </svg>

      <div className="relative z-10 mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
        {/* Eyebrow Pill */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="inline-flex items-center gap-2.5 rounded-full border border-[#C59B76]/38 bg-[#FAF7F2]/85 px-4 py-1.5 backdrop-blur-md shadow-xs"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#B76E79]" />
          <span className="text-[10.5px] sm:text-[11px] font-medium uppercase tracking-[0.26em] text-[#6A5A4B]">
            TREBINJE • NAIL STUDIO DORA
          </span>
        </motion.div>

        {/* Monumental Editorial Display Headline */}
        <motion.h1
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="mt-7 font-serif text-[3.25rem] leading-[1.02] font-normal tracking-[-0.02em] text-[#1F1D1B] sm:text-7xl lg:text-[5.5rem]"
        >
          Ljepota{' '}
          <span className="italic font-normal text-[#C59B76]">u detaljima</span>
        </motion.h1>

        {/* Fine Hairline Ornamental Divider */}
        <motion.div
          initial={{ opacity: 0, scaleX: 0.6 }}
          animate={{ opacity: 1, scaleX: 1 }}
          transition={{ duration: 0.7, delay: 0.16 }}
          className="mx-auto mt-6 flex items-center justify-center gap-3"
          aria-hidden="true"
        >
          <span className="h-[1px] w-12 sm:w-16 bg-gradient-to-r from-transparent to-[#C59B76]/65" />
          <Sparkles className="h-3.5 w-3.5 text-[#C59B76]" strokeWidth={1.6} />
          <span className="h-[1px] w-12 sm:w-16 bg-gradient-to-l from-transparent to-[#C59B76]/65" />
        </motion.div>

        {/* Subtitle */}
        <motion.p
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto mt-6 max-w-xl text-[15.5px] sm:text-lg leading-relaxed text-[#595048] font-light"
        >
          Pažljivo oblikovani nokti, postojani materijali i individualan pristup u{' '}
          <span className="font-medium text-[#1F1D1B]">Dora Nail studiu</span>.
        </motion.p>

        {/* Primary & Secondary CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="mt-9 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3.5 max-w-md sm:max-w-none mx-auto"
        >
          <motion.button
            whileHover={{ scale: 1.02, y: -1 }}
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={onBookClick}
            className="group inline-flex items-center justify-center gap-2.5 rounded-full bg-[#1F1D1B] px-8 py-4 text-sm font-medium tracking-[0.06em] text-[#FAF7F2] shadow-[0_16px_34px_rgba(31,29,27,0.18)] transition-colors hover:bg-[#302B27] cursor-pointer"
          >
            <Calendar className="h-4 w-4 text-[#DFC3A6]" />
            <span>Zakaži termin</span>
            <ArrowRight className="h-4 w-4 text-[#DFC3A6] transition-transform duration-300 group-hover:translate-x-1" />
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.02, y: -1 }}
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={onMenuClick}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-[#C59B76]/55 bg-[#FAF7F2]/85 px-8 py-4 text-sm font-medium tracking-[0.06em] text-[#1F1D1B] backdrop-blur-md transition-all hover:border-[#C59B76] hover:bg-[#EFE6DD]/80 cursor-pointer"
          >
            <span>Pogledaj cjenovnik</span>
            <ArrowDown className="h-3.5 w-3.5 text-[#9B724E]" />
          </motion.button>
        </motion.div>

        {/* Minimalist Editorial Studio Strip */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.36, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto mt-12 sm:mt-14 max-w-2xl rounded-2xl sm:rounded-full border border-[#C59B76]/28 bg-[#FFFDF9]/78 px-5 py-4 sm:px-8 sm:py-3.5 backdrop-blur-md shadow-[0_12px_32px_rgba(31,29,27,0.04)]"
        >
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-7 text-xs sm:text-[13px] text-[#5D5349]">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#C59B76]" />
              <span>{SALON_CONFIG.address}</span>
            </span>
            <span className="hidden sm:inline text-[#C59B76]/60">•</span>
            <span>5 tretmana • 35 – 50 KM</span>
            <span className="hidden sm:inline text-[#C59B76]/60">•</span>
            <span>Rad po zakazivanju</span>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
