import { create } from 'zustand';

// Access token lives in memory only (refresh token is an httpOnly cookie the
// browser handles automatically). We also mirror user + memberships so guards
// can be synchronous.
export const useAuth = create((set, get) => ({
  accessToken: null,
  user: null,
  memberships: [],
  ready: false,

  setAccessToken(token) { set({ accessToken: token }); },
  setSession({ user, accessToken, memberships }) {
    set({ user, accessToken, memberships: memberships || [], ready: true });
  },
  updateMemberships(list) { set({ memberships: list }); },

  logout() { set({ accessToken: null, user: null, memberships: [], ready: true }); },
  markReady() { set({ ready: true }); },

  role(projectId) {
    return get().memberships.find(m => m.projectId === projectId)?.role;
  }
}));
