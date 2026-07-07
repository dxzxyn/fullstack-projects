import { motion } from 'framer-motion';
import { Play, Pause, RotateCcw, ArrowLeft } from 'lucide-react';

interface ControlBarProps {
  isRunning: boolean;
  onToggle: () => void;
  onReset: () => void;
  onBack: () => void;
}

export default function ControlBar({ isRunning, onToggle, onReset, onBack }: ControlBarProps) {
  const buttonBaseClass =
    'group relative flex items-center justify-center gap-2 overflow-hidden rounded-full border px-5 py-3 text-sm font-medium transition-all duration-300 md:px-6 md:py-3.5 md:text-base';

  return (
    <motion.div
      className="relative z-10 mx-auto mt-8 flex flex-wrap items-center justify-center gap-3 px-4 md:gap-4"
      initial={{ y: 40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: 0.6, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
    >
      <button
        onClick={onToggle}
        className={`${buttonBaseClass} border-amber-400/40 bg-amber-500/10 text-amber-100 hover:border-amber-400 hover:bg-amber-500/20 hover:shadow-[0_0_25px_rgba(255,215,0,0.3)]`}
      >
        <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-amber-400/20 to-transparent transition-transform duration-500 group-hover:translate-x-full" />
        {isRunning ? (
          <Pause className="relative h-4 w-4 md:h-5 md:w-5" />
        ) : (
          <Play className="relative h-4 w-4 md:h-5 md:w-5" />
        )}
        <span className="relative">{isRunning ? '暂停' : '继续'}</span>
      </button>

      <button
        onClick={onReset}
        className={`${buttonBaseClass} border-amber-500/30 bg-black/30 text-amber-200/80 hover:border-amber-400/60 hover:bg-amber-500/10 hover:text-amber-100`}
      >
        <RotateCcw className="relative h-4 w-4 transition-transform duration-300 group-hover:-rotate-180 md:h-5 md:w-5" />
        <span className="relative">重置</span>
      </button>

      <button
        onClick={onBack}
        className={`${buttonBaseClass} border-amber-500/30 bg-black/30 text-amber-200/80 hover:border-amber-400/60 hover:bg-amber-500/10 hover:text-amber-100`}
      >
        <ArrowLeft className="relative h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1 md:h-5 md:w-5" />
        <span className="relative">返回设置</span>
      </button>
    </motion.div>
  );
}
