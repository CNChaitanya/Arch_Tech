import { create } from 'zustand';

// System theme preference lives in the browser; user can override to
// light/dark. The chosen mode is written to <html data-theme="…"> so CSS can
// key off it in both directions without waiting for the media query.
const STORAGE_KEY = 'arch-tech-theme';

function getStored() {
  try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
}

function apply(mode) {
  const root = document.documentElement;
  const effective = mode === 'system'
    ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
    : mode;
  root.setAttribute('data-theme', effective);
}

export const useTheme = create((set, get) => ({
  // 'light' | 'dark' | 'system'
  mode: getStored() || 'system',

  init() {
    apply(get().mode);
    // Follow system if user is on 'system' mode.
    const mq = matchMedia('(prefers-color-scheme: light)');
    const listener = () => { if (get().mode === 'system') apply('system'); };
    mq.addEventListener?.('change', listener);
  },

  set(mode) {
    set({ mode });
    apply(mode);
    try { localStorage.setItem(STORAGE_KEY, mode); } catch {}
  },

  toggle() {
    const cur = get().mode;
    const root = document.documentElement.getAttribute('data-theme');
    // Toggle away from whatever's actually showing.
    get().set(root === 'dark' ? 'light' : 'dark');
  }
}));
