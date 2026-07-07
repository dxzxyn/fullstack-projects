import { create } from 'zustand';

export interface SalarySettings {
  monthlySalary: number;
  startTime: string;
  endTime: string;
  workDaysPerMonth: number;
}

interface SalaryState {
  settings: SalarySettings | null;
  currentEarnings: number;
  isRunning: boolean;
  lastCoinTrigger: number;
  setSettings: (settings: SalarySettings) => void;
  updateEarnings: (amount: number) => void;
  toggleRunning: () => void;
  resetEarnings: () => void;
  goBackToSetup: () => void;
  markCoinTrigger: (amount: number) => void;
}

const defaultSettings: SalarySettings = {
  monthlySalary: 15000,
  startTime: '09:00',
  endTime: '18:00',
  workDaysPerMonth: 21.75,
};

export const useSalaryStore = create<SalaryState>((set) => ({
  settings: null,
  currentEarnings: 0,
  isRunning: true,
  lastCoinTrigger: 0,
  setSettings: (settings) =>
    set({
      settings,
      currentEarnings: 0,
      isRunning: true,
      lastCoinTrigger: 0,
    }),
  updateEarnings: (amount) => set({ currentEarnings: amount }),
  toggleRunning: () => set((state) => ({ isRunning: !state.isRunning })),
  resetEarnings: () =>
    set({
      currentEarnings: 0,
      isRunning: true,
      lastCoinTrigger: 0,
    }),
  goBackToSetup: () =>
    set({
      settings: null,
      currentEarnings: 0,
      isRunning: true,
      lastCoinTrigger: 0,
    }),
  markCoinTrigger: (amount) => set({ lastCoinTrigger: amount }),
}));

export { defaultSettings };
