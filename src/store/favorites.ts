import { create } from 'zustand';

interface FavoritesState {
  ids: string[];
  toggle: (id: string) => void;
  isFavorite: (id: string) => boolean;
}

export const useFavoritesStore = create<FavoritesState>((set, get) => ({
  ids: [],
  toggle: (id: string) => {
    const { ids } = get();
    const next = ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id];
    set({ ids: next });
    console.log('[Favorites] toggled', id, 'current:', next);
  },
  isFavorite: (id: string) => get().ids.includes(id)
}));
