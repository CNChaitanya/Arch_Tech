import { create } from 'zustand';

// Access token lives in memory only (refresh token is an httpOnly cookie the
// browser handles automatically). We also mirror user + memberships so guards
// can be synchronous.
export const useAuth = create((set, get) => ({
  accessToken: null,
  user: null,
  memberships: [],
  preferences: {},
  ready: false,

  setAccessToken(token) { set({ accessToken: token }); },
  setSession({ user, accessToken, memberships, preferences }) {
    set({
      user,
      accessToken,
      memberships: memberships || [],
      preferences: preferences || {},
      ready: true
    });
  },
  updateMemberships(list) { set({ memberships: list }); },
  updateUser(user) { set({ user: { ...get().user, ...user } }); },
  updatePreferences(prefs) { set({ preferences: { ...get().preferences, ...prefs } }); },

  logout() { set({ accessToken: null, user: null, memberships: [], preferences: {}, ready: true }); },
  markReady() { set({ ready: true }); },

  role(projectId) {
    return get().memberships.find(m => m.projectId === projectId)?.role;
  }
}));
