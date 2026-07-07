import { motion } from 'framer-motion';
import { Clock, Calendar, TrendingUp, Wallet } from 'lucide-react';
import { formatCurrency, formatDuration } from '@/utils/calculations';

interface StatsGridProps {
  todayEarnings: number;
  monthEarnings: number;
  progress: number;
  remainingSeconds: number;
  earningsPerSecond: number;
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1, delayChildren: 0.3 },
  },
};

const itemVariants = {
  hidden: { y: 30, opacity: 0 },
  visible: {
    y: 0,
    opacity: 1,
    transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] as const },
  },
};

export default function StatsGrid({
  todayEarnings,
  monthEarnings,
  progress,
  remainingSeconds,
  earningsPerSecond,
}: StatsGridProps) {
  const stats = [
    {
      icon: Wallet,
      label: '今日已赚',
      value: formatCurrency(todayEarnings),
      subtext: `每秒 ${formatCurrency(earningsPerSecond)}`,
    },
    {
      icon: Calendar,
      label: '本月已赚',
      value: formatCurrency(monthEarnings),
      subtext: '截止当前',
    },
    {
      icon: TrendingUp,
      label: '工作进度',
      value: `${progress.toFixed(1)}%`,
      subtext: progress >= 100 ? '已下班' : '今日工作',
    },
    {
      icon: Clock,
      label: '距离下班',
      value: remainingSeconds > 0 ? formatDuration(remainingSeconds) : '已下班',
      subtext: remainingSeconds > 0 ? '继续加油' : '好好休息',
    },
  ];

  return (
    <motion.div
      className="relative z-10 mx-auto mt-8 grid w-full max-w-5xl grid-cols-2 gap-3 px-4 md:grid-cols-4 md:gap-4"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {stats.map((stat) => (
        <motion.div
          key={stat.label}
          variants={itemVariants}
          className="group relative overflow-hidden rounded-2xl border border-amber-500/20 bg-black/40 p-4 backdrop-blur-md transition-all duration-300 hover:border-amber-400/50 hover:bg-black/50 hover:shadow-[0_0_30px_rgba(255,215,0,0.15)] md:p-6"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-amber-500/5 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

          <div className="relative flex items-start justify-between">
            <stat.icon className="h-5 w-5 text-amber-400 md:h-6 md:w-6" />
            <span className="text-[10px] font-medium uppercase tracking-wider text-amber-200/50 md:text-xs">
              {stat.label}
            </span>
          </div>

          <div className="relative mt-3">
            <div className="bg-gradient-to-r from-amber-100 via-yellow-300 to-amber-500 bg-clip-text text-lg font-bold text-transparent md:text-2xl">
              {stat.value}
            </div>
            <div className="mt-1 text-[10px] text-amber-200/40 md:text-xs">
              {stat.subtext}
            </div>
          </div>
        </motion.div>
      ))}
    </motion.div>
  );
}
