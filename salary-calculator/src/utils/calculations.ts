import type { SalarySettings } from '@/store/useSalaryStore';

export function parseTime(timeStr: string): { hours: number; minutes: number } {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return { hours, minutes };
}

export function timeToMinutes(timeStr: string): number {
  const { hours, minutes } = parseTime(timeStr);
  return hours * 60 + minutes;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency: 'CNY',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDuration(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const parts = [];
  if (hrs > 0) parts.push(`${hrs}小时`);
  if (mins > 0) parts.push(`${mins}分`);
  parts.push(`${secs}秒`);
  return parts.join('');
}

export function calculateEarningsPerSecond(settings: SalarySettings): number {
  const dailyMinutes = timeToMinutes(settings.endTime) - timeToMinutes(settings.startTime);
  if (dailyMinutes <= 0 || settings.workDaysPerMonth <= 0 || settings.monthlySalary <= 0) {
    return 0;
  }
  const dailySeconds = dailyMinutes * 60;
  return settings.monthlySalary / settings.workDaysPerMonth / dailySeconds;
}

export function getCurrentWorkProgress(settings: SalarySettings): {
  elapsedSeconds: number;
  totalSeconds: number;
  progress: number;
  isWorkingNow: boolean;
  remainingSeconds: number;
} {
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const startMinutes = timeToMinutes(settings.startTime);
  const endMinutes = timeToMinutes(settings.endTime);
  const totalSeconds = (endMinutes - startMinutes) * 60;

  let elapsedSeconds = (currentMinutes - startMinutes) * 60 + now.getSeconds();
  let isWorkingNow = true;

  if (elapsedSeconds < 0) {
    elapsedSeconds = 0;
    isWorkingNow = false;
  } else if (elapsedSeconds > totalSeconds) {
    elapsedSeconds = totalSeconds;
    isWorkingNow = false;
  }

  const progress = totalSeconds > 0 ? (elapsedSeconds / totalSeconds) * 100 : 0;
  const remainingSeconds = Math.max(0, totalSeconds - elapsedSeconds);

  return {
    elapsedSeconds,
    totalSeconds,
    progress,
    isWorkingNow,
    remainingSeconds,
  };
}

export function getTodayEarnings(settings: SalarySettings): number {
  const { elapsedSeconds } = getCurrentWorkProgress(settings);
  return elapsedSeconds * calculateEarningsPerSecond(settings);
}

export function getMonthEarnings(settings: SalarySettings): number {
  const now = new Date();
  const dayOfMonth = now.getDate();
  const workedDays = Math.min(dayOfMonth, Math.floor(settings.workDaysPerMonth));
  const dailyEarnings = settings.monthlySalary / settings.workDaysPerMonth;
  const todayEarnings = getTodayEarnings(settings);
  return workedDays * dailyEarnings - dailyEarnings + todayEarnings;
}
