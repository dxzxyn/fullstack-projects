import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useSalaryStore } from '@/store/useSalaryStore';
import {
  calculateEarningsPerSecond,
  getCurrentWorkProgress,
  getTodayEarnings,
  getMonthEarnings,
} from '@/utils/calculations';
import GlowBackground from '@/components/GlowBackground';
import CoinRain from '@/components/CoinRain';
import EarningsDisplay from '@/components/EarningsDisplay';
import StatsGrid from '@/components/StatsGrid';
import ControlBar from '@/components/ControlBar';

export default function DashboardPage() {
  const settings = useSalaryStore((state) => state.settings!);
  const currentEarnings = useSalaryStore((state) => state.currentEarnings);
  const isRunning = useSalaryStore((state) => state.isRunning);
  const toggleRunning = useSalaryStore((state) => state.toggleRunning);
  const resetEarnings = useSalaryStore((state) => state.resetEarnings);
  const goBackToSetup = useSalaryStore((state) => state.goBackToSetup);

  const earningsPerSecond = calculateEarningsPerSecond(settings);
  const [coinTrigger, setCoinTrigger] = useState(0);

  const startTimeRef = useRef<number>(Date.now());
  const baseEarningsRef = useRef<number>(getTodayEarnings(settings));
  const lastTriggerRef = useRef<number>(0);
  const wasRunningRef = useRef<boolean>(isRunning);

  useEffect(() => {
    baseEarningsRef.current = getTodayEarnings(settings);
    startTimeRef.current = Date.now();
    lastTriggerRef.current = 0;
    wasRunningRef.current = true;
    useSalaryStore.getState().updateEarnings(baseEarningsRef.current);
    useSalaryStore.getState().markCoinTrigger(0);
  }, [settings]);

  useEffect(() => {
    const tick = () => {
      const store = useSalaryStore.getState();
      const currentSettings = store.settings;
      if (!currentSettings) return;

      const eps = calculateEarningsPerSecond(currentSettings);

      if (store.isRunning) {
        if (!wasRunningRef.current) {
          startTimeRef.current = Date.now();
          baseEarningsRef.current = store.currentEarnings;
          wasRunningRef.current = true;
        }

        const elapsed = (Date.now() - startTimeRef.current) / 1000;
        const newEarnings = baseEarningsRef.current + elapsed * eps;
        store.updateEarnings(newEarnings);

        const currentTen = Math.floor(newEarnings / 10);
        const lastTen = Math.floor(lastTriggerRef.current / 10);
        if (currentTen > lastTen && currentTen > 0) {
          setCoinTrigger((prev) => prev + 1);
          lastTriggerRef.current = newEarnings;
          store.markCoinTrigger(newEarnings);
        }
      } else {
        if (wasRunningRef.current) {
          baseEarningsRef.current = store.currentEarnings;
          startTimeRef.current = Date.now();
          wasRunningRef.current = false;
        }
      }

      requestAnimationFrame(tick);
    };

    const rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const progress = getCurrentWorkProgress(settings);
  const todayEarnings = currentEarnings;
  const monthEarnings = getMonthEarnings(settings);

  const handleReset = () => {
    baseEarningsRef.current = 0;
    startTimeRef.current = Date.now();
    lastTriggerRef.current = 0;
    wasRunningRef.current = true;
    resetEarnings();
  };

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key="dashboard"
        className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#0a0a0a] px-4 py-8"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        <GlowBackground />
        <CoinRain trigger={coinTrigger} />

        <div className="pointer-events-none absolute inset-0 z-[1] bg-[radial-gradient(circle_at_50%_30%,rgba(255,215,0,0.08),transparent_50%)]" />

        <motion.div
          className="relative z-10 mb-6 text-center"
          initial={{ y: -30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2, duration: 0.6 }}
        >
          <h2
            className="text-lg font-medium tracking-[0.2em] text-amber-200/60 md:text-xl"
            style={{ fontFamily: '"Playfair Display", serif' }}
          >
            💰 财富实时仪表盘
          </h2>
        </motion.div>

        <EarningsDisplay amount={currentEarnings} />

        <StatsGrid
          todayEarnings={todayEarnings}
          monthEarnings={monthEarnings}
          progress={progress.progress}
          remainingSeconds={progress.remainingSeconds}
          earningsPerSecond={earningsPerSecond}
        />

        <ControlBar
          isRunning={isRunning}
          onToggle={toggleRunning}
          onReset={handleReset}
          onBack={goBackToSetup}
        />

        <motion.div
          className="relative z-10 mt-8 text-center text-xs text-amber-200/30 md:text-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
        >
          每秒入账 {earningsPerSecond.toFixed(4)} 元 · 按 {settings.workDaysPerMonth} 天/月计算
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
