import { useEffect } from 'react';
import { motion } from 'framer-motion';

interface PreloaderProps {
  onComplete: () => void;
}

export function Preloader({ onComplete }: PreloaderProps) {
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const timer = window.setTimeout(() => {
      onComplete();
    }, 1850);

    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = prevOverflow;
    };
  }, [onComplete]);

  return (
    <motion.div
      key="preloader"
      initial={{ y: 0, opacity: 1 }}
      exit={{
        y: '-100%',
        opacity: 0.96,
        transition: {
          duration: 0.8,
          ease: [0.76, 0, 0.24, 1],
        },
      }}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#0A0A0A] px-6 overflow-hidden select-none"
      aria-label="Učitavanje Nail Studio Dora"
    >
      {/* Subtle champagne & rose-gold radial ambient aura */}
      <motion.div
        initial={{ opacity: 0, scale: 0.7 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1.2, ease: 'easeOut' }}
        className="pointer-events-none absolute h-[380px] w-[380px] sm:h-[500px] sm:w-[500px] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(197,155,118,0.16) 0%, rgba(183,110,121,0.06) 40%, rgba(10,10,10,0) 70%)',
        }}
      />

      {/* Logo emblem lockup */}
      <div className="relative z-10 flex flex-col items-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.88, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          className="relative"
        >
          {/* Outer delicate champagne halo ring */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: [0.25, 0.75, 0.45], scale: 1 }}
            transition={{ duration: 1.7, ease: 'easeInOut' }}
            className="pointer-events-none absolute -inset-3 rounded-full border border-[#C59B76]/30"
          />

          {/* Circular logo medallion with diagonal gold/champagne shimmer sweep */}
          <div className="relative h-44 w-44 sm:h-56 sm:w-56 overflow-hidden rounded-full border border-[#C59B76]/35 bg-[#050505] shadow-[0_0_70px_rgba(197,155,118,0.18)]">
            <img
              src="/images/logo.jpg"
              alt="TU — Nailcare is Selfcare"
              className="h-full w-full object-cover scale-[1.03]"
            />

            {/* Discreet champagne shimmer sweep */}
            <div
              className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 animate-shimmer-once"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(236, 211, 181, 0.36) 50%, transparent 100%)',
              }}
            />

            {/* Soft edge vignette */}
            <div
              className="pointer-events-none absolute inset-0 rounded-full"
              style={{
                boxShadow: 'inset 0 0 28px 10px rgba(10, 10, 10, 0.55)',
              }}
            />
          </div>
        </motion.div>

        {/* Brand micro-label */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35, duration: 0.7, ease: 'easeOut' }}
          className="mt-8 text-center"
        >
          <p className="font-serif text-lg sm:text-xl tracking-[0.26em] uppercase text-[#FAF7F2]/90 font-light">
            Nail Studio Dora
          </p>
          <p className="mt-1.5 text-[10px] tracking-[0.34em] uppercase text-[#C59B76]/85">
            Trebinje • Ljepota u detaljima
          </p>
        </motion.div>

        {/* Thin luxury loading line */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.25, duration: 0.5 }}
          className="mt-7 w-44 sm:w-56 overflow-hidden rounded-full bg-white/10 h-[1.5px]"
        >
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 1.55, ease: [0.25, 1, 0.5, 1] }}
            style={{ transformOrigin: 'left center' }}
            className="h-full w-full bg-gradient-to-r from-[#C59B76] via-[#F4DFC8] to-[#B76E79]"
          />
        </motion.div>
      </div>

      {/* Bottom champagne hairline revealed during curtain lift */}
      <div className="pointer-events-none absolute bottom-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-[#C59B76]/60 to-transparent" />
    </motion.div>
  );
}
