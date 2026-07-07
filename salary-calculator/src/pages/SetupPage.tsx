import { useState } from 'react';
import { motion } from 'framer-motion';
import { Coins, ArrowRight, Briefcase } from 'lucide-react';
import { useSalaryStore, defaultSettings } from '@/store/useSalaryStore';

export default function SetupPage() {
  const setSettings = useSalaryStore((state) => state.setSettings);
  const [form, setForm] = useState({
    monthlySalary: defaultSettings.monthlySalary.toString(),
    startTime: defaultSettings.startTime,
    endTime: defaultSettings.endTime,
    workDaysPerMonth: defaultSettings.workDaysPerMonth.toString(),
  });
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const monthlySalary = Number(form.monthlySalary);
    const workDaysPerMonth = Number(form.workDaysPerMonth);

    if (!monthlySalary || monthlySalary <= 0) {
      setError('请输入有效的月薪金额');
      return;
    }
    if (!workDaysPerMonth || workDaysPerMonth <= 0 || workDaysPerMonth > 31) {
      setError('每月工作天数需在 1 到 31 之间');
      return;
    }
    if (form.startTime >= form.endTime) {
      setError('下班时间必须晚于上班时间');
      return;
    }

    setError('');
    setSettings({
      monthlySalary,
      startTime: form.startTime,
      endTime: form.endTime,
      workDaysPerMonth,
    });
  };

  const inputClass =
    'w-full rounded-xl border border-amber-500/20 bg-black/30 px-4 py-3 text-amber-50 placeholder-amber-200/30 outline-none backdrop-blur-sm transition-all duration-300 focus:border-amber-400 focus:bg-black/50 focus:shadow-[0_0_20px_rgba(255,215,0,0.2)]';

  const labelClass = 'mb-2 block text-xs font-medium uppercase tracking-wider text-amber-200/60';

  return (
    <motion.div
      className="relative z-10 flex min-h-screen items-center justify-center px-4 py-12"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className="w-full max-w-md overflow-hidden rounded-3xl border border-amber-500/20 bg-black/50 p-6 shadow-2xl backdrop-blur-xl md:p-8"
        initial={{ y: 60, opacity: 0, scale: 0.95 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="mb-8 text-center">
          <motion.div
            className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-amber-600 shadow-[0_0_30px_rgba(255,215,0,0.4)]"
            initial={{ scale: 0, rotate: -180 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
          >
            <Coins className="h-8 w-8 text-black" />
          </motion.div>
          <motion.h1
            className="text-2xl font-bold text-amber-50 md:text-3xl"
            style={{ fontFamily: '"Playfair Display", serif' }}
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.3 }}
          >
            实时工资计算器
          </motion.h1>
          <motion.p
            className="mt-2 text-sm text-amber-200/50"
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.4 }}
          >
            输入你的工作信息，见证财富秒秒增长
          </motion.p>
        </div>

        <motion.form
          onSubmit={handleSubmit}
          className="space-y-5"
          initial={{ y: 30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.5 }}
        >
          <div>
            <label className={labelClass}>月薪（元）</label>
            <div className="relative">
              <Briefcase className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-amber-400/50" />
              <input
                type="number"
                min="1"
                step="1"
                value={form.monthlySalary}
                onChange={(e) => setForm({ ...form, monthlySalary: e.target.value })}
                className={`${inputClass} pl-11`}
                placeholder="例如：15000"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>上班时间</label>
              <input
                type="time"
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className={inputClass}
                required
              />
            </div>
            <div>
              <label className={labelClass}>下班时间</label>
              <input
                type="time"
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                className={inputClass}
                required
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>每月工作天数</label>
            <input
              type="number"
              min="1"
              max="31"
              step="0.01"
              value={form.workDaysPerMonth}
              onChange={(e) => setForm({ ...form, workDaysPerMonth: e.target.value })}
              className={inputClass}
              placeholder="例如：21.75"
              required
            />
            <p className="mt-2 text-xs text-amber-200/30">小贴士：国内常见按 21.75 天/月计算</p>
          </div>

          {error && (
            <motion.div
              className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2 text-sm text-red-200"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              {error}
            </motion.div>
          )}

          <motion.button
            type="submit"
            className="group relative mt-4 flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 px-6 py-4 font-bold text-black shadow-[0_0_30px_rgba(255,215,0,0.3)] transition-all duration-300 hover:shadow-[0_0_45px_rgba(255,215,0,0.5)]"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/40 to-transparent transition-transform duration-500 group-hover:translate-x-full" />
            <span className="relative">开始赚钱</span>
            <ArrowRight className="relative h-5 w-5 transition-transform duration-300 group-hover:translate-x-1" />
          </motion.button>
        </motion.form>
      </motion.div>
    </motion.div>
  );
}
