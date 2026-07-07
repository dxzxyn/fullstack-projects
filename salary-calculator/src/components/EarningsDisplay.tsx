import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';

interface EarningsDisplayProps {
  amount: number;
}

export default function EarningsDisplay({ amount }: EarningsDisplayProps) {
  const displayRef = useRef<HTMLDivElement>(null);
  const previousAmountRef = useRef<number>(amount);

  useEffect(() => {
    previousAmountRef.current = amount;
  }, [amount]);

  const formatted = new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency: 'CNY',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);

  const isGrowing = amount > previousAmountRef.current;

  return (
    <motion.div
      ref={displayRef}
      className="relative z-10 flex flex-col items-center justify-center"
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
    >
      <motion.span
        className="mb-2 text-sm font-medium uppercase tracking-[0.3em] text-amber-200/70 md:text-base"
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.2 }}
      >
        实时收入
      </motion.span>

      <div className="relative">
        <motion.div
          key={formatted}
          animate={isGrowing ? { scale: [1, 1.015, 1] } : {}}
          transition={{ duration: 0.3 }}
          className="bg-gradient-to-b from-amber-100 via-yellow-300 to-amber-600 bg-clip-text text-6xl font-bold tracking-tight text-transparent drop-shadow-[0_0_30px_rgba(255,215,0,0.4)] sm:text-7xl md:text-8xl lg:text-9xl"
          style={{ fontFamily: '"Oswald", "Playfair Display", sans-serif' }}
        >
          {formatted}
        </motion.div>

        <div className="pointer-events-none absolute -inset-8 overflow-hidden rounded-full opacity-40 blur-2xl">
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-amber-300/30 to-transparent animate-shimmer" />
        </div>
      </div>

      <motion.div
        className="mt-4 h-1 w-32 rounded-full bg-gradient-to-r from-transparent via-amber-400 to-transparent md:w-48"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ delay: 0.5, duration: 0.8 }}
      />
    </motion.div>
  );
}
