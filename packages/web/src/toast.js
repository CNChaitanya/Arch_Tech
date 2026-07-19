import { create } from 'zustand';

let seq = 0;

export const useToasts = create((set, get) => ({
  items: [],
  push(msg, kind = 'info') {
    const id = ++seq;
    set({ items: [...get().items, { id, msg, kind }] });
    setTimeout(() => set({ items: get().items.filter(t => t.id !== id) }), 4500);
  },
  dismiss(id) { set({ items: get().items.filter(t => t.id !== id) }); }
}));

export function toastError(e) {
  useToasts.getState().push(e?.message || 'Something went wrong', 'error');
}
